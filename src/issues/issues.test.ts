import assert from "node:assert/strict";
import { test } from "node:test";
import { loadFixture } from "../model/fixtures.ts";
import type { LoadedMap } from "../model/types.ts";
import { issuesFor, noLinksNote, shardNote, weakestLink } from "./issues.ts";
import type { IssueSection } from "./issues.ts";

type Raw = Record<string, unknown>;

const project: Raw = { id: "project:", kind: "project", name: "demo", parent: null };
const file = (name: string, extra: Raw = {}, parent = "project:"): Raw => ({ id: `file:${name}`, kind: "file", name, parent, ...extra });
const symbol = (fileName: string, name: string, kind: string, extra: Raw = {}): Raw => ({ id: `sym:${fileName}#${name}`, kind, name, parent: `file:${fileName}`, ...extra });
const pkg = (name: string): Raw => ({ id: `pkg:${name}`, kind: "package", name, parent: "project:" });
const edge = (from: string, to: string, kind = "imports", extra: Raw = {}): Raw => ({ from: `file:${from}`, to: `file:${to}`, kind, ...extra });

function load(nodes: Raw[], edges: Raw[], extra: Raw = {}): Promise<LoadedMap> {
  return loadFixture({ nodes: [project, ...nodes], edges, ...extra });
}

function section(map: LoadedMap, key: IssueSection["key"]): IssueSection {
  const found = issuesFor(map).find((item) => item.key === key);
  assert.ok(found !== undefined, `section ${key} is missing`);
  return found;
}

const texts = (map: LoadedMap, key: IssueSection["key"]) => section(map, key).items.map((item) => item.text);
const ids = (map: LoadedMap, key: IssueSection["key"]) => section(map, key).items.map((item) => item.id);

test("an empty map lists every section empty, without Untested", async () => {
  const map = await load([], []);
  const sections = issuesFor(map);
  assert.deepEqual(sections.map((item) => item.key), ["cycles", "layers", "god", "orphans", "unstable"]);
  assert.deepEqual(sections.map((item) => item.total), [0, 0, 0, 0, 0]);
});

test("a two-file cycle names both and its weakest link", async () => {
  const map = await load([file("A"), file("B")], [edge("A", "B"), edge("B", "A", "imports", { confidence: "heuristic" })]);
  const [cycle] = section(map, "cycles").items;
  assert.equal(cycle?.text, "A and B depend on each other.");
  assert.equal(cycle?.detail, "Weakest link: B → A (heuristic, ×1)");
  assert.deepEqual(cycle?.members, ["file:A", "file:B"]);
  assert.equal(cycle?.id, "file:A");
});

test("a larger cycle shows its size and first three members; bigger cycles come first", async () => {
  const nodes = ["e", "d", "c", "b", "y", "z"].map((name) => file(name));
  const edges = [edge("b", "c"), edge("c", "d"), edge("d", "e"), edge("e", "b"), edge("y", "z"), edge("z", "y")];
  const map = await load(nodes, edges);
  assert.deepEqual(texts(map, "cycles"), ["4 files depend on each other: b, c, d, +1 more.", "y and z depend on each other."]);
});

test("cycles come from imports and renders between files, symbols counting for their file", async () => {
  const nodes = [file("A"), file("B"), file("C"), symbol("B", "b", "function")];
  const edges = [
    { from: "file:A", to: "sym:B#b", kind: "imports" },
    { from: "sym:B#b", to: "file:A", kind: "renders" },
    edge("A", "C", "calls"),
    edge("C", "A", "calls"),
    edge("C", "C"),
  ];
  const map = await load(nodes, edges);
  assert.deepEqual(texts(map, "cycles"), ["A and B depend on each other."]);
});

