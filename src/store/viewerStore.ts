import { browserStorage } from "../sidebar/useSidebarCollapsed.ts";
import { backDive, enterDive, escapeDive, keepDive, pinInDive } from "./dive.ts";
import type { DiveState } from "./dive.ts";
import { keepPeek, togglePeekTarget } from "./peek.ts";
import type { PeekTarget } from "./peek.ts";
import { DESCRIPTIONS_KEY, PUBLIC_ONLY_KEY, readFlag, writeFlag } from "./preferences.ts";
import { useSyncExternalStore } from "react";
import { DEFAULT_KIND_FILTER } from "../model/types.ts";
import type { EdgeKind, LoadedMap, NodeId } from "../model/types.ts";
import { sameSel, togglePinned } from "../highlight/selection.ts";
import type { Sel, Selection } from "../highlight/selection.ts";
import type { HighlightMode } from "../highlight/traverse.ts";
import { lensResult } from "../highlight/lens.ts";
import type { Lens } from "../highlight/lens.ts";
import { readCodemapFile } from "../tauri/commands.ts";
import { mergeShard, readShard } from "../model/shards.ts";
import { needsShard, shardsForIds } from "../model/sharding.ts";
import type { ShardRef } from "../model/types.ts";
import { keepFlowRoot } from "../flow/flow.ts";
import { tourSteps } from "../tour/tour.ts";
import { DEFAULT_VIEW } from "../model/views.ts";
import type { ViewMode } from "../model/views.ts";
import { initialNestedExpanded } from "../nested/nestedBoxes.ts";
import { DEFAULT_DEP_LEVEL } from "../graph/arcs.ts";
import type { DepLevel } from "../graph/arcs.ts";
import type { TreemapColour } from "../treemap/treemap.ts";
import { allExpanders, initialRenderExpanded, revealInRender } from "../render/renderGraph.ts";
import { initialTreeExpanded, revealManyInTree } from "../tree/treeRows.ts";
import { closeCard, initialOpenCards, openCard, revealNode } from "./openCards.ts";

export interface ViewerState {
  map: LoadedMap | null;
  /** How the map is laid out (the buttons at the top). */
  view: ViewMode;
  openCards: ReadonlySet<NodeId>;
  /** File tree: rows that are expanded (node ids, `libraries`, `tools:<category>`). */
  treeExpanded: ReadonlySet<NodeId>;
  /** File tree: show only this node and what is below it; null = the whole tree. */
  treeIsolated: NodeId | null;
  /** Nested view: boxes that are open (its own state, so it can differ from the tree). */
  nestedExpanded: ReadonlySet<NodeId>;
  /** Nested view: show only this box and what is inside it; null = everything. */
  nestedIsolated: NodeId | null;
  /** Dependencies: what one item on the axis stands for. */
  depLevel: DepLevel;
  /** Treemap: folder drawn full size (null = the project) and what the colour shows. */
  treemapRoot: NodeId | null;
  treemapColour: TreemapColour;
  /** Render tree: nodes that are open; null = the first view (roots and two levels). */
  renderExpanded: ReadonlySet<NodeId> | null;
  /** Card shown with only what comes after it (to its right); null = whole map. */
  focusedCard: NodeId | null;
  /** Library cards (external dependencies) on the left of the code. */
  includeLibraries: boolean;
  /** Show a one-line description on rows and boxes (remembered). */
  showDescriptions: boolean;
  /** Hide symbols that are not exported (remembered). */
  publicOnly: boolean;
  /** The component being looked inside, over the Component view; null = the map. */
  dive: DiveState | null;
  /** The call site being looked at, if any. */
  peek: PeekTarget | null;
  /** The Issues panel is open (it takes the side panel). */
  issuesOpen: boolean;
  /** The step of the "Start here" tour being shown; null = no tour. */
  tour: number | null;
  /** Flow view: what the diagram starts from; follows `keepFlowRoot`. */
  flowRoot: NodeId | null;
  /** The clicked item lights its path. */
  selection: Selection;
  mode: HighlightMode;
  /** Commit picked in search: its changed files stay lit, the rest dims. */
  activeCommit: string | null;
  /** Feature, tool category or load path being shown: its items stay lit, the rest dims. */
  lens: Lens | null;
  /** Shards being read right now (lazy loading). */
  loadingShards: ReadonlySet<string>;
  /** Where the analysed repo is on this machine, for source preview and open in editor. */
  repoPath: string | null;
  /** Set when a search result is picked: the canvas scrolls that row into view. */
  reveal: { id: NodeId; token: number } | null;
  /** Edge kinds drawn as relationship lines. */
  kindFilter: ReadonlySet<EdgeKind>;
  error: string | null;
}

