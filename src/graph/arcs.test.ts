import assert from "node:assert/strict";
import { test } from "node:test";
import { loadFixture } from "../model/fixtures.ts";
import { resolveLines } from "../model/resolve.ts";
import { DEFAULT_KIND_FILTER } from "../model/types.ts";
import type { NodeId } from "../model/types.ts";
import { arcEdges, arcItems, arcLayout, arcNodeIds, cycleIds } from "./arcs.ts";

const nodes = [
  { id: "project:", kind: "project", name: "demo", parent: null },
  { id: "pkg:app", kind: "package", name: "app", parent: "project:" },
  { id: "dir:a", kind: "directory", name: "a", parent: "pkg:app" },
  { id: "dir:b", kind: "directory", name: "b", parent: "pkg:app" },
  { id: "file:a1", kind: "file", name: "a1.ts", parent: "dir:a" },
  { id: "file:a2", kind: "file", name: "a2.ts", parent: "dir:a" },
  { id: "file:b1", kind: "file", name: "b1.ts", parent: "dir:b" },
  { id: "file:root", kind: "file", name: "root.ts", parent: "pkg:app" },
  { id: "sym:a1#X", kind: "function", name: "X", parent: "file:a1" },
  { id: "asset:logo", kind: "asset", name: "logo.png", parent: "dir:a" },
  { id: "ext:react", kind: "external", name: "react", parent: "project:" },
];
const edges = [
  { from: "file:a1", to: "file:b1", kind: "imports", count: 4 },
  { from: "file:b1", to: "file:a2", kind: "imports" },
  { from: "sym:a1#X", to: "file:a2", kind: "calls" },
  { from: "file:a2", to: "file:a1", kind: "imports" },
  { from: "file:root", to: "file:a1", kind: "imports" },
  { from: "file:a1", to: "ext:react", kind: "imports" },
  { from: "file:a1", to: "asset:logo", kind: "imports" },
];
const load = () => loadFixture({ nodes, edges });

test("files, directories and packages are listed in tree order; assets and symbols are not", async () => {
  const map = await load();
  assert.deepEqual(arcNodeIds(map, "file", false), ["file:a1", "file:a2", "file:b1", "file:root"]);
  assert.deepEqual(arcNodeIds(map, "directory", false), ["dir:a", "dir:b", "file:root"]);
  assert.deepEqual(arcNodeIds(map, "package", false), ["pkg:app"]);
});

test("directory level lists nested directories that have files of their own", async () => {
  const map = await loadFixture({ nodes: [
    { id: "project:", kind: "project", name: "p", parent: null },
    { id: "pkg:app", kind: "package", name: "app", parent: "project:" },
    { id: "dir:src", kind: "directory", name: "src", parent: "pkg:app" },
    { id: "dir:src/ui", kind: "directory", name: "ui", parent: "dir:src" },
    { id: "dir:src/empty", kind: "directory", name: "empty", parent: "dir:src" },
    { id: "dir:src/ui/deep", kind: "directory", name: "deep", parent: "dir:src/ui" },
    { id: "file:src/main", kind: "file", name: "main.ts", parent: "dir:src" },
    { id: "file:src/ui/a", kind: "file", name: "a.ts", parent: "dir:src/ui" },
    { id: "file:src/ui/deep/b", kind: "file", name: "b.ts", parent: "dir:src/ui/deep" },
  ], edges: [] });
  assert.deepEqual(arcNodeIds(map, "directory", false), ["dir:src", "dir:src/ui", "dir:src/ui/deep"]);
  // tree order = the order the codemap lists the children (here the sub-directories come before the files)
  assert.deepEqual(arcNodeIds(map, "file", false), ["file:src/ui/deep/b", "file:src/ui/a", "file:src/main"]);
});

test("libraries come first, only when included", async () => {
  const map = await load();
  assert.deepEqual(arcNodeIds(map, "package", true), ["ext:react", "pkg:app"]);
  assert.ok(!arcNodeIds(map, "file", false).includes("ext:react"));
});

