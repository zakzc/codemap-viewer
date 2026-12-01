import assert from "node:assert/strict";
import { test } from "node:test";
import { loadFixture } from "../model/fixtures.ts";
import { LIBRARIES_ID, buildTreeRows } from "../tree/treeRows.ts";
import type { TreeRow } from "../tree/treeRows.ts";
import { MAX_SHADE, buildNestedBoxes, clickAction, initialNestedExpanded, shadeLevel } from "./nestedBoxes.ts";

const row = (id: string, depth: number): TreeRow => ({ id, kind: "directory", name: id, depth, canExpand: false, expanded: false, badges: [], hasNote: false });

test("rows become boxes inside boxes by depth, in order", () => {
  const boxes = buildNestedBoxes([row("p", 0), row("a", 1), row("a1", 2), row("a2", 2), row("b", 1)]);
  assert.deepEqual(boxes.map((box) => box.row.id), ["p"]);
  const p = boxes[0];
  assert.deepEqual(p?.children.map((box) => box.row.id), ["a", "b"]);
  assert.deepEqual(p?.children[0]?.children.map((box) => box.row.id), ["a1", "a2"]);
  assert.deepEqual(p?.children[0]?.children.map((box) => box.level), [2, 2]);
});

test("several roots (Libraries and the project) stay side by side; an empty list gives none", () => {
  const boxes = buildNestedBoxes([row("libraries", 0), row("tools:ui", 1), row("p", 0)]);
  assert.deepEqual(boxes.map((box) => box.row.id), ["libraries", "p"]);
  assert.deepEqual(boxes[0]?.children.map((box) => box.row.id), ["tools:ui"]);
  assert.deepEqual(buildNestedBoxes([]), []);
});

test("a very deep chain builds without a stack overflow and the shade is capped", () => {
  const rows = Array.from({ length: 5000 }, (_, depth) => row(`n${depth}`, depth));
  const boxes = buildNestedBoxes(rows);
  let box = boxes[0];
  let count = 1;
  while (box?.children[0] !== undefined) {
    box = box.children[0];
    count += 1;
  }
  assert.equal(count, 5000);
  assert.equal(box?.level, MAX_SHADE);
});

test("a row deeper than its predecessor by more than one level still attaches to it", () => {
  const boxes = buildNestedBoxes([row("p", 0), row("deep", 3)]);
  assert.deepEqual(boxes[0]?.children.map((box) => box.row.id), ["deep"]);
});

test("shadeLevel steps once per level and is capped", () => {
  assert.equal(shadeLevel(0), 0);
  assert.equal(shadeLevel(3), 3);
  assert.equal(shadeLevel(99), MAX_SHADE);
  assert.equal(shadeLevel(-2), 0);
});

test("the first nested view opens project, packages and directories but not files", async () => {
  const map = await loadFixture({ nodes: [
    { id: "project:", kind: "project", name: "demo", parent: null },
    { id: "pkg:app", kind: "package", name: "app", parent: "project:" },
    { id: "dir:src", kind: "directory", name: "src", parent: "pkg:app" },
    { id: "dir:empty", kind: "directory", name: "empty", parent: "pkg:app" },
    { id: "file:a", kind: "file", name: "a.ts", parent: "dir:src" },
    { id: "sym:a#A", kind: "component", name: "A", parent: "file:a" },
  ], edges: [] });
  const open = initialNestedExpanded(map);
  assert.deepEqual([...open].sort(), ["dir:src", "pkg:app", "project:"]);
  const ids = buildTreeRows(map, open, {}).map((r) => r.id);
  assert.deepEqual(ids, ["project:", "pkg:app", "dir:src", "file:a", "dir:empty"]);
  assert.ok(!open.has(LIBRARIES_ID));
});

test("click on a box: pin it (unless it is already pinned) and show only it (unless it already is)", () => {
  assert.deepEqual(clickAction(null, null, "dir:a", "directory"), { pin: true, isolate: true });
  assert.deepEqual(clickAction("dir:a", null, "dir:a", "directory"), { pin: false, isolate: true });
  assert.deepEqual(clickAction("dir:a", "dir:a", "dir:a", "directory"), { pin: false, isolate: false });
  assert.deepEqual(clickAction(null, "dir:a", "dir:a", "directory"), { pin: true, isolate: false });
  assert.deepEqual(clickAction(null, null, "sym:x", "function"), { pin: true, isolate: false }, "a symbol chip cannot be shown alone");
});
