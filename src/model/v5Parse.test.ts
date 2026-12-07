import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseV5 } from "./v5Parse.ts";
import { isV5Kind } from "./v5Types.ts";

/** A minimal schema 5 map; `extra` replaces top-level keys. */
function v5(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    schemaVersion: 5,
    meta: { name: "demo" },
    root: "demo",
    nodes: {
      demo: { id: "demo", kind: "repo", name: "demo" },
      "demo/a.ts": { id: "demo/a.ts", kind: "file", name: "a.ts", parent: "demo" },
    },
    edges: {},
    ...extra,
  };
}

function parsed(raw: unknown) {
  const result = parseV5(raw);
  if (!result.ok) assert.fail(result.error);
  return result.value;
}

function errorOf(raw: unknown): string {
  const result = parseV5(raw);
  if (result.ok) assert.fail("expected an error");
  return result.error;
}

test("a minimal map parses with nothing skipped or warned", () => {
  const { detail, skipped } = parsed(v5());
  assert.equal(detail.root, "demo");
  assert.equal(detail.nodes.size, 2);
  assert.equal(detail.nodes.get("demo")?.parent, null);
  assert.equal(skipped, 0);
  assert.deepEqual(detail.warnings, { unknownKinds: 0, unknownEdges: 0, invalidFields: 0 });
});

test("a file that cannot be a schema 5 map fails, naming what is wrong", () => {
  assert.match(errorOf(null), /not a JSON object/);
  assert.match(errorOf(v5({ schemaVersion: 4 })), /schemaVersion 4/);
  assert.match(errorOf(v5({ nodes: [] })), /"nodes"/);
  assert.match(errorOf(v5({ edges: [] })), /"edges"/);
  assert.match(errorOf(v5({ meta: {} })), /"meta\.name"/);
  assert.match(errorOf(v5({ root: "gone" })), /"root".*gone/);
  assert.match(errorOf(v5({ root: undefined })), /"root"/);
});

test("malformed nodes are dropped and counted; the rest loads", () => {
  const { detail, skipped } = parsed(v5({
    nodes: {
      demo: { id: "demo", kind: "repo", name: "demo" },
      noKind: { id: "noKind", name: "x" },
      noName: { id: "noName", kind: "file" },
      noId: { kind: "file", name: "x" },
      keyDiffers: { id: "other", kind: "file", name: "x" },
      text: "not a node",
    },
  }));
  assert.deepEqual([...detail.nodes.keys()], ["demo"]);
  assert.equal(skipped, 5);
});

test("malformed edges and edges to missing nodes are dropped and counted", () => {
  const edge = (id: string, extra: Record<string, unknown> = {}) => ({ id, type: "imports", from: "demo/a.ts", to: "demo", ...extra });
  const { detail, skipped } = parsed(v5({
    edges: {
      good: edge("good"),
      noType: edge("noType", { type: undefined }),
      noFrom: edge("noFrom", { from: undefined }),
      noTo: edge("noTo", { to: undefined }),
      dangling: edge("dangling", { to: "gone" }),
      keyDiffers: edge("other"),
      empty: null,
    },
  }));
  assert.deepEqual(detail.edges.map((item) => item.id), ["good"]);
  assert.equal(skipped, 6);
});

function sample() {
  const path = new URL("../../docs/NewCodemapJson/sample-react-app.json", import.meta.url);
  return JSON.parse(readFileSync(path, "utf8"));
}

test("the sample map loads whole", () => {
  const { detail, skipped } = parsed(sample());
  assert.equal(detail.nodes.size, 89);
  assert.equal(detail.edges.length, 91);
  assert.equal(skipped, 0);
  assert.deepEqual(detail.warnings, { unknownKinds: 0, unknownEdges: 0, invalidFields: 0 });
});

test("every field of every sample node and edge is kept", () => {
  const raw = sample();
  const { detail } = parsed(raw);
  const empty = { parent: null, meta: {}, effects: [], effectsTransitive: [], features: [], featuresTransitive: [] };
  for (const [id, node] of Object.entries<object>(raw.nodes)) assert.deepEqual(detail.nodes.get(id), { ...empty, ...node }, id);
  assert.deepEqual(detail.edges, Object.values(raw.edges));
});

test("the sample's meta, profiles and taxonomy are kept", () => {
  const raw = sample();
  const { detail } = parsed(raw);
  assert.deepEqual(detail.meta, raw.meta);
  assert.deepEqual(detail.profiles, raw.profiles);
  const { flow, ...taxonomy } = raw.taxonomy;
  const { stateFlow, ...rules } = flow;
  assert.deepEqual(detail.taxonomy, { ...taxonomy, flow: { ...rules, stateFlow: stateFlow.steps } });
});

/** The minimal map with one extra node, `n`, built from `fields`. */
function withNode(fields: Record<string, unknown>) {
  const nodes = { ...(v5().nodes as object), n: { id: "n", kind: "function", name: "n", parent: "demo", ...fields } };
  const { detail, skipped } = parsed(v5({ nodes }));
  assert.equal(skipped, 0);
  const node = detail.nodes.get("n");
  assert.ok(node);
  return { node, warnings: detail.warnings };
}