let state: ViewerState = { map: null, view: DEFAULT_VIEW, openCards: new Set(), treeExpanded: new Set(), treeIsolated: null, nestedExpanded: new Set(), nestedIsolated: null, renderExpanded: null, depLevel: DEFAULT_DEP_LEVEL, treemapRoot: null, treemapColour: "language", focusedCard: null, includeLibraries: false, showDescriptions: readFlag(browserStorage(), DESCRIPTIONS_KEY, true), publicOnly: readFlag(browserStorage(), PUBLIC_ONLY_KEY, false), selection: { pinned: null }, dive: null, peek: null, issuesOpen: false, tour: null, flowRoot: null, mode: "path", activeCommit: null, lens: null, loadingShards: new Set(), repoPath: null, reveal: null, kindFilter: DEFAULT_KIND_FILTER, error: null };
const listeners = new Set<() => void>();

/** Bumped whenever another map is shown: shard reads that finish later belong to the old map and are dropped. */
let epoch = 0;
const inFlight = new Map<string, Promise<void>>();

function loadShardOnce(ref: ShardRef): Promise<void> {
  const running = inFlight.get(ref.id);
  if (running !== undefined) return running;
  const map = state.map;
  if (!map || map.loadedShards.has(ref.id)) return Promise.resolve();
  const started = epoch;
  setState({ ...state, loadingShards: new Set([...state.loadingShards, ref.id]) });
  const task = readShard(map, ref.id, readCodemapFile).then((result) => {
    if (epoch !== started) return;
    inFlight.delete(ref.id);
    const loading = new Set(state.loadingShards);
    loading.delete(ref.id);
    const current = state.map;
    if (!result.ok || !current) {
      setState({ ...state, loadingShards: loading, error: result.ok ? state.error : result.error });
      return;
    }
    setState({ ...state, loadingShards: loading, map: mergeShard(current, result.value, ref.id), error: null });
  });
  inFlight.set(ref.id, task);
  return task;
}

/** Loads the shards (once each, in parallel), then runs `action` if the same map is still open and all of them arrived. */
function afterShards(refs: readonly ShardRef[], action: () => void): void {
  const started = epoch;
  void Promise.all(refs.map(loadShardOnce)).then(() => {
    const map = state.map;
    if (epoch !== started || !map || refs.some((ref) => !map.loadedShards.has(ref.id))) return;
    action();
  });
}

