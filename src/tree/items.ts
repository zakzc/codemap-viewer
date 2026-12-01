import type { NodeId } from "../model/types.ts";
import type { RelationRow, Relations } from "./relations.ts";
import type { TreeRow } from "./treeRows.ts";

export const ROW_HEIGHT = 28;
export const RELATION_LIMIT = 8;

/** Everything the tree list draws, one fixed-height line each (so index × ROW_HEIGHT is the position). */
export type TreeItem =
  | { type: "row"; key: string; row: TreeRow }
  | { type: "relation-title"; key: string; text: string }
  | { type: "relation"; key: string; relation: RelationRow; direction: "before" | "after" }
  | { type: "relation-more"; key: string; text: string };

function group(items: TreeItem[], owner: NodeId, direction: "before" | "after", title: string, rows: readonly RelationRow[], more: number): void {
  if (rows.length === 0) return;
  items.push({ type: "relation-title", key: `${owner}\u0000${direction}`, text: title });
  rows.forEach((relation, index) => items.push({ type: "relation", key: `${owner}\u0000${direction}\u0000${index}`, relation, direction }));
  if (more > 0) items.push({ type: "relation-more", key: `${owner}\u0000${direction}\u0000more`, text: `+${more} more` });
}

/** The rows, with the pinned row's relations right under it. */
export function treeItems(rows: readonly TreeRow[], relations: { id: NodeId; value: Relations } | null): TreeItem[] {
  const items: TreeItem[] = [];
  for (const row of rows) {
    items.push({ type: "row", key: row.id, row });
    if (relations === null || relations.id !== row.id) continue;
    group(items, row.id, "before", "Imported / used by", relations.value.before, relations.value.moreBefore);
    group(items, row.id, "after", "Imports / uses", relations.value.after, relations.value.moreAfter);
  }
  return items;
}

/** The slice of a list of `count` fixed-height lines that is on screen, with `overscan` extra lines each side. */
export function visibleRange(count: number, scrollTop: number, viewHeight: number, rowHeight: number, overscan: number): { start: number; end: number } {
  const top = Math.max(0, scrollTop);
  const start = Math.min(count, Math.max(0, Math.floor(top / rowHeight) - overscan));
  const end = Math.min(count, Math.ceil((top + Math.max(0, viewHeight)) / rowHeight) + overscan);
  return { start, end: Math.max(start, end) };
}
