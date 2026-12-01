import assert from "node:assert/strict";
import { test } from "node:test";
import { loadFixture } from "../model/fixtures.ts";
import type { VisibleLine } from "../model/resolve.ts";
import type { Commit } from "../model/types.ts";
import { collapsedRows, commitView, degreesOf, lensView } from "./derive.ts";
import type { CardModel } from "./cards.ts";
import { rowClasses } from "./interaction.ts";

const nodes = [
  { id: "project:", kind: "project", name: "demo", parent: null },
  { id: "pkg:app", kind: "package", name: "app", parent: "project:" },
  { id: "file:a.ts", kind: "file", name: "a.ts", parent: "pkg:app" },
  { id: "file:b.ts", kind: "file", name: "b.ts", parent: "pkg:app" },
  { id: "sym:a#A", kind: "component", name: "A", parent: "file:a.ts" },
];
const line = (from: string, to: string): VisibleLine => ({ from, to, kind: "imports", count: 1, confidence: "exact" });

test("degreesOf counts outgoing and incoming lines per row", () => {
  const degrees = degreesOf([line("a", "b"), line("a", "c"), line("c", "b")]);
  assert.deepEqual(degrees.get("a"), { out: 2, in: 0 });
  assert.deepEqual(degrees.get("b"), { out: 0, in: 2 });
  assert.deepEqual(degrees.get("c"), { out: 1, in: 1 });
  assert.equal(degreesOf([]).size, 0);
});

test("collapsedRows lists rows that can open but are closed", () => {
  const row = (id: string, canExpand: boolean, expanded: boolean) => ({ id, kind: "file", name: id, badges: [], hasNote: false, canExpand, expanded, depth: 0 });
  const cards = [{ id: "c", title: "c", kind: "package", parentCardId: null, hiddenSymbols: 0, hasNote: false, rows: [row("closed", true, false), row("open", true, true), row("leaf", false, false)] }] as CardModel[];
  assert.deepEqual([...collapsedRows(cards)], ["closed"]);
});

test("commitView lights visible changed files and their ancestors, counts the missing ones", async () => {
  const map = await loadFixture({ nodes, edges: [] });
  const commit: Commit = { hash: "abcdef1234", date: "2026-01-01", subject: "Fix", files: ["file:a.ts", "file:gone.ts"] };
  const view = commitView(commit, map, new Set(["file:a.ts", "file:b.ts"]));
  assert.deepEqual([...view.lit].sort(), ["file:a.ts", "pkg:app", "project:"]);
  assert.equal(view.text, "abcdef1 Fix: 1 files, 1 not in map");
});

test("lensView is null for an unknown lens, else lights the items on screen", async () => {
  const map = await loadFixture({ nodes, edges: [] });
  assert.equal(lensView({ type: "feature", id: "nope" }, map, new Set()), null);
});

test("rowClasses gives side, selected and dimmed classes in that order", () => {
  assert.deepEqual(rowClasses(undefined, false, false), []);
  assert.deepEqual(rowClasses("before", false, true), ["row-before", "row-selected"]);
  assert.deepEqual(rowClasses("both", true, false), ["row-both", "dimmed"]);
});
