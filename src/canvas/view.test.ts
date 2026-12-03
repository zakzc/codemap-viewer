import assert from "node:assert/strict";
import { test } from "node:test";
import { loadFixture } from "../model/fixtures.ts";
import { buildCards } from "./cards.ts";
import { focusSubtree, selectCards, zoomLevel } from "./view.ts";

const nodes = [
  { id: "project:", kind: "project", name: "demo", parent: null },
  { id: "pkg:a", kind: "package", name: "a", parent: "project:" },
  { id: "pkg:b", kind: "package", name: "b", parent: "project:" },
  { id: "dir:a/src", kind: "directory", name: "src", parent: "pkg:a" },
  { id: "file:a/src/x.ts", kind: "file", name: "x.ts", parent: "dir:a/src" },
  { id: "file:b/y.ts", kind: "file", name: "y.ts", parent: "pkg:b" },
  { id: "ext:npm:react", kind: "external", name: "react", parent: "project:", meta: { category: "ui", version: "^19" } },
  { id: "ext:npm:vite", kind: "external", name: "vite", parent: "project:", meta: { category: "build" } },
];
const edges = [
  { from: "file:a/src/x.ts", to: "ext:npm:react", kind: "imports" },
  { from: "file:b/y.ts", to: "ext:npm:vite", kind: "imports" },
];
const open = ["project:", "pkg:a", "pkg:b", "dir:a/src"];

async function setup() {
  const map = await loadFixture({ nodes, edges });
  return { map, cards: buildCards(map, new Set(open)) };
}

const ids = (cards: { id: string }[]) => cards.map((card) => card.id);

test("library rows carry the version", async () => {
  const { cards } = await setup();
  const ui = cards.find((card) => card.id === "tools:ui");
  assert.equal(ui?.rows[0]?.detail, "^19");
  assert.equal(cards.find((card) => card.id === "tools:build")?.rows[0]?.detail, undefined);
});

test("libraries are left out until included", async () => {
  const { map, cards } = await setup();
  const hidden = selectCards(cards, map, { focusedCard: null, includeLibraries: false });
  assert.ok(hidden.every((card) => card.kind !== "tools"));
  const shown = selectCards(cards, map, { focusedCard: null, includeLibraries: true });
  assert.deepEqual(ids(shown.filter((card) => card.kind === "tools")), ["tools:build", "tools:ui"]);
});

test("focus keeps the card and the cards opened from it", async () => {
  const { cards } = await setup();
  assert.deepEqual(ids(focusSubtree(cards.filter((card) => card.kind !== "tools"), "pkg:a")), ["pkg:a", "dir:a/src"]);
  assert.deepEqual(ids(focusSubtree(cards.filter((card) => card.kind !== "tools"), "dir:a/src")), ["dir:a/src"]);
});

test("unknown focus changes nothing", async () => {
  const { map, cards } = await setup();
  const all = selectCards(cards, map, { focusedCard: null, includeLibraries: false });
  assert.deepEqual(ids(selectCards(cards, map, { focusedCard: "ghost", includeLibraries: false })), ids(all));
});

test("when focused, only libraries used by the visible code remain", async () => {
  const { map, cards } = await setup();
  const view = selectCards(cards, map, { focusedCard: "pkg:a", includeLibraries: true });
  assert.deepEqual(ids(view), ["pkg:a", "dir:a/src", "tools:ui"]);
  assert.deepEqual(view.find((card) => card.id === "tools:ui")?.rows.map((row) => row.name), ["react"]);
});

test("zoomLevel: full from 0.5, names only below it, headers only below 0.3", () => {
  assert.equal(zoomLevel(1), "full");
  assert.equal(zoomLevel(0.5), "full");
  assert.equal(zoomLevel(0.499), "names");
  assert.equal(zoomLevel(0.3), "names");
  assert.equal(zoomLevel(0.299), "headers");
  assert.equal(zoomLevel(0.1), "headers");
});
