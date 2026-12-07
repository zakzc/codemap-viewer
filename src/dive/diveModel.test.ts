import assert from "node:assert/strict";
import { test } from "node:test";
import { computeHighlight } from "../highlight/traverse.ts";
import type { HighlightMode } from "../highlight/traverse.ts";
import { v5Doc, v5Sample } from "../model/fixtures.ts";
import { createIndexes } from "../model/indexes.ts";
import { resolveLines } from "../model/resolve.ts";
import { EDGE_KINDS } from "../model/types.ts";
import { parseV5 } from "../model/v5Parse.ts";
import type { V5Detail } from "../model/v5Types.ts";
import { buildDive } from "./diveModel.ts";
import type { DiveModel } from "./diveModel.ts";

function detailOf(raw: unknown): V5Detail {
  const result = parseV5(raw);
  if (!result.ok) throw new Error(result.error);
  return result.value.detail;
}

function diveOf(raw: unknown, id: string): DiveModel {
  const model = buildDive(detailOf(raw), id);
  assert.ok(model, `no dive for ${id}`);
  return model;
}

const componentRows = (model: DiveModel) =>
  (model.cards.find((card) => card.column === "component")?.rows ?? []).map((row) => `${row.depth} ${row.kind} ${row.name}`);

const USER_CARD = "demo/src/UserCard.tsx#UserCard";

/** A component `C` in the one file of `v5Doc`, plus its children. */
const withComponent = (...children: Array<{ id: string } & Record<string, unknown>>) =>
  v5Doc({ nodes: [{ id: "C", kind: "component", name: "C", parent: "demo/a.ts" }, ...children] });

test("the component card lists the component itself, then what is inside it in map order", () => {
  const model = diveOf(v5Sample(), USER_CARD);
  assert.deepEqual(componentRows(model), [
    "0 component UserCard", "0 parameter props", "0 effect effect@10", "0 state expanded", "0 function onToggle",
  ]);
  assert.equal(model.componentId, USER_CARD);
  assert.equal(model.cards.find((card) => card.column === "component")?.title, "UserCard");
});

test("rows are indented by nesting, in map order within each parent", () => {
  const model = diveOf(withComponent(
    { id: "late", kind: "variable", name: "late", parent: "C", order: 2 },
    { id: "outer", kind: "function", name: "outer", parent: "C", order: 1 },
    { id: "inner", kind: "variable", name: "inner", parent: "outer", order: 0 },
  ), "C");
  assert.deepEqual(componentRows(model), ["0 component C", "0 function outer", "1 variable inner", "0 variable late"]);
});

test("blocks and unknown kinds are not rows; what they hold moves up to the nearest row", () => {
  const model = diveOf(withComponent(
    { id: "block", kind: "scope", name: "if@3", parent: "C" },
    { id: "held", kind: "variable", name: "held", parent: "block" },
    { id: "odd", kind: "mystery", name: "odd", parent: "C" },
    { id: "deeper", kind: "function", name: "deeper", parent: "odd" },
  ), "C");
  assert.deepEqual(componentRows(model), ["0 component C", "0 variable held", "0 function deeper"]);
});

test("a parent cycle through the component ends", () => {
  const raw = v5Doc({ nodes: [
    { id: "C", kind: "component", name: "C", parent: "loop" },
    { id: "loop", kind: "function", name: "loop", parent: "C" },
  ] });
  assert.deepEqual(componentRows(diveOf(raw, "C")), ["0 component C", "0 function loop"]);
});

test("there is no dive for a missing node or one that is not a component", () => {
  const detail = detailOf(v5Sample());
  assert.equal(buildDive(detail, "demo/nowhere"), null);
  assert.equal(buildDive(detail, "demo/src/api.ts#fetchUser"), null);
});

/** The outside cards of one column as `title: row kind, …`, in card order. */
const outside = (model: DiveModel, column: "uses" | "usedBy") =>
  model.cards.filter((card) => card.column === column)
    .map((card) => `${card.kind === "tools" ? "library " : ""}${card.title}: ${card.rows.map((row) => `${row.name} ${row.kind}`).sort().join(", ")}`);

