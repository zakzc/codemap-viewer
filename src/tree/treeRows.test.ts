import assert from "node:assert/strict";
import { test } from "node:test";
import { loadFixture } from "../model/fixtures.ts";
import { LIBRARIES_ID, breadcrumb, selectionKindOf, buildTreeRows, folderIconOf, initialTreeExpanded, revealInTree, revealManyInTree, sizeRatio } from "./treeRows.ts";

const nodes = [
  { id: "project:", kind: "project", name: "demo", parent: null },
  { id: "pkg:app", kind: "package", name: "app", parent: "project:" },
  { id: "dir:src", kind: "directory", name: "src", parent: "pkg:app" },
  { id: "file:src/a.ts", kind: "file", name: "a.ts", path: "src/a.ts", parent: "dir:src", tags: ["entry"], note: "hi", metrics: { loc: 100 } },
  { id: "file:src/b.ts", kind: "file", name: "b.ts", path: "src/b.ts", parent: "dir:src", metrics: { loc: 50 } },
  { id: "file:src/c.ts", kind: "file", name: "c.ts", path: "src/c.ts", parent: "dir:src" },
  { id: "sym:src/a.ts#A", kind: "component", name: "A", parent: "file:src/a.ts", exported: true, metrics: { loc: 10 } },
  { id: "ext:npm:react", kind: "external", name: "react", parent: "project:", meta: { category: "ui", version: "19" } },
  { id: "ext:npm:zod", kind: "external", name: "zod", parent: "project:" },
];
const load = (extra: Record<string, unknown> = {}) => loadFixture({ nodes, edges: [], ...extra });
const ids = (rows: { id: string }[]) => rows.map((row) => row.id);

test("initial expansion opens the project and its packages", async () => {
  const map = await load();
  assert.deepEqual([...initialTreeExpanded(map)].sort(), ["pkg:app", "project:"]);
});

test("rows are depth first with depth, expansion and no externals", async () => {
  const map = await load();
  const rows = buildTreeRows(map, new Set(["project:", "pkg:app", "dir:src", "file:src/a.ts"]), {});
  assert.deepEqual(ids(rows), ["project:", "pkg:app", "dir:src", "file:src/a.ts", "sym:src/a.ts#A", "file:src/b.ts", "file:src/c.ts"]);
  assert.deepEqual(rows.map((row) => row.depth), [0, 1, 2, 3, 4, 3, 3]);
  const file = rows.find((row) => row.id === "file:src/a.ts");
  assert.equal(file?.canExpand, true);
  assert.equal(file?.expanded, true);
  assert.deepEqual(file?.badges, ["entry"]);
  assert.equal(file?.hasNote, true);
  assert.equal(rows.find((row) => row.id === "file:src/b.ts")?.canExpand, false);
});

test("collapsed rows hide their children; an empty or missing project gives no rows", async () => {
  const map = await load();
  assert.deepEqual(ids(buildTreeRows(map, new Set(["project:"]), {})), ["project:", "pkg:app"]);
  const empty = await load({ nodes: [] });
  assert.deepEqual(buildTreeRows(empty, new Set(), {}), []);
});

test("an unknown kind, or a node without name or loc, does not throw", async () => {
  const map = await load({ nodes: [
    { id: "project:", kind: "project", name: "demo", parent: null },
    { id: "x", kind: "file", name: "x", parent: "project:" },
  ] });
  const rows = buildTreeRows(map, new Set(["project:"]), {});
  assert.equal(rows[1]?.loc, undefined);
  assert.equal(rows[1]?.sizeRatio, undefined);
});

test("sizeRatio is relative to the largest sibling and absent for folders and no loc", async () => {
  const map = await load();
  const rows = buildTreeRows(map, new Set(["project:", "pkg:app", "dir:src"]), {});
  const ratio = (id: string) => rows.find((row) => row.id === id)?.sizeRatio;
  assert.equal(ratio("file:src/a.ts"), 1);
  assert.equal(ratio("file:src/b.ts"), 0.5);
  assert.equal(ratio("file:src/c.ts"), undefined);
  assert.equal(ratio("dir:src"), undefined);
  assert.equal(sizeRatio(5, 0), undefined);
  assert.equal(sizeRatio(undefined, 10), undefined);
  assert.equal(sizeRatio(20, 10), 1);
});

test("files carry their language colour, symbols the one of their file, folders none", async () => {
  const map = await load();
  const rows = buildTreeRows(map, new Set(["project:", "pkg:app", "dir:src", "file:src/a.ts"]), {});
  const colour = (id: string) => rows.find((row) => row.id === id)?.languageColour;
  assert.notEqual(colour("file:src/a.ts"), undefined);
  assert.equal(colour("sym:src/a.ts#A"), colour("file:src/a.ts"));
  assert.equal(colour("dir:src"), undefined);
});

test("isolating a node lists only its subtree, starting at depth 0", async () => {
  const map = await load();
  const open = new Set(["project:", "pkg:app", "dir:src"]);
  const rows = buildTreeRows(map, open, { isolated: "dir:src" });
  assert.deepEqual(ids(rows), ["dir:src", "file:src/a.ts", "file:src/b.ts", "file:src/c.ts"]);
  assert.equal(rows[0]?.depth, 0);
  assert.deepEqual(ids(buildTreeRows(map, open, { isolated: "nope" })), ["project:", "pkg:app", "dir:src", "file:src/a.ts", "file:src/b.ts", "file:src/c.ts"]);
});

