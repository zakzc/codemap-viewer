import assert from "node:assert/strict";
import { test } from "node:test";
import { loadFixture } from "../model/fixtures.ts";
import { MAX_OUTLINE, outlineOf, peekLines, peekRange } from "./outline.ts";

const file = { id: "file:a.ts", kind: "file", name: "a.ts", path: "a.ts", parent: "project:" };
const sym = (name: string, extra: Record<string, unknown> = {}) => ({ id: `sym:a#${name}`, kind: "function", name, parent: "file:a.ts", ...extra });
const load = (nodes: unknown[], edges: unknown[] = []) => loadFixture({ nodes: [{ id: "project:", kind: "project", name: "p", parent: null }, file, ...nodes], edges });

test("the outline lists a file's symbols in source order, those without a range last by name", async () => {
  const map = await load([
    sym("z"), sym("b", { range: { start: 20, end: 30 }, exported: false }),
    sym("a", { range: { start: 5, end: 9 }, exported: true, doc: "/** Adds. */" }), sym("c"),
  ]);
  const outline = outlineOf("file:a.ts", map);
  assert.deepEqual(outline?.items.map((item) => item.name), ["a", "b", "c", "z"]);
  assert.deepEqual(outline?.items[0], { id: "sym:a#a", kind: "function", name: "a", exported: true, text: "Adds.", start: 5, end: 9, usedBy: 0 });
  assert.equal(outline?.more, 0);
});

test("used-by counts distinct sources, not edges, and not the symbol itself", async () => {
  const map = await load(
    [sym("a"), sym("b"), sym("c")],
    [
      { from: "sym:a#b", to: "sym:a#a", kind: "calls" },
      { from: "sym:a#b", to: "sym:a#a", kind: "reads" },
      { from: "sym:a#c", to: "sym:a#a", kind: "calls" },
      { from: "sym:a#a", to: "sym:a#a", kind: "calls" },
    ],
  );
  assert.equal(outlineOf("file:a.ts", map)?.items.find((item) => item.name === "a")?.usedBy, 2);
});

test("a file without symbols is empty; only files have an outline; unknown ids give none", async () => {
  const map = await load([]);
  assert.deepEqual(outlineOf("file:a.ts", map), { items: [], more: 0 });
  assert.equal(outlineOf("project:", map), undefined);
  assert.equal(outlineOf("nope", map), undefined);
});

test("a huge file is cut and says how many more", async () => {
  const map = await load(Array.from({ length: MAX_OUTLINE + 7 }, (_, i) => sym(`s${i}`)));
  const outline = outlineOf("file:a.ts", map);
  assert.equal(outline?.items.length, MAX_OUTLINE);
  assert.equal(outline?.more, 7);
});

test("peek asks for a range that, with the reader's 3 context lines, covers 4 lines each side", () => {
  assert.deepEqual(peekRange(20), { start: 19, end: 21 });
  assert.deepEqual(peekRange(1), { start: 1, end: 2 });
});

test("peek shows up to 9 lines centred on the call line and marks it", () => {
  const lines = Array.from({ length: 20 }, (_, i) => `line ${i + 1}`);
  const shown = peekLines(1, lines, 10);
  assert.deepEqual(shown.map((line) => line.number), [6, 7, 8, 9, 10, 11, 12, 13, 14]);
  assert.deepEqual(shown.filter((line) => line.call).map((line) => line.text), ["line 10"]);
  assert.deepEqual(peekLines(1, lines, 2).map((line) => line.number), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(peekLines(17, ["a", "b"], 18).map((line) => line.number), [17, 18]);
  assert.deepEqual(peekLines(1, [], 3), []);
});
