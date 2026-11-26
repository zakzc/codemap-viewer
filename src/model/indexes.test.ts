import assert from "node:assert/strict";
import { test } from "node:test";
import { createIndexes, indexEdges, indexNodes } from "./indexes.ts";
import type { CodeEdge, CodeNode } from "./types.ts";

function node(id: string, parent: string | null): CodeNode {
  return { id, kind: "file", name: id, parent };
}

function build(list: CodeNode[]) {
  const nodes = new Map(list.map((item) => [item.id, item]));
  const indexes = createIndexes();
  indexNodes(indexes, list, nodes);
  return indexes;
}

test("indexes children and ancestors nearest first", () => {
  const indexes = build([node("a", null), node("b", "a"), node("c", "b")]);
  assert.deepEqual(indexes.childrenByParent.get("a"), ["b"]);
  assert.deepEqual(indexes.ancestors.get("c"), ["b", "a"]);
  assert.deepEqual(indexes.ancestors.get("a"), []);
});

test("stops at a missing parent", () => {
  const indexes = build([node("b", "ghost")]);
  assert.deepEqual(indexes.ancestors.get("b"), []);
});

test("survives a parent cycle", () => {
  const indexes = build([node("a", "b"), node("b", "a")]);
  assert.deepEqual(indexes.ancestors.get("a"), ["b"]);
});

test("indexes edges by both ends", () => {
  const edge: CodeEdge = { from: "a", to: "b", kind: "imports" };
  const indexes = createIndexes();
  indexEdges(indexes, [edge]);
  assert.deepEqual(indexes.outgoing.get("a"), [edge]);
  assert.deepEqual(indexes.incoming.get("b"), [edge]);
});
