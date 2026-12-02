import assert from "node:assert/strict";
import { test } from "node:test";
import { keepPeek, togglePeekTarget } from "./peek.ts";

const a = { title: "x → y", at: { path: "a.ts", line: 3 } };
const b = { title: "x → z", at: { path: "a.ts", line: 9 } };

test("opening a peek replaces the open one; opening the same one again closes it", () => {
  assert.deepEqual(togglePeekTarget(null, a), a);
  assert.deepEqual(togglePeekTarget(a, b), b);
  assert.equal(togglePeekTarget(a, { ...a }), null);
  assert.equal(togglePeekTarget({ title: "n" }, { title: "n" }), null);
});

test("a peek survives only while the pin and the map stay the same", () => {
  const map = {};
  assert.equal(keepPeek(a, { map, pinned: "x" }, { map, pinned: "x" }), a);
  assert.equal(keepPeek(a, { map, pinned: "x" }, { map, pinned: "y" }), null);
  assert.equal(keepPeek(a, { map, pinned: "x" }, { map, pinned: null }), null);
  assert.equal(keepPeek(a, { map, pinned: "x" }, { map: {}, pinned: "x" }), null);
  assert.equal(keepPeek(null, { map, pinned: "x" }, { map, pinned: "x" }), null);
});
