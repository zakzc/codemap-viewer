import type { Sel } from "../highlight/selection.ts";
import { sameSel } from "../highlight/selection.ts";
import type { NodeId } from "../model/types.ts";
import type { CardModel } from "./cards.ts";

export type Side = "before" | "after" | "both";

export interface Degree {
  out: number;
  in: number;
}

/** Everything a card and its rows need to react to hover, pin and highlight. */
export interface Interaction {
  /** What is lit up now (the pinned item). */
  selected: Sel | null;
  pinned: Sel | null;
  /** Selection plus connected ends; null when nothing is selected. */
  emphasised: ReadonlySet<NodeId> | null;
  /** Visible lines in and out of each row, for the screen-reader label. */
  degrees: ReadonlyMap<NodeId, Degree>;
  /** Reading order or path position of lit rows (feature and load-path views). */
  order: ReadonlyMap<NodeId, number>;
  /** Rows on the path of the selection: before (upstream), after (downstream) or both (a cycle). */
  side: ReadonlyMap<NodeId, Side>;
  connectedInside: ReadonlyMap<NodeId, number>;
  onPin: (sel: Sel) => void;
  onToggle: (id: NodeId) => void;
  onFocus: (id: NodeId) => void;
  /** Looks inside a row's component; views without a dive leave it out. */
  onDive?: (id: NodeId) => void;
}

/** Classes shared by every view's item: path side, selected, dimmed. */
export function rowClasses(side: Side | undefined, dimmed: boolean, selected: boolean): string[] {
  const classes: string[] = [];
  if (side !== undefined) classes.push(`row-${side}`);
  if (selected) classes.push("row-selected");
  if (dimmed) classes.push("dimmed");
  return classes;
}

export function isRowDimmed(id: NodeId, emphasised: ReadonlySet<NodeId> | null): boolean {
  return emphasised !== null && !emphasised.has(id);
}

/** A card is dimmed when neither it nor any of its rows is part of the highlight. */
export function isCardDimmed(card: CardModel, emphasised: ReadonlySet<NodeId> | null): boolean {
  if (emphasised === null || emphasised.has(card.id)) return false;
  return !card.rows.some((row) => emphasised.has(row.id));
}

export function isSelected(sel: Sel | null, id: NodeId, kind: Sel["kind"]): boolean {
  return sameSel(sel, { id, kind });
}

/** Side of every row the highlight reaches. */
export function pathSides(before: ReadonlySet<NodeId>, after: ReadonlySet<NodeId>): Map<NodeId, Side> {
  const sides = new Map<NodeId, Side>();
  for (const id of before) sides.set(id, after.has(id) ? "both" : "before");
  for (const id of after) if (!before.has(id)) sides.set(id, "after");
  return sides;
}

function mergeSide(found: Side | undefined, add: Side): Side {
  return found === undefined || found === add ? add : "both";
}

/** A header takes its own node's side when that node is on the path, else the sides of the path rows it holds. */
export function cardSide(card: CardModel, side: ReadonlyMap<NodeId, Side>): Side | undefined {
  const own = side.get(card.id);
  if (own !== undefined) return own;
  let found: Side | undefined;
  for (const row of card.rows) {
    const rowSide = side.get(row.id);
    if (rowSide === undefined) continue;
    found = rowSide === "both" ? "both" : mergeSide(found, rowSide);
  }
  return found;
}
