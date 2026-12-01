import assert from "node:assert/strict";
import { test } from "node:test";
import { loadFixture } from "../model/fixtures.ts";
import { litLibraryGroups, treeEdges } from "./libraryLinks.ts";
import { LIBRARIES_ID } from "./treeRows.ts";

const nodes = [
  { id: "project:", kind: "project", name: "demo", parent: null },
  { id: "file:a", kind: "file", name: "a.ts", parent: "project:" },
  { id: "ext:react", kind: "external", name: "react", parent: "project:", meta: { category: "ui" } },
  { id: "ext:zod", kind: "external", name: "zod", parent: "project:" },
];
const edges = [
  { from: "file:a", to: "ext:react", kind: "imports" },
  { from: "file:a", to: "ext:zod", kind: "imports" },
  { from: "file:a", to: "file:a", kind: "uses" },
];

test("edges to libraries are dropped while the Libraries group is not shown", async () => {
  const map = await loadFixture({ nodes, edges });
  const found = treeEdges(map, map.edges, new Set(["project:", "file:a"]));
  assert.deepEqual(found.map((edge) => edge.to), ["file:a"]);
});

test("a library end moves to its row, else its category group, else the Libraries row", async () => {
  const map = await loadFixture({ nodes, edges });
  const visible = new Set(["file:a", LIBRARIES_ID, "tools:ui", "ext:react"]);
  const found = treeEdges(map, map.edges, visible);
  assert.deepEqual(found.map((edge) => edge.to), ["ext:react", LIBRARIES_ID, "file:a"]);
  const collapsed = treeEdges(map, map.edges, new Set(["file:a", LIBRARIES_ID, "tools:ui"]));
  assert.deepEqual(collapsed.map((edge) => edge.to), ["tools:ui", LIBRARIES_ID, "file:a"]);
});

test("lit libraries light their group and the Libraries row", async () => {
  const map = await loadFixture({ nodes, edges });
  const lit = litLibraryGroups(map, new Set(["ext:react", "file:a"]));
  assert.deepEqual([...(lit ?? [])].sort(), ["ext:react", "file:a", LIBRARIES_ID, "tools:ui"]);
  assert.equal(litLibraryGroups(map, null), null);
  const plain = new Set(["file:a"]);
  assert.equal(litLibraryGroups(map, plain), plain);
});
