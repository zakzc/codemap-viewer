import type { TreeRow } from "./treeRows.ts";

export type KeyAction = { type: "move"; id: string } | { type: "toggle"; id: string };

/** What an arrow key does on the row at `at` of the flat row list (shared by the File tree and Nested views). Null = nothing. */
export function keyAction(key: string, rows: readonly TreeRow[], at: number): KeyAction | null {
  const row = rows[at];
  if (row === undefined) return null;
  const move = (index: number): KeyAction | null => {
    const next = rows[Math.max(0, Math.min(rows.length - 1, index))];
    return next === undefined ? null : { type: "move", id: next.id };
  };
  if (key === "ArrowDown") return move(at + 1);
  if (key === "ArrowUp") return move(at - 1);
  if (key === "Home") return move(0);
  if (key === "End") return move(rows.length - 1);
  if (key === "ArrowRight") {
    if (row.canExpand && !row.expanded) return { type: "toggle", id: row.id };
    return row.expanded ? move(at + 1) : null;
  }
  if (key === "ArrowLeft") {
    if (row.expanded) return { type: "toggle", id: row.id };
    for (let index = at - 1; index >= 0; index -= 1) {
      const candidate = rows[index];
      if (candidate !== undefined && candidate.depth < row.depth) return { type: "move", id: candidate.id };
    }
  }
  return null;
}
