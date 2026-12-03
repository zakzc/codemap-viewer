import { badgesFor, childNodes, hasText, libraryVersion, TOOLS_CARD_PREFIX } from "../canvas/cards.ts";
import { describe } from "../model/describe.ts";
import { libraryCategories } from "../model/libraries.ts";
import { languageColour, languageOfPath } from "../model/palette.ts";
import { needsShard } from "../model/sharding.ts";
import type { CodeNode, LoadedMap, NodeId, NodeKind } from "../model/types.ts";
import { initialOpenCards } from "../store/openCards.ts";

/** Id of the group row that holds the library groups (Include Libraries). */
export const LIBRARIES_ID = "libraries";

export type TreeRowKind = NodeKind | "libraries" | "library-group";

export interface TreeRow {
  /** A node id, `libraries`, or `tools:<category>` for a library group (same prefix as the Tools cards). */
  id: string;
  kind: TreeRowKind;
  name: string;
  /** Indentation level; 0 = the first row shown (the project, or the isolated node). */
  depth: number;
  canExpand: boolean;
  expanded: boolean;
  badges: string[];
  hasNote: boolean;
  /** First sentence of the note or doc. */
  description?: string;
  loc?: number;
  /** A library's version. */
  detail?: string;
  /** 0..1 against the largest sibling with `loc`; none for folders and rows without `loc`. */
  sizeRatio?: number;
  /** Language colour of a file, and of the symbols in it. */
  languageColour?: string;
}

export interface TreeOptions {
  /** Show only this node and what is below it. */
  isolated?: NodeId | null;
  includeLibraries?: boolean;
  /** Nodes to leave out (Public only). */
  hide?: (node: CodeNode) => boolean;
}

/** Folders and files select with everything below them (like a card header); symbols and libraries select alone. */
export function selectionKindOf(kind: TreeRowKind): "row" | "card" {
  if (kind === "project" || kind === "package" || kind === "directory" || kind === "file") return "card";
  return "row";
}

const FOLDER_KINDS: ReadonlySet<NodeKind> = new Set(["project", "package", "directory"]);

/** The icon of a folder row (project, package or directory), open when its contents are listed; null for every other row. */
export function folderIconOf({ kind, expanded }: Pick<TreeRow, "kind" | "expanded">): "folder" | "folder-open" | null {
  if (!(FOLDER_KINDS as ReadonlySet<string>).has(kind)) return null;
  return expanded ? "folder-open" : "folder";
}

/** Same first view as the cards: the project and its packages open. */
export function initialTreeExpanded(map: LoadedMap): Set<NodeId> {
  return initialOpenCards(map);
}

/** `loc` as a share of the largest sibling's; undefined without a size. */
export function sizeRatio(loc: number | undefined, largest: number): number | undefined {
  if (loc === undefined || loc <= 0 || largest <= 0) return undefined;
  return Math.min(1, loc / largest);
}

function largestLoc(children: readonly CodeNode[]): number {
  let largest = 0;
  for (const child of children) {
    if (FOLDER_KINDS.has(child.kind)) continue;
    largest = Math.max(largest, child.metrics?.loc ?? 0);
  }
  return largest;
}

function rootNode(map: LoadedMap, isolated: NodeId | null | undefined): CodeNode | undefined {
  const wanted = isolated === null || isolated === undefined ? undefined : map.nodes.get(isolated);
  if (wanted !== undefined) return wanted;
  for (const node of map.nodes.values()) if (node.kind === "project" && node.parent === null) return node;
  return undefined;
}

function libraryRows(map: LoadedMap, expanded: ReadonlySet<NodeId>): TreeRow[] {
  const byCategory = libraryCategories(map);
  if (byCategory.size === 0) return [];
  const open = expanded.has(LIBRARIES_ID);
  const rows: TreeRow[] = [{ id: LIBRARIES_ID, kind: "libraries", name: "Libraries", depth: 0, canExpand: true, expanded: open, badges: [], hasNote: false }];
  if (!open) return rows;
  for (const category of [...byCategory.keys()].sort()) {
    const id = `${TOOLS_CARD_PREFIX}${category}`;
    const groupOpen = expanded.has(id);
    rows.push({ id, kind: "library-group", name: category, depth: 1, canExpand: true, expanded: groupOpen, badges: [], hasNote: false });
    if (!groupOpen) continue;
    for (const node of byCategory.get(category) ?? []) {
      rows.push({ id: node.id, kind: node.kind, name: node.name, depth: 2, canExpand: false, expanded: false, badges: [], hasNote: hasText(node.note), detail: libraryVersion(node) });
    }
  }
  return rows;
}

