import { rowCenter } from "../layout/geometry.ts";
import type { Box } from "../layout/geometry.ts";
import type { Confidence, EdgeKind, NodeId } from "../model/types.ts";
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

/** Every row on screen: the ends a relationship line can attach to. */
export function visibleRowIds(cards: readonly CardModel[]): Set<NodeId> {
  const ids = new Set<NodeId>();
  for (const card of cards) for (const row of card.rows) ids.add(row.id);
  return ids;
}

interface Anchor {
  box: Box;
  y: number;
}

function anchors(cards: readonly CardModel[], boxes: ReadonlyMap<string, Box>): Map<NodeId, Anchor & { cardId: string }> {
  const found = new Map<NodeId, Anchor & { cardId: string }>();
  for (const card of cards) {
    const box = boxes.get(card.id);
    if (!box) continue;
    card.rows.forEach((row, index) => {
      if (!found.has(row.id)) found.set(row.id, { box, y: box.y + rowCenter(index), cardId: card.id });
    });
  }
  return found;
}

/**
 * Bezier from a row's edge to another row's edge, facing each other when the cards sit side by side,
 * otherwise looping out of the right edges. Lines whose ends are not laid out (yet) are skipped.
 */
export function lineShapes(
  lines: readonly VisibleLine[],
  cards: readonly CardModel[],
  boxes: ReadonlyMap<string, Box>,
): LineShape[] {
  const at = anchors(cards, boxes);
  const shapes: LineShape[] = [];
  for (const line of lines) {
    const from = at.get(line.from);
    const to = at.get(line.to);
    if (!from || !to) continue;
    const fromRight = from.box.x + from.box.width;
    const toRight = to.box.x + to.box.width;

    let x1: number;
    let x2: number;
    let c1: number;
    let c2: number;
    if (from.cardId !== to.cardId && to.box.x >= fromRight) {
      x1 = fromRight;
      x2 = to.box.x;
      c1 = c2 = (x1 + x2) / 2;
    } else if (from.cardId !== to.cardId && toRight <= from.box.x) {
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
      key: `${line.from}\u0000${line.kind}\u0000${line.to}`,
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
