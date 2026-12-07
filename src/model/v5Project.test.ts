import assert from "node:assert/strict";
import { test } from "node:test";
import { v5Doc, v5Sample } from "./fixtures.ts";
import { parseV5 } from "./v5Parse.ts";
import { projectV5, warningNotes } from "./v5Project.ts";
import type { CodeNode } from "./types.ts";

function projected(raw: unknown) {
  const result = parseV5(raw);
  if (!result.ok) assert.fail(result.error);
  return projectV5(result.value);
}

/** The projected nodes of a map, by id. */
function nodesOf(raw: unknown): Map<string, CodeNode> {
  return new Map(projected(raw).doc.nodes.map((node) => [node.id, node]));
}

/** A map with the repo, `demo/a.ts` and the given extra nodes (`[id, kind, parent]`). */
function mapWith(...extra: [string, string, string?][]) {
  return v5Doc({ nodes: extra.map(([id, kind, parent]) => ({ id, kind, name: id, parent: parent ?? "demo/a.ts" })) });
}

const SHOWN: [string, string][] = [
  ["directory", "directory"], ["file", "file"], ["component", "component"], ["hook", "hook"], ["function", "function"],
  ["class", "class"], ["route", "route"], ["interface", "type"], ["slice", "store"], ["context", "store"],
  ["action", "function"], ["reducer", "function"], ["selector", "function"], ["endpointRef", "endpoint"],
];
const FOLDED = ["import", "parameter", "variable", "property", "field", "method", "scope", "effect", "state", "styleRule", "styleToken", "widget"];

test("each schema 5 kind is shown under its app kind, keeping the original when it differs", () => {
  const nodes = nodesOf(mapWith(...SHOWN.map(([kind]): [string, string] => [`n-${kind}`, kind])));
  for (const [source, kind] of SHOWN) {
    const node = nodes.get(`n-${source}`);
    assert.equal(node?.kind, kind, source);
    assert.equal(node?.sourceKind, source === kind ? undefined : source, source);
  }
  assert.equal(nodes.get("demo")?.kind, "project");
  assert.equal(nodes.get("demo")?.parent, null);
});

test("fine-grained and unknown kinds are folded; what is inside them moves up", () => {
  const nodes = nodesOf(mapWith(...FOLDED.map((kind): [string, string] => [`n-${kind}`, kind]), ["inner", "function", "n-effect"]));
  for (const kind of FOLDED) assert.equal(nodes.has(`n-${kind}`), false, kind);
  assert.equal(nodes.get("inner")?.parent, "demo/a.ts");
});

test("a package is a library; a symbol of a package is folded into it", () => {
  const nodes = nodesOf(mapWith(["ext:pg", "external", "demo"], ["ext:pg#Pool", "external", "ext:pg"]));
  assert.equal(nodes.get("ext:pg")?.kind, "external");
  assert.equal(nodes.has("ext:pg#Pool"), false);
});

test("a node whose parents do not lead to the root hangs under it and is counted", () => {
  const raw = mapWith(["a", "function", "b"], ["b", "function", "a"], ["c", "function", "gone"]);
  const { doc } = projected(raw);
  for (const id of ["a", "b", "c"]) assert.equal(doc.nodes.find((node) => node.id === id)?.parent, "demo", id);
  assert.equal(doc.detail?.warnings.invalidFields, 3);
});

test("paths are repo-relative, with lines of code and line ranges", () => {
  const range = { startLine: 3, startCol: 1, endLine: 9, endCol: 2 };
  const raw = v5Doc({
    nodes: [
      { id: "demo/a.ts#f", kind: "function", name: "f", parent: "demo/a.ts", file: "demo/a.ts", range, meta: { exported: true } },
      { id: "demo/a.ts#g", kind: "function", name: "g", parent: "demo/a.ts" },
      { id: "elsewhere", kind: "file", name: "elsewhere", parent: "demo" },
    ],
  });
  const nodes = nodesOf(raw);
  assert.equal(nodes.get("demo")?.path, undefined);
  assert.equal(nodes.get("demo/a.ts")?.path, "a.ts");
  assert.equal(nodes.get("demo/a.ts")?.metrics?.loc, 12);
  assert.equal(nodes.get("demo/a.ts#f")?.path, "a.ts");
  assert.equal(nodes.get("demo/a.ts#g")?.path, "a.ts");
  assert.deepEqual(nodes.get("demo/a.ts#f")?.range, { start: 3, end: 9 });
  assert.equal(nodes.get("demo/a.ts#f")?.exported, true);
  assert.equal(nodes.get("elsewhere")?.path, undefined);
});

