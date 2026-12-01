import assert from "node:assert/strict";
import { test } from "node:test";
import { loadFixture } from "../model/fixtures.ts";
import type { EdgeKind } from "../model/types.ts";
import { allExpanders, buildRenderGraph, initialRenderExpanded, renderRole, revealInRender } from "./renderGraph.ts";

const nodes = [
  { id: "project:", kind: "project", name: "demo", parent: null },
  { id: "file:f", kind: "file", name: "f.tsx", parent: "project:" },
  { id: "c:App", kind: "component", name: "App", parent: "file:f", tags: ["entry"] },
  { id: "c:Header", kind: "component", name: "Header", parent: "file:f" },
  { id: "c:Footer", kind: "component", name: "Footer", parent: "file:f" },
  { id: "c:Logo", kind: "component", name: "Logo", parent: "file:f" },
  { id: "c:Provider", kind: "component", name: "ThemeProvider", parent: "file:f" },
  { id: "h:use", kind: "hook", name: "useThing", parent: "file:f" },
  { id: "s:store", kind: "store", name: "cart", parent: "file:f" },
  { id: "fn:go", kind: "function", name: "go", parent: "file:f" },
  { id: "ext:react", kind: "external", name: "react", parent: "project:" },
];
const edges = [
  { from: "c:App", to: "c:Provider", kind: "renders" },
  { from: "c:Provider", to: "c:Header", kind: "renders" },
  { from: "c:Provider", to: "c:Footer", kind: "renders", meta: { lazy: true } },
  { from: "c:Header", to: "c:Logo", kind: "renders" },
  { from: "c:Footer", to: "c:Logo", kind: "renders", meta: { lazy: true, conditional: true } },
  { from: "c:Header", to: "s:store", kind: "reads" },
  { from: "c:Header", to: "fn:go", kind: "calls" },
  { from: "c:Header", to: "c:Logo", kind: "calls", count: 3 },
  { from: "c:Logo", to: "ext:react", kind: "uses" },
  { from: "c:Logo", to: "c:Logo", kind: "renders" },
  { from: "c:Logo", to: "ghost", kind: "renders" },
  { from: "file:f", to: "c:Logo", kind: "imports" },
];
const load = (extra: Record<string, unknown> = {}) => loadFixture({ nodes, edges, ...extra });
const kinds = (...list: EdgeKind[]): ReadonlySet<EdgeKind> => new Set(list);
const ids = (list: { id: string }[]) => list.map((item) => item.id);

test("roles: entry by tag or entrypoint, provider by name, then kind", async () => {
  const map = await load();
  const get = (id: string) => map.nodes.get(id);
  const none = new Set<string>();
  assert.equal(renderRole(get("c:App")!, none), "entry");
  assert.equal(renderRole(get("c:Header")!, new Set(["c:Header"])), "entry");
  assert.equal(renderRole(get("c:Provider")!, none), "provider");
  assert.equal(renderRole(get("c:Logo")!, none), "component");
  assert.equal(renderRole(get("h:use")!, none), "hook");
  assert.equal(renderRole(get("s:store")!, none), "store");
  assert.equal(renderRole(get("fn:go")!, none), "function");
  assert.equal(renderRole(get("ext:react")!, none), "library");
});

test("roots are nodes nothing renders that render something; shared nodes are drawn once", async () => {
  const map = await load();
  const graph = buildRenderGraph(map, "all", kinds("renders"), false);
  assert.deepEqual(graph.roots, ["c:App"]);
  assert.deepEqual(ids(graph.nodes).sort(), ["c:App", "c:Footer", "c:Header", "c:Logo", "c:Provider"]);
  const intoLogo = graph.edges.filter((edge) => edge.to === "c:Logo");
  assert.deepEqual(intoLogo.map((edge) => edge.from).sort(), ["c:Footer", "c:Header"]);
});