test("a wrong optional field is dropped alone and counted", () => {
  const { node, warnings } = withNode({
    parent: 3, file: 1, order: -1, range: { startLine: 1 }, meta: [], effects: "network", effectsTransitive: ["fs", 2],
    metrics: { callers: "many", callees: 2 }, role: { primary: "api" }, features: [{ id: "f" }], featuresTransitive: ["f"],
    importance: { key: "yes", reasons: [] },
  });
  assert.deepEqual(node, {
    id: "n", kind: "function", name: "n", parent: null, meta: {}, effects: [], effectsTransitive: ["fs"],
    metrics: { callees: 2 }, features: [], featuresTransitive: ["f"],
  });
  assert.equal(warnings.invalidFields, 11);
});

test("bad parts inside a role are dropped without losing the role", () => {
  const role = { primary: "api", secondary: [1, "ui"], confidence: 0.5, source: "rule", signals: [{ type: "kind" }, { type: "kind", detail: "d", ref: 4 }] };
  const { node, warnings } = withNode({ role });
  assert.deepEqual(node.role, { primary: "api", secondary: ["ui"], confidence: 0.5, source: "rule", signals: [{ type: "kind", detail: "d" }] });
  assert.equal(warnings.invalidFields, 3);
});

test("a wrong typed meta field of a profile kind is dropped; unknown values and other keys stay", () => {
  const meta = { routeKind: "brand-new-kind", path: 7, params: "id", extra: { nested: [1] } };
  const { node, warnings } = withNode({ kind: "route", meta });
  assert.ok(isV5Kind(node, "route"));
  assert.deepEqual(node.meta, { routeKind: "brand-new-kind", extra: { nested: [1] } });
  assert.equal(warnings.invalidFields, 2);
});

test("meta of other kinds is kept as written", () => {
  const { node, warnings } = withNode({ meta: { path: 7 } });
  assert.deepEqual(node.meta, { path: 7 });
  assert.equal(warnings.invalidFields, 0);
});

test("a wrong edge field is dropped alone; an unknown confidence is kept", () => {
  const edge = (id: string, extra: Record<string, unknown>) => ({ id, type: "calls", from: "demo/a.ts", to: "demo", ...extra });
  const { detail } = parsed(v5({ edges: { a: edge("a", { confidence: "guess", loc: { file: "demo/a.ts" }, meta: 1 }), b: edge("b", { confidence: 2 }) } }));
  assert.deepEqual(detail.edges[0], { id: "a", type: "calls", from: "demo/a.ts", to: "demo", confidence: "guess", meta: {} });
  assert.equal(detail.edges[1]?.confidence, undefined);
  assert.equal(detail.warnings.invalidFields, 3);
});

test("a colour hint that is not #rrggbb is dropped; bad taxonomy entries are counted", () => {
  const { detail } = parsed(v5({
    taxonomy: {
      roles: [{ id: "api", label: "API", colorHint: "red;}", detect: {} }, { id: "ui", label: "UI", colorHint: "#A23B72" }, { id: "x" }],
      effects: {},
    },
  }));
  assert.deepEqual(detail.taxonomy.roles, [
    { id: "api", label: "API", detect: {} },
    { id: "ui", label: "UI", colorHint: "#A23B72", detect: {} },
  ]);
  assert.deepEqual(detail.taxonomy.effects, []);
  assert.equal(detail.warnings.invalidFields, 3);
});

test("unknown node kinds and edge types are kept and counted", () => {
  const { detail, skipped } = parsed(v5({
    nodes: { demo: { id: "demo", kind: "repo", name: "demo" }, w: { id: "w", kind: "widget", name: "w", parent: "demo" } },
    edges: { e: { id: "e", type: "teleports", from: "w", to: "demo" } },
  }));
  assert.equal(detail.nodes.get("w")?.kind, "widget");
  assert.equal(detail.edges[0]?.type, "teleports");
  assert.equal(skipped, 0);
  assert.equal(detail.warnings.unknownKinds, 1);
  assert.equal(detail.warnings.unknownEdges, 1);
});

test("hostile keys and kinds cannot reach object prototypes", () => {
  const raw = JSON.parse('{"schemaVersion":5,"meta":{"name":"x"},"root":"__proto__","edges":{},"nodes":{"__proto__":{"id":"__proto__","kind":"toString","name":"n","meta":{"__proto__":{"polluted":true}}}}}');
  const { detail } = parsed(raw);
  assert.equal(detail.nodes.get("__proto__")?.kind, "toString");
  assert.equal(detail.warnings.unknownKinds, 1);
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
});

test("an object where the error message expects a value does not make parsing throw", () => {
  const hostile = JSON.parse('{"toString":1,"valueOf":1}');
  assert.match(errorOf(v5({ root: hostile })), /"root"/);
  assert.match(errorOf(v5({ schemaVersion: hostile })), /schemaVersion/);
});
