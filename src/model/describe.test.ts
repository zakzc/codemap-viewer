import assert from "node:assert/strict";
import { test } from "node:test";
import { describe as describeNode, hideInternal, isInternal, MAX_DESCRIPTION } from "./describe.ts";
import type { CodeNode } from "./types.ts";

const node = (extra: Partial<CodeNode> = {}): CodeNode => ({ id: "n", kind: "function", name: "n", parent: null, ...extra });

test("a description is the first sentence of the note, else of the doc", () => {
  assert.equal(describeNode(node({ note: "Loads the map. Then more.", doc: "Other text." })), "Loads the map.");
  assert.equal(describeNode(node({ doc: "Draws the tree.\nSecond line." })), "Draws the tree.");
  assert.equal(describeNode(node({ note: "No full stop here" })), "No full stop here");
});

test("comment markers are removed and a blank note falls back to the doc", () => {
  assert.equal(describeNode(node({ doc: "/** Reads files. */" })), "Reads files.");
  assert.equal(describeNode(node({ doc: "// Reads files" })), "Reads files");
  assert.equal(describeNode(node({ doc: "# Reads files" })), "Reads files");
  assert.equal(describeNode(node({ doc: " * Reads files" })), "Reads files");
  assert.equal(describeNode(node({ note: "   ", doc: "From the doc." })), "From the doc.");
});

test("a long description is cut with an ellipsis and an empty one is undefined", () => {
  const long = describeNode(node({ note: "a".repeat(300) }));
  assert.equal(long?.length, MAX_DESCRIPTION);
  assert.ok(long?.endsWith("…"));
  assert.equal(describeNode(node()), undefined);
  assert.equal(describeNode(node({ note: "", doc: "/** */" })), undefined);
});

test("only a symbol that says it is not exported is internal", () => {
  assert.equal(isInternal(node({ exported: false })), true);
  assert.equal(isInternal(node({ exported: true })), false);
  assert.equal(isInternal(node()), false);
  assert.equal(isInternal(node({ kind: "file", exported: false })), false);
  assert.equal(isInternal(node({ kind: "directory", exported: false })), false);
});

test("Public only hides internal symbols except the pinned one; off hides nothing", () => {
  assert.equal(hideInternal(false, null), undefined);
  const hide = hideInternal(true, "keep");
  assert.equal(hide?.(node({ id: "a", exported: false })), true);
  assert.equal(hide?.(node({ id: "keep", exported: false })), false);
  assert.equal(hide?.(node({ id: "b", exported: true })), false);
  assert.equal(hide?.(node({ id: "c" })), false);
});