test("a map with no project or no matching level gives an empty axis without throwing", async () => {
  const empty = await loadFixture({ nodes: [], edges: [] });
  assert.deepEqual(arcNodeIds(empty, "file", true), []);
  const flat = await loadFixture({ nodes: [{ id: "project:", kind: "project", name: "p", parent: null }], edges: [] });
  assert.deepEqual(arcNodeIds(flat, "directory", false), []);
});

test("lines join the nearest items, merge counts and drop what collapses into one item", async () => {
  const map = await load();
  const ids = new Set(arcNodeIds(map, "directory", false));
  const lines = resolveLines(arcEdges(map, ids), map.indexes, ids, DEFAULT_KIND_FILTER);
  const aToB = lines.find((line) => line.from === "dir:a" && line.to === "dir:b");
  assert.equal(aToB?.count, 4);
  assert.ok(lines.some((line) => line.from === "file:root" && line.to === "dir:a"));
  assert.ok(!lines.some((line) => line.from === line.to));
});

test("libraries are dropped from the lines unless they are on the axis", async () => {
  const map = await load();
  const without = new Set(arcNodeIds(map, "file", false));
  assert.ok(!arcEdges(map, without).some((edge) => edge.to === "ext:react"));
  const withLibs = new Set(arcNodeIds(map, "file", true));
  assert.ok(arcEdges(map, withLibs).some((edge) => edge.to === "ext:react"));
});

test("cycles: items that reach each other over imports and renders lines", async () => {
  const map = await load();
  const ids = new Set(arcNodeIds(map, "file", false));
  const lines = resolveLines(arcEdges(map, ids), map.indexes, ids, DEFAULT_KIND_FILTER);
  assert.deepEqual([...cycleIds(lines)].sort(), ["file:a1", "file:a2", "file:b1"]);
  assert.deepEqual([...cycleIds(lines.filter((line) => line.kind !== "imports"))], []);
});

test("items carry fan-in, fan-out and whether they are in a cycle", async () => {
  const map = await load();
  const ids = arcNodeIds(map, "file", false);
  const set = new Set(ids);
  const lines = resolveLines(arcEdges(map, set), map.indexes, set, DEFAULT_KIND_FILTER);
  const items = arcItems(map, ids, lines);
  const a1 = items.find((item) => item.id === "file:a1");
  assert.deepEqual([a1?.fanIn, a1?.fanOut, a1?.inCycle], [2, 1, true]);
  const root = items.find((item) => item.id === "file:root");
  assert.deepEqual([root?.fanIn, root?.fanOut, root?.inCycle], [0, 1, false]);
  assert.equal(items.map((item) => item.name).join(), "a1.ts,a2.ts,b1.ts,root.ts");
});

test("the layout puts items on one axis, arcs above it, thicker for more links, and caps the arc height", () => {
  const ids: NodeId[] = ["a", "b", "c"];
  const items = ids.map((id) => ({ id, name: id, kind: "file" as const, fanIn: 1, fanOut: 1, inCycle: false }));
  const lines = [
    { from: "a", to: "b", kind: "imports" as const, count: 1, confidence: "exact" as const },
    { from: "a", to: "c", kind: "imports" as const, count: 64, confidence: "exact" as const },
    { from: "c", to: "a", kind: "imports" as const, count: 1, confidence: "exact" as const },
    { from: "a", to: "ghost", kind: "imports" as const, count: 1, confidence: "exact" as const },
  ];
  const layout = arcLayout(items, lines, new Set(["a", "c"]));
  const ax = layout.positions.get("a")?.x ?? 0;
  const bx = layout.positions.get("b")?.x ?? 0;
  const cx = layout.positions.get("c")?.x ?? 0;
  assert.ok(ax < bx && bx < cx);
  assert.equal(layout.arcs.length, 3);
  const ab = layout.arcs.find((arc) => arc.to === "b");
  const ac = layout.arcs.find((arc) => arc.to === "c" && arc.from === "a");
  assert.ok((ac?.thickness ?? 0) > (ab?.thickness ?? 0));
  assert.ok(layout.arcs.every((arc) => arc.thickness <= 6));
  assert.equal(ac?.inCycle, true);
  assert.equal(ab?.inCycle, false);
  assert.ok(layout.axisY > 0 && layout.width > cx);
  assert.deepEqual(arcLayout([], [], new Set<string>()).arcs, []);
});
