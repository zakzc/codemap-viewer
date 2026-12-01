import assert from "node:assert/strict";
import { test } from "node:test";
import type { RelationRow, Relations } from "./relations.ts";
import { treeItems, visibleRange } from "./items.ts";
import type { TreeRow } from "./treeRows.ts";

const row = (id: string): TreeRow => ({ id, kind: "file", name: id, depth: 0, canExpand: false, expanded: false, badges: [], hasNote: false });
const rel = (id: string): RelationRow => ({ id, name: id, kind: "file", edgeKind: "imports", count: 1, confidence: "exact" });
const relations = (before: string[], after: string[], moreBefore = 0, moreAfter = 0): Relations => ({ before: before.map(rel), after: after.map(rel), moreBefore, moreAfter });

test("without relations the items are the rows", () => {
  const items = treeItems([row("a"), row("b")], null);
  assert.deepEqual(items.map((item) => item.type), ["row", "row"]);
});

test("relation rows follow the pinned row only, with a title per non-empty group", () => {
  const items = treeItems([row("a"), row("b")], { id: "a", value: relations(["x"], ["y", "z"], 0, 3) });
  assert.deepEqual(items.map((item) => item.type), ["row", "relation-title", "relation", "relation-title", "relation", "relation", "relation-more", "row"]);
  const titles = items.filter((item) => item.type === "relation-title").map((item) => item.text);
  assert.deepEqual(titles, ["Imported / used by", "Imports / uses"]);
  const more = items.find((item) => item.type === "relation-more");
  assert.equal(more?.type === "relation-more" ? more.text : "", "+3 more");
});

test("empty groups add nothing; a pinned id that is not listed adds nothing", () => {
  assert.deepEqual(treeItems([row("a")], { id: "a", value: relations([], []) }).map((item) => item.type), ["row"]);
  assert.deepEqual(treeItems([row("a")], { id: "zzz", value: relations(["x"], []) }).map((item) => item.type), ["row"]);
});

test("item keys are unique", () => {
  const items = treeItems([row("a")], { id: "a", value: relations(["x"], ["x"]) });
  const keys = items.map((item) => item.key);
  assert.equal(new Set(keys).size, keys.length);
});

test("visibleRange clamps to the list and adds overscan", () => {
  assert.deepEqual(visibleRange(100, 0, 280, 28, 2), { start: 0, end: 12 });
  assert.deepEqual(visibleRange(100, 280, 280, 28, 2), { start: 8, end: 22 });
  assert.deepEqual(visibleRange(5, 10_000, 280, 28, 2), { start: 5, end: 5 });
  assert.deepEqual(visibleRange(0, 0, 280, 28, 2), { start: 0, end: 0 });
  assert.deepEqual(visibleRange(10, -50, 0, 28, 2), { start: 0, end: 2 });
});