test("breadcrumb is the chain from the project to the node; unknown ids give none", async () => {
  const map = await load();
  assert.deepEqual(breadcrumb(map, "dir:src").map((item) => item.id), ["project:", "pkg:app", "dir:src"]);
  assert.deepEqual(breadcrumb(map, "nope"), []);
});

test("breadcrumb terminates on a cyclic parent chain", async () => {
  const map = await load({ nodes: [
    { id: "a", kind: "directory", name: "a", parent: "b" },
    { id: "b", kind: "directory", name: "b", parent: "a" },
  ] });
  assert.ok(breadcrumb(map, "a").length <= 2);
});

test("revealInTree expands every ancestor and reports a node outside the isolation", async () => {
  const map = await load();
  const found = revealInTree(new Set(["project:"]), "sym:src/a.ts#A", map, null);
  assert.deepEqual([...found.expanded].sort(), ["dir:src", "file:src/a.ts", "pkg:app", "project:"]);
  assert.equal(found.outsideIsolation, false);
  assert.equal(revealInTree(new Set(), "file:src/a.ts", map, "pkg:app").outsideIsolation, false);
  assert.equal(revealInTree(new Set(), "project:", map, "dir:src").outsideIsolation, true);
  const unknown = revealInTree(new Set(["project:"]), "nope", map, null);
  assert.deepEqual([...unknown.expanded], ["project:"]);
});

test("revealing a library opens the Libraries group and its category", async () => {
  const map = await load();
  const found = revealInTree(new Set(), "ext:npm:react", map, null);
  assert.deepEqual([...found.expanded].sort(), [LIBRARIES_ID, "tools:ui"]);
});

test("libraries group: top of the list, categories sorted, versions, only when included", async () => {
  const map = await load();
  const open = new Set([LIBRARIES_ID, "tools:ui", "project:"]);
  const rows = buildTreeRows(map, open, { includeLibraries: true });
  assert.deepEqual(ids(rows), [LIBRARIES_ID, "tools:other", "tools:ui", "ext:npm:react", "project:", "pkg:app"]);
  assert.equal(rows.find((row) => row.id === "ext:npm:react")?.detail, "19");
  assert.equal(rows.find((row) => row.id === "ext:npm:react")?.depth, 2);
  assert.deepEqual(ids(buildTreeRows(map, open, {})), ["project:", "pkg:app"]);
  assert.deepEqual(ids(buildTreeRows(map, open, { includeLibraries: true, isolated: "pkg:app" })), ["pkg:app"]);
});

test("folders and files select with their descendants, symbols and libraries alone", () => {
  for (const kind of ["project", "package", "directory", "file"] as const) assert.equal(selectionKindOf(kind), "card");
  for (const kind of ["component", "hook", "external", "libraries", "library-group"] as const) assert.equal(selectionKindOf(kind), "row");
});

test("revealManyInTree expands the ancestors of every id and reports any outside the isolation", async () => {
  const map = await load();
  const found = revealManyInTree(new Set(["project:"]), ["sym:src/a.ts#A", "file:src/b.ts", "nope"], map, null);
  assert.deepEqual([...found.expanded].sort(), ["dir:src", "file:src/a.ts", "pkg:app", "project:"]);
  assert.equal(found.outsideIsolation, false);
  assert.equal(revealManyInTree(new Set(), ["file:src/a.ts", "project:"], map, "dir:src").outsideIsolation, true);
  assert.equal(revealManyInTree(new Set(), ["file:src/a.ts"], map, "dir:src").outsideIsolation, false);
  assert.deepEqual([...revealManyInTree(new Set(["x"]), [], map, null).expanded], ["x"]);
});

test("rows carry a description from the note or doc", async () => {
  const map = await load();
  const rows = buildTreeRows(map, new Set(["project:", "pkg:app", "dir:src", "file:src/a.ts"]), {});
  assert.equal(rows.find((row) => row.id === "file:src/a.ts")?.description, "hi");
  assert.equal(rows.find((row) => row.id === "file:src/b.ts")?.description, undefined);
});

test("a hide predicate drops those rows and does not count them as children", async () => {
  const map = await load({ nodes: [
    { id: "project:", kind: "project", name: "demo", parent: null },
    { id: "file:a.ts", kind: "file", name: "a.ts", parent: "project:" },
    { id: "sym:a#p", kind: "function", name: "p", parent: "file:a.ts", exported: true },
    { id: "sym:a#q", kind: "function", name: "q", parent: "file:a.ts", exported: false },
    { id: "file:b.ts", kind: "file", name: "b.ts", parent: "project:" },
    { id: "sym:b#r", kind: "function", name: "r", parent: "file:b.ts", exported: false },
  ] });
  const open = new Set(["project:", "file:a.ts", "file:b.ts"]);
  const hide = (node: { exported?: boolean }) => node.exported === false;
  const rows = buildTreeRows(map, open, { hide });
  assert.deepEqual(ids(rows), ["project:", "file:a.ts", "sym:a#p", "file:b.ts"]);
  assert.equal(rows.find((row) => row.id === "file:b.ts")?.canExpand, false);
  assert.deepEqual(ids(buildTreeRows(map, open, {})).length, 6);
});

test("folderIconOf: project, packages and directories get a folder, open only when expanded; nothing else does", () => {
  for (const kind of ["project", "package", "directory"] as const) {
    assert.equal(folderIconOf({ kind, expanded: false }), "folder");
    assert.equal(folderIconOf({ kind, expanded: true }), "folder-open");
  }
  for (const kind of ["file", "function", "component", "external", "libraries", "library-group"] as const) {
    assert.equal(folderIconOf({ kind, expanded: true }), null, kind);
  }
});
