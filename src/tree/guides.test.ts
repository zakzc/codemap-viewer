import assert from "node:assert/strict";
import { test } from "node:test";
import { treeGuides } from "./guides.ts";
import type { TreeRow } from "./treeRows.ts";

const row = (id: string, depth: number): TreeRow => ({ id, kind: "directory", name: id, depth, canExpand: false, expanded: false, badges: [], hasNote: false });

// .
// ├── README
// ├── assets
// │   ├── logo
// │   └── css
// └── scripts
//     └── utils
const rows = [row("root", 0), row("README", 1), row("assets", 1), row("logo", 2), row("css", 2), row("scripts", 1), row("utils", 2)];

test("branches are tees until the last child, which gets an elbow; the root has none", () => {
  const guides = treeGuides(rows);
  assert.deepEqual(guides.map((guide) => guide.branch), [null, "tee", "tee", "tee", "elbow", "elbow", "elbow"]);
});

test("a vertical line continues in the column of every ancestor that has a later sibling", () => {
  const guides = treeGuides(rows);
  assert.deepEqual(guides[3]?.verticals, [true]);
  assert.deepEqual(guides[4]?.verticals, [true]);
  assert.deepEqual(guides[6]?.verticals, [false]);
  assert.deepEqual(guides[1]?.verticals, []);
});

test("three levels deep mixes lines and gaps", () => {
  const deep = [row("r", 0), row("a", 1), row("a1", 2), row("a1x", 3), row("b", 1)];
  const guides = treeGuides(deep);
  assert.deepEqual(guides[3]?.verticals, [true, false]);
  assert.equal(guides[3]?.branch, "elbow");
  assert.equal(guides[2]?.branch, "elbow");
});

test("separate roots (Libraries and the project) do not draw lines between each other", () => {
  const guides = treeGuides([row("libraries", 0), row("tools:ui", 1), row("project", 0), row("pkg", 1)]);
  assert.deepEqual(guides.map((guide) => guide.branch), [null, "elbow", null, "elbow"]);
});

test("an empty list, and a row that skips a level, do not throw", () => {
  assert.deepEqual(treeGuides([]), []);
  const guides = treeGuides([row("r", 0), row("deep", 3)]);
  assert.equal(guides[1]?.branch, "elbow");
  assert.equal(guides[1]?.verticals.length, 2);
});
