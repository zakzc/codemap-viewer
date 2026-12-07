import assert from "node:assert/strict";
import { test } from "node:test";
import { loadFixture, v5Doc } from "../model/fixtures.ts";
import { loadCodemap } from "../model/shards.ts";
import { COLLAPSED_KEY, controlStates, readCollapsed, writeCollapsed } from "./layout.ts";

function storage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value), data };
}

test("the sidebar is expanded by default and the stored choice is read back", () => {
  assert.equal(readCollapsed(storage()), false);
  assert.equal(readCollapsed(storage({ [COLLAPSED_KEY]: "1" })), true);
  assert.equal(readCollapsed(storage({ [COLLAPSED_KEY]: "0" })), false);
  const s = storage();
  writeCollapsed(s, true);
  assert.equal(readCollapsed(s), true);
  writeCollapsed(s, false);
  assert.equal(readCollapsed(s), false);
});

test("a missing, invalid or throwing storage means expanded and never throws", () => {
  assert.equal(readCollapsed(null), false);
  assert.equal(readCollapsed(storage({ [COLLAPSED_KEY]: "banana" })), false);
  const broken = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("full"); } };
  assert.equal(readCollapsed(broken), false);
  assert.doesNotThrow(() => writeCollapsed(broken, true));
  assert.doesNotThrow(() => writeCollapsed(null, true));
});

test("without a map every control is disabled with a hint", () => {
  const states = controlStates(null);
  for (const state of Object.values(states)) {
    assert.equal(state.enabled, false);
    assert.notEqual(state.hint, null);
  }
});

test("a plain map has no overview, features or libraries; the hints say why", async () => {
  const map = await loadFixture();
  const states = controlStates(map);
  assert.deepEqual(states.overview.enabled, false);
  assert.match(states.overview.hint ?? "", /overview/i);
  assert.equal(states.features.enabled, false);
  assert.match(states.features.hint ?? "", /features/i);
  assert.equal(states.tools.enabled, false);
  assert.equal(states.libraries.enabled, false);
  assert.match(states.libraries.hint ?? "", /librar/i);
});

test("notes, features and libraries enable their controls", async () => {
  const map = await loadFixture({
    nodes: [
      { id: "project:", kind: "project", name: "demo", parent: null },
      { id: "ext:react", kind: "external", name: "react", parent: "project:" },
    ],
    edges: [],
    notes: { languages: [{ language: "typescript", files: 1, loc: 10 }], parts: [] },
    features: [{ id: "f", name: "F", members: [{ node: "project:", role: "entry" }] }],
  });
  const states = controlStates(map);
  assert.equal(states.overview.enabled, true);
  assert.equal(states.overview.hint, null);
  assert.equal(states.features.enabled, true);
  assert.equal(states.tools.enabled, true);
  assert.equal(states.libraries.enabled, true);
});

test("the overview hint of a schema 5 map does not ask to regenerate it", async () => {
  const loaded = await loadCodemap(async () => JSON.stringify(v5Doc()));
  assert.ok(loaded.ok);
  const { overview } = controlStates(loaded.value);
  assert.equal(overview.enabled, false);
  assert.match(overview.hint ?? "", /schema 5/i);
  assert.doesNotMatch(overview.hint ?? "", /regenerate/i);
});