test("children come in their schema 5 order", () => {
  const raw = v5Doc({
    nodes: [
      { id: "z", kind: "function", name: "z", parent: "demo/a.ts", order: 2 },
      { id: "y", kind: "function", name: "y", parent: "demo/a.ts" },
      { id: "x", kind: "function", name: "x", parent: "demo/a.ts", order: 1 },
    ],
  });
  const ids = projected(raw).doc.nodes.filter((node) => node.parent === "demo/a.ts").map((node) => node.id);
  assert.deepEqual(ids, ["x", "z", "y"]);
});

test("the sample shows 38 of its 89 nodes, each under a shown parent", () => {
  const nodes = nodesOf(v5Sample());
  assert.equal(nodes.size, 38);
  for (const node of nodes.values()) assert.ok(node.parent === null || nodes.has(node.parent), node.id);
  assert.equal(nodes.get("demo/src/api.ts#fetchUser")?.path, "src/api.ts");
});

/** A map with two functions, `f` (holding a folded scope `s`) and `g`, plus the given edges. */
function edgeMap(...edges: ({ type: string } & Record<string, unknown>)[]) {
  return v5Doc({
    nodes: [
      { id: "f", kind: "function", name: "f", parent: "demo/a.ts" },
      { id: "s", kind: "scope", name: "s", parent: "f" },
      { id: "g", kind: "function", name: "g", parent: "demo/a.ts" },
    ],
    edges: edges.map((edge, index) => ({ id: `e${index}`, from: "f", to: "g", ...edge })),
  });
}

const edgesOf = (raw: unknown) => projected(raw).doc.edges;

test("each schema 5 edge type appears under its app link kind", () => {
  const table: Record<string, string> = {
    imports: "imports", calls: "calls", reads: "reads", writes: "writes", renders: "renders", requests: "requests",
    extends: "extends", tests: "tests", spawns: "spawns", configures: "configures", lazyLoads: "renders",
    routesTo: "routes", triggers: "calls", listens: "calls", dispatches: "calls", usesHook: "uses", usesStyle: "uses",
    usesToken: "uses", consumes: "uses", provides: "uses", selects: "uses", handles: "uses", instantiates: "uses",
    typeOf: "uses", returns: "uses", loads: "uses",
  };
  for (const [type, kind] of Object.entries(table)) assert.equal(edgesOf(edgeMap({ type }))[0]?.kind, kind, type);
  for (const type of ["resolvesTo", "nestedIn", "matchesEndpoint", "teleports"]) assert.deepEqual(edgesOf(edgeMap({ type })), [], type);
});

test("a link from something folded moves to the nearest shown ancestor; a self-link is dropped", () => {
  assert.deepEqual(edgesOf(edgeMap({ type: "calls", from: "s" }, { type: "calls", from: "s", to: "f" })), [
    { from: "f", to: "g", kind: "calls", confidence: "exact", count: 1 },
  ]);
});

test("links with the same ends and kind merge: counts add, weakest confidence, first location", () => {
  const loc = (line: number) => ({ file: "demo/a.ts", range: { startLine: line, startCol: 1, endLine: line, endCol: 2 } });
  const edges = edgesOf(edgeMap(
    { type: "calls", confidence: "exact", meta: { count: 2 } },
    { type: "triggers", from: "s", confidence: "inferred", loc: loc(7) },
    { type: "calls", loc: loc(9) },
  ));
  assert.deepEqual(edges, [{ from: "f", to: "g", kind: "calls", confidence: "inferred", count: 4, at: { path: "a.ts", line: 7 } }]);
});

test("an unrecognised confidence is not taken as exact", () => {
  assert.equal(edgesOf(edgeMap({ type: "calls", confidence: "guess" }))[0]?.confidence, "heuristic");
});