function setState(next: ViewerState): void {
  const context = (of: ViewerState) => ({ map: of.map?.manifest, pinned: of.selection.pinned?.id ?? null });
  const peek = next.peek === state.peek ? keepPeek(next.peek, context(state), context(next)) : next.peek;
  const diveContext = (of: ViewerState) => ({ map: of.map?.manifest, view: of.view, reveal: of.reveal, selection: of.selection, lens: of.lens, commit: of.activeCommit, issuesOpen: of.issuesOpen });
  const dive = keepDive(next.dive, diveContext(state), diveContext(next));
  state = { ...next, peek, dive, flowRoot: keepFlowRoot(next.flowRoot, next.selection.pinned?.id ?? null) };
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getState(): ViewerState {
  return state;
}

export function useViewer(): ViewerState {
  return useSyncExternalStore(subscribe, getState);
}

export function showMap(map: LoadedMap): void {
  epoch += 1;
  inFlight.clear();
  setState({ ...state, map, view: DEFAULT_VIEW, openCards: initialOpenCards(map), treeExpanded: initialTreeExpanded(map), treeIsolated: null, nestedExpanded: initialNestedExpanded(map), nestedIsolated: null, renderExpanded: null, treemapRoot: null, focusedCard: null, selection: { pinned: null }, activeCommit: null, lens: null, loadingShards: new Set(), repoPath: null, reveal: null, error: null, issuesOpen: false, tour: null, flowRoot: null });
}

export function showError(error: string): void {
  setState({ ...state, error });
}

/** `+` / `−` on a row: opens or closes that node's card. */
export function toggleCard(id: NodeId): void {
  const { map, openCards } = state;
  if (!map) return;
  const node = map.nodes.get(id);
  const shard = node === undefined || openCards.has(id) ? undefined : needsShard(map, node);
  if (shard !== undefined) {
    afterShards([shard], () => toggleCard(id));
    return;
  }
  const next = openCards.has(id) ? closeCard(openCards, id, map.indexes) : openCard(openCards, id, map);
  const focusedCard = state.focusedCard !== null && next.has(state.focusedCard) ? state.focusedCard : null;
  setState({ ...state, openCards: next, focusedCard });
}

/** Switches the layout; selection, lens, commit and filters are kept, and the pinned item is made visible in the new view. */
export function setView(view: ViewMode): void {
  if (state.view === view) return;
  const { map } = state;
  const pinned = state.selection.pinned;
  if (!map || pinned === null) {
    setState({ ...state, view, reveal: null });
    return;
  }
  revealToken += 1;
  const reveal = { id: pinned.id, token: revealToken };
  if (view === "tree" || view === "nested" || view === "chart") {
    setState({ ...state, view, ...hierarchyReveal([pinned.id], map), reveal });
    return;
  }
  if (view === "render") {
    setState({ ...state, view, ...renderReveal(pinned.id, map), reveal });
    return;
  }
  if (view === "flow") {
    setState({ ...state, view, flowRoot: pinned.id, reveal });
    return;
  }
  if (view === "neighbourhood") {
    // The pinned item is always in the middle: there is nothing to open or scroll to.
    setState({ ...state, view, reveal: null });
    return;
  }
  setState({ ...state, view, openCards: revealNode(state.openCards, pinned.id, map), reveal });
}

/** Expand or collapse a tree row. Opening a folder in an unloaded shard loads the shard first. */
export function toggleTreeNode(id: NodeId): void {
  const { map, treeExpanded } = state;
  if (!map) return;
  const node = map.nodes.get(id);
  const shard = node === undefined || treeExpanded.has(id) ? undefined : needsShard(map, node);
  if (shard !== undefined) {
    afterShards([shard], () => toggleTreeNode(id));
    return;
  }
  const next = new Set(treeExpanded);
  if (!next.delete(id)) next.add(id);
  setState({ ...state, treeExpanded: next });
}

/** Show only this node and what is below it (it opens); null leaves the isolation. */
export function isolateTree(id: NodeId | null): void {
  if (id === null) {
    if (state.treeIsolated !== null) setState({ ...state, treeIsolated: null });
    return;
  }
  if (!state.map?.nodes.has(id)) return;
  setState({ ...state, treeIsolated: id, treeExpanded: new Set([...state.treeExpanded, id]) });
}

/** Back to the first tree view: project and packages open, no isolation. */
export function collapseTree(): void {
  const { map } = state;
  if (map) setState({ ...state, treeExpanded: initialTreeExpanded(map), treeIsolated: null });
}

/** Opens the given rows (one level deeper than what is listed). */
export function expandTreeLevel(ids: readonly NodeId[]): void {
  if (ids.length === 0) return;
  setState({ ...state, treeExpanded: new Set([...state.treeExpanded, ...ids]) });
}

/** The render tree's expansion with the way to `id` opened; nothing when `id` is not in the chart or already shown. */
function renderReveal(id: NodeId, map: LoadedMap): Pick<ViewerState, "renderExpanded"> | Record<string, never> {
  const base = state.renderExpanded ?? initialRenderExpanded(map, state.kindFilter, state.includeLibraries);
  const next = revealInRender(base, id, map, state.kindFilter, state.includeLibraries);
  if (next.size === base.size) return {};
  return { renderExpanded: next };
}

/** Treemap: draw this folder full size (a folder in an unloaded shard loads first); null = the project. */
export function drillTreemap(id: NodeId | null): void {
  const { map } = state;
  if (!map || state.treemapRoot === id) return;
  const node = id === null ? undefined : map.nodes.get(id);
  const shard = node === undefined ? undefined : needsShard(map, node);
  if (shard !== undefined) {
    afterShards([shard], () => drillTreemap(id));
    return;
  }
  setState({ ...state, treemapRoot: id });
}

export function setTreemapColour(treemapColour: TreemapColour): void {
  if (state.treemapColour !== treemapColour) setState({ ...state, treemapColour });
}

/** Dependencies: package, directory or file on the axis. */
export function setDepLevel(depLevel: DepLevel): void {
  if (state.depLevel !== depLevel) setState({ ...state, depLevel });
}

/** Render tree: open or close a node. */
export function toggleRenderNode(id: NodeId): void {
  const { map } = state;
  if (!map) return;
  const next = new Set(state.renderExpanded ?? initialRenderExpanded(map, state.kindFilter, state.includeLibraries));
  if (!next.delete(id)) next.add(id);
  setState({ ...state, renderExpanded: next });
}

/** Render tree: opens the given nodes (one level deeper than what is shown). */
export function expandRenderLevel(ids: readonly NodeId[]): void {
  const { map } = state;
  if (!map || ids.length === 0) return;
  const base = state.renderExpanded ?? initialRenderExpanded(map, state.kindFilter, state.includeLibraries);
  setState({ ...state, renderExpanded: new Set([...base, ...ids]) });
}

/** Render tree: every node with something under it opens. */
export function expandRenderAll(): void {
  const { map } = state;
  if (map) setState({ ...state, renderExpanded: new Set(allExpanders(map, state.kindFilter, state.includeLibraries)) });
}

/** Render tree: back to the first view. */
export function collapseRender(): void {
  if (state.renderExpanded !== null) setState({ ...state, renderExpanded: null });
}

/** Nested view: open or close a box (a folder in an unloaded shard loads it first). */
export function toggleNestedNode(id: NodeId): void {
  const { map, nestedExpanded } = state;
  if (!map) return;
  const node = map.nodes.get(id);
  const shard = node === undefined || nestedExpanded.has(id) ? undefined : needsShard(map, node);
  if (shard !== undefined) {
    afterShards([shard], () => toggleNestedNode(id));
    return;
  }
  const next = new Set(nestedExpanded);
  if (!next.delete(id)) next.add(id);
  setState({ ...state, nestedExpanded: next });
}

/** Nested view: show only this box (it opens); null shows everything. */
export function isolateNested(id: NodeId | null): void {
  if (id === null) {
    if (state.nestedIsolated !== null) setState({ ...state, nestedIsolated: null });
    return;
  }
  if (!state.map?.nodes.has(id)) return;
  setState({ ...state, nestedIsolated: id, nestedExpanded: new Set([...state.nestedExpanded, id]) });
}

/** Nested view: back to the first view (folders open, files closed, no isolation). */
export function collapseNested(): void {
  const { map } = state;
  if (map) setState({ ...state, nestedExpanded: initialNestedExpanded(map), nestedIsolated: null });
}

export function expandNestedLevel(ids: readonly NodeId[]): void {
  if (ids.length === 0) return;
  setState({ ...state, nestedExpanded: new Set([...state.nestedExpanded, ...ids]) });
}

/** Back to the initial view: only the project and its packages open. */
export function collapseAll(): void {
  const { map } = state;
  if (!map) return;
  setState({ ...state, openCards: initialOpenCards(map), focusedCard: null });
}

/** Opens the given rows as cards (one level deeper than what is on screen). */
export function expandRows(ids: readonly NodeId[]): void {
  const { map } = state;
  if (!map || ids.length === 0) return;
  let next = state.openCards;
  for (const id of ids) next = openCard(next, id, map);
  setState({ ...state, openCards: next });
}

export function toggleKind(kind: EdgeKind): void {
  const next = new Set(state.kindFilter);
  if (!next.delete(kind)) next.add(kind);
  setState({ ...state, kindFilter: next });
}

/** Click on a card header: show only that card and what comes after it, with the card pinned. */
export function focusCard(id: NodeId): void {
  const pinned: Sel = { id, kind: "card" };
  if (state.focusedCard === id && sameSel(state.selection.pinned, pinned)) return;
  setState({ ...state, focusedCard: id, selection: { ...state.selection, pinned } });
}

/** Overview "Show on map": opens the part's card and shows only it. Unknown ids change nothing. */
export function showPart(id: NodeId): void {
  const { map } = state;
  if (!map || !map.nodes.has(id)) return;
  setState({
    ...state,
    openCards: openCard(state.openCards, id, map),
    ...hierarchyReveal([id], map),
    ...treeScroll([id]),
    focusedCard: id,
    activeCommit: null,
    lens: null,
    selection: { pinned: { id, kind: "card" } },
    flowRoot: id,
  });
}

/** Click outside any card: back to the whole map. */
export function clearFocus(): void {
  if (state.focusedCard !== null) setState({ ...state, focusedCard: null });
}

export function toggleLibraries(): void {
  setState({ ...state, includeLibraries: !state.includeLibraries });
}

export function toggleDescriptions(): void {
  const next = !state.showDescriptions;
  writeFlag(browserStorage(), DESCRIPTIONS_KEY, next);
  setState({ ...state, showDescriptions: next });
}

export function togglePublicOnly(): void {
  const next = !state.publicOnly;
  writeFlag(browserStorage(), PUBLIC_ONLY_KEY, next);
  setState({ ...state, publicOnly: next });
}

/** Click or Enter/Space: pins the item, or unpins it if already pinned. */
export function togglePin(sel: Sel): void {
  setState({ ...state, selection: { ...state.selection, pinned: togglePinned(state.selection.pinned, sel) } });
}

/** A click that pins and never unpins (Flow: the diagram keeps its root). */
export function pinItem(sel: Sel): void {
  setState({ ...state, selection: { ...state.selection, pinned: sel } });
}

/** Flow: start the diagram from the pinned item. */
export function makeFlowRoot(): void {
  const pinned = state.selection.pinned;
  if (pinned !== null) setState({ ...state, flowRoot: pinned.id });
}

/** Click on empty canvas: back to the whole map with nothing pinned. */
export function clearAll(): void {
  setState({ ...state, selection: { ...state.selection, pinned: null }, focusedCard: null, activeCommit: null, lens: null });
}

/** The eye on a component row, on the map or in a dive: shows what is inside it; the map stays as it is underneath. */
export function diveInto(id: NodeId): void {
  const dive = enterDive(state.map?.manifest.detail, id, state.dive);
  if (dive !== state.dive) setState({ ...state, dive });
}

export function diveBack(): void {
  if (state.dive !== null) setState({ ...state, dive: backDive(state.dive) });
}

/** A click in the dive: a row pins or unpins it, empty space (null) clears. */
export function pinDiveRow(id: NodeId | null): void {
  if (state.dive !== null) setState({ ...state, dive: pinInDive(state.dive, id) });
}

export function togglePeek(target: PeekTarget): void {
  setState({ ...state, peek: togglePeekTarget(state.peek, target) });
}

export function closePeek(): void {
  if (state.peek !== null) setState({ ...state, peek: null });
}

/** Esc: closes Peek, then the tour, then the dive's pin and the dive; on the map the commit view, the lens and the tree or nested isolation, else leaves the focus view (and its pin), else clears the pin. */
export function escape(): void {
  if (state.peek !== null) closePeek();
  else if (state.tour !== null) closeTour();
  else if (state.dive !== null) setState({ ...state, dive: escapeDive(state.dive) });
  else if (state.activeCommit !== null) setState({ ...state, activeCommit: null });
  else if (state.lens !== null) setState({ ...state, lens: null });
  else if ((state.view === "tree" || state.view === "chart") && state.treeIsolated !== null) setState({ ...state, treeIsolated: null });
  else if (state.view === "nested" && state.nestedIsolated !== null) setState({ ...state, nestedIsolated: null });
  else if (state.focusedCard !== null) clearAll();
  else if (state.selection.pinned !== null) setState({ ...state, selection: { ...state.selection, pinned: null } });
}

export function setMode(mode: HighlightMode): void {
  if (state.mode !== mode) setState({ ...state, mode });
}

let revealToken = 0;

type HierarchyState = Pick<ViewerState, "treeExpanded" | "treeIsolated" | "nestedExpanded" | "nestedIsolated">;

/** Makes the ids listed in the tree and in the nested view: their ancestors expand; an isolation is left when one id is outside it. */
function hierarchyReveal(ids: readonly NodeId[], map: LoadedMap): HierarchyState {
  const tree = revealManyInTree(state.treeExpanded, ids, map, state.treeIsolated);
  const nested = revealManyInTree(state.nestedExpanded, ids, map, state.nestedIsolated);
  return {
    treeExpanded: tree.expanded,
    treeIsolated: tree.outsideIsolation ? null : state.treeIsolated,
    nestedExpanded: nested.expanded,
    nestedIsolated: nested.outsideIsolation ? null : state.nestedIsolated,
  };
}

/** The tree and nested views must scroll to the first of the ids; the canvas keeps its view. */
function treeScroll(ids: readonly NodeId[]): Pick<ViewerState, "reveal"> | Record<string, never> {
  const first = ids[0];
  if ((state.view !== "tree" && state.view !== "nested" && state.view !== "chart") || first === undefined) return {};
  revealToken += 1;
  return { reveal: { id: first, token: revealToken } };
}

/** Search result or list item: opens the cards on the node's path, pins its row and scrolls to it. */
export function revealAndPin(id: NodeId): void {
  const { map } = state;
  if (!map || !map.nodes.has(id)) return;
  revealToken += 1;
  setState({
    ...state,
    openCards: revealNode(state.openCards, id, map),
    ...hierarchyReveal([id], map),
    ...(state.view === "render" ? renderReveal(id, map) : {}),
    includeLibraries: state.includeLibraries || map.nodes.get(id)?.kind === "external",
    focusedCard: null,
    activeCommit: null,
    lens: null,
    selection: { pinned: { id, kind: "row" } },
    flowRoot: id,
    reveal: { id, token: revealToken },
  });
}

/** Commit picked: opens the cards for every changed file that is in the map and lights those files. */
export function showCommit(hash: string): void {
  const { map } = state;
  const commit = map?.manifest.history.find((item) => item.hash === hash);
  if (!map || !commit) return;
  const shards = shardsForIds(map, commit.files);
  if (shards.length > 0) {
    afterShards(shards, () => showCommit(hash));
    return;
  }
  let openCards = state.openCards;
  for (const file of commit.files) openCards = revealNode(openCards, file, map);
  setState({
    ...state,
    openCards,
    ...hierarchyReveal(commit.files, map),
    ...treeScroll(commit.files.filter((file) => map.nodes.has(file))),
    focusedCard: null,
    activeCommit: hash,
    lens: null,
    selection: { pinned: null },
  });
}

export function closeCommit(): void {
  if (state.activeCommit !== null) setState({ ...state, activeCommit: null });
}

/** Lights a feature, a tool category or a load path: opens the cards that show its items and dims the rest. */
export function showLens(lens: Lens): void {
  const { map } = state;
  const feature = map !== null && lens.type === "feature" ? map.manifest.features.find((item) => item.id === lens.id) : undefined;
  const shards = map !== null && feature !== undefined ? shardsForIds(map, feature.members.map((member) => member.node)) : [];
  if (shards.length > 0) {
    afterShards(shards, () => showLens(lens));
    return;
  }
  const result = map ? lensResult(map, lens) : null;
  if (!map || result === null) return;
  let openCards = state.openCards;
  for (const item of result.items) openCards = revealNode(openCards, item.id, map);
  const lensIds = result.items.map((item) => item.id);
  setState({
    ...state,
    openCards,
    ...hierarchyReveal(lensIds, map),
    ...treeScroll(lensIds),
    includeLibraries: state.includeLibraries || lens.type === "tool",
    focusedCard: null,
    activeCommit: null,
    lens,
    selection: { pinned: null },
  });
}

export function closeLens(): void {
  if (state.lens !== null) setState({ ...state, lens: null });
}

/** Opens or closes the Issues panel; opening it leaves the lens and commit views, which would cover it. */
export function toggleIssues(): void {
  if (state.issuesOpen) closeIssues();
  else setState({ ...state, issuesOpen: true, activeCommit: null, lens: null });
}

export function closeIssues(): void {
  if (state.issuesOpen) setState({ ...state, issuesOpen: false });
}

/** A cycle in the Dependencies view, file level, with the given file pinned. */
export function showInDependencies(id: NodeId): void {
  setDepLevel("file");
  setView("deps");
  revealAndPin(id);
}

/** Opens the tour on its first step, or closes it. */
export function toggleTour(): void {
  const { map, tour } = state;
  if (tour !== null) {
    closeTour();
    return;
  }
  if (!map) return;
  setState({ ...state, tour: 0 });
  const first = tourSteps(map)[0];
  if (first !== undefined) revealAndPin(first.id);
}

export function showTourStep(index: number, id: NodeId): void {
  setState({ ...state, tour: index });
  revealAndPin(id);
}

/** Closes the tour; what it pinned stays pinned. */
export function closeTour(): void {
  if (state.tour !== null) setState({ ...state, tour: null });
}

export function setRepoPath(repoPath: string | null): void {
  if (state.repoPath !== repoPath) setState({ ...state, repoPath });
}

/** Scrolls a row into view without changing what is lit (file list of a commit). */
export function scrollToNode(id: NodeId): void {
  if (!state.map?.nodes.has(id)) return;
  revealToken += 1;
  setState({ ...state, ...(state.view === "tree" || state.view === "nested" || state.view === "chart" ? hierarchyReveal([id], state.map) : {}), ...(state.view === "render" ? renderReveal(id, state.map) : {}), reveal: { id, token: revealToken } });
}
