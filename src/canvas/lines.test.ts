import assert from "node:assert/strict";
import { test } from "node:test";
import type { VisibleLine } from "../model/resolve.ts";
import type { CardModel } from "./cards.ts";
import { dashFor, lineShapes, visibleRowIds } from "./lines.ts";

function card(id: string, rowIds: string[]): CardModel {
  return {
    id, title: id, kind: "directory", parentCardId: null, hiddenSymbols: 0, hasNote: false,
    rows: rowIds.map((rowId) => ({
      id: rowId, kind: "file", name: rowId, badges: [], hasNote: false, canExpand: false, expanded: false, depth: 0,
    })),
  };
}

const cards = [card("A", ["a1", "a2"]), card("B", ["b1"])];
const boxes = new Map([
  ["A", { x: 0, y: 0, width: 300, height: 90 }],
  ["B", { x: 400, y: 100, width: 300, height: 60 }],
]);
const line = (from: string, to: string, count = 1): VisibleLine => ({ from, to, kind: "imports", count, confidence: "exact" });

test("collects the ids of every row on screen", () => {
  assert.deepEqual([...visibleRowIds(cards)].sort(), ["a1", "a2", "b1"]);
});

test("a line between side-by-side cards runs edge to edge", () => {
  const [shape] = lineShapes([line("a2", "b1")], cards, boxes);
  assert.ok(shape?.d.startsWith("M300 "));
  assert.ok(shape?.d.endsWith(" 400 " + (100 + 34 + 13)));
});

test("a line inside one card is not drawn", () => {
  assert.deepEqual(lineShapes([line("a1", "a2")], cards, boxes), []);
});

test("lines with an end that is not laid out are skipped", () => {
  assert.deepEqual(lineShapes([line("a1", "ghost"), line("a1", "b1")], cards, new Map([["A", boxes.get("A")!]])), []);
});

test("dash style follows confidence", () => {
  assert.equal(dashFor("exact"), undefined);
  assert.equal(dashFor("inferred"), undefined);
  assert.ok(dashFor("heuristic"));
  assert.notEqual(dashFor("manual"), dashFor("heuristic"));
});

test("a line to a library is drawn from the library into the code", () => {
  const withLibrary = [card("A", ["a1"]), { ...card("L", ["lib"]), kind: "tools" as const }];
  const placed = new Map([
    ["L", { x: 0, y: 0, width: 300, height: 60 }],
    ["A", { x: 400, y: 0, width: 300, height: 60 }],
  ]);
  const [shape] = lineShapes([line("a1", "lib")], withLibrary, placed);
  assert.ok(shape?.d.startsWith("M300 "), "starts at the library's right edge");
  assert.ok(shape?.d.includes(" 400 "), "ends at the code card's left edge");
});

test("within a card, a line is drawn when asked for, looping out of the left edge", () => {
  const [shape] = lineShapes([line("a1", "a2")], cards, boxes, { withinCard: true });
  assert.ok(shape?.d.startsWith("M0 ") && shape.d.includes("C-"), shape?.d);
  assert.ok(shape?.d.endsWith(` 0 ${34 + 26 + 13}`), shape?.d);
});

test("a longer loop within a card reaches further out, so loops do not lie on each other", () => {
  const tall = [card("A", ["a1", "a2", "a3", "a4"])];
  const placed = new Map([["A", { x: 200, y: 0, width: 300, height: 140 }]]);
  const reach = (to: string) => 200 - lineShapes([line("a1", to)], tall, placed, { withinCard: true })[0]!.labelX;
  assert.ok(reach("a2") > 0 && reach("a4") > reach("a2"));
});

test("a line to a library keeps its direction when asked to", () => {
  const withLibrary = [card("A", ["a1"]), { ...card("L", ["lib"]), kind: "tools" as const }];
  const placed = new Map([
    ["A", { x: 0, y: 0, width: 300, height: 60 }],
    ["L", { x: 400, y: 0, width: 300, height: 60 }],
  ]);
  const [shape] = lineShapes([line("a1", "lib")], withLibrary, placed, { keepDirection: true });
  assert.ok(shape?.d.startsWith("M300 "), "starts at the code card");
  assert.ok(shape?.d.endsWith(` 400 ${34 + 13}`), "ends at the library");
});
