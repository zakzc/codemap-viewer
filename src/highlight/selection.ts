import type { NodeId } from "../model/types.ts";

/** A row selects its own node; a card header selects the card's node and all its descendants. */
export type SelectionKind = "row" | "card";

export interface Sel {
  id: NodeId;
  kind: SelectionKind;
}

export interface Selection {
  hovered: Sel | null;
  pinned: Sel | null;
}

export function sameSel(a: Sel | null, b: Sel | null): boolean {
  return a === b || (a !== null && b !== null && a.id === b.id && a.kind === b.kind);
}

/** Hover previews, click pins. */
export function selectedOf(selection: Selection): Sel | null {
  return selection.hovered ?? selection.pinned;
}

/** Click on the pinned item unpins it; click on another pins that. */
export function togglePinned(pinned: Sel | null, sel: Sel): Sel | null {
  return sameSel(pinned, sel) ? null : sel;
}
