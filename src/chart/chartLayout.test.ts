import assert from "node:assert/strict";
import { test } from "node:test";
import { buildNestedBoxes } from "../nested/nestedBoxes.ts";
import type { TreeRow } from "../tree/treeRows.ts";
import { NODE_H, NODE_W, layoutChart } from "./chartLayout.ts";

const row = (id: string, depth: number, kind: TreeRow["kind"] = "directory"): TreeRow => ({ id, kind, name: id, depth, canExpand: false, expanded: false, badges: [], hasNote: false });
const chart = (rows: TreeRow[]) => layoutChart(buildNestedBoxes(rows));

test("leaves sit side by side without overlapping; a parent is centred over its children, one tier lower down", () => {
  const out = chart([row("p", 0, "project"), row("a", 1), row("a1", 2, "file"), row("a2", 2, "file"), row("b", 1, "file")]);
  const at = new Map(out.nodes.map((n) => [n.id, n]));
  const [a1, a2, b, a, p] = ["a1", "a2", "b", "a", "p"].map((id) => at.get(id));
  assert.ok(a1 && a2 && b && a && p);
  assert.ok(a2.x >= a1.x + NODE_W && b.x >= a2.x + NODE_W);
  assert.equal(a.x + NODE_W / 2, (a1.x + a2.x + NODE_W) / 2);
  assert.equal(p.x + NODE_W / 2, (a.x + b.x + NODE_W) / 2);
  assert.ok(a.y > p.y && a1.y > a.y);
  assert.equal(a2.y, a1.y);
});

test("one link per parent-child pair, drawn with horizontal and vertical segments only", () => {
  const out = chart([row("p", 0), row("a", 1), row("b", 1), row("c", 1)]);
  assert.equal(out.links.length, 3);
  for (const link of out.links) {
    const steps = link.d.match(/[MHV][^MHV]*/g) ?? [];
    assert.ok(steps.length >= 2);
    assert.ok(steps.every((step) => /^[MHV]/.test(step)));
    assert.ok(!/[LCQ]/.test(link.d));
  }
});

test("tiers are labelled by depth with the kind of the first node there", () => {
  const out = chart([row("p", 0, "project"), row("a", 1, "package"), row("f", 2, "file")]);
  assert.deepEqual(out.tiers.map((t) => t.label), ["TIER 0 · PROJECT", "TIER 1 · PACKAGE", "TIER 2 · FILE"]);
  assert.ok(out.tiers[1] && out.tiers[0] && out.tiers[1].y > out.tiers[0].y);
});

test("several roots (Libraries and the project) are laid out side by side", () => {
  const out = chart([row("libraries", 0), row("l1", 1), row("p", 0), row("a", 1)]);
  const at = new Map(out.nodes.map((n) => [n.id, n]));
  assert.ok((at.get("p")?.x ?? 0) >= (at.get("libraries")?.x ?? 0) + NODE_W);
  assert.equal(at.get("p")?.y, at.get("libraries")?.y);
});

test("empty input and a very deep chain are fine; size covers every node", () => {
  assert.deepEqual(chart([]).nodes, []);
  const deep = chart(Array.from({ length: 3000 }, (_, d) => row(`n${d}`, d)));
  assert.equal(deep.nodes.length, 3000);
  assert.ok(deep.nodes.every((n) => n.x + NODE_W <= deep.width && n.y + NODE_H <= deep.height));
  assert.ok(deep.nodes.every((n) => Number.isFinite(n.x + n.y)));
});
