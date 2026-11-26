import type { CardModel } from "../canvas/cards.ts";

export const CARD_WIDTH = 300;
export const HEADER_HEIGHT = 34;
export const ROW_HEIGHT = 26;

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Layout {
  boxes: Map<string, Box>;
  width: number;
  height: number;
}

/** A nesting line from a row of the parent card to the header of its child card. */
export interface NestingLink {
  fromCard: string;
  toCard: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export function cardHeight(card: CardModel): number {
  const rows = card.rows.length + (card.hiddenSymbols > 0 ? 1 : 0);
  return HEADER_HEIGHT + rows * ROW_HEIGHT;
}

/** Vertical centre of a row, relative to its card's top edge. */
export function rowCenter(index: number): number {
  return HEADER_HEIGHT + index * ROW_HEIGHT + ROW_HEIGHT / 2;
}

/** Cards that are not laid out (or not yet) get no link. */
export function nestingLinks(cards: readonly CardModel[], boxes: ReadonlyMap<string, Box>): NestingLink[] {
  const cardsById = new Map(cards.map((card) => [card.id, card]));
  const links: NestingLink[] = [];
  for (const card of cards) {
    if (card.parentCardId === null) continue;
    const parent = cardsById.get(card.parentCardId);
    const from = boxes.get(card.parentCardId);
    const to = boxes.get(card.id);
    if (!parent || !from || !to) continue;
    const rowIndex = parent.rows.findIndex((row) => row.id === card.id);
    links.push({
      fromCard: parent.id,
      toCard: card.id,
      x1: from.x + from.width,
      y1: from.y + (rowIndex < 0 ? HEADER_HEIGHT / 2 : rowCenter(rowIndex)),
      x2: to.x,
      y2: to.y + HEADER_HEIGHT / 2,
    });
  }
  return links;
}

function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

/** Position of every card between two layouts. Cards that were not in `from` stay at their target. */
export function lerpLayout(from: Layout | null, to: Layout, t: number): Layout {
  if (!from || t >= 1) return to;
  const boxes = new Map<string, Box>();
  for (const [id, target] of to.boxes) {
    const start = from.boxes.get(id);
    boxes.set(id, start
      ? {
        x: lerp(start.x, target.x, t),
        y: lerp(start.y, target.y, t),
        width: lerp(start.width, target.width, t),
        height: lerp(start.height, target.height, t),
      }
      : target);
  }
  return { boxes, width: lerp(from.width, to.width, t), height: lerp(from.height, to.height, t) };
}
