import type { ElkNode } from "elkjs/lib/elk-api";
import type { CardModel } from "../canvas/cards.ts";
import { CARD_WIDTH, cardHeight, rowCenter } from "./geometry.ts";
import type { Box, Layout } from "./geometry.ts";

export const PADDING = 24;
const COLUMN_GAP = 90;
const CARD_GAP = 24;

/** Runs ELK on a graph (in a worker in the app, directly in tests). */
export type RunElk = (graph: ElkNode) => Promise<ElkNode>;

const ELK_OPTIONS = {
  "elk.algorithm": "layered",
  "elk.direction": "RIGHT",
  "elk.spacing.nodeNode": String(CARD_GAP),
  "elk.layered.spacing.nodeNodeBetweenLayers": String(COLUMN_GAP),
  "elk.layered.considerModelOrder.strategy": "NODES_AND_EDGES",
};

const portId = (rowId: string): string => `port:${rowId}`;

/**
 * Cards are nodes; nesting lines are edges leaving a fixed port at the parent's row, so ELK
 * keeps a child card near the row that opened it. Relationship lines are not part of it.
 */
export function buildElkGraph(cards: readonly CardModel[]): ElkNode {
  const opened = new Set(cards.map((card) => card.id));
  const children: ElkNode[] = [];
  const edges: NonNullable<ElkNode["edges"]> = [];
  for (const card of cards) {
    const ports: NonNullable<ElkNode["ports"]> = [];
    card.rows.forEach((row, index) => {
      if (!opened.has(row.id)) return;
      ports.push({
        id: portId(row.id),
        x: CARD_WIDTH,
        y: rowCenter(index),
        width: 0,
        height: 0,
        layoutOptions: { "elk.port.side": "EAST" },
      });
      edges.push({ id: `nest:${row.id}`, sources: [portId(row.id)], targets: [row.id] });
    });
    children.push({
      id: card.id,
      width: CARD_WIDTH,
      height: cardHeight(card),
      ports,
      layoutOptions: { "elk.portConstraints": "FIXED_POS" },
    });
  }
  return { id: "root", layoutOptions: ELK_OPTIONS, children, edges };
}

/** Puts the cards in one column at `x`, top to bottom. */
export function stackCards(cards: readonly CardModel[], boxes: Map<string, Box>, x: number): void {
  let y = PADDING;
  for (const card of cards) {
    const height = cardHeight(card);
    boxes.set(card.id, { x, y, width: CARD_WIDTH, height });
    y += height + CARD_GAP;
  }
}

export function boundsOf(boxes: ReadonlyMap<string, Box>): { width: number; height: number } {
  let width = 0;
  let height = 0;
  for (const box of boxes.values()) {
    width = Math.max(width, box.x + box.width);
    height = Math.max(height, box.y + box.height);
  }
  return { width: width + PADDING, height: height + PADDING };
}

export async function computeLayout(cards: readonly CardModel[], runElk: RunElk): Promise<Layout> {
  const nested = cards.filter((card) => card.kind !== "tools");
  const tools = cards.filter((card) => card.kind === "tools");
  const boxes = new Map<string, Box>();

  const toolsWidth = tools.length > 0 ? CARD_WIDTH + COLUMN_GAP : 0;
  if (nested.length > 0) {
    const result = await runElk(buildElkGraph(nested));
    for (const node of result.children ?? []) {
      const { x, y, width, height } = node;
      if (x === undefined || y === undefined || width === undefined || height === undefined) continue;
      boxes.set(node.id, { x: x + PADDING + toolsWidth, y: y + PADDING, width, height });
    }
  }

  // Library cards (no nesting line) go in one column, to the left of everything else.
  stackCards(tools, boxes, PADDING);
  return { boxes, ...boundsOf(boxes) };
}
