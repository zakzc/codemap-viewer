import assert from "node:assert/strict";
import { test } from "node:test";
import { doc } from "./fixtures.ts";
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
