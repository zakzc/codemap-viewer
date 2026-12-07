import assert from "node:assert/strict";
import { test } from "node:test";
import { doc, v5Doc } from "./fixtures.ts";
import { parseCodemapText, parseDocument } from "./loader.ts";

test("rejects non-objects and other formats", () => {
  assert.equal(parseDocument(null).ok, false);
  assert.equal(parseDocument([]).ok, false);
  assert.equal(parseDocument({ format: "codemap/2" }).ok, false);
});

test("reports invalid JSON without throwing", () => {
  const result = parseCodemapText("{nope");
  assert.equal(result.ok, false);
});

test("parses a valid document", () => {
  const result = parseDocument(doc());
  assert.ok(result.ok);
  assert.equal(result.value.doc.nodes.length, 5);
  assert.equal(result.value.doc.edges[0]?.count, 2);
  assert.equal(result.value.skipped, 0);
});

test("skips malformed nodes and edges and counts them", () => {
  const result = parseDocument(doc({
    nodes: [
      { id: "project:", kind: "project", name: "demo", parent: null },
      { id: "x", kind: "bogus", name: "x", parent: null },
      { id: "y", kind: "file", name: "y" },
      "text",
    ],
    edges: [
      { from: "a", to: "b", kind: "imports", confidence: "wrong", count: 0 },
      { from: "a", kind: "imports" },
    ],
  }));
  assert.ok(result.ok);
  assert.equal(result.value.doc.nodes.length, 1);
  assert.equal(result.value.doc.edges.length, 1);
  assert.equal(result.value.doc.edges[0]?.confidence, undefined);
  assert.equal(result.value.doc.edges[0]?.count, undefined);
  assert.equal(result.value.skipped, 4);
});

test("tolerates missing or wrongly typed sections", () => {
  const result = parseDocument({ format: "codemap/1", nodes: "no", edges: null, features: 3 });
  assert.ok(result.ok);
  assert.deepEqual(result.value.doc.nodes, []);
  assert.deepEqual(result.value.doc.features, []);
  assert.equal(result.value.doc.project, undefined);
});

test("keeps valid feature members only", () => {
  const result = parseDocument(doc({
    features: [{
      id: "feature:x", name: "X",
      members: [
        { node: "file:src/a.ts", role: "entry", distance: 0 },
        { node: "file:src/b.ts", role: "nope" },
      ],
    }],
  }));
  assert.ok(result.ok);
  assert.equal(result.value.doc.features[0]?.members.length, 1);
});

test("drops data nothing uses at load", () => {
  const result = parseDocument(doc({
    generator: { name: "codemap", version: "0.1.0", generatedAt: "2026-11-26T13:19:17Z" },
    project: { name: "demo", root: ".", remote: "r", commit: "abc", languages: ["typescript"], entrypoints: ["file:a"] },
    nodes: [{
      id: "file:a", kind: "file", name: "a", parent: null, lang: "typescript", hash: "sha256:x",
      tags: ["entry", "other", "hub"],
      metrics: { loc: 5, fanIn: 1, fanOut: 2, children: 3, commits: 4, hiddenSymbols: 1 },
      meta: { lazy: true, category: "ui", version: "^1", hooks: ["useState"], props: [], params: [], async: true, entryDepth: 0, ecosystem: "npm", lastChanged: "2026-11-17" },
    }],
    edges: [
      { from: "file:a", to: "file:a", kind: "changes-with", count: 3 },
      {
        from: "file:a", to: "file:b", kind: "imports",
        at: [{ path: "a.ts", line: 1 }, { path: "a.ts", line: 9 }],
        meta: { names: ["x"], typeOnly: true, conditional: true },
      },
    ],
    features: [{ id: "f", name: "F", source: "config", seeds: ["file:a"], commits: ["abc"], members: [] }],
    diagnostics: [{ level: "info", code: "skipped-file", message: "Skipped: ignored" }],
    rollups: [{ from: "dir:a", to: "dir:b", kind: "imports", count: 2 }],
  }));
  assert.ok(result.ok);
  const { doc: parsed, skipped } = result.value;
  assert.equal(skipped, 0);
  assert.deepEqual(parsed.edges.map((edge) => edge.kind), ["imports"]);
  assert.deepEqual(parsed.edges[0]?.at, { path: "a.ts", line: 1 });
  assert.deepEqual(parsed.edges[0]?.meta, { conditional: true });
  assert.deepEqual(parsed.nodes[0]?.tags, ["entry", "hub"]);
  assert.deepEqual(parsed.nodes[0]?.metrics, { loc: 5, fanIn: 1, fanOut: 2, hiddenSymbols: 1 });
  assert.deepEqual(parsed.nodes[0]?.meta, { lazy: true, category: "ui", version: "^1" });
  assert.ok(!("lang" in (parsed.nodes[0] ?? {})) && !("hash" in (parsed.nodes[0] ?? {})));
  assert.deepEqual(parsed.project, { name: "demo", remote: "r", commit: "abc", entrypoints: ["file:a"] });
  assert.ok(!("source" in (parsed.features[0] ?? {})) && !("seeds" in (parsed.features[0] ?? {})));
  assert.ok(!("diagnostics" in parsed) && !("generator" in parsed));
  assert.deepEqual(parsed.rollups, []);
});

test("keeps rollups when the map has shards", () => {
  const result = parseDocument(doc({
    shards: [{ id: "s", path: "shards/s.json", root: "dir:a" }],
    rollups: [{ from: "dir:a", to: "dir:b", kind: "imports", count: 2 }],
  }));
  assert.ok(result.ok);
  assert.equal(result.value.doc.rollups.length, 1);
});

test("a schema 5 map takes its own path and keeps its full data", () => {
  const result = parseDocument(v5Doc({ nodes: [{ id: "s", kind: "scope", name: "s", parent: "demo/a.ts" }] }));
  assert.ok(result.ok);
  assert.deepEqual(result.value.doc.nodes.map((node) => node.kind), ["project", "file"]);
  assert.equal(result.value.doc.detail?.nodes.size, 3);
});

test("a codemap/1 map carries no schema 5 data", () => {
  const result = parseDocument(doc());
  assert.ok(result.ok);
  assert.equal(result.value.doc.detail, undefined);
});

test("an unsupported file is refused, naming what was found and both formats", () => {
  const errorOf = (raw: unknown) => {
    const result = parseDocument(raw);
    return result.ok ? "" : result.error;
  };
  for (const [raw, found] of [
    [{ schemaVersion: 4 }, /schemaVersion 4/],
    [{ format: "codemap/2" }, /format "codemap\/2"/],
    [{}, /neither/],
  ] as const) {
    const error = errorOf(raw);
    assert.match(error, found);
    assert.match(error, /"codemap\/1".*schemaVersion 5/);
  }
});
