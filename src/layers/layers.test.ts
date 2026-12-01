import assert from "node:assert/strict";
import { test } from "node:test";
import { loadFixture } from "../model/fixtures.ts";
import { NODE_KINDS } from "../model/types.ts";
import { LAYERS, fileLayers, layerEdges, layerGroups, layerOf, layoutLayers } from "./layers.ts";

const nodes = [
  { id: "project:", kind: "project", name: "demo", parent: null },
  { id: "pkg:web", kind: "package", name: "web", parent: "project:" },
  { id: "pkg:api", kind: "package", name: "api", parent: "project:" },
  { id: "file:web/App.tsx", kind: "file", name: "App.tsx", parent: "pkg:web" },
  { id: "file:web/util.ts", kind: "file", name: "util.ts", parent: "pkg:web" },
  { id: "file:api/srv.ts", kind: "file", name: "srv.ts", parent: "pkg:api" },
  { id: "file:api/empty.ts", kind: "file", name: "empty.ts", parent: "pkg:api" },
  { id: "sym:App", kind: "component", name: "App", parent: "file:web/App.tsx" },
  { id: "sym:Btn", kind: "component", name: "Btn", parent: "file:web/App.tsx" },
  { id: "sym:fmt", kind: "function", name: "fmt", parent: "file:web/util.ts" },
  { id: "sym:get", kind: "endpoint", name: "get", parent: "file:api/srv.ts" },
  { id: "ext:react", kind: "external", name: "react", parent: "project:" },
];
const edges = [
  { from: "file:web/App.tsx", to: "file:web/util.ts", kind: "imports", count: 3 },
  { from: "file:web/util.ts", to: "file:web/App.tsx", kind: "imports" },
  { from: "file:web/util.ts", to: "file:api/srv.ts", kind: "imports" },
  { from: "file:api/srv.ts", to: "file:api/empty.ts", kind: "imports" },
  { from: "file:web/App.tsx", to: "ext:react", kind: "imports" },
];

test("layerOf decides every node kind (exhaustive) and keeps structure kinds out", () => {
  for (const kind of NODE_KINDS) assert.doesNotThrow(() => layerOf(kind));
  assert.equal(layerOf("component"), "ui");
  assert.equal(layerOf("hook"), "ui");
  assert.equal(layerOf("function"), "logic");
  assert.equal(layerOf("store"), "logic");
  assert.equal(layerOf("endpoint"), "server");
  assert.equal(layerOf("command"), "server");
  assert.equal(layerOf("external"), "libraries");
  assert.equal(layerOf("directory"), undefined);
  assert.equal(layerOf("file"), undefined);
});

test("a file takes the layer most of its symbols have, a tie goes to the upper layer, no symbols = logic", async () => {
  const map = await loadFixture({ nodes, edges });
  const layers = fileLayers(map, ["file:web/App.tsx", "file:web/util.ts", "file:api/srv.ts", "file:api/empty.ts", "ext:react"]);
  assert.equal(layers.get("file:web/App.tsx"), "ui");
  assert.equal(layers.get("file:web/util.ts"), "logic");
  assert.equal(layers.get("file:api/srv.ts"), "server");
  assert.equal(layers.get("file:api/empty.ts"), "logic");
  assert.equal(layers.get("ext:react"), "libraries");
});

test("bands come in order, files are grouped by package, empty bands are dropped", async () => {
  const map = await loadFixture({ nodes, edges });
  const ids = ["file:web/App.tsx", "file:web/util.ts", "file:api/srv.ts", "file:api/empty.ts"];
  const bands = layerGroups(map, ids, fileLayers(map, ids));
  assert.deepEqual(bands.map((b) => b.id), ["ui", "logic", "server"]);
  const logic = bands.find((b) => b.id === "logic");
  assert.deepEqual(logic?.groups.map((g) => g.name), ["web", "api"]);
  assert.deepEqual(LAYERS.map((l) => l.id), ["ui", "logic", "server", "libraries"]);
});

test("layer arrows add up the counts; against the flow = from a lower layer to a higher one; same-layer lines are left out", () => {
  const layerById = new Map([["a", "ui"], ["b", "logic"], ["c", "server"], ["d", "logic"]] as const);
  const lines = [
    { key: "1", from: "a", to: "b", kind: "imports", count: 3 },
    { key: "2", from: "a", to: "b", kind: "calls", count: 1 },
    { key: "3", from: "c", to: "a", kind: "imports", count: 1 },
    { key: "4", from: "b", to: "d", kind: "imports", count: 5 },
    { key: "5", from: "b", to: "zzz", kind: "imports", count: 1 },
  ];
  const result = layerEdges(lines, layerById);
  assert.equal(result.length, 2);
  const down = result.find((e) => e.from === "ui" && e.to === "logic");
  assert.equal(down?.count, 4);
  assert.equal(down?.against, false);
  const up = result.find((e) => e.from === "server" && e.to === "ui");
  assert.equal(up?.against, true);
});

test("layout puts chips inside their band, bands do not overlap, and nothing is NaN", async () => {
  const map = await loadFixture({ nodes, edges });
  const ids = ["file:web/App.tsx", "file:web/util.ts", "file:api/srv.ts", "file:api/empty.ts"];
  const bands = layerGroups(map, ids, fileLayers(map, ids));
  const layout = layoutLayers(bands, 600);
  assert.equal(layout.bands.length, 3);
  for (let i = 1; i < layout.bands.length; i += 1) {
    const prev = layout.bands[i - 1];
    const band = layout.bands[i];
    assert.ok(prev && band && band.y >= prev.y + prev.h);
  }
  for (const chip of layout.chips) {
    const band = layout.bands.find((b) => b.id === chip.layer);
    assert.ok(band && chip.y >= band.y && chip.y + chip.h <= band.y + band.h && chip.x + chip.w <= 600 + 1e-6);
    assert.ok(Number.isFinite(chip.x + chip.y));
  }
  assert.equal(layout.chips.length, 4);
  assert.deepEqual(layoutLayers([], 600).bands, []);
});
