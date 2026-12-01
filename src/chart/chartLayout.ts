import type { NestedBox } from "../nested/nestedBoxes.ts";
import type { TreeRow } from "../tree/treeRows.ts";

export const NODE_W = 172;
export const NODE_H = 62;
export const GAP_X = 24;
export const GAP_Y = 64;
export const MARGIN_L = 150;
export const MARGIN_T = 40;
const MARGIN_R = 40;
const MARGIN_B = 40;

export interface ChartNode {
  id: string;
  row: TreeRow;
  depth: number;
  x: number;
  y: number;
}

export interface ChartLink {
  from: string;
  to: string;
  /** Horizontal and vertical segments only. */
  d: string;
}

export interface ChartTier {
  depth: number;
  y: number;
  label: string;
}

export interface ChartLayout {
  nodes: ChartNode[];
  links: ChartLink[];
  tiers: ChartTier[];
  width: number;
  height: number;
}

interface Placed {
  box: NestedBox;
  depth: number;
  parent: number;
  children: number[];
  cx: number;
}

/** A top-down tree: every tier on one row, leaves side by side, each parent centred over its children, orthogonal connectors. Iterative, so a deep chain cannot overflow the stack. */
export function layoutChart(roots: readonly NestedBox[]): ChartLayout {
  const list: Placed[] = [];
  const stack: { box: NestedBox; depth: number; parent: number }[] = [];
  for (let i = roots.length - 1; i >= 0; i -= 1) {
    const box = roots[i];
    if (box !== undefined) stack.push({ box, depth: 0, parent: -1 });
  }
  for (let item = stack.pop(); item !== undefined; item = stack.pop()) {
    const index = list.length;
    list.push({ box: item.box, depth: item.depth, parent: item.parent, children: [], cx: 0 });
    if (item.parent >= 0) list[item.parent]?.children.push(index);
    for (let i = item.box.children.length - 1; i >= 0; i -= 1) {
      const child = item.box.children[i];
      if (child !== undefined) stack.push({ box: child, depth: item.depth + 1, parent: index });
    }
  }

  let slot = 0;
  for (const placed of list) {
    if (placed.children.length > 0) continue;
    placed.cx = MARGIN_L + slot * (NODE_W + GAP_X) + NODE_W / 2;
    slot += 1;
  }
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const placed = list[i];
    if (placed === undefined || placed.children.length === 0) continue;
    const first = list[placed.children[0] ?? 0];
    const last = list[placed.children[placed.children.length - 1] ?? 0];
    placed.cx = ((first?.cx ?? 0) + (last?.cx ?? 0)) / 2;
  }

  const rowY = (depth: number) => MARGIN_T + depth * (NODE_H + GAP_Y);
  const nodes: ChartNode[] = list.map((placed) => ({ id: placed.box.row.id, row: placed.box.row, depth: placed.depth, x: placed.cx - NODE_W / 2, y: rowY(placed.depth) }));
  const links: ChartLink[] = [];
  list.forEach((placed, index) => {
    const from = nodes[index];
    if (from === undefined) return;
    const midY = from.y + NODE_H + GAP_Y / 2;
    for (const childIndex of placed.children) {
      const child = nodes[childIndex];
      const childPlaced = list[childIndex];
      if (child === undefined || childPlaced === undefined) continue;
      const d = childPlaced.cx === placed.cx
        ? `M${placed.cx} ${from.y + NODE_H} V${child.y}`
        : `M${placed.cx} ${from.y + NODE_H} V${midY} H${childPlaced.cx} V${child.y}`;
      links.push({ from: from.id, to: child.id, d });
    }
  });

  const tiers: ChartTier[] = [];
  const seen = new Set<number>();
  for (const node of nodes) {
    if (seen.has(node.depth)) continue;
    seen.add(node.depth);
    tiers.push({ depth: node.depth, y: node.y, label: `TIER ${node.depth} · ${node.row.kind.replace("-", " ").toUpperCase()}` });
  }
  const deepest = nodes.reduce((max, node) => Math.max(max, node.depth), 0);
  const right = nodes.reduce((max, node) => Math.max(max, node.x + NODE_W), MARGIN_L);
  return { nodes, links, tiers, width: right + MARGIN_R, height: nodes.length === 0 ? 0 : rowY(deepest) + NODE_H + MARGIN_B };
}
