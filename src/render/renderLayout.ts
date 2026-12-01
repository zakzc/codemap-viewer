import type { ElkNode } from "elkjs/lib/elk-api";
import type { Box } from "../layout/geometry.ts";
import type { RunElk } from "../layout/layout.ts";
import { lineKey } from "../model/resolve.ts";
import type { RenderEdge, RenderGraph } from "./renderGraph.ts";

export const NODE_WIDTH = 190;
export const NODE_HEIGHT = 44;
const PADDING = 24;

export interface Point {
  x: number;
  y: number;
}

export interface RenderLayout {
  boxes: Map<string, Box>;
  /** Route of each edge, keyed by `lineKey` (same key the highlight uses). */
  routes: Map<string, Point[]>;
  width: number;
  height: number;
}

const ELK_OPTIONS = {
  "elk.algorithm": "layered",
  "elk.direction": "DOWN",
  "elk.spacing.nodeNode": "36",
  "elk.layered.spacing.nodeNodeBetweenLayers": "64",
  "elk.layered.considerModelOrder.strategy": "NODES_AND_EDGES",
  "elk.edgeRouting": "ORTHOGONAL",
};

const edgeId = (index: number): string => `e${index}`;

/** Fixed-size nodes, one ELK edge per flow-chart edge, layered top to bottom. */
export function buildRenderElkGraph(graph: RenderGraph): ElkNode {
  return {
    id: "root",
    layoutOptions: ELK_OPTIONS,
    children: graph.nodes.map((node) => ({ id: node.id, width: NODE_WIDTH, height: NODE_HEIGHT })),
    edges: graph.edges.map((edge, index) => ({ id: edgeId(index), sources: [edge.from], targets: [edge.to] })),
  };
}

function straight(from: Box, to: Box): Point[] {
  return [
    { x: from.x + from.width / 2, y: from.y + from.height },
    { x: to.x + to.width / 2, y: to.y },
  ];
}

function routeOf(edge: RenderEdge, index: number, result: ElkNode, boxes: ReadonlyMap<string, Box>): Point[] | null {
  const section = result.edges?.find((candidate) => candidate.id === edgeId(index))?.sections?.[0];
  if (section !== undefined) {
    return [section.startPoint, ...(section.bendPoints ?? []), section.endPoint].map((point) => ({ x: point.x + PADDING, y: point.y + PADDING }));
  }
  const from = boxes.get(edge.from);
  const to = boxes.get(edge.to);
  return from === undefined || to === undefined ? null : straight(from, to);
}

/** Lays the flow chart out. A node ELK did not place is left out; an edge ELK did not route is a straight line. */
export async function layoutRender(graph: RenderGraph, runElk: RunElk): Promise<RenderLayout> {
  const boxes = new Map<string, Box>();
  const routes = new Map<string, Point[]>();
  if (graph.nodes.length === 0) return { boxes, routes, width: 0, height: 0 };
  const result = await runElk(buildRenderElkGraph(graph));
  for (const node of result.children ?? []) {
    if (node.x === undefined || node.y === undefined) continue;
    boxes.set(node.id, { x: node.x + PADDING, y: node.y + PADDING, width: node.width ?? NODE_WIDTH, height: node.height ?? NODE_HEIGHT });
  }
  graph.edges.forEach((edge, index) => {
    const route = routeOf(edge, index, result, boxes);
    if (route !== null) routes.set(lineKey(edge), route);
  });
  let width = 0;
  let height = 0;
  for (const box of boxes.values()) {
    width = Math.max(width, box.x + box.width);
    height = Math.max(height, box.y + box.height);
  }
  return { boxes, routes, width: width + PADDING, height: height + PADDING };
}
