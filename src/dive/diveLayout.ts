import { MAX_LOOP_WIDTH } from "../canvas/lines.ts";
import { CARD_WIDTH } from "../layout/geometry.ts";
import type { Box, Layout } from "../layout/geometry.ts";
import { boundsOf, PADDING, stackCards } from "../layout/layout.ts";
import type { DiveCard, DiveColumn } from "./diveModel.ts";

const COLUMNS: readonly DiveColumn[] = ["usedBy", "component", "uses"];
/** Wide enough for lines to spread, and for the loops of links within the component card. */
const COLUMN_GAP = 120;
/** Kept free left of the component card, where its own links loop. */
export const LOOP_ROOM = MAX_LOOP_WIDTH;

/** Three fixed columns, so no ELK: users on the left, the component, then what it uses. */
export function layoutDive(cards: readonly DiveCard[]): Layout {
  const boxes = new Map<string, Box>();
  let x = PADDING;
  for (const column of COLUMNS) {
    const inColumn = cards.filter((card) => card.column === column);
    if (inColumn.length === 0) continue;
    if (column === "component") x = Math.max(x, PADDING + LOOP_ROOM);
    stackCards(inColumn, boxes, x);
    x += CARD_WIDTH + COLUMN_GAP;
  }
  return { boxes, ...boundsOf(boxes) };
}