test("lazy loads and conditional renders are marked, also after merging", () => {
  const [edge] = edgesOf(edgeMap({ type: "renders" }, { type: "lazyLoads" }, { type: "renders", from: "s", meta: { condition: "open" } }));
  assert.deepEqual(edge?.meta, { lazy: true, conditional: true });
});

test("features list their shown members: core if direct, else support; empty ones are left out", () => {
  const tag = (id: string) => ({ id, confidence: 1, source: "rule" });
  const raw = v5Doc({
    taxonomy: { features: [{ id: "save", label: "Save" }, { id: "unused", label: "Unused" }] },
    nodes: [
      { id: "f", kind: "function", name: "f", parent: "demo/a.ts", featuresTransitive: ["save"] },
      { id: "s", kind: "scope", name: "s", parent: "f", features: [tag("save")] },
      { id: "g", kind: "function", name: "g", parent: "demo/a.ts", featuresTransitive: ["save"] },
    ],
  });
  assert.deepEqual(projected(raw).doc.features, [
    { id: "save", name: "Save", members: [{ node: "f", role: "core" }, { node: "g", role: "support" }] },
  ]);
});

test("a library keeps its category and version", () => {
  const raw = v5Doc({ nodes: [{ id: "ext:pg", kind: "external", name: "pg", parent: "demo", meta: { packageName: "pg", category: "database", version: "8" } }] });
  const library = nodesOf(raw).get("ext:pg");
  assert.deepEqual(library?.meta, { category: "database", version: "8" });
  assert.equal(library?.path, undefined);
});

test("components a route points to are the entry points", () => {
  const edge = (id: string, to: string) => ({ id, type: "routesTo", from: "r", to });
  const raw = v5Doc({
    nodes: [
      { id: "r", kind: "route", name: "/", parent: "demo/a.ts" },
      { id: "C", kind: "component", name: "C", parent: "demo/a.ts" },
      { id: "f", kind: "function", name: "f", parent: "demo/a.ts" },
    ],
    edges: [edge("e1", "C"), edge("e2", "f")],
  });
  assert.deepEqual(projected(raw).doc.project, { name: "demo", entrypoints: ["C"] });
});

test("only high fan-in importance shows as the hub badge", () => {
  const important = (reasons: string[]) => ({ key: true, reasons });
  const nodes = nodesOf(v5Doc({
    nodes: [
      { id: "f", kind: "function", name: "f", parent: "demo/a.ts", importance: important(["exported"]) },
      { id: "g", kind: "function", name: "g", parent: "demo/a.ts", importance: important(["high-fan-in"]) },
    ],
  }));
  assert.equal(nodes.get("f")?.tags, undefined);
  assert.deepEqual(nodes.get("g")?.tags, ["hub"]);
});

test("the sample gives five libraries, its route targets and its features", () => {
  const { doc } = projected(v5Sample());
  const libraries = doc.nodes.filter((node) => node.kind === "external");
  assert.deepEqual(libraries.map((node) => node.name).sort(), ["axios", "file-saver", "pg", "react", "react-redux"]);
  assert.ok(libraries.every((node) => typeof node.meta?.category === "string" && typeof node.meta.version === "string"));
  assert.ok((doc.project?.entrypoints?.length ?? 0) > 0);
  const ids = new Set(doc.nodes.map((node) => node.id));
  assert.ok(doc.features.length > 0);
  assert.ok(doc.features.every((feature) => feature.members.length > 0 && feature.members.every((member) => ids.has(member.node))));
});

test("the footer notes give each count of what was dropped or not shown", () => {
  const detail = projected(v5Doc()).doc.detail;
  assert.ok(detail);
  assert.deepEqual(warningNotes({ ...detail, warnings: { invalidFields: 1, unknownKinds: 2, unknownEdges: 1 } }), [
    "1 invalid field dropped", "2 items of unknown kind not shown", "1 link of unknown type not shown",
  ]);
  assert.deepEqual(warningNotes({ ...detail, warnings: { invalidFields: 0, unknownKinds: 0, unknownEdges: 3 } }), ["3 links of unknown type not shown"]);
});

test("there are no footer notes when nothing was dropped, or for a codemap/1 map", () => {
  assert.deepEqual(warningNotes(projected(v5Doc()).doc.detail), []);
  assert.deepEqual(warningNotes(undefined), []);
});
