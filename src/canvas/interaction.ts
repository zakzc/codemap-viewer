import type { Sel } from "../highlight/selection.ts";
import { sameSel } from "../highlight/selection.ts";
import type { NodeId } from "../model/types.ts";
import type { CardModel } from "./cards.ts";

export interface Degree {
  out: number;
  in: number;
}

/** Everything a card and its rows need to react to hover, pin and highlight. */
export interface Interaction {
  /** What is lit up now (hovered, else pinned). */
  selected: Sel | null;
  pinned: Sel | null;
  /** Selection plus connected ends; null when nothing is selected. */
  emphasised: ReadonlySet<NodeId> | null;
  /** Visible lines in and out of each row, for the screen-reader label. */
  degrees: ReadonlyMap<NodeId, Degree>;
  connectedInside: ReadonlyMap<NodeId, number>;
  onHover: (sel: Sel | null) => void;
  onPin: (sel: Sel) => void;
  onToggle: (id: NodeId) => void;
  onFocus: (id: NodeId) => void;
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