test("the weakest link is by confidence, then count, then name", () => {
  const name = (id: string) => id;
  const link = (from: string, to: string, confidence: "exact" | "inferred" | "heuristic" | "manual", count: number) => ({ from, to, confidence, count });
  assert.equal(weakestLink([link("a", "b", "manual", 1), link("c", "d", "exact", 9)], name)?.from, "c");
  assert.equal(weakestLink([link("a", "b", "exact", 1), link("c", "d", "inferred", 9)], name)?.from, "c");
  assert.equal(weakestLink([link("a", "b", "inferred", 1), link("c", "d", "heuristic", 9)], name)?.from, "c");
  assert.equal(weakestLink([link("a", "b", "exact", 3), link("c", "d", "exact", 2)], name)?.from, "c");
  assert.equal(weakestLink([link("c", "a", "exact", 1), link("a", "c", "exact", 1), link("a", "b", "exact", 1)], name)?.to, "b");
  assert.equal(weakestLink([], name), undefined);
});

test("a 3,000-file chain closed into a cycle does not overflow", async () => {
  const names = Array.from({ length: 3000 }, (_, index) => `f${String(index).padStart(4, "0")}`);
  const edges = names.map((name, index) => edge(name, names[(index + 1) % names.length] as string));
  const map = await load(names.map((name) => file(name)), edges);
  assert.equal(section(map, "cycles").items[0]?.members.length, 3000);
});

test("against the layers lists upward file links grouped by layer pair, tests aside", async () => {
  const nodes = [
    file("View"), symbol("View", "View", "component"),
    file("logic"), symbol("logic", "run", "function"),
    file("api"), symbol("api", "get", "route"),
    file("view.test"),
  ];
  const edges = [
    edge("View", "logic"), edge("logic", "api"),
    edge("api", "View"), edge("logic", "View"), edge("logic", "View", "calls"), edge("api", "logic"),
    edge("view.test", "View", "tests"),
  ];
  const map = await load(nodes, edges);
  assert.deepEqual(section(map, "layers").items.map((item) => [item.group, item.text]), [
    ["Logic → UI", "logic → View"],
    ["Server → UI", "api → View"],
    ["Server → Logic", "api → logic"],
  ]);
  assert.deepEqual(section(map, "layers").items[0]?.members, ["file:logic", "file:View"]);
});

test("against the layers shows 50 rows and keeps the total", async () => {
  const users = Array.from({ length: 60 }, (_, index) => `l${index}`);
  const nodes = [file("View"), symbol("View", "View", "component"), ...users.map((name) => file(name))];
  const map = await load(nodes, users.map((name) => edge(name, "View")));
  assert.equal(section(map, "layers").items.length, 50);
  assert.equal(section(map, "layers").total, 60);
});

/** `hub` has `incoming` users and `outgoing` dependencies among `others` quiet files. */
function hubMap(incoming: number, outgoing: number, others = 40): Promise<LoadedMap> {
  const users = Array.from({ length: incoming }, (_, index) => `in${index}`);
  const used = Array.from({ length: outgoing }, (_, index) => `out${index}`);
  const quiet = Array.from({ length: others }, (_, index) => `q${index}`);
  const nodes = ["hub", ...users, ...used, ...quiet].map((name) => file(name));
  const edges = [...users.map((name) => edge(name, "hub")), ...used.map((name) => edge("hub", name))];
  return load(nodes, [...edges, ...edges]);
}

test("a god file needs at least 5 distinct neighbours on both sides", async () => {
  assert.deepEqual(ids(await hubMap(5, 5), "god"), ["file:hub"]);
  assert.deepEqual(ids(await hubMap(4, 6), "god"), []);
  assert.deepEqual(ids(await hubMap(6, 4), "god"), []);
  assert.equal(section(await hubMap(5, 6), "god").items[0]?.text, "hub: used by 5 files, uses 6.");
});

test("in a busy map a god file must reach the 90th percentile too", async () => {
  const names = Array.from({ length: 10 }, (_, index) => `c${index}`);
  const dense = names.flatMap((from) => names.filter((to) => to !== from).map((to) => edge(from, to)));
  const small = ["s0", "s1", "s2", "s3", "s4"];
  const edges = [...dense, ...small.map((name) => edge("mid", name)), ...small.map((name) => edge(name, "mid"))];
  const map = await load([...names, "mid", ...small].map((name) => file(name)), edges);
  assert.deepEqual(ids(map, "god"), names.map((name) => `file:${name}`));
});

