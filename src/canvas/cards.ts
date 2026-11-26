import type { CodeNode, LoadedMap, NodeId, NodeKind } from "../model/types.ts";

export interface RowModel {
  /** The node id. Also the id of the card this row opens. */
  id: NodeId;
  kind: NodeKind;
  name: string;
  badges: string[];
  hasNote: boolean;
  loc?: number;
  /** Short text shown at the right of the row instead of `loc` (a library's version). */
  detail?: string;
  canExpand: boolean;
  expanded: boolean;
  /** 0 = plain row; n = the row is rendered/imported by a row above it (n levels deep). */
  depth: number;
}

export interface CardModel {
  /** A node id, or `tools:<category>` for a Tools card. */
  id: string;
  title: string;
  kind: NodeKind | "tools";
  rows: RowModel[];
  /** Symbols not emitted for this file: drawn as a muted "+N internal" row. */
  hiddenSymbols: number;
  /** The card holding this card's row; null for roots and Tools cards. */
  parentCardId: string | null;
  hasNote: boolean;
}

export const TOOLS_CARD_PREFIX = "tools:";
const DEFAULT_TOOL_CATEGORY = "other";

function hasText(value: string | undefined): boolean {
  return value !== undefined && value !== "";
}

function childNodes(map: LoadedMap, id: NodeId): CodeNode[] {
  const children: CodeNode[] = [];
  for (const childId of map.indexes.childrenByParent.get(id) ?? []) {
    const child = map.nodes.get(childId);
    if (child && child.kind !== "external") children.push(child);
  }
  return children;
}

const COMPOSITION_KINDS: ReadonlySet<string> = new Set(["renders", "imports"]);
export const MAX_ROW_DEPTH = 3;

/**
 * Orders sibling rows so that a row rendered/imported by another row follows it, indented.
 * An edge ending inside a sibling (a file in a sibling folder) counts for that sibling.
 * Each row has one parent (the sibling using most siblings); cycles and self-use are ignored.
 */
export function composeRows(children: readonly CodeNode[], map: LoadedMap): { node: CodeNode; depth: number }[] {
  const siblings = new Set(children.map((child) => child.id));
  const users = new Map<NodeId, Set<NodeId>>();
  for (const child of children) {
    for (const edge of map.indexes.outgoing.get(child.id) ?? []) {
      if (!COMPOSITION_KINDS.has(edge.kind)) continue;
      const target = [edge.to, ...(map.indexes.ancestors.get(edge.to) ?? [])].find((id) => siblings.has(id));
      if (target === undefined || target === child.id) continue;
      users.set(target, (users.get(target) ?? new Set()).add(child.id));
    }
  }
  const reach = new Map<NodeId, number>();
  for (const [, set] of users) for (const user of set) reach.set(user, (reach.get(user) ?? 0) + 1);

  const parentOf = new Map<NodeId, NodeId>();
  const rootsOf = (id: NodeId): boolean => {
    for (let at: NodeId | undefined = parentOf.get(id); at !== undefined; at = parentOf.get(at)) {
      if (at === id) return false;
    }
    return true;
  };
  for (const child of children) {
    const best = [...(users.get(child.id) ?? [])].sort((a, b) => (reach.get(b) ?? 0) - (reach.get(a) ?? 0))[0];
    if (best === undefined) continue;
    parentOf.set(child.id, best);
    if (!rootsOf(child.id)) parentOf.delete(child.id);
  }

  const ordered: { node: CodeNode; depth: number }[] = [];
  const placed = new Set<NodeId>();
  const place = (node: CodeNode, depth: number): void => {
    if (placed.has(node.id)) return;
    placed.add(node.id);
    ordered.push({ node, depth: Math.min(depth, MAX_ROW_DEPTH) });
    for (const child of children) if (parentOf.get(child.id) === node.id) place(child, depth + 1);
  };
  for (const child of children) if (!parentOf.has(child.id)) place(child, 0);
  for (const child of children) place(child, 0);
  return ordered;
}

