import { childNodes } from "../canvas/cards.ts";
import { lineKey } from "../model/resolve.ts";
import type { VisibleLine } from "../model/resolve.ts";
import { linkEdges } from "../model/sharding.ts";
import type { CodeEdge, CodeNode, EdgeKind, LoadedMap, NodeId, NodeKind } from "../model/types.ts";
import { treeEdges } from "../tree/libraryLinks.ts";
import { cycleMembers } from "./scc.ts";

/** How coarse the axis is: one item per package, per directory (files outside any directory stay as items) or per file. */
export type DepLevel = "package" | "directory" | "file";

export const DEP_LEVELS: readonly { id: DepLevel; label: string }[] = [
  { id: "package", label: "Package" },
  { id: "directory", label: "Directory" },
  { id: "file", label: "File" },
];

export const DEFAULT_DEP_LEVEL: DepLevel = "file";

export interface ArcItem {
  id: NodeId;
  name: string;
  kind: NodeKind;
  /** Lines coming in / going out: hubs have a large fan-in. */
  fanIn: number;
  fanOut: number;
  inCycle: boolean;
}

const RANK: Partial<Record<NodeKind, number>> = { project: 0, package: 1, directory: 2, file: 3 };
const LEVEL_RANK: Record<DepLevel, number> = { package: 1, directory: 2, file: 3 };
const CYCLE_KINDS: ReadonlySet<EdgeKind> = new Set<EdgeKind>(["imports", "renders"]);

/**
 * Package level: a package. File level: a file. Directory level: a directory with files of its own (nested ones are items too).
 * A node finer than the level with no item above it (a directory next to the packages, a file next to the directories) is an item as well.
 */
function isItem(map: LoadedMap, node: CodeNode, rank: number, level: DepLevel, children: readonly CodeNode[]): boolean {
  if (level === "package") return rank >= LEVEL_RANK.package;
  if (level === "file") return rank >= LEVEL_RANK.file;
  if (node.kind === "directory") return children.some((child) => child.kind === "file");
  if (node.kind !== "file") return false;
  const parent = node.parent === null ? undefined : map.nodes.get(node.parent);
  return parent?.kind !== "directory";
}

/** The items of the axis in tree order: libraries first (when included), then every node of the level; a finer node with no ancestor at that level (a file next to the directories) is an item too. Assets and symbols are not items. */
export function arcNodeIds(map: LoadedMap, level: DepLevel, includeLibraries: boolean): NodeId[] {
  const ids: NodeId[] = [];
  if (includeLibraries) for (const node of map.nodes.values()) if (node.kind === "external") ids.push(node.id);
  let root: NodeId | undefined;
  for (const node of map.nodes.values()) {
    if (node.kind === "project" && node.parent === null) {
      root = node.id;
      break;
    }
  }
  if (root === undefined) return ids;
  const stack: NodeId[] = [root];
  for (let id = stack.pop(); id !== undefined; id = stack.pop()) {
    const node = map.nodes.get(id);
    const rank = node === undefined ? undefined : RANK[node.kind];
    if (node === undefined || rank === undefined) continue;
    const children = childNodes(map, id);
    const own = isItem(map, node, rank, level, children);
    if (own) ids.push(id);
    if (own && !(level === "directory" && node.kind === "directory")) continue;
    for (let index = children.length - 1; index >= 0; index -= 1) stack.push((children[index] as { id: NodeId }).id);
  }
  return ids;
}

/** Edges for the arcs: library ends stay only when the library is on the axis. */
export function arcEdges(map: LoadedMap, ids: ReadonlySet<NodeId>): CodeEdge[] {
  return treeEdges(map, linkEdges(map), ids);
}

/** Items in a cycle with another item, over the visible `imports` and `renders` lines. */
export function cycleIds(lines: readonly VisibleLine[]): Set<NodeId> {
  const used = lines.filter((line) => CYCLE_KINDS.has(line.kind));
  const ids = new Set<NodeId>();
  for (const line of used) {
    ids.add(line.from);
    ids.add(line.to);
  }
  return cycleMembers([...ids], used);
}

export function arcItems(map: LoadedMap, ids: readonly NodeId[], lines: readonly VisibleLine[]): ArcItem[] {
  const fanIn = new Map<NodeId, number>();
  const fanOut = new Map<NodeId, number>();
  for (const line of lines) {
    fanOut.set(line.from, (fanOut.get(line.from) ?? 0) + 1);
    fanIn.set(line.to, (fanIn.get(line.to) ?? 0) + 1);
  }
  const cycles = cycleIds(lines);
  const items: ArcItem[] = [];
  for (const id of ids) {
    const node = map.nodes.get(id);
    if (node === undefined) continue;
    items.push({ id, name: node.name, kind: node.kind, fanIn: fanIn.get(id) ?? 0, fanOut: fanOut.get(id) ?? 0, inCycle: cycles.has(id) });
  }
  return items;
}

export const SPACING = 30;
const PAD_X = 48;
const PAD_TOP = 24;
const LABEL_SPACE = 170;
const MAX_ARC = 320;
const MAX_THICKNESS = 6;

export interface ArcShape {
  key: string;
  from: NodeId;
  to: NodeId;
  kind: EdgeKind;
  count: number;
  d: string;
  thickness: number;
  inCycle: boolean;
}

export interface ArcLayout {
  positions: Map<NodeId, { x: number; r: number }>;
  arcs: ArcShape[];
  /** y of the axis; the arcs rise above it. */
  axisY: number;
  width: number;
  height: number;
}

function radiusOf(item: ArcItem): number {
  return Math.min(14, 4 + Math.sqrt(item.fanIn) * 1.6);
}

function thicknessOf(count: number): number {
  return 1 + Math.min(MAX_THICKNESS - 1, Math.log2(Math.max(1, count)));
}

/** Items on one axis (size = fan-in), one arc per line above it (thickness = count, height grows with the distance, capped). Lines to items that are not on the axis are skipped. */
export function arcLayout(items: readonly ArcItem[], lines: readonly VisibleLine[], cycles: ReadonlySet<NodeId>): ArcLayout {
  const positions = new Map<NodeId, { x: number; r: number }>();
  items.forEach((item, index) => positions.set(item.id, { x: PAD_X + index * SPACING, r: radiusOf(item) }));
  const drawn = lines.filter((line) => line.from !== line.to && positions.has(line.from) && positions.has(line.to));
  let tallest = 0;
  for (const line of drawn) {
    const dx = Math.abs((positions.get(line.from)?.x ?? 0) - (positions.get(line.to)?.x ?? 0));
    tallest = Math.max(tallest, Math.min(MAX_ARC, dx * 0.5));
  }
  const axisY = PAD_TOP + tallest;
  const arcs: ArcShape[] = drawn.map((line) => {
    const from = positions.get(line.from) as { x: number; r: number };
    const to = positions.get(line.to) as { x: number; r: number };
    const rise = Math.min(MAX_ARC, Math.abs(to.x - from.x) * 0.5);
    const midX = (from.x + to.x) / 2;
    return {
      key: lineKey(line),
      from: line.from,
      to: line.to,
      kind: line.kind,
      count: line.count,
      d: `M${from.x} ${axisY - from.r} Q${midX} ${axisY - from.r - 2 * rise} ${to.x} ${axisY - to.r}`,
      thickness: thicknessOf(line.count),
      inCycle: cycles.has(line.from) && cycles.has(line.to),
    };
  });
  const width = items.length === 0 ? 0 : PAD_X * 2 + (items.length - 1) * SPACING;
  return { positions, arcs, axisY, width, height: axisY + LABEL_SPACE };
}
