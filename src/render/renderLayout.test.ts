import assert from "node:assert/strict";
import { test } from "node:test";
import type { ElkNode } from "elkjs/lib/elk-api";
import { NODE_HEIGHT, NODE_WIDTH, buildRenderElkGraph, layoutRender } from "./renderLayout.ts";
import type { RenderGraph } from "./renderGraph.ts";

const node = (id: string) => ({ id, name: id, kind: "component" as const, role: "component" as const, canExpand: false, expanded: false, childCount: 0 });
const graph: RenderGraph = {
  nodes: [node("a"), node("b"), node("c")],
  edges: [
    { from: "a", to: "b", kind: "renders", labels: [], count: 1 },
    { from: "a", to: "c", kind: "renders", labels: ["lazy"], count: 1 },
  ],
  roots: ["a"],
};

test("the ELK graph is layered top to bottom with one fixed-size node per box and one edge per link", () => {
  const elk = buildRenderElkGraph(graph);
  assert.equal(elk.layoutOptions?.["elk.direction"], "DOWN");
  assert.deepEqual(elk.children?.map((child) => child.id), ["a", "b", "c"]);
  assert.ok(elk.children?.every((child) => child.width === NODE_WIDTH && child.height === NODE_HEIGHT));
  assert.equal(elk.edges?.length, 2);
});

test("boxes and routes come from ELK; a missing route falls back to a straight line between the boxes", async () => {
  const run = async (input: ElkNode): Promise<ElkNode> => ({
    ...input,
    children: (input.children ?? []).map((child, index) => ({ ...child, x: index * 300, y: index === 0 ? 0 : 150 })),
    edges: [{ id: "e0", sources: ["a"], targets: ["b"], sections: [{ id: "s", startPoint: { x: 10, y: 40 }, endPoint: { x: 310, y: 150 }, bendPoints: [{ x: 10, y: 100 }] }] }],
  });
  const layout = await layoutRender(graph, run);
  assert.equal(layout.boxes.get("b")?.x, 300 + 24);
  assert.equal(layout.routes.get("a\u0000renders\u0000b")?.length, 3);
  const fallback = layout.routes.get("a\u0000renders\u0000c");
  assert.equal(fallback?.length, 2);
  assert.ok(layout.width > 600 && layout.height > 150);
});

test("an empty graph gives an empty layout without calling ELK", async () => {
  let called = false;
  const layout = await layoutRender({ nodes: [], edges: [], roots: [] }, async (input) => {
    called = true;
    return input;
  });
  assert.equal(called, false);
  assert.equal(layout.boxes.size, 0);
});
