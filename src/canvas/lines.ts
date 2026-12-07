import { rowCenter } from "../layout/geometry.ts";
import type { Box } from "../layout/geometry.ts";
import type { Confidence, EdgeKind, NodeId } from "../model/types.ts";
import { lineKey } from "../model/resolve.ts";
import type { VisibleLine } from "../model/resolve.ts";
import type { CardModel } from "./cards.ts";

export interface LineShape {
  key: string;
  d: string;
  kind: EdgeKind;
  confidence: Confidence;
  count: number;
  labelX: number;
  labelY: number;
}

const BULGE = 40;
/** Control-point reach of a loop within a card: longer links reach further, up to the maximum. */
const LOOP_REACH = 24;
const MAX_LOOP_REACH = 96;
/** A cubic curve goes at most three quarters of the way to its control points. */
export const MAX_LOOP_WIDTH = MAX_LOOP_REACH * 0.75;

/** Every row on screen: the ends a relationship line can attach to. */
export function visibleRowIds(cards: readonly CardModel[]): Set<NodeId> {
  const ids = new Set<NodeId>();
  for (const card of cards) for (const row of card.rows) ids.add(row.id);
  return ids;
}

interface Anchor {
  box: Box;
  y: number;
  cardId: string;
  library: boolean;
}

function anchors(cards: readonly CardModel[], boxes: ReadonlyMap<string, Box>): Map<NodeId, Anchor> {
  const found = new Map<NodeId, Anchor>();
  for (const card of cards) {
    const box = boxes.get(card.id);
    if (!box) continue;
    card.rows.forEach((row, index) => {
      if (!found.has(row.id)) found.set(row.id, { box, y: box.y + rowCenter(index), cardId: card.id, library: card.kind === "tools" });
    });
  }
  return found;
}

/** Where a dive differs from the map; both are off by default. */
export interface LineOptions {
  /** Draw lines between two rows of the same card, looping out of its left edge. */
  withinCard?: boolean;
  /** Point lines to a library at the library instead of drawing them out of it. */
  keepDirection?: boolean;
}

/**
 * Bezier from a row's edge to another row's edge, facing each other when the cards sit side by side,
 * otherwise looping out of the right edges. A line to a library is drawn from the library into the code.
 * Lines whose ends are not laid out (yet) are skipped, and so are lines between two rows of the same card:
 * their loops at the card's edge only distract (the indented composition rows and the row tints show them).
 * `options` changes both of these.
 */
export function lineShapes(
  lines: readonly VisibleLine[],
  cards: readonly CardModel[],
  boxes: ReadonlyMap<string, Box>,
  options: LineOptions = {},
): LineShape[] {
  const at = anchors(cards, boxes);
  const shapes: LineShape[] = [];
  for (const line of lines) {
    const source = at.get(line.from);
    const target = at.get(line.to);
    if (!source || !target || (source.cardId === target.cardId && !options.withinCard)) continue;
    // A library is drawn feeding into the code that imports it, so the line runs library → code.
    const reversed = !options.keepDirection && target.library && !source.library;
    const [from, to] = reversed ? [target, source] : [source, target];
    const fromRight = from.box.x + from.box.width;
    const toRight = to.box.x + to.box.width;

    let x1: number;
    let x2: number;
    let c1: number;
    let c2: number;
    if (source.cardId === target.cardId) {
      x1 = x2 = from.box.x;
      c1 = c2 = x1 - Math.min(MAX_LOOP_REACH, LOOP_REACH + Math.abs(to.y - from.y) / 2);
    } else if (to.box.x >= fromRight) {
      x1 = fromRight;
      x2 = to.box.x;
      c1 = c2 = (x1 + x2) / 2;
    } else if (toRight <= from.box.x) {
      x1 = from.box.x;
      x2 = toRight;
      c1 = c2 = (x1 + x2) / 2;
    } else {
      x1 = fromRight;
      x2 = toRight;
      c1 = x1 + BULGE;
      c2 = x2 + BULGE;
    }
    shapes.push({
      key: lineKey(line),
      d: `M${x1} ${from.y} C${c1} ${from.y} ${c2} ${to.y} ${x2} ${to.y}`,
      kind: line.kind,
      confidence: line.confidence,
      count: line.count,
      labelX: (x1 + 3 * c1 + 3 * c2 + x2) / 8,
      labelY: (from.y + to.y) / 2,
    });
  }
  return shapes;
}

/** `stroke-dasharray` per confidence: solid = exact/inferred, dashed = heuristic, dotted = manual. */
export function dashFor(confidence: Confidence): string | undefined {
  if (confidence === "heuristic") return "6 4";
  if (confidence === "manual") return "1.5 3";
  return undefined;
}
