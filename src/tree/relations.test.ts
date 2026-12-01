import assert from "node:assert/strict";
import { test } from "node:test";
import { loadFixture } from "../model/fixtures.ts";
import { DEFAULT_KIND_FILTER } from "../model/types.ts";
import { relationRows } from "./relations.ts";

const nodes = [
  { id: "project:", kind: "project", name: "demo", parent: null },
  { id: "dir:src", kind: "directory", name: "src", parent: "project:" },
  { id: "file:a", kind: "file", name: "a.ts", path: "src/a.ts", parent: "dir:src" },
  { id: "sym:a#A", kind: "component", name: "A", parent: "file:a" },
  { id: "file:b", kind: "file", name: "b.ts", parent: "dir:src" },
  { id: "file:c", kind: "file", name: "c.ts", parent: "dir:src" },
  { id: "ext:react", kind: "external", name: "react", parent: "project:" },
];
const edges = [
  { from: "sym:a#A", to: "file:b", kind: "imports", count: 2, at: [{ path: "src/a.ts", line: 3 }] },
  { from: "file:a", to: "file:b", kind: "imports", count: 1 },
  { from: "sym:a#A", to: "ext:react", kind: "imports" },
  { from: "file:c", to: "file:a", kind: "renders" },
  { from: "file:c", to: "sym:a#A", kind: "calls" },
  { from: "sym:a#A", to: "file:a", kind: "uses" },
  { from: "file:c", to: "ghost", kind: "imports" },
  { from: "ghost", to: "file:a", kind: "imports" },
];

test("groups what the node and its descendants use (after) and what uses them (before)", async () => {
  const map = await loadFixture({ nodes, edges });
  const found = relationRows("file:a", map, DEFAULT_KIND_FILTER, 8);
  assert.deepEqual(found.after.map((row) => [row.id, row.edgeKind, row.count]), [["file:b", "imports", 3], ["ext:react", "imports", 1]]);
  assert.deepEqual(found.before.map((row) => [row.id, row.edgeKind]), [["file:c", "renders"]]);
  assert.equal(found.after[0]?.name, "b.ts");
  assert.equal(found.after[0]?.at?.line, 3);
});

test("edges inside the subtree and edges to missing nodes are skipped", async () => {
  const map = await loadFixture({ nodes, edges });
  const found = relationRows("file:a", map, new Set(["imports", "uses", "renders"]), 8);
  assert.ok(![...found.after, ...found.before].some((row) => row.id === "ghost" || row.id === "sym:a#A"));
});

test("the kind filter limits the kinds", async () => {
  const map = await loadFixture({ nodes, edges });
  const found = relationRows("file:a", map, new Set(["calls"]), 8);
  assert.deepEqual(found.before.map((row) => row.edgeKind), ["calls"]);
  assert.deepEqual(found.after, []);
});

test("each group is capped and reports how many more there are", async () => {
  const map = await loadFixture({ nodes, edges });
  const found = relationRows("file:a", map, DEFAULT_KIND_FILTER, 1);
  assert.equal(found.after.length, 1);
  assert.equal(found.moreAfter, 1);
  assert.equal(found.moreBefore, 0);
});

test("an unknown node has no relations", async () => {
  const map = await loadFixture({ nodes, edges });
  const found = relationRows("nope", map, DEFAULT_KIND_FILTER, 8);
  assert.deepEqual([found.before, found.after, found.moreBefore, found.moreAfter], [[], [], 0, 0]);
});
