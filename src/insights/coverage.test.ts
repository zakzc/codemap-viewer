import assert from "node:assert/strict";
import { test } from "node:test";
import { loadFixture } from "../model/fixtures.ts";
import type { LoadedMap } from "../model/types.ts";
import { MAX_COVERAGE, hasTests, testedBy, testsOf } from "./coverage.ts";

type Raw = Record<string, unknown>;

const project: Raw = { id: "project:", kind: "project", name: "demo", parent: null };
const dir: Raw = { id: "dir:src", kind: "directory", name: "src", parent: "project:" };
const file = (name: string, parent = "dir:src"): Raw => ({ id: `file:${name}`, kind: "file", name, parent });
const symbol = (fileName: string, name: string): Raw => ({ id: `sym:${fileName}#${name}`, kind: "function", name, parent: `file:${fileName}` });
const tests = (from: string, to: string): Raw => ({ from, to, kind: "tests" });

function load(nodes: Raw[], edges: Raw[] = [], extra: Raw = {}): Promise<LoadedMap> {
  return loadFixture({ nodes: [project, dir, ...nodes], edges, ...extra });
}

test("an item is tested by the files with a tests edge to it or to what is inside it", async () => {
  const map = await load(
    [file("a"), symbol("a", "f"), file("z.test"), file("b.test"), symbol("b.test", "case"), file("other")],
    [tests("file:z.test", "file:a"), tests("sym:b.test#case", "sym:a#f"), tests("file:b.test", "file:a")],
  );
  const expected = { ids: ["file:b.test", "file:z.test"], more: 0 };
  assert.deepEqual(testedBy(map, "file:a"), expected);
  assert.deepEqual(testedBy(map, "dir:src"), expected);
  assert.deepEqual(testedBy(map, "sym:a#f"), { ids: ["file:b.test"], more: 0 });
  assert.equal(testedBy(map, "file:other"), undefined);
  assert.equal(testedBy(map, "file:z.test"), undefined);
});

test("a test file lists what it covers, symbols counting for their file", async () => {
  const map = await load(
    [file("a"), symbol("a", "f"), symbol("a", "g"), file("b"), file("a.test"), symbol("a.test", "case")],
    [tests("sym:a.test#case", "sym:a#f"), tests("file:a.test", "sym:a#g"), tests("file:a.test", "file:b"), { from: "file:b", to: "file:a", kind: "imports" }],
  );
  assert.deepEqual(testsOf(map, "file:a.test"), { ids: ["file:a", "file:b"], more: 0 });
  assert.equal(testsOf(map, "file:b"), undefined);
  assert.equal(testsOf(map, "dir:src"), undefined);
});

test("without tests edges there is nothing to say", async () => {
  const map = await load([file("a"), file("b")], [{ from: "file:a", to: "file:b", kind: "imports" }]);
  assert.equal(hasTests(map), false);
  assert.equal(testedBy(map, "file:b"), undefined);
  assert.equal(testsOf(map, "file:a"), undefined);
});

test("more than 10 are cut and counted", async () => {
  const names = Array.from({ length: 13 }, (_, index) => `t${String(index).padStart(2, "0")}`);
  const map = await load([file("a"), ...names.map((name) => file(name))], names.map((name) => tests(`file:${name}`, "file:a")));
  const found = testedBy(map, "file:a");
  assert.equal(MAX_COVERAGE, 10);
  assert.deepEqual(found?.ids, names.slice(0, 10).map((name) => `file:${name}`));
  assert.equal(found?.more, 3);
  assert.equal(hasTests(map), true);
});

test("edge ends missing from the map and unknown ids do not throw or get listed", async () => {
  const map = await load([file("a"), file("a.test")], [tests("file:gone", "file:a"), tests("file:a.test", "file:gone")]);
  assert.equal(testedBy(map, "file:a"), undefined);
  assert.equal(testsOf(map, "file:a.test"), undefined);
  assert.equal(testedBy(map, "file:nope"), undefined);
});
