import assert from "node:assert/strict";
import { test } from "node:test";
import { loadFixture } from "../model/fixtures.ts";
import type { EdgeKind, LoadedMap } from "../model/types.ts";
import { BOX_H, SIDE_CAP, buildNeighbourhood, layoutNeighbourhood } from "./neighbourhood.ts";

type Raw = Record<string, unknown>;

const project: Raw = { id: "project:", kind: "project", name: "demo", parent: null };
const file = (name: string): Raw => ({ id: `file:${name}`, kind: "file", name, parent: "project:" });
const fn = (fileName: string, name: string): Raw => ({ id: `sym:${fileName}#${name}`, kind: "function", name, parent: `file:${fileName}` });
const library: Raw = { id: "lib:react", kind: "external", name: "react", parent: null };
const edge = (from: string, to: string, count?: number, kind = "imports"): Raw => ({ from, to, kind, ...(count === undefined ? {} : { count }) });
const files = (...names: string[]) => names.map(file);

const load = (nodes: Raw[], edges: Raw[]): Promise<LoadedMap> => loadFixture({ nodes: [project, ...nodes], edges });
const KINDS: ReadonlySet<EdgeKind> = new Set<EdgeKind>(["imports", "calls"]);
const around = (map: LoadedMap, id: string, includeLibraries = false, kinds = KINDS) => buildNeighbourhood(map, id, kinds, includeLibraries);
const names = (list: readonly { id: string }[]) => list.map((item) => item.id.replace(/^\w+:/, ""));

test("sources are on one side, targets on the other; an unknown id gives nothing", async () => {
  const map = await load(files("a", "b", "c"), [edge("file:a", "file:b"), edge("file:b", "file:c")]);
  const found = around(map, "file:b")!;
  assert.deepEqual(names(found.sources), ["a"]);
  assert.deepEqual(names(found.targets), ["c"]);
  assert.equal(around(map, "gone"), undefined);
});

test("re-centring on a neighbour puts the former centre on the other side", async () => {
  const map = await load(files("a", "b"), [edge("file:a", "file:b")]);
  assert.deepEqual(names(around(map, "file:b")!.sources), ["a"]);
  assert.deepEqual(names(around(map, "file:a")!.targets), ["b"]);
});

test("an item speaks for what is inside it; links staying inside are not neighbours", async () => {
  const map = await load([...files("a", "b"), fn("a", "f"), fn("a", "g")], [edge("sym:a#f", "sym:a#g", 1, "calls"), edge("sym:a#g", "file:b", 1, "calls")]);
  const found = around(map, "file:a")!;
  assert.deepEqual(names(found.sources), []);
  assert.deepEqual(names(found.targets), ["b"]);
});

test("edges to one neighbour merge: counts add up and kinds are listed", async () => {
  const map = await load(files("a", "b"), [edge("file:a", "file:b", 2), edge("file:a", "file:b", 3, "calls")]);
  const [only] = around(map, "file:a")!.targets;
  assert.equal(only.count, 5);
  assert.deepEqual(only.kinds, ["calls", "imports"]);
});

test("ordered by count, then name; at most 12 a side with the rest counted", async () => {
  const many = Array.from({ length: 15 }, (_, i) => `n${String(i).padStart(2, "0")}`);
  const map = await load(files("x", ...many), many.map((name) => edge("file:x", `file:${name}`, name === "n14" ? 9 : 1)));
  const found = around(map, "file:x")!;
  assert.equal(SIDE_CAP, 12);
  assert.equal(found.targets.length, 12);
  assert.deepEqual(names(found.targets).slice(0, 3), ["n14", "n00", "n01"]);
  assert.equal(found.moreTargets, 3);
  assert.equal(found.moreSources, 0);
});

test("the Kinds filter and Include Libraries apply; dangling ends are skipped", async () => {
  const map = await load([...files("a", "b"), library], [edge("file:a", "file:b", 1, "calls"), edge("file:a", "lib:react"), edge("file:a", "file:gone")]);
  assert.deepEqual(names(around(map, "file:a")!.targets), ["b"]);
  assert.deepEqual(names(around(map, "file:a", true)!.targets), ["b", "react"]);
  assert.deepEqual(names(around(map, "file:a", true, new Set<EdgeKind>(["imports"]))!.targets), ["react"]);
});

test("nothing connected gives two empty sides", async () => {
  const map = await load(files("a"), []);
  assert.deepEqual(around(map, "file:a"), { center: "file:a", sources: [], targets: [], moreSources: 0, moreTargets: 0 });
});

test("layout: sources left, centre, targets right; a +N more line takes a slot; nothing overlaps", async () => {
  const many = Array.from({ length: 14 }, (_, i) => `n${i}`);
  const map = await load(files("x", "s", ...many), [edge("file:s", "file:x"), ...many.map((name) => edge("file:x", `file:${name}`))]);
  const drawn = layoutNeighbourhood(around(map, "file:x")!);
  const source = drawn.boxes.find((box) => box.side === "source")!;
  const center = drawn.boxes.find((box) => box.side === "center")!;
  const targets = drawn.boxes.filter((box) => box.side === "target");
  assert.ok(source.x + source.width < center.x);
  assert.ok(center.x + center.width < targets[0].x);
  assert.equal(targets.length, 12);
  for (let i = 1; i < targets.length; i += 1) assert.ok(targets[i].y >= targets[i - 1].y + BOX_H);
  assert.equal(drawn.more.length, 1);
  assert.equal(drawn.more[0].count, 2);
  assert.ok(drawn.more[0].y > targets[11].y + BOX_H && drawn.more[0].y <= drawn.height);
  assert.equal(drawn.links.length, 13);
});
