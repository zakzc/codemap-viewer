import assert from "node:assert/strict";
import { test } from "node:test";
import { loadFixture } from "../model/fixtures.ts";
import type { LoadedMap } from "../model/types.ts";
import { tourSteps } from "./tour.ts";

type Raw = Record<string, unknown>;

const project: Raw = { id: "project:", kind: "project", name: "demo", parent: null };
const file = (name: string, extra: Raw = {}): Raw => ({ id: `file:${name}`, kind: "file", name, parent: "project:", ...extra });
const edge = (from: string, to: string, kind = "imports"): Raw => ({ from: `file:${from}`, to: `file:${to}`, kind });
const feature = (id: string, members: [string, string][]): Raw => ({ id, name: id, members: members.map(([name, role]) => ({ node: `file:${name}`, role })) });

function load(nodes: Raw[], edges: Raw[] = [], extra: Raw = {}): Promise<LoadedMap> {
  return loadFixture({ nodes: [project, ...nodes], edges, ...extra });
}

const summary = (map: LoadedMap) => tourSteps(map).map((step) => `${step.group} ${step.id.replace("file:", "")}`);
const users = (target: string, ...from: string[]) => from.map((name) => edge(name, target));

test("an empty map has no tour", async () => {
  assert.deepEqual(tourSteps(await load([])), []);
});

test("entry points, hubs, core and shared come in that order, each capped", async () => {
  const names = ["main", "cli", "worker", "extra", "h1", "h2", "h3", "h4", "c1", "c2", "c3", "s1", "s2", "s3", "u1", "u2", "u3", "u4"];
  const nodes = names.map((name) => file(name, name === "extra" || name === "cli" ? { tags: ["entry"] } : {}));
  const edges = [
    ...users("h1", "u1", "u2", "u3", "u4"), ...users("h2", "u1", "u2", "u3"), ...users("h3", "u1", "u2"), ...users("h4", "u1"),
  ];
  const map = await load(nodes, edges, {
    project: { name: "demo", entrypoints: ["file:worker", "file:main", "file:gone"] },
    features: [
      feature("a", [["c1", "core"], ["s1", "shared"], ["gone", "core"]]),
      feature("b", [["c2", "core"], ["c3", "core"], ["s2", "shared"], ["s3", "shared"]]),
    ],
  });
  assert.deepEqual(summary(map), [
    "entry worker", "entry main", "entry cli",
    "hub h1", "hub h2", "hub h3",
    "core c1", "core c2",
    "shared s1", "shared s2",
  ]);
});

test("a hub tag comes before a higher fan-in, and an item appears once", async () => {
  const nodes = [file("main"), file("busy"), file("tagged", { tags: ["hub"] }), file("next"), file("a"), file("b")];
  const edges = [...users("main", "a", "b"), ...users("busy", "a", "b"), ...users("next", "a"), ...users("tagged", "b")];
  const map = await load(nodes, edges, {
    project: { name: "demo", entrypoints: ["file:main"] },
    features: [feature("f", [["busy", "core"], ["a", "core"], ["a", "shared"]])],
  });
  assert.deepEqual(summary(map), ["entry main", "hub tagged", "hub busy", "hub next", "core a"]);
});

test("fan-in counts distinct files, not repeated links, own links or tests", async () => {
  const symbol: Raw = { id: "sym:a#f", kind: "function", name: "f", parent: "file:a" };
  const nodes = [file("a"), symbol, file("twice"), file("two"), file("tested"), file("x"), file("y")];
  const edges = [
    edge("x", "twice"), edge("x", "twice", "calls"), { from: "sym:a#f", to: "file:a", kind: "calls" },
    ...users("two", "x", "y"), edge("x", "tested", "tests"),
  ];
  assert.deepEqual(summary(await load(nodes, edges)), ["hub two", "hub twice"]);
});

test("empty groups are skipped", async () => {
  const map = await load([file("c")], [], { features: [feature("f", [["c", "shared"]])] });
  assert.deepEqual(summary(map), ["shared c"]);
});

test("the sentence is the description, else who uses it, else the first fact", async () => {
  const nodes = [file("noted", { note: "Starts <b>the</b> app. More." }), file("used"), file("caller"), file("alone")];
  const map = await load(nodes, users("used", "caller"), { project: { name: "demo", entrypoints: ["file:noted", "file:alone"] } });
  const texts = tourSteps(map).map((step) => step.text);
  assert.deepEqual(texts, ["Starts <b>the</b> app.", "Holds 1 file.", "Used by caller (1 link, 1 file)."]);
});