function badgesFor(node: CodeNode, entrypoints: ReadonlySet<NodeId>): string[] {
  const badges: string[] = [];
  const tags = node.tags ?? [];
  if (tags.includes("entry") || entrypoints.has(node.id)) badges.push("entry");
  if (tags.includes("hub")) badges.push("hub");
  if (node.meta?.lazy === true) badges.push("lazy");
  if (node.exported === true) badges.push("exported");
  return badges;
}

function rowFor(
  node: CodeNode,
  map: LoadedMap,
  openCards: ReadonlySet<NodeId>,
  entrypoints: ReadonlySet<NodeId>,
  depth: number,
): RowModel {
  const canExpand = childNodes(map, node.id).length > 0;
  return {
    id: node.id,
    kind: node.kind,
    name: node.name,
    badges: badgesFor(node, entrypoints),
    hasNote: hasText(node.note),
    loc: node.metrics?.loc,
    canExpand,
    expanded: canExpand && openCards.has(node.id),
    depth,
  };
}

function toolCategory(node: CodeNode, categoryByNode: ReadonlyMap<NodeId, string>): string {
  const own = node.meta?.category;
  if (typeof own === "string" && own !== "") return own;
  return categoryByNode.get(node.id) ?? DEFAULT_TOOL_CATEGORY;
}

function libraryVersion(node: CodeNode): string | undefined {
  const version = node.meta?.version;
  return typeof version === "string" && version !== "" ? version : undefined;
}

function toolsCards(map: LoadedMap): CardModel[] {
  const categoryByNode = new Map<NodeId, string>();
  for (const tool of map.manifest.tools) {
    for (const id of tool.nodes) categoryByNode.set(id, tool.category);
  }
  const byCategory = new Map<string, CodeNode[]>();
  for (const node of map.nodes.values()) {
    if (node.kind !== "external") continue;
    const category = toolCategory(node, categoryByNode);
    byCategory.set(category, [...(byCategory.get(category) ?? []), node]);
  }
  return [...byCategory.keys()].sort().map((category) => ({
    id: `${TOOLS_CARD_PREFIX}${category}`,
    title: category,
    kind: "tools",
    rows: (byCategory.get(category) ?? []).map((node) => ({
      id: node.id,
      kind: node.kind,
      name: node.name,
      badges: [],
      hasNote: hasText(node.note),
      loc: undefined,
      detail: libraryVersion(node),
      canExpand: false,
      expanded: false,
      depth: 0,
    })),
    hiddenSymbols: 0,
    parentCardId: null,
    hasNote: false,
  }));
}

/**
 * One card per open node, parents before children (row order), then one Tools card
 * per category for `external` nodes.
 */
export function buildCards(map: LoadedMap, openCards: ReadonlySet<NodeId>): CardModel[] {
  const entrypoints = new Set(map.manifest.project?.entrypoints ?? []);
  const cards: CardModel[] = [];
  const visited = new Set<NodeId>();

  function visit(id: NodeId, parentCardId: string | null): void {
    const node = map.nodes.get(id);
    if (!node || visited.has(id)) return;
    visited.add(id);
    const children = childNodes(map, id);
    cards.push({
      id,
      title: node.name,
      kind: node.kind,
      rows: composeRows(children, map).map(({ node: child, depth }) => rowFor(child, map, openCards, entrypoints, depth)),
      hiddenSymbols: node.metrics?.hiddenSymbols ?? 0,
      parentCardId,
      hasNote: hasText(node.note),
    });
    for (const child of children) {
      if (openCards.has(child.id)) visit(child.id, id);
    }
  }

  for (const id of openCards) {
    const parent = map.nodes.get(id)?.parent ?? null;
    if (parent === null || !openCards.has(parent)) visit(id, null);
  }
  return [...cards, ...toolsCards(map)];
}
