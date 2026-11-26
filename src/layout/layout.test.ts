import assert from "node:assert/strict";
import { test } from "node:test";
import ELK from "elkjs/lib/elk.bundled.js";
import type { CardModel } from "../canvas/cards.ts";
import { HEADER_HEIGHT, ROW_HEIGHT, nestingLinks } from "./geometry.ts";
import { buildElkGraph, computeLayout } from "./layout.ts";

const elk = new ELK();
const runElk = (graph: Parameters<typeof elk.layout>[0]) => elk.layout(graph);

function card(id: string, parentCardId: string | null, rowIds: string[], extra: Partial<CardModel> = {}): CardModel {
  return {
    id, title: id, kind: "directory", parentCardId, hiddenSymbols: 0, hasNote: false,
    rows: rowIds.map((rowId) => ({
      id: rowId, kind: "file", name: rowId, badges: [], hasNote: false, canExpand: true, expanded: true, depth: 0,
    })),
    ...extra,
  };
}

test("graph has a port and a nesting edge per opened row only", () => {
  const graph = buildElkGraph([card("root", null, ["a", "b"]), card("b", "root", ["x"])]);
  assert.deepEqual(graph.children?.[0]?.ports?.map((port) => port.id), ["port:b"]);
  assert.deepEqual(graph.edges?.map((edge) => [edge.sources[0], edge.targets[0]]), [["port:b", "b"]]);
});

test("children sit to the right of their parent and link back to its row", async () => {
  const cards = [card("root", null, ["a", "b"]), card("a", "root", ["x"]), card("b", "root", ["y"])];
  const layout = await computeLayout(cards, runElk);
  const root = layout.boxes.get("root");
  assert.ok(root);
  for (const id of ["a", "b"]) {
    const box = layout.boxes.get(id);
    assert.ok(box && box.x > root.x + root.width, `${id} is right of root`);
  }
  const links = nestingLinks(cards, layout.boxes);
  assert.equal(links.length, 2);
  const toB = links.find((link) => link.toCard === "b");
  assert.equal(toB?.y1, root.y + HEADER_HEIGHT + ROW_HEIGHT + ROW_HEIGHT / 2);
});

test("cards in one column never overlap", async () => {
  const cards = [card("root", null, ["a", "b"]), card("a", "root", ["x", "y", "z"]), card("b", "root", ["w"])];
  const layout = await computeLayout(cards, runElk);
  const first = layout.boxes.get("a");
  const second = layout.boxes.get("b");
  assert.ok(first && second);
  const [upper, lower] = first.y <= second.y ? [first, second] : [second, first];
  assert.ok(lower.y >= upper.y + upper.height);
});

test("Tools cards stack in a column right of everything", async () => {
  const cards = [
    card("root", null, ["a"], { hiddenSymbols: 3 }),
    card("tools:ui", null, ["r"], { kind: "tools" }),
    card("tools:state", null, ["s"], { kind: "tools" }),
  ];
  const layout = await computeLayout(cards, runElk);
  const root = layout.boxes.get("root");
  const ui = layout.boxes.get("tools:ui");
  const state = layout.boxes.get("tools:state");
  assert.ok(root && ui && state);
  assert.equal(root.height, HEADER_HEIGHT + 2 * ROW_HEIGHT);
  assert.ok(ui.x > root.x + root.width);
  assert.equal(ui.x, state.x);
  assert.ok(state.y > ui.y);
});

test("empty input gives an empty layout; only Tools cards still work", async () => {
  assert.equal((await computeLayout([], runElk)).boxes.size, 0);
  const tools = await computeLayout([card("tools:ui", null, ["r"], { kind: "tools" })], runElk);
  assert.equal(tools.boxes.size, 1);
});

test("ELK failures reject instead of hanging", async () => {
  await assert.rejects(computeLayout([card("root", null, [])], async () => {
    throw new Error("boom");
  }));
});

test("nodes ELK did not place are skipped", async () => {
  const layout = await computeLayout([card("root", null, [])], async () => ({ id: "root", children: [{ id: "root" }] }));
  assert.equal(layout.boxes.size, 0);
});
