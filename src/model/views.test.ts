import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_VIEW, VIEWS } from "./views.ts";

test("the registry has unique ids and the default view is registered", () => {
  const ids = VIEWS.map((view) => view.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.includes(DEFAULT_VIEW));
  assert.equal(DEFAULT_VIEW, "component");
});
