import type { TreeRow } from "./treeRows.ts";

/** Pixels per level, left padding, and where a column's vertical line sits inside it. */
export const INDENT = 22;
export const BASE_PAD = 8;
export const LINE_X = 9;

export interface Guide {
  /** Column 1..depth-1: a vertical line passes through when that ancestor has a later sibling. */
  verticals: boolean[];
  /** The mark at the row's own column: ├── (`tee`) or └── (`elbow`, last child); none for a root. */
  branch: "tee" | "elbow" | null;
}

/** Which rows are the last child of their parent, from a reverse scan: a row is last when no later row of the same depth comes before a shallower one. */
function lastChildren(rows: readonly TreeRow[]): boolean[] {
  const last: boolean[] = new Array<boolean>(rows.length).fill(false);
  const later: boolean[] = [];
  for (let index = rows.length - 1; index >= 0; index -= 1) {
    const depth = rows[index]?.depth ?? 0;
    last[index] = later[depth] !== true;
    later[depth] = true;
    later.length = depth + 1;
  }
  return last;
}

/** The connector lines of a `tree`-style listing, one `Guide` per row (same order as `rows`). */
export function treeGuides(rows: readonly TreeRow[]): Guide[] {
  const last = lastChildren(rows);
  const lastAt: boolean[] = [];
  return rows.map((row, index) => {
    const isLast = last[index] ?? true;
    const verticals: boolean[] = [];
    for (let column = 1; column < row.depth; column += 1) verticals.push(lastAt[column] === false);
    lastAt[row.depth] = isLast;
    lastAt.length = row.depth + 1;
    if (row.depth === 0) return { verticals, branch: null };
    return { verticals, branch: isLast ? "elbow" : "tee" };
  });
}
