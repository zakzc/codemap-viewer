import assert from "node:assert/strict";
import { test } from "node:test";
import { cycleMembers, stronglyConnected } from "./scc.ts";

const edge = (from: string, to: string) => ({ from, to });
const sorted = (groups: string[][]) => groups.map((group) => [...group].sort()).sort((a, b) => (a[0] ?? "").localeCompare(b[0] ?? ""));

test("finds the groups of nodes that reach each other", () => {
  const groups = stronglyConnected(["a", "b", "c", "d", "e"], [edge("a", "b"), edge("b", "c"), edge("c", "a"), edge("c", "d"), edge("d", "e"), edge("e", "d")]);
  assert.deepEqual(sorted(groups), [["a", "b", "c"], ["d", "e"]]);
});

test("a chain, a disconnected node and edges to unknown nodes make no group of two or more", () => {
  const groups = stronglyConnected(["a", "b", "c", "z"], [edge("a", "b"), edge("b", "c"), edge("c", "nope")]);
  assert.deepEqual(groups.filter((group) => group.length > 1), []);
  assert.equal(groups.length, 4);
});

test("a self-loop is not a cycle between nodes", () => {
  assert.deepEqual([...cycleMembers(["a", "b"], [edge("a", "a"), edge("a", "b")])], []);
});

test("cycleMembers lists the nodes of every group of two or more", () => {
  const members = cycleMembers(["a", "b", "c", "d"], [edge("a", "b"), edge("b", "a"), edge("c", "d")]);
  assert.deepEqual([...members].sort(), ["a", "b"]);
});

test("a very long chain and a very long ring do not overflow the stack", () => {
  const ids = Array.from({ length: 20000 }, (_, index) => `n${index}`);
  const chain = ids.slice(1).map((id, index) => edge(ids[index] as string, id));
  assert.equal(stronglyConnected(ids, chain).length, ids.length);
  const ring = [...chain, edge(ids[ids.length - 1] as string, ids[0] as string)];
  const groups = stronglyConnected(ids, ring);
  assert.equal(groups.length, 1);
  assert.equal(groups[0]?.length, ids.length);
});