/** Links as `from kind to`, by row name. */
function links(model: DiveModel): string[] {
  const names = new Map(model.cards.flatMap((card) => card.rows.map((row) => [row.id, row.name])));
  return model.edges.map((edge) => `${names.get(edge.from)} ${edge.kind} ${names.get(edge.to)}`).sort();
}

const edge = (from: string, type: string, to: string) => ({ id: `${from} ${type} ${to}`, type, from, to });

test("what the component uses is grouped by file, then by library", () => {
  assert.deepEqual(outside(diveOf(v5Sample(), USER_CARD), "uses"), [
    "api.ts: fetchUser function",
    "format.ts: formatUser function",
    "SaveButton.tsx: SaveButton component",
    "UserCard.css: .user-card styleRule",
    "UserCard.tsx: UserCardProps type",
    "userSlice.ts: selectUser function, user/loaded function",
    "library react: useEffect external, useState external",
    "library react-redux: useSelector external",
  ]);
});

test("what uses the component is on the other side", () => {
  assert.deepEqual(outside(diveOf(v5Sample(), USER_CARD), "usedBy"), ["App.tsx: /users/:id route"]);
});

test("links of inner items count, links between outside items and import bindings do not", () => {
  const model = diveOf(v5Sample(), "demo/src/SaveButton.tsx#SaveButton");
  assert.deepEqual(outside(model, "usedBy"), ["UserCard.tsx: UserCard component"]);
  assert.deepEqual(links(model), [
    "SaveButton calls onSave",
    "SaveButton calls useContext",
    "SaveButton uses ThemeContext",
    "UserCard renders SaveButton",
    "onSave calls saveUserToFile",
  ]);
});

test("links inside the component join its rows", () => {
  const inner = links(diveOf(v5Sample(), USER_CARD)).filter((link) => /(effect@10|expanded|onToggle)$/.test(link));
  assert.deepEqual(inner, [
    "UserCard calls effect@10",
    "UserCard calls onToggle",
    "UserCard reads expanded",
    "onToggle writes expanded",
  ]);
});

test("an item used both ways appears only among what the component uses", () => {
  const model = diveOf(v5Doc({
    nodes: [
      { id: "C", kind: "component", name: "C", parent: "demo/a.ts" },
      { id: "f", kind: "function", name: "f", parent: "demo/a.ts", file: "demo/a.ts" },
    ],
    edges: [edge("C", "calls", "f"), edge("f", "calls", "C")],
  }), "C");
  assert.deepEqual(outside(model, "uses"), ["a.ts: f function"]);
  assert.deepEqual(outside(model, "usedBy"), []);
  assert.deepEqual(links(model), ["C calls f", "f calls C"]);
});

test("a link to a package itself puts the package in its library card", () => {
  const model = diveOf(v5Doc({
    nodes: [
      { id: "C", kind: "component", name: "C", parent: "demo/a.ts" },
      { id: "ext:p", kind: "external", name: "p", parent: "demo" },
    ],
    edges: [edge("C", "calls", "ext:p")],
  }), "C");
  assert.deepEqual(outside(model, "uses"), ["library p: p external"]);
});

test("a component with nothing inside and no links says so", () => {
  assert.equal(diveOf(withComponent(), "C").message, "Nothing recorded inside C");
  assert.equal(diveOf(v5Sample(), "demo/src/App.tsx#AppLayout").message, undefined);
});

test("selecting a row lights what is before and after it, by Path or Direct", () => {
  const model = diveOf(v5Sample(), USER_CARD);
  const rows = new Set(model.cards.flatMap((card) => card.rows.map((row) => row.id)));
  const indexes = createIndexes();
  const lines = resolveLines(model.edges, indexes, rows, new Set(EDGE_KINDS));
  const lit = (mode: HighlightMode) => computeHighlight({ id: `${USER_CARD}/onToggle`, kind: "row" }, mode, lines, indexes, new Set());
  assert.deepEqual([...lit("direct").before], [USER_CARD]);
  assert.deepEqual([...lit("direct").after], [`${USER_CARD}/state:expanded`]);
  assert.deepEqual([...lit("path").before].sort(), ["demo/src/App.tsx@route:/users/:id", USER_CARD].sort());
});

