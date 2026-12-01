import assert from "node:assert/strict";
import { test } from "node:test";
import { keyAction } from "./keys.ts";
import type { TreeRow } from "./treeRows.ts";

const row = (id: string, depth: number, canExpand = false, expanded = false): TreeRow => ({ id, kind: "directory", name: id, depth, canExpand, expanded, badges: [], hasNote: false });
const rows = [row("p", 0, true, true), row("a", 1, true, false), row("b", 1), row("c", 2)];

test("arrows, Home and End move between rows and clamp at the ends", () => {
  assert.deepEqual(keyAction("ArrowDown", rows, 0), { type: "move", id: "a" });
  assert.deepEqual(keyAction("ArrowUp", rows, 2), { type: "move", id: "a" });
  assert.deepEqual(keyAction("ArrowUp", rows, 0), { type: "move", id: "p" });
  assert.deepEqual(keyAction("ArrowDown", rows, 3), { type: "move", id: "c" });
  assert.deepEqual(keyAction("Home", rows, 2), { type: "move", id: "p" });
  assert.deepEqual(keyAction("End", rows, 0), { type: "move", id: "c" });
});

test("right opens a closed row, else steps into the first child; leaves do nothing", () => {
  assert.deepEqual(keyAction("ArrowRight", rows, 1), { type: "toggle", id: "a" });
  assert.deepEqual(keyAction("ArrowRight", rows, 0), { type: "move", id: "a" });
  assert.equal(keyAction("ArrowRight", rows, 2), null);
});

test("left closes an open row, else moves to the parent", () => {
  assert.deepEqual(keyAction("ArrowLeft", rows, 0), { type: "toggle", id: "p" });
  assert.deepEqual(keyAction("ArrowLeft", rows, 3), { type: "move", id: "b" });
  assert.deepEqual(keyAction("ArrowLeft", rows, 2), { type: "move", id: "p" });
});

test("other keys and unknown positions do nothing", () => {
  assert.equal(keyAction("x", rows, 0), null);
  assert.equal(keyAction("ArrowDown", rows, 99), null);
  assert.equal(keyAction("ArrowDown", [], 0), null);
});
