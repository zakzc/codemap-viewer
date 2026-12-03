import assert from "node:assert/strict";
import { test } from "node:test";
import { loadFixture } from "../model/fixtures.ts";
import { hotspotScore } from "./hotspot.ts";
import { buildTreemap, commitCounts, layoutTreemap } from "./treemap.ts";

const nodes = [
  { id: "project:", kind: "project", name: "demo", parent: null },
  { id: "pkg:app", kind: "package", name: "app", parent: "project:" },
  { id: "dir:a", kind: "directory", name: "a", parent: "pkg:app" },
  { id: "file:a1", kind: "file", name: "a1.ts", path: "a/a1.ts", parent: "dir:a", metrics: { loc: 100 } },
  { id: "file:a2", kind: "file", name: "a2.py", path: "a/a2.py", parent: "dir:a", metrics: { loc: 300 } },
  { id: "file:nosize", kind: "file", name: "n.ts", path: "n.ts", parent: "pkg:app" },
  { id: "sym:a1#X", kind: "function", name: "X", parent: "file:a1" },
  { id: "ext:react", kind: "external", name: "react", parent: "project:" },
];
const history = [
  { hash: "1", date: "2026-01-01", subject: "x", files: ["file:a1", "file:a2"] },
  { hash: "2", date: "2026-01-02", subject: "y", files: ["file:a1", "file:gone"] },
];
const load = () => loadFixture({ nodes, edges: [], history: { commits: history } });

test("a folder's size is the sum of its files; symbols and libraries are not cells", async () => {
  const map = await load();
  const root = buildTreemap(map, null);
  assert.equal(root?.id, "project:");
  const pkg = root?.children[0];
  assert.equal(pkg?.id, "pkg:app");
  const dir = pkg?.children.find((c) => c.id === "dir:a");
  assert.equal(dir?.loc, 400);
  assert.equal(dir?.children.length, 2);
  assert.ok(!JSON.stringify(root).includes("sym:a1#X"));
  assert.ok(!JSON.stringify(root).includes("ext:react"));
});

test("a file without loc is marked and still gets a minimum weight", async () => {
  const map = await load();
  const pkg = buildTreemap(map, "pkg:app");
  const file = pkg?.children.find((c) => c.id === "file:nosize");
  assert.equal(file?.loc, undefined);
  assert.ok((file?.weight ?? 0) > 0);
  assert.ok((file?.weight ?? 0) < 100);
});

test("a root id that is missing or not a folder gives nothing", async () => {
  const map = await load();
  assert.equal(buildTreemap(map, "nope"), undefined);
  assert.equal(buildTreemap(map, "sym:a1#X"), undefined);
});

test("commit counts are per file id", async () => {
  const map = await load();
  const counts = commitCounts(map.manifest.history);
  assert.equal(counts.get("file:a1"), 2);
  assert.equal(counts.get("file:a2"), 1);
  assert.equal(counts.get("file:nosize"), undefined);
});

test("layout places every cell inside the box, children inside their folder, and respects the depth", async () => {
  const map = await load();
  const root = buildTreemap(map, null);
  assert.ok(root);
  const placed = layoutTreemap(root, { x: 0, y: 0, w: 800, h: 500 }, 2);
  const byId = new Map(placed.map((p) => [p.id, p]));
  assert.ok(byId.has("pkg:app"));
  assert.ok(byId.has("dir:a"));
  assert.ok(!byId.has("file:a1"), "depth 2 stops at the directory");
  assert.equal(byId.get("dir:a")?.subdivided, false);
  const deep = layoutTreemap(root, { x: 0, y: 0, w: 800, h: 500 }, 4);
  const a1 = deep.find((p) => p.id === "file:a1");
  const dir = deep.find((p) => p.id === "dir:a");
  assert.ok(a1 && dir);
  assert.ok(a1.x >= dir.x && a1.y >= dir.y && a1.x + a1.w <= dir.x + dir.w + 1e-6 && a1.y + a1.h <= dir.y + dir.h + 1e-6);
  assert.ok(deep.every((p) => Number.isFinite(p.x + p.y + p.w + p.h)));
});

test("hotspot score: percentile of commits × (1 + files depending on it)", async () => {
  const map = await loadFixture({
    nodes: [...nodes, { id: "file:calm", kind: "file", name: "calm.ts", parent: "pkg:app" }, { id: "file:test", kind: "file", name: "t.test.ts", parent: "pkg:app" }],
    edges: [
      { from: "sym:a1#X", to: "file:a2", kind: "calls" },
      { from: "file:a1", to: "file:a2", kind: "imports" },
      { from: "file:nosize", to: "file:a2", kind: "imports" },
      { from: "file:test", to: "file:a1", kind: "tests" },
      { from: "file:a1", to: "sym:a1#X", kind: "calls" },
    ],
    history: { commits: [
      { hash: "1", date: "2026-01-01", subject: "x", files: ["file:a1", "file:a2", "file:nosize"] },
      { hash: "2", date: "2026-01-02", subject: "y", files: ["file:a1", "file:gone"] },
    ] },
  });
  // raw: a2 = 1 × 3 = 3, a1 = 2 × 1 = 2, nosize = 1 × 1 = 1; calm and test never changed (0).
  const scores = hotspotScore(map);
  assert.equal(scores.get("file:a2"), 1);
  assert.equal(scores.get("file:a1"), 4 / 5);
  assert.equal(scores.get("file:nosize"), 3 / 5);
  assert.equal(scores.has("file:calm"), false);
  assert.equal(scores.has("file:gone"), false);
});

test("hotspot score: equal files score the same, and without history there is nothing to colour", async () => {
  const tied = hotspotScore(await load());
  assert.equal(tied.get("file:a1"), 1);
  const even = await loadFixture({ nodes, edges: [], history: { commits: [{ hash: "1", date: "2026-01-01", subject: "x", files: ["file:a1", "file:a2"] }] } });
  assert.equal(hotspotScore(even).get("file:a1"), hotspotScore(even).get("file:a2"));
  assert.equal(hotspotScore(await loadFixture({ nodes, edges: [] })).size, 0);
});
