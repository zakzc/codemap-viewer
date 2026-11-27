import assert from "node:assert/strict";
import { test } from "node:test";
import { loadFixture } from "../model/fixtures.ts";
import { closeCard, initialOpenCards, openCard, revealNode } from "./openCards.ts";

const nodes = [
  { id: "project:", kind: "project", name: "demo", parent: null },
  { id: "pkg:app", kind: "package", name: "app", parent: "project:" },
  { id: "dir:src", kind: "directory", name: "src", parent: "pkg:app" },
  { id: "file:src/a.ts", kind: "file", name: "a.ts", parent: "dir:src" },
];

test("initial view opens the project and its packages only", async () => {
  const map = await loadFixture({ nodes, edges: [] });
  assert.deepEqual([...initialOpenCards(map)].sort(), ["pkg:app", "project:"]);
});

test("initial view is empty without a root project", async () => {
  const map = await loadFixture({ nodes: [{ id: "dir:x", kind: "directory", name: "x", parent: null }], edges: [] });
  assert.equal(initialOpenCards(map).size, 0);
});

test("openCard also opens ancestors and ignores unknown ids", async () => {
  const map = await loadFixture({ nodes, edges: [] });
  const open = openCard(new Set(), "dir:src", map);
  assert.deepEqual([...open].sort(), ["dir:src", "pkg:app", "project:"]);
  assert.equal(openCard(open, "ghost", map).size, open.size);
});

test("closeCard closes the card and everything open below it", async () => {
  const map = await loadFixture({ nodes, edges: [] });
  const open = new Set(["project:", "pkg:app", "dir:src"]);
  assert.deepEqual([...closeCard(open, "pkg:app", map.indexes)], ["project:"]);
  assert.equal(open.size, 3, "input is not mutated");
});

test("revealNode opens the ancestors but not the node, and ignores unknown ids", async () => {
  const map = await loadFixture({ nodes, edges: [] });
  assert.deepEqual([...revealNode(new Set(["project:"]), "file:src/a.ts", map)].sort(), ["dir:src", "pkg:app", "project:"]);
  assert.deepEqual([...revealNode(new Set(["project:"]), "ghost", map)], ["project:"]);
});
