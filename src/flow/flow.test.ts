import assert from "node:assert/strict";
import { test } from "node:test";
import { loadFixture } from "../model/fixtures.ts";
import type { LoadedMap } from "../model/types.ts";
import { MAX_LANES, flowSteps, keepFlowRoot, layoutFlow, noCallsNote } from "./flow.ts";
import type { FlowResult } from "./flow.ts";

type Raw = Record<string, unknown>;

const project: Raw = { id: "project:", kind: "project", name: "demo", parent: null };
const file = (name: string): Raw => ({ id: `file:${name}`, kind: "file", name, parent: "project:" });
const fn = (fileName: string, name: string): Raw => ({ id: `sym:${fileName}#${name}`, kind: "function", name, parent: `file:${fileName}` });
const library: Raw = { id: "lib:react", kind: "external", name: "react", parent: null };
const id = (name: string) => (name.includes("#") ? `sym:${name}` : `file:${name}`);
const edge = (from: string, to: string, line?: number, kind = "calls"): Raw => ({ from: id(from), to: id(to), kind, ...(line === undefined ? {} : { at: [{ path: from, line }] }) });

function load(nodes: Raw[], edges: Raw[]): Promise<LoadedMap> {
  return loadFixture({ nodes: [project, ...nodes], edges });
}

const files = (...names: string[]) => names.map(file);
const walk = (map: LoadedMap, root: string, includeLibraries = false) => flowSteps(map, id(root), includeLibraries);
const text = (result: FlowResult) => result.steps.map((step) => `${step.n} ${step.from.replace(/^\w+:/, "")}>${step.to.replace(/^\w+:/, "")}${step.back ? " back" : ""}`);

test("nothing to follow gives no steps, also for an unknown id", async () => {
  const map = await load(files("a", "b"), [edge("b", "a")]);
  assert.deepEqual(walk(map, "a"), { steps: [], hidden: 0, orMore: false });
  assert.deepEqual(walk(map, "gone"), { steps: [], hidden: 0, orMore: false });
});

test("calls come in the order of their first line, depth first; those without a line follow by name", async () => {
  const map = await load(files("a", "b", "c", "d", "e", "f"), [
    edge("a", "d"), edge("a", "c", 20), edge("a", "b", 5), edge("a", "e"), edge("b", "f", 1),
  ]);
  assert.deepEqual(text(walk(map, "a")), ["1 a>b", "2 b>f", "3 a>c", "4 a>d", "5 a>e"]);
});

test("only the call-like kinds are followed", async () => {
  const kinds = ["calls", "renders", "requests", "routes", "spawns", "reads", "writes", "imports", "uses", "tests", "extends", "configures"];
  const map = await load(files("a", ...kinds), kinds.map((kind, index) => edge("a", kind, index + 1, kind)));
  assert.deepEqual(walk(map, "a").steps.map((step) => step.kind), ["calls", "renders", "requests", "routes", "spawns", "reads", "writes"]);
});

test("a file speaks for its symbols; what stays inside it is not a step", async () => {
  const map = await load([...files("a", "b"), fn("a", "one"), fn("a", "two"), fn("b", "far")], [
    edge("a#two", "b#far", 30), edge("a#one", "a#two", 3), edge("b#far", "b", 2),
  ]);
  assert.deepEqual(text(walk(map, "a")), ["1 a#two>b#far", "2 b#far>b"]);
  assert.deepEqual(text(walk(map, "a#one")), ["1 a#one>a#two", "2 a#two>b#far", "3 b#far>b"]);
});

test("a call back into the path is drawn once and not followed", async () => {
  const map = await load(files("a", "b", "c"), [edge("a", "b", 1), edge("b", "a", 1), edge("b", "c", 2)]);
  assert.deepEqual(text(walk(map, "a")), ["1 a>b", "2 b>a back", "3 b>c"]);
});

