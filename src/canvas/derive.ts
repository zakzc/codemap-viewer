import { lensResult } from "../highlight/lens.ts";
import type { Lens } from "../highlight/lens.ts";
import { commitFiles } from "../model/history.ts";
import { nearestVisible } from "../model/resolve.ts";
import type { VisibleLine } from "../model/resolve.ts";
import type { Commit, LoadedMap, NodeId } from "../model/types.ts";
import type { CardModel } from "./cards.ts";
import type { Degree } from "./interaction.ts";

/** Visible lines in and out of each row, for the screen-reader label. */
export function degreesOf(lines: readonly VisibleLine[]): Map<NodeId, Degree> {
  const found = new Map<NodeId, Degree>();
  const bump = (id: NodeId, key: keyof Degree) => {
    const degree = found.get(id) ?? { out: 0, in: 0 };
    degree[key] += 1;
    found.set(id, degree);
  };
  for (const line of lines) {
    bump(line.from, "out");
    bump(line.to, "in");
  }
  return found;
}

/** Rows that can be opened but are closed: a highlighted line landing on one shows `N linked`. */
export function collapsedRows(cards: readonly CardModel[]): Set<NodeId> {
  const collapsed = new Set<NodeId>();
  for (const card of cards) for (const row of card.rows) if (row.canExpand && !row.expanded) collapsed.add(row.id);
  return collapsed;
}

function withAncestors(lit: Set<NodeId>, id: NodeId, map: LoadedMap): void {
  lit.add(id);
  for (const ancestor of map.indexes.ancestors.get(id) ?? []) lit.add(ancestor);
}

export interface CommitView {
  lit: Set<NodeId>;
  text: string;
}

/** The commit's changed files that are on screen, with their ancestors, and the status text. */
export function commitView(commit: Commit, map: LoadedMap, visible: ReadonlySet<NodeId>): CommitView {
  const { present, missing } = commitFiles(commit, map.nodes);
  const lit = new Set<NodeId>();
  for (const file of present) {
    const row = nearestVisible(file, map.indexes, visible);
    if (row !== null) withAncestors(lit, row, map);
  }
  const notInMap = missing.length > 0 ? `, ${missing.length} not in map` : "";
  return { lit, text: `${commit.hash.slice(0, 7)} ${commit.subject}: ${present.length} files${notInMap}` };
}

export interface LensView {
  lit: Set<NodeId>;
  order: Map<NodeId, number>;
  text: string;
}

/** The lens items that are on screen, with ancestors and reading order; null when the lens has no result. */
export function lensView(lens: Lens, map: LoadedMap, visible: ReadonlySet<NodeId>): LensView | null {
  const result = lensResult(map, lens);
  if (result === null) return null;
  const lit = new Set<NodeId>();
  const order = new Map<NodeId, number>();
  for (const item of result.items) {
    const row = nearestVisible(item.id, map.indexes, visible);
    if (row === null) continue;
    withAncestors(lit, row, map);
    if (item.order !== undefined && row === item.id) order.set(row, item.order);
  }
  return { lit, order, text: result.text };
}