test("a very deeply nested component does not overflow the stack", () => {
  const chain = Array.from({ length: 20_000 }, (_, index) => ({ id: `s${index}`, kind: "scope", name: "block", parent: index === 0 ? "C" : `s${index - 1}` }));
  const model = diveOf(withComponent(...chain, { id: "last", kind: "variable", name: "last", parent: "s19999" }), "C");
  assert.deepEqual(componentRows(model), ["0 component C", "0 variable last"]);
});

test("indentation stops at the deepest level the rows can draw", () => {
  const chain = Array.from({ length: 8 }, (_, index) => ({ id: `f${index}`, kind: "function", name: `f${index}`, parent: index === 0 ? "C" : `f${index - 1}` }));
  const depths = diveOf(withComponent(...chain), "C").cards[0]!.rows.map((row) => row.depth);
  assert.deepEqual(depths, [0, 0, 1, 2, 3, 3, 3, 3, 3]);
});

test("only outside component rows can be dived into further", () => {
  const rows = diveOf(v5Sample(), USER_CARD).cards.flatMap((card) => card.rows);
  assert.deepEqual(rows.filter((row) => row.canDive).map((row) => row.name), ["SaveButton"]);
});

test("an effect or state row, not the component, points at the hook that creates it", () => {
  const found = links(diveOf(v5Sample(), USER_CARD)).filter((link) => /use[A-Z]\w+$/.test(link));
  assert.deepEqual(found, ["UserCard calls useSelector", "effect@10 calls useEffect", "expanded calls useState"]);
});

/** A component calling the library symbol `useEffect`, plus the given inner nodes. */
const withEffects = (...inner: Array<{ id: string } & Record<string, unknown>>) =>
  v5Doc({
    nodes: [
      { id: "C", kind: "component", name: "C", parent: "demo/a.ts" },
      { id: "ext:react", kind: "external", name: "react", parent: "demo" },
      { id: "ext:react#useEffect", kind: "external", name: "useEffect", parent: "ext:react" },
      ...inner,
    ],
    edges: [edge("C", "calls", "ext:react#useEffect")],
  });

const effect = (id: string, parent: string, hook = "useEffect") => ({ id, kind: "effect", name: id, parent, meta: { hook } });

test("every effect of the same hook gets its own arrow", () => {
  assert.deepEqual(links(diveOf(withEffects(effect("first", "C"), effect("second", "C")), "C")), ["first calls useEffect", "second calls useEffect"]);
});

test("an effect inside a block still takes the arrow from the row that holds the block", () => {
  const raw = withEffects({ id: "block", kind: "scope", name: "if@1", parent: "C" }, effect("inner", "block"));
  assert.deepEqual(links(diveOf(raw, "C")), ["inner calls useEffect"]);
});

test("without a matching call in the map no arrow is invented or removed", () => {
  assert.deepEqual(links(diveOf(withEffects(effect("other", "C", "useLayoutEffect")), "C")), ["C calls useEffect"]);
});

test("a read of a property of the props type points at the props row, not at the type", () => {
  const found = links(diveOf(v5Sample(), USER_CARD));
  assert.ok(found.includes("effect@10 reads props"), found.join("; "));
  assert.equal(found.includes("effect@10 reads UserCardProps"), false);
  assert.ok(found.includes("props uses UserCardProps"), "the parameter's own type stays linked");
});

test("a dependency list naming a prop is a read of the props", () => {
  const raw = v5Doc({ nodes: [
    { id: "C", kind: "component", name: "C", parent: "demo/a.ts" },
    { id: "p", kind: "parameter", name: "props", parent: "C" },
    { id: "e", kind: "effect", name: "e", parent: "C", meta: { deps: ["props.id", "other"] } },
    { id: "whole", kind: "effect", name: "whole", parent: "C", meta: { deps: ["props"] } },
    { id: "none", kind: "effect", name: "none", parent: "C", meta: { deps: ["propsLike.id"] } },
  ] });
  assert.deepEqual(links(diveOf(raw, "C")), ["e reads props", "whole reads props"]);
});
