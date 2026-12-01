import { childNodes } from "../canvas/cards.ts";
import type { LoadedMap, NodeId } from "../model/types.ts";
import type { TreeRow } from "../tree/treeRows.ts";

/** Levels of shade before the fill stops getting darker. */
export const MAX_SHADE = 6;

export interface NestedBox {
  row: TreeRow;
  /** Shade step: one per level of nesting, capped. */
  level: number;
  children: NestedBox[];
}

export function shadeLevel(depth: number): number {
  return Math.max(0, Math.min(MAX_SHADE, depth));
}

/** Turns the depth-first rows of the file tree into boxes inside boxes. A row attaches to the nearest earlier row that is shallower. Iterative: deep trees do not overflow the stack. */
export function buildNestedBoxes(rows: readonly TreeRow[]): NestedBox[] {
  const roots: NestedBox[] = [];
  const stack: NestedBox[] = [];
  for (const row of rows) {
    while (stack.length > 0 && (stack[stack.length - 1]?.row.depth ?? 0) >= row.depth) stack.pop();
    const box: NestedBox = { row, level: shadeLevel(row.depth), children: [] };
    const parent = stack[stack.length - 1];
    if (parent === undefined) roots.push(box);
    else parent.children.push(box);
    stack.push(box);
  }
  return roots;
}

const CONTAINER_KINDS: ReadonlySet<string> = new Set(["project", "package", "directory"]);

/** First nested view: every folder (project, package, directory) with something in it is open, files stay closed, so the nesting shows at once. */
export function initialNestedExpanded(map: LoadedMap): Set<NodeId> {
  const open = new Set<NodeId>();
  for (const node of map.nodes.values()) {
    if (CONTAINER_KINDS.has(node.kind) && childNodes(map, node.id).length > 0) open.add(node.id);
  }
  return open;
}

const ISOLATABLE_KINDS: ReadonlySet<string> = new Set(["project", "package", "directory", "file"]);

/** What a click on a box does: pin it (unless it is already pinned) and show only it (unless it already is, or it is a symbol chip). */
export function clickAction(pinnedId: NodeId | null, isolatedId: NodeId | null, id: NodeId, kind: string): { pin: boolean; isolate: boolean } {
  return { pin: pinnedId !== id, isolate: ISOLATABLE_KINDS.has(kind) && isolatedId !== id };
}