test("orphans have no incoming link and are neither entries nor tests; the largest come first", async () => {
  const nodes = [
    file("small", { metrics: { loc: 3 } }), file("big", { metrics: { loc: 90 } }),
    file("used"), file("tagged", { tags: ["entry"] }), file("main"), symbol("main", "main", "function"),
    file("spec.test"), file("self"), symbol("self", "a", "function"), symbol("self", "b", "function"),
  ];
  const edges = [
    edge("big", "used"), edge("spec.test", "used", "tests"),
    { from: "sym:self#a", to: "sym:self#b", kind: "calls" },
  ];
  const map = await load(nodes, edges, { project: { name: "demo", entrypoints: ["sym:main#main"] } });
  assert.deepEqual(ids(map, "orphans"), ["file:big", "file:small", "file:self"]);
  assert.equal(section(map, "orphans").items[0]?.text, "big (90 lines)");
});

/** `core` is used by `dependants` packages and uses `dependencies` others. */
function packageMap(dependants: number, dependencies: number): Promise<LoadedMap> {
  const users = Array.from({ length: dependants }, (_, index) => `u${index}`);
  const used = Array.from({ length: dependencies }, (_, index) => `d${index}`);
  const names = ["core", ...users, ...used];
  const nodes = [...names.map(pkg), ...names.map((name) => file(`${name}.ts`, {}, `pkg:${name}`))];
  const edges = [...users.map((name) => edge(`${name}.ts`, "core.ts")), ...used.map((name) => edge("core.ts", `${name}.ts`))];
  return load(nodes, edges);
}

test("an unstable package has 3 or more dependants and instability of at least 0.7", async () => {
  assert.deepEqual(ids(await packageMap(3, 7), "unstable"), ["pkg:core"]);
  assert.deepEqual(ids(await packageMap(3, 6), "unstable"), []);
  assert.deepEqual(ids(await packageMap(2, 9), "unstable"), []);
  assert.equal(section(await packageMap(3, 7), "unstable").items[0]?.text, "core: 3 packages depend on it, it depends on 7 (instability 0.70).");
});

test("untested files appear only when the map has tests edges, most used first", async () => {
  const nodes = [file("a"), file("b"), file("c"), file("covered"), symbol("covered", "f", "function"), file("c.test")];
  const uses = [edge("a", "b"), edge("c", "b"), edge("a", "c")];
  const without = await load(nodes, uses);
  assert.equal(issuesFor(without).some((item) => item.key === "untested"), false);
  const map = await load(nodes, [...uses, { from: "file:c.test", to: "sym:covered#f", kind: "tests" }]);
  assert.deepEqual(ids(map, "untested"), ["file:b", "file:c", "file:a"]);
  assert.equal(section(map, "untested").items[0]?.text, "b (2 incoming links)");
});

test("names with markup stay text", async () => {
  const map = await load([file("<b>x</b>")], []);
  assert.equal(texts(map, "orphans")[0], "<b>x</b>");
});

test("a sharded map says how many shards are not loaded", async () => {
  assert.equal(shardNote(await load([], [])), undefined);
  const map = await load([pkg("p")], [], { shards: [{ id: "p", path: "shards/p.json", root: "pkg:p" }] });
  assert.equal(shardNote(map), "Results cover loaded shards only (1 not loaded).");
});

test("a map with no links between files says so instead of calling every file an orphan", async () => {
  const library: Raw = { id: "lib:react", kind: "external", name: "react", parent: null };
  const unknown = await load([file("A"), file("B"), library], [{ from: "file:A", to: "lib:react", kind: "imports" }, edge("A", "A")]);
  assert.equal(noLinksNote(unknown), "This map records no links between files, so there is nothing to check.");
  assert.equal(noLinksNote(await load([file("A"), file("B")], [edge("A", "B")])), undefined);
});
