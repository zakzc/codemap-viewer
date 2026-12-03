import { linkEdges } from "../model/sharding.ts";
import type { EdgeKind, LoadedMap, NodeId } from "../model/types.ts";

export const SIDE_CAP = 12;
export const BOX_W = 220;
export const BOX_H = 44;
const GAP_Y = 10;
const GAP_X = 130;
const MARGIN = 20;

export interface Neighbour {
  id: NodeId;
  /** Sum of the counts of the edges between it and the centre. */
  count: number;
  kinds: EdgeKind[];
}

export interface Neighbourhood {
  center: NodeId;
  sources: Neighbour[];
  targets: Neighbour[];
  moreSources: number;
  moreTargets: number;
}

type Found = Map<NodeId, { count: number; kinds: Set<EdgeKind> }>;

function add(found: Found, id: NodeId, kind: EdgeKind, count: number): void {
  const entry = found.get(id) ?? { count: 0, kinds: new Set<EdgeKind>() };
  entry.count += count;
  entry.kinds.add(kind);
  found.set(id, entry);
}

function ranked(map: LoadedMap, found: Found): { shown: Neighbour[]; more: number } {
  const name = (id: NodeId) => map.nodes.get(id)?.name ?? id;
  const all = [...found]
    .map(([id, { count, kinds }]) => ({ id, count, kinds: [...kinds].sort() }))
    .sort((a, b) => b.count - a.count || name(a.id).localeCompare(name(b.id)) || a.id.localeCompare(b.id));
  return { shown: all.slice(0, SIDE_CAP), more: Math.max(0, all.length - SIDE_CAP) };
}

/** What connects directly to an item, or to anything inside it, from outside. Undefined for an id that is not in the map. */
export function buildNeighbourhood(map: LoadedMap, id: NodeId, kinds: ReadonlySet<EdgeKind>, includeLibraries: boolean): Neighbourhood | undefined {
  if (!map.nodes.has(id)) return undefined;
  const inside = new Set<NodeId>([id]);
  for (const current of inside) for (const child of map.indexes.childrenByParent.get(current) ?? []) inside.add(child);
  const sources: Found = new Map();
  const targets: Found = new Map();
  for (const edge of linkEdges(map)) {
    if (!kinds.has(edge.kind)) continue;
    const out = inside.has(edge.from);
    if (out === inside.has(edge.to)) continue;
    const other = out ? edge.to : edge.from;
    const node = map.nodes.get(other);
    if (node === undefined || (!includeLibraries && node.kind === "external")) continue;
    add(out ? targets : sources, other, edge.kind, edge.count ?? 1);
  }
  const before = ranked(map, sources);
  const after = ranked(map, targets);
  return { center: id, sources: before.shown, targets: after.shown, moreSources: before.more, moreTargets: after.more };
}

export type NeighbourSide = "source" | "center" | "target";

export interface NeighbourBox {
  id: NodeId;
  side: NeighbourSide;
  x: number;
  y: number;
  width: number;
  /** Absent on the centre. */
  count?: number;
  kinds: EdgeKind[];
}

export interface NeighbourLink {
  /** The neighbour's side: it says the colour. */
  side: "source" | "target";
  id: NodeId;
  count: number;
  d: string;
}

export interface NeighbourLayout {
  width: number;
  height: number;
  boxes: NeighbourBox[];
  links: NeighbourLink[];
  more: { side: "source" | "target"; count: number; x: number; y: number }[];
}

const slotY = (index: number) => MARGIN + index * (BOX_H + GAP_Y);
const columnX = (column: number) => MARGIN + column * (BOX_W + GAP_X);

/** Three columns: sources, the centre (level with the middle of the taller side), targets. */
export function layoutNeighbourhood(found: Neighbourhood): NeighbourLayout {
  const slots = (list: readonly Neighbour[], more: number) => list.length + (more > 0 ? 1 : 0);
  const rows = Math.max(1, slots(found.sources, found.moreSources), slots(found.targets, found.moreTargets));
  const height = slotY(rows) - GAP_Y + MARGIN;
  const center: NeighbourBox = { id: found.center, side: "center", x: columnX(1), y: (height - BOX_H) / 2, width: BOX_W, kinds: [] };
  const layout: NeighbourLayout = { width: columnX(2) + BOX_W + MARGIN, height, boxes: [center], links: [], more: [] };
  const column = (side: "source" | "target", list: readonly Neighbour[], more: number) => {
    const x = columnX(side === "source" ? 0 : 2);
    list.forEach((neighbour, index) => {
      const y = slotY(index);
      layout.boxes.push({ ...neighbour, side, x, y, width: BOX_W });
      const middle = center.y + BOX_H / 2;
      const [x1, y1, x2, y2] = side === "source"
        ? [x + BOX_W, y + BOX_H / 2, center.x, middle]
        : [center.x + BOX_W, middle, x, y + BOX_H / 2];
      const bend = (x1 + x2) / 2;
      layout.links.push({ side, id: neighbour.id, count: neighbour.count, d: `M${x1} ${y1} C${bend} ${y1} ${bend} ${y2} ${x2} ${y2}` });
    });
    if (more > 0) layout.more.push({ side, count: more, x: x + BOX_W / 2, y: slotY(list.length) + BOX_H / 2 });
  };
  column("source", found.sources, found.moreSources);
  column("target", found.targets, found.moreTargets);
  return layout;
}
