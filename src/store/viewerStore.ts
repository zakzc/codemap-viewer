import { useSyncExternalStore } from "react";
import { DEFAULT_KIND_FILTER } from "../model/types.ts";
import type { EdgeKind, LoadedMap, NodeId } from "../model/types.ts";
import { sameSel, togglePinned } from "../highlight/selection.ts";
import type { Sel, Selection } from "../highlight/selection.ts";
import type { HighlightMode } from "../highlight/traverse.ts";
import { lensResult } from "../highlight/lens.ts";
import type { Lens } from "../highlight/lens.ts";
import { closeCard, initialOpenCards, openCard, revealNode } from "./openCards.ts";

export interface ViewerState {
  map: LoadedMap | null;
  openCards: ReadonlySet<NodeId>;
  /** Card shown with only what comes after it (to its right); null = whole map. */
  focusedCard: NodeId | null;
  /** Library cards (external dependencies) on the left of the code. */
  includeLibraries: boolean;
  /** Hover previews, click pins. */
  selection: Selection;
  mode: HighlightMode;
  /** Commit picked in search: its changed files stay lit, the rest dims. */
  activeCommit: string | null;
  /** Feature, tool category or load path being shown: its items stay lit, the rest dims. */
  lens: Lens | null;
  /** Where the analysed repo is on this machine, for source preview and open in editor. */
  repoPath: string | null;
  /** Set when a search result is picked: the canvas scrolls that row into view. */
  reveal: { id: NodeId; token: number } | null;
  /** Edge kinds drawn as relationship lines. */
  kindFilter: ReadonlySet<EdgeKind>;
  error: string | null;
}

let state: ViewerState = { map: null, openCards: new Set(), focusedCard: null, includeLibraries: false, selection: { hovered: null, pinned: null }, mode: "path", activeCommit: null, lens: null, repoPath: null, reveal: null, kindFilter: DEFAULT_KIND_FILTER, error: null };
const listeners = new Set<() => void>();

function setState(next: ViewerState): void {
  state = next;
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
  setState({ ...state, map, openCards: initialOpenCards(map), focusedCard: null, selection: { hovered: null, pinned: null }, activeCommit: null, lens: null, repoPath: null, reveal: null, error: null });
}

export function showError(error: string): void {
  setState({ ...state, error });
}

/** `+` / `−` on a row: opens or closes that node's card. */
export function toggleCard(id: NodeId): void {
  const { map, openCards } = state;
  if (!map) return;
  const next = openCards.has(id) ? closeCard(openCards, id, map.indexes) : openCard(openCards, id, map);
  const focusedCard = state.focusedCard !== null && next.has(state.focusedCard) ? state.focusedCard : null;
  setState({ ...state, openCards: next, focusedCard });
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
    focusedCard: id,
    activeCommit: null,
    lens: null,
    selection: { hovered: null, pinned: { id, kind: "card" } },
  });
}

/** Click outside any card: back to the whole map. */
export function clearFocus(): void {
  if (state.focusedCard !== null) setState({ ...state, focusedCard: null });
}

export function toggleLibraries(): void {
  setState({ ...state, includeLibraries: !state.includeLibraries });
}

/** Pointer or keyboard focus entering/leaving a row or card header. */
export function setHovered(hovered: Sel | null): void {
  if (sameSel(state.selection.hovered, hovered)) return;
  setState({ ...state, selection: { ...state.selection, hovered } });
}

/** Click or Enter/Space: pins the item, or unpins it if already pinned. */
export function togglePin(sel: Sel): void {
  setState({ ...state, selection: { ...state.selection, pinned: togglePinned(state.selection.pinned, sel) } });
}

/** Click on empty canvas: back to the whole map with nothing pinned. */
export function clearAll(): void {
  setState({ ...state, selection: { ...state.selection, pinned: null }, focusedCard: null, activeCommit: null, lens: null });
}

/** Esc: closes the commit view, then the lens, else leaves the focus view (and its pin), else clears the pin. */
export function escape(): void {
  if (state.activeCommit !== null) setState({ ...state, activeCommit: null });
  else if (state.lens !== null) setState({ ...state, lens: null });
  else if (state.focusedCard !== null) clearAll();
  else if (state.selection.pinned !== null) setState({ ...state, selection: { ...state.selection, pinned: null } });
}

export function setMode(mode: HighlightMode): void {
  if (state.mode !== mode) setState({ ...state, mode });
}

let revealToken = 0;

/** Search result or list item: opens the cards on the node's path, pins its row and scrolls to it. */
export function revealAndPin(id: NodeId): void {
  const { map } = state;
  if (!map || !map.nodes.has(id)) return;
  revealToken += 1;
  setState({
    ...state,
    openCards: revealNode(state.openCards, id, map),
    includeLibraries: state.includeLibraries || map.nodes.get(id)?.kind === "external",
    focusedCard: null,
    activeCommit: null,
    lens: null,
    selection: { hovered: null, pinned: { id, kind: "row" } },
    reveal: { id, token: revealToken },
  });
}

/** Commit picked: opens the cards for every changed file that is in the map and lights those files. */
export function showCommit(hash: string): void {
  const { map } = state;
  const commit = map?.manifest.history.find((item) => item.hash === hash);
  if (!map || !commit) return;
  let openCards = state.openCards;
  for (const file of commit.files) openCards = revealNode(openCards, file, map);
  setState({
    ...state,
    openCards,
    focusedCard: null,
    activeCommit: hash,
    lens: null,
    selection: { hovered: null, pinned: null },
  });
}

export function closeCommit(): void {
  if (state.activeCommit !== null) setState({ ...state, activeCommit: null });
}

/** Lights a feature, a tool category or a load path: opens the cards that show its items and dims the rest. */
export function showLens(lens: Lens): void {
  const { map } = state;
  const result = map ? lensResult(map, lens) : null;
  if (!map || result === null) return;
  let openCards = state.openCards;
  for (const item of result.items) openCards = revealNode(openCards, item.id, map);
  setState({
    ...state,
    openCards,
    includeLibraries: state.includeLibraries || lens.type === "tool",
    focusedCard: null,
    activeCommit: null,
    lens,
    selection: { hovered: null, pinned: null },
  });
}

export function closeLens(): void {
  if (state.lens !== null) setState({ ...state, lens: null });
}

export function setRepoPath(repoPath: string | null): void {
  if (state.repoPath !== repoPath) setState({ ...state, repoPath });
}

/** Scrolls a row into view without changing what is lit (file list of a commit). */
export function scrollToNode(id: NodeId): void {
  if (!state.map?.nodes.has(id)) return;
  revealToken += 1;
  setState({ ...state, reveal: { id, token: revealToken } });
}
