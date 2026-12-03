import type { Commit, LoadedMap, NodeId, NodeKind } from "../model/types.ts";
import { squarify } from "./squarify.ts";
import type { Rect } from "./squarify.ts";

export const HEADER = 16;

/** What the colour of a cell shows. */
export type TreemapColour = "language" | "changes" | "hotspots";
const PAD = 2;
const MIN_INNER = 12;
const NO_SIZE_WEIGHT = 1;
const FOLDERS: ReadonlySet<NodeKind> = new Set(["project", "package", "directory"]);
const CELL_KINDS: ReadonlySet<NodeKind> = new Set(["project", "package", "directory", "file"]);

export interface TreemapCell {
  id: NodeId;
  name: string;
  kind: NodeKind;
  path?: string;
  /** Lines of code; folders add up their files; undefined when no file below has a size. */
  loc?: number;
  /** What the area is made of: `loc`, or a minimum for files without one. */
  weight: number;
  children: TreemapCell[];
}

export interface PlacedCell extends Rect {
  id: NodeId;
  name: string;
  kind: NodeKind;
  path?: string;
  loc?: number;
  depth: number;
  /** A folder whose children are drawn inside it (under a header). */
  subdivided: boolean;
}

function cellOf(map: LoadedMap, id: NodeId): TreemapCell | undefined {
  const node = map.nodes.get(id);
  if (node === undefined || !CELL_KINDS.has(node.kind)) return undefined;
  if (!FOLDERS.has(node.kind)) {
    const loc = node.metrics?.loc;
    const sized = loc !== undefined && loc > 0;
    return { id, name: node.name, kind: node.kind, path: node.path, loc: sized ? loc : undefined, weight: sized ? loc : NO_SIZE_WEIGHT, children: [] };
  }
  const children = (map.indexes.childrenByParent.get(id) ?? []).map((child) => cellOf(map, child)).filter((cell): cell is TreemapCell => cell !== undefined);
  if (children.length === 0) return undefined;
  const sized = children.filter((child) => child.loc !== undefined);
  const loc = sized.length === 0 ? undefined : sized.reduce((sum, child) => sum + (child.loc ?? 0), 0);
  return { id, name: node.name, kind: node.kind, loc, weight: children.reduce((sum, child) => sum + child.weight, 0), children };
}

/** The folder tree to draw, from `rootId` (null = the project). Undefined for a missing id, a file or an empty folder. */
export function buildTreemap(map: LoadedMap, rootId: NodeId | null): TreemapCell | undefined {
  const id = rootId ?? [...map.nodes.values()].find((node) => node.kind === "project")?.id;
  const node = id === undefined ? undefined : map.nodes.get(id);
  if (node === undefined || !FOLDERS.has(node.kind)) return undefined;
  return cellOf(map, node.id);
}

/** Commits that touched each file (`history` is truncated by the generator, so these are lower bounds). */
export function commitCounts(history: readonly Commit[]): Map<NodeId, number> {
  const counts = new Map<NodeId, number>();
  for (const commit of history) {
    for (const file of new Set(commit.files)) counts.set(file, (counts.get(file) ?? 0) + 1);
  }
  return counts;
}

function place(cell: TreemapCell, rect: Rect, depth: number, maxDepth: number, out: PlacedCell[]): void {
  const inner: Rect = { x: rect.x + PAD, y: rect.y + HEADER, w: rect.w - 2 * PAD, h: rect.h - HEADER - PAD };
  const subdivided = cell.children.length > 0 && depth < maxDepth && inner.w >= MIN_INNER && inner.h >= MIN_INNER;
  out.push({ ...rect, id: cell.id, name: cell.name, kind: cell.kind, path: cell.path, loc: cell.loc, depth, subdivided });
  if (!subdivided) return;
  const rects = squarify(cell.children.map((child) => child.weight), inner);
  cell.children.forEach((child, i) => {
    const r = rects[i];
    if (r !== undefined && r.w > 0 && r.h > 0) place(child, r, depth + 1, maxDepth, out);
  });
}

/** Flat list of placed cells, parents before children. `root` fills `box` and is not drawn itself; its children are depth 1. */
export function layoutTreemap(root: TreemapCell, box: Rect, maxDepth: number): PlacedCell[] {
  const out: PlacedCell[] = [];
  const rects = squarify(root.children.map((child) => child.weight), box);
  root.children.forEach((child, i) => {
    const r = rects[i];
    if (r !== undefined && r.w > 0 && r.h > 0) place(child, r, 1, maxDepth, out);
  });
  return out;
}
