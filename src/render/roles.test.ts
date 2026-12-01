import assert from "node:assert/strict";
import { test } from "node:test";
import { ROLE_COLOURS, ROLE_LABELS, ROLE_ORDER } from "./roles.ts";

test("every role has a colour, a label and a place in the legend, and no two roles share a colour", () => {
  assert.equal(new Set(ROLE_ORDER).size, ROLE_ORDER.length);
  for (const role of ROLE_ORDER) {
    assert.match(ROLE_COLOURS[role], /^#[0-9a-f]{6}$/);
    assert.notEqual(ROLE_LABELS[role], "");
  }
  assert.equal(new Set(Object.values(ROLE_COLOURS)).size, ROLE_ORDER.length);
  assert.equal(Object.keys(ROLE_COLOURS).length, ROLE_ORDER.length);
});
