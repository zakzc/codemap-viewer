import assert from "node:assert/strict";
import { test } from "node:test";
import { loadFixture, v5Sample } from "../model/fixtures.ts";
import { loadCodemap } from "../model/shards.ts";
import { buildCards } from "./cards.ts";

const nodes = [
  { id: "project:", kind: "project", name: "demo", parent: null },
  { id: "pkg:app", kind: "package", name: "app", parent: "project:" },
  { id: "dir:src", kind: "directory", name: "src", parent: "pkg:app" },
  { id: "file:src/a.ts", kind: "file", name: "a.ts", parent: "dir:src", note: "hi", tags: ["entry"], metrics: { hiddenSymbols: 2 } },
  { id: "sym:src/a.ts#A", kind: "component", name: "A", parent: "file:src/a.ts", exported: true, meta: { lazy: true }, metrics: { loc: 10 } },
  { id: "ext:npm:react", kind: "external", name: "react", parent: "project:", meta: { category: "ui" } },
  { id: "ext:npm:zod", kind: "external", name: "zod", parent: "project:" },
];

async function cardsFor(open: string[], extra: Record<string, unknown> = {}) {
  const map = await loadFixture({ nodes, edges: [], ...extra });
  return buildCards(map, new Set(open));
}

test("rows are the children, externals go to Tools cards", async () => {
  const cards = await cardsFor(["project:", "pkg:app"]);
  assert.deepEqual(cards.map((card) => card.id), ["project:", "pkg:app", "tools:other", "tools:ui"]);
  assert.deepEqual(cards[0]?.rows.map((row) => row.id), ["pkg:app"]);
  assert.equal(cards[0]?.rows[0]?.expanded, true);
  assert.equal(cards[1]?.rows[0]?.expanded, false);
  assert.equal(cards[1]?.parentCardId, "project:");
  assert.deepEqual(cards[3]?.rows.map((row) => row.name), ["react"]);
});

test("file rows carry badges, note, loc and hidden-symbol count", async () => {
  const cards = await cardsFor(["project:", "pkg:app", "dir:src", "file:src/a.ts"]);
  const file = cards.find((card) => card.id === "file:src/a.ts");
  assert.equal(file?.hiddenSymbols, 2);
  assert.equal(file?.hasNote, true);
  assert.deepEqual(file?.rows[0]?.badges, ["lazy", "exported"]);
  assert.equal(file?.rows[0]?.loc, 10);
  assert.equal(file?.rows[0]?.canExpand, false);
  const dir = cards.find((card) => card.id === "dir:src");
  assert.deepEqual(dir?.rows[0]?.badges, ["entry"]);
  assert.equal(dir?.rows[0]?.hasNote, true);
});

test("project entrypoints get the entry badge", async () => {
  const cards = await cardsFor(["project:", "pkg:app", "dir:src"], {
    project: { name: "demo", root: ".", entrypoints: ["file:src/a.ts"] },
    nodes: nodes.map((node) => ({ ...node, tags: undefined })),
  });
  const dir = cards.find((card) => card.id === "dir:src");
  assert.deepEqual(dir?.rows[0]?.badges, ["entry"]);
});

test("tool category falls back to manifest tools, then other", async () => {
  const cards = await cardsFor(["project:"], { tools: [{ category: "validation", nodes: ["ext:npm:zod"] }] });
  assert.deepEqual(cards.filter((card) => card.kind === "tools").map((card) => card.id), ["tools:ui", "tools:validation"]);
});

test("ignores unknown open ids", async () => {
  const cards = await cardsFor(["ghost", "project:"]);
  assert.equal(cards[0]?.id, "project:");
  assert.equal(cards.some((card) => card.id === "ghost"), false);
});

test("rows used by a sibling are placed under it, indented", async () => {
  const cards = await cardsFor(["project:", "pkg:app", "dir:src"], {
    nodes: [
      ...nodes,
      { id: "file:src/b.ts", kind: "file", name: "b.ts", parent: "dir:src" },
      { id: "dir:src/ui", kind: "directory", name: "ui", parent: "dir:src" },
      { id: "file:src/ui/c.ts", kind: "file", name: "c.ts", parent: "dir:src/ui" },
      { id: "file:src/z.ts", kind: "file", name: "z.ts", parent: "dir:src" },
    ],
    edges: [
      { from: "file:src/a.ts", to: "file:src/ui/c.ts", kind: "renders" },
      { from: "file:src/a.ts", to: "file:src/b.ts", kind: "imports" },
      { from: "file:src/z.ts", to: "file:src/z.ts", kind: "imports" },
      { from: "file:src/z.ts", to: "file:src/b.ts", kind: "calls" },
    ],
  });
  const rows = cards.find((card) => card.id === "dir:src")?.rows ?? [];
  assert.deepEqual(rows.map((row) => [row.name, row.depth]), [["a.ts", 0], ["b.ts", 1], ["ui", 1], ["z.ts", 0]]);
});

test("mutual use keeps every row exactly once", async () => {
  const cards = await cardsFor(["project:", "pkg:app", "dir:src"], {
    nodes: [...nodes, { id: "file:src/b.ts", kind: "file", name: "b.ts", parent: "dir:src" }],
    edges: [
      { from: "file:src/a.ts", to: "file:src/b.ts", kind: "imports" },
      { from: "file:src/b.ts", to: "file:src/a.ts", kind: "imports" },
    ],
  });
  const rows = cards.find((card) => card.id === "dir:src")?.rows ?? [];
  assert.deepEqual(rows.map((row) => row.name).sort(), ["a.ts", "b.ts"]);
});

test("rows and cards carry a description; a hide predicate drops rows", async () => {
  const cards = await cardsFor(["project:", "pkg:app", "dir:src", "file:src/a.ts"]);
  assert.equal(cards.find((card) => card.id === "file:src/a.ts")?.description, "hi");
  assert.equal(cards.find((card) => card.id === "dir:src")?.rows[0]?.description, "hi");
  const map = await loadFixture({ nodes: [
    ...nodes.slice(0, 4),
    { id: "sym:src/a.ts#A", kind: "component", name: "A", parent: "file:src/a.ts", exported: true },
    { id: "sym:src/a.ts#B", kind: "function", name: "B", parent: "file:src/a.ts", exported: false },
  ], edges: [] });
  const open = new Set(["project:", "pkg:app", "dir:src", "file:src/a.ts"]);
  const all = buildCards(map, open).find((card) => card.id === "file:src/a.ts");
  const some = buildCards(map, open, (node) => node.exported === false).find((card) => card.id === "file:src/a.ts");
  assert.deepEqual(all?.rows.map((row) => row.name), ["A", "B"]);
  assert.deepEqual(some?.rows.map((row) => row.name), ["A"]);
});

test("only component rows of a schema 5 map can be dived into", async () => {
  const result = await loadCodemap(async () => JSON.stringify(v5Sample()));
  assert.ok(result.ok);
  const map = result.value;
  const open = new Set([...map.nodes.values()].filter((node) => node.kind !== "external").map((node) => node.id));
  const rows = buildCards(map, open).flatMap((card) => card.rows);
  assert.deepEqual(rows.filter((row) => row.canDive).map((row) => row.name).sort(), ["AppLayout", "SaveButton", "UserCard"]);
});

test("rows of a codemap/1 map cannot be dived into, components included", async () => {
  const cards = await cardsFor(["project:", "pkg:app", "dir:src", "file:src/a.ts"]);
  assert.equal(cards.flatMap((card) => card.rows).some((row) => row.canDive), false);
});