test("libraries are shown only when included", async () => {
  const map = await load([file("a"), library], [{ from: "file:a", to: "lib:react", kind: "calls" }]);
  assert.equal(walk(map, "a").steps.length, 0);
  assert.equal(walk(map, "a", true).steps.length, 1);
});

const chainNames = (length: number) => Array.from({ length }, (_, index) => `f${index}`);

test("the walk stops at depth 6 and counts what it cut", async () => {
  const names = chainNames(8);
  const chain = (length: number) => load(files(...names), names.slice(1, length).map((name, index) => edge(`f${index}`, name)));
  const exact = walk(await chain(8), "f0");
  assert.equal(exact.steps.length, 6);
  assert.deepEqual([exact.hidden, exact.orMore], [1, false]);
  assert.deepEqual([walk(await chain(7), "f0").hidden], [0]);
  const longer = chainNames(10);
  const far = walk(await load(files(...longer), longer.slice(1).map((name, index) => edge(`f${index}`, name))), "f0");
  assert.deepEqual([far.hidden, far.orMore], [1, true]);
});

test("at most 60 steps are drawn and the rest is counted", async () => {
  const names = Array.from({ length: 75 }, (_, index) => `t${String(index).padStart(2, "0")}`);
  const result = walk(await load(files("a", ...names), names.map((name, index) => edge("a", name, index + 1))), "a");
  assert.equal(result.steps.length, 60);
  assert.deepEqual([result.hidden, result.orMore], [15, false]);
});

test("a dense graph ends quickly with a lower bound, the same way every time", async () => {
  const names = chainNames(30);
  const map = await load(files(...names), names.flatMap((from) => names.filter((to) => to !== from).map((to) => edge(from, to))));
  const first = walk(map, "f0");
  assert.equal(first.steps.length, 60);
  assert.equal(first.orMore, true);
  assert.deepEqual(walk(map, "f0"), first);
});

test("lifelines are files, the root first, with what exceeds the limit grouped", async () => {
  const few = await load([...files("a", "b"), fn("a", "run"), fn("b", "far")], [edge("a#run", "b#far", 1), edge("b#far", "a#run", 1)]);
  const small = layoutFlow(few, "sym:a#run", walk(few, "a#run").steps);
  assert.deepEqual(small.lanes.map((lane) => lane.name), ["a", "b"]);
  assert.deepEqual(small.rows.map((row) => row.label), ["1. calls far", "2. ↺ back to run"]);
  assert.ok(small.rows[0]!.y < small.rows[1]!.y);

  const names = Array.from({ length: 12 }, (_, index) => `t${String(index).padStart(2, "0")}`);
  const many = await load(files("a", ...names), names.map((name, index) => edge("a", name, index + 1)));
  const wide = layoutFlow(many, "file:a", walk(many, "a").steps);
  assert.equal(wide.lanes.length, MAX_LANES);
  const [lastLane, lastRow] = [wide.lanes[wide.lanes.length - 1], wide.rows[wide.rows.length - 1]];
  assert.equal(lastLane?.name, "+6 more files");
  assert.equal(lastRow?.x2, lastLane?.x);
});

test("no steps lay out as the root's lifeline alone; markup stays text", async () => {
  const map = await load(files("<b>x</b>"), []);
  const layout = layoutFlow(map, "file:<b>x</b>", []);
  assert.deepEqual(layout.lanes.map((lane) => lane.name), ["<b>x</b>"]);
  assert.deepEqual(layout.rows, []);
});

test("the root follows the first pin and stays until nothing is pinned", () => {
  assert.equal(keepFlowRoot(null, "a"), "a");
  assert.equal(keepFlowRoot("a", "b"), "a");
  assert.equal(keepFlowRoot("a", null), null);
});

test("a map without any call-like link says so instead of claiming nothing is called", async () => {
  const importsOnly = await load(files("a", "b"), [edge("a", "b", 1, "imports")]);
  assert.equal(noCallsNote(importsOnly), "This map records no calls, so there is no flow to draw.");
  assert.equal(noCallsNote(await load(files("a", "b"), [edge("a", "b", 1)])), undefined);
});