test("lazy and conditional edges carry labels; the same pair under two kinds stays two edges; self and dangling edges are dropped", async () => {
  const map = await load();
  const graph = buildRenderGraph(map, "all", kinds("renders"), false);
  const footerLogo = graph.edges.find((edge) => edge.from === "c:Footer" && edge.to === "c:Logo");
  assert.deepEqual(footerLogo?.labels, ["lazy", "if"]);
  assert.equal(footerLogo?.count, 1);
  const headerLogo = buildRenderGraph(map, "all", kinds("renders", "calls"), false).edges.filter((edge) => edge.from === "c:Header" && edge.to === "c:Logo");
  assert.deepEqual(headerLogo.map((edge) => [edge.kind, edge.count]).sort(), [["calls", 3], ["renders", 1]]);
  assert.deepEqual(graph.edges.find((edge) => edge.from === "c:Provider" && edge.to === "c:Footer")?.labels, ["lazy"]);
  assert.deepEqual(graph.edges.find((edge) => edge.from === "c:Header" && edge.to === "c:Logo")?.labels, []);
  assert.ok(!graph.edges.some((edge) => edge.from === "c:Logo" && edge.to === "c:Logo"));
  assert.ok(!graph.edges.some((edge) => edge.to === "ghost"));
});

test("the kind filter chooses the edges: reads and calls add nodes, libraries need Include Libraries", async () => {
  const map = await load();
  const withReads = buildRenderGraph(map, "all", kinds("renders", "reads"), false);
  assert.ok(ids(withReads.nodes).includes("s:store"));
  assert.ok(!ids(withReads.nodes).includes("fn:go"));
  const uses = buildRenderGraph(map, "all", kinds("renders", "uses"), false);
  assert.ok(!ids(uses.nodes).includes("ext:react"));
  const withLibraries = buildRenderGraph(map, "all", kinds("renders", "uses"), true);
  assert.ok(ids(withLibraries.nodes).includes("ext:react"));
  assert.ok(!withLibraries.roots.includes("ext:react"));
  assert.deepEqual(buildRenderGraph(map, "all", kinds("imports"), false).nodes, []);
});

test("collapsed nodes hide their children and say how many", async () => {
  const map = await load();
  const graph = buildRenderGraph(map, new Set(["c:App"]), kinds("renders"), false);
  assert.deepEqual(ids(graph.nodes), ["c:App", "c:Provider"]);
  const provider = graph.nodes.find((node) => node.id === "c:Provider");
  assert.equal(provider?.canExpand, true);
  assert.equal(provider?.expanded, false);
  assert.equal(provider?.childCount, 2);
  assert.deepEqual(graph.edges.map((edge) => [edge.from, edge.to]), [["c:App", "c:Provider"]]);
  const leaf = buildRenderGraph(map, "all", kinds("renders"), false).nodes.find((node) => node.id === "c:Logo");
  assert.equal(leaf?.canExpand, false);
});

test("the first view opens the roots and their children, so two levels show", async () => {
  const map = await load();
  const open = initialRenderExpanded(map, kinds("renders"), false);
  assert.deepEqual([...open].sort(), ["c:App", "c:Provider"]);
  const graph = buildRenderGraph(map, open, kinds("renders"), false);
  assert.deepEqual(ids(graph.nodes).sort(), ["c:App", "c:Footer", "c:Header", "c:Provider"]);
});

test("a cycle that nothing enters still gets a root; entries come first", async () => {
  const map = await loadFixture({ nodes: [
    { id: "project:", kind: "project", name: "p", parent: null },
    { id: "a", kind: "component", name: "A", parent: "project:" },
    { id: "b", kind: "component", name: "B", parent: "project:" },
    { id: "z", kind: "component", name: "Z", parent: "project:", tags: ["entry"] },
    { id: "y", kind: "component", name: "Y", parent: "project:" },
  ], edges: [
    { from: "a", to: "b", kind: "renders" }, { from: "b", to: "a", kind: "renders" },
    { from: "z", to: "y", kind: "renders" },
  ] });
  const graph = buildRenderGraph(map, "all", kinds("renders"), false);
  assert.deepEqual(graph.roots, ["z", "a"]);
  assert.deepEqual(ids(graph.nodes).sort(), ["a", "b", "y", "z"]);
});

test("allExpanders lists every node that has children; revealInRender opens the way to a hidden node", async () => {
  const map = await load();
  assert.deepEqual(allExpanders(map, kinds("renders"), false).sort(), ["c:App", "c:Footer", "c:Header", "c:Provider"]);
  const found = revealInRender(new Set(), "c:Logo", map, kinds("renders"), false);
  assert.ok(found.has("c:App") && found.has("c:Provider"));
  assert.ok(found.has("c:Header") || found.has("c:Footer"));
  assert.ok(!found.has("c:Logo"));
  assert.deepEqual([...revealInRender(new Set(["x"]), "nope", map, kinds("renders"), false)], ["x"]);
});
