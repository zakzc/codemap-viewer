import assert from "node:assert/strict";
import { test } from "node:test";
import { createIndexes, indexNodes } from "./indexes.ts";
import { nearestVisible, resolveLines } from "./resolve.ts";
import type { CodeEdge, CodeNode, EdgeKind } from "./types.ts";

const list: CodeNode[] = [
  { id: "dir", kind: "directory", name: "dir", parent: null },
  { id: "f1", kind: "file", name: "f1", parent: "dir" },
  { id: "s1", kind: "function", name: "s1", parent: "f1" },
  { id: "f2", kind: "file", name: "f2", parent: "dir" },
  { id: "s2", kind: "function", name: "s2", parent: "f2" },
];
const nodes = new Map(list.map((item) => [item.id, item]));
const indexes = createIndexes();
indexNodes(indexes, list, nodes);
const imports = new Set<EdgeKind>(["imports"]);

test("nearestVisible climbs to the closest visible ancestor", () => {
  assert.equal(nearestVisible("s1", indexes, new Set(["s1", "f1"])), "s1");
  assert.equal(nearestVisible("s1", indexes, new Set(["f1", "dir"])), "f1");
  assert.equal(nearestVisible("s1", indexes, new Set(["dir"])), "dir");
  assert.equal(nearestVisible("s1", indexes, new Set()), null);
  assert.equal(nearestVisible("unknown", indexes, new Set(["dir"])), null);
});

test("merges lines between the same visible ends and adds counts", () => {
  const edges: CodeEdge[] = [
    { from: "s1", to: "s2", kind: "imports", count: 2 },
    { from: "s1", to: "f2", kind: "imports" },
  ];
  const lines = resolveLines(edges, indexes, new Set(["f1", "f2"]), imports);
  assert.equal(lines.length, 1);
  assert.deepEqual(lines[0], { from: "f1", to: "f2", kind: "imports", count: 3, confidence: "exact" });
});

test("drops filtered kinds, unplaceable ends and edges inside one visible item", () => {
  const edges: CodeEdge[] = [
    { from: "s1", to: "s2", kind: "calls" },
    { from: "s1", to: "missing", kind: "imports" },
    { from: "s1", to: "f1", kind: "imports" },
  ];
  assert.deepEqual(resolveLines(edges, indexes, new Set(["f1", "f2"]), imports), []);
});

test("keeps the weakest confidence, manual only when all are manual", () => {
  const visible = new Set(["f1", "f2"]);
  const mixed: CodeEdge[] = [
    { from: "s1", to: "s2", kind: "imports", confidence: "exact" },
    { from: "f1", to: "f2", kind: "imports", confidence: "heuristic" },
    { from: "f1", to: "s2", kind: "imports", confidence: "manual" },
  ];
  assert.equal(resolveLines(mixed, indexes, visible, imports)[0]?.confidence, "heuristic");
  const manual: CodeEdge[] = [
    { from: "s1", to: "s2", kind: "imports", confidence: "manual" },
    { from: "f1", to: "f2", kind: "imports", confidence: "manual" },
  ];
  assert.equal(resolveLines(manual, indexes, visible, imports)[0]?.confidence, "manual");
});
