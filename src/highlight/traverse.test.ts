import assert from "node:assert/strict";
import { test } from "node:test";
import { loadFixture } from "../model/fixtures.ts";
import { lineKey } from "../model/resolve.ts";
import type { VisibleLine } from "../model/resolve.ts";
import { sameSel, selectedOf, togglePinned } from "./selection.ts";
import { CHAIN_MAX_DEPTH, computeHighlight, selectedIds } from "./traverse.ts";

const ids = ["a", "b", "c", "d", "e", "f", "g", "h", "i"];
const nodes = [
  { id: "project:", kind: "project", name: "demo", parent: null },
  { id: "dir:x", kind: "directory", name: "x", parent: "project:" },
  { id: "file:x/in1", kind: "file", name: "in1", parent: "dir:x" },
  { id: "file:x/in2", kind: "file", name: "in2", parent: "dir:x" },
  ...ids.map((id) => ({ id, kind: "file", name: id, parent: "project:" })),
];

const line = (from: string, to: string, count = 1): VisibleLine => ({ from, to, kind: "imports", count, confidence: "exact" });
const keys = (set: Set<string>) => [...set].sort();
const k = (from: string, to: string) => lineKey(line(from, to));

async function indexes() {
  return (await loadFixture({ nodes, edges: [] })).indexes;
}

test("Direct: one line away, outgoing and incoming apart", async () => {
  const lines = [line("a", "b"), line("b", "c"), line("z", "b")];
  const result = computeHighlight({ id: "b", kind: "row" }, "direct", lines, await indexes(), new Set());
  assert.deepEqual(keys(result.outgoing), [k("b", "c")]);
  assert.deepEqual(keys(result.incoming), [k("a", "b"), k("z", "b")].sort());
  assert.deepEqual([...result.connected].sort(), ["a", "c", "z"]);
  assert.deepEqual([result.outCount, result.inCount], [1, 2]);
  assert.ok(result.emphasised.has("b"));
});

test("Chain follows lines both ways and stops on cycles", async () => {
  const lines = [line("a", "b"), line("b", "c"), line("c", "a"), line("c", "d"), line("x", "a")];
  const result = computeHighlight({ id: "a", kind: "row" }, "chain", lines, await indexes(), new Set());
  assert.deepEqual([...result.connected].sort(), ["b", "c", "d", "x"]);
  assert.equal(result.outCount, 4);
  assert.ok(result.incoming.has(k("x", "a")));
});

test("Chain is capped at the maximum depth", async () => {
  const path = ids.slice(0, CHAIN_MAX_DEPTH + 3);
  const lines = path.slice(1).map((id, index) => line(path[index] ?? "", id));
  const result = computeHighlight({ id: "a", kind: "row" }, "chain", lines, await indexes(), new Set());
  assert.equal(result.outCount, CHAIN_MAX_DEPTH);
  assert.ok(!result.connected.has(path[CHAIN_MAX_DEPTH + 1] ?? ""));
});

test("a card selects its descendants and ignores lines inside itself", async () => {
  const map = await loadFixture({ nodes, edges: [] });
  assert.deepEqual([...selectedIds({ id: "dir:x", kind: "card" }, map.indexes)].sort(), ["dir:x", "file:x/in1", "file:x/in2"]);
  assert.deepEqual([...selectedIds({ id: "dir:x", kind: "row" }, map.indexes)], ["dir:x"]);
  const lines = [line("file:x/in1", "file:x/in2"), line("file:x/in1", "a"), line("b", "file:x/in2")];
  const result = computeHighlight({ id: "dir:x", kind: "card" }, "direct", lines, map.indexes, new Set());
  assert.deepEqual(keys(result.outgoing), [k("file:x/in1", "a")]);
  assert.deepEqual(keys(result.incoming), [k("b", "file:x/in2")]);
});

test("collapsed ends report how many underlying edges they stand for", async () => {
  const lines = [line("a", "b", 3), line("c", "a", 2)];
  const result = computeHighlight({ id: "a", kind: "row" }, "direct", lines, await indexes(), new Set(["b"]));
  assert.deepEqual([...result.connectedInside], [["b", 3]]);
});

test("an unknown selection highlights nothing", async () => {
  const result = computeHighlight({ id: "ghost", kind: "row" }, "chain", [line("a", "b")], await indexes(), new Set());
  assert.equal(result.outCount + result.inCount, 0);
  assert.deepEqual([...result.emphasised], ["ghost"]);
});

test("hover previews, click pins, second click unpins", () => {
  const row = { id: "a", kind: "row" as const };
  const card = { id: "a", kind: "card" as const };
  assert.deepEqual(selectedOf({ hovered: row, pinned: card }), row);
  assert.deepEqual(selectedOf({ hovered: null, pinned: card }), card);
  assert.equal(selectedOf({ hovered: null, pinned: null }), null);
  assert.equal(togglePinned(row, row), null);
  assert.deepEqual(togglePinned(row, card), card);
  assert.equal(sameSel(row, card), false);
});