/** The visible rows of the file tree, depth first. Libraries come first when included (not while isolated). */
export function buildTreeRows(map: LoadedMap, expanded: ReadonlySet<NodeId>, options: TreeOptions): TreeRow[] {
  const root = rootNode(map, options.isolated);
  if (root === undefined) return [];
  const entrypoints = new Set(map.manifest.project?.entrypoints ?? []);
  const rows: TreeRow[] = [];
  const visited = new Set<NodeId>();

  function visit(node: CodeNode, depth: number, siblingsLargest: number, colour: string | undefined): void {
    if (visited.has(node.id)) return;
    visited.add(node.id);
    const children = childNodes(map, node.id, options.hide);
    const canExpand = children.length > 0 || needsShard(map, node) !== undefined;
    const open = canExpand && expanded.has(node.id);
    const language = node.kind === "file" ? languageOfPath(node.path) : undefined;
    const ownColour = language === undefined ? colour : languageColour(language);
    const inherited = node.kind === "file" || colour !== undefined ? ownColour : undefined;
    rows.push({
      id: node.id,
      kind: node.kind,
      name: node.name,
      depth,
      canExpand,
      expanded: open,
      badges: badgesFor(node, entrypoints),
      hasNote: hasText(node.note),
      description: describe(node),
      loc: node.metrics?.loc,
      sizeRatio: sizeRatio(node.metrics?.loc, FOLDER_KINDS.has(node.kind) ? 0 : siblingsLargest),
      languageColour: inherited,
    });
    if (!open) return;
    const largest = largestLoc(children);
    for (const child of children) visit(child, depth + 1, largest, inherited);
  }

  const libraries = options.includeLibraries === true && (options.isolated === null || options.isolated === undefined) ? libraryRows(map, expanded) : [];
  visit(root, 0, 0, undefined);
  return [...libraries, ...rows];
}

/** The chain from the project down to `id` (itself included). Unknown ids give an empty list. */
export function breadcrumb(map: LoadedMap, id: NodeId): { id: NodeId; name: string }[] {
  const node = map.nodes.get(id);
  if (node === undefined) return [];
  const chain = [node];
  for (const ancestorId of map.indexes.ancestors.get(id) ?? []) {
    const ancestor = map.nodes.get(ancestorId);
    if (ancestor !== undefined) chain.push(ancestor);
  }
  return chain.reverse().map((item) => ({ id: item.id, name: item.name }));
}

export interface Reveal {
  expanded: Set<NodeId>;
  /** `id` is not inside the isolated subtree: the caller must leave the isolation or say so. */
  outsideIsolation: boolean;
}

/** Expands every ancestor of `id` so its row is listed (a library opens the Libraries group and its category). Unknown ids change nothing. */
export function revealInTree(expanded: ReadonlySet<NodeId>, id: NodeId, map: LoadedMap, isolated: NodeId | null): Reveal {
  const next = new Set(expanded);
  const node = map.nodes.get(id);
  if (node === undefined) return { expanded: next, outsideIsolation: false };
  if (node.kind === "external") {
    for (const [category, members] of libraryCategories(map)) {
      if (!members.some((member) => member.id === id)) continue;
      next.add(LIBRARIES_ID);
      next.add(`${TOOLS_CARD_PREFIX}${category}`);
    }
    return { expanded: next, outsideIsolation: isolated !== null };
  }
  const ancestors = map.indexes.ancestors.get(id) ?? [];
  for (const ancestor of ancestors) next.add(ancestor);
  const outsideIsolation = isolated !== null && id !== isolated && !ancestors.includes(isolated);
  return { expanded: next, outsideIsolation };
}

/** `revealInTree` for several ids (a commit's files, a feature's members): all their ancestors expand. */
export function revealManyInTree(expanded: ReadonlySet<NodeId>, ids: readonly NodeId[], map: LoadedMap, isolated: NodeId | null): Reveal {
  let next = new Set(expanded);
  let outside = false;
  for (const id of ids) {
    const found = revealInTree(next, id, map, isolated);
    next = found.expanded;
    outside = outside || found.outsideIsolation;
  }
  return { expanded: next, outsideIsolation: outside };
}
