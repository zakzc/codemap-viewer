import assert from "node:assert/strict";
import { test } from "node:test";
import { v5Sample } from "../model/fixtures.ts";
import { parseV5 } from "../model/v5Parse.ts";
import { backDive, enterDive, escapeDive, keepDive, pinInDive } from "./dive.ts";
import type { DiveContext, DiveState } from "./dive.ts";

const parsed = parseV5(v5Sample());
if (!parsed.ok) throw new Error(parsed.error);
const detail = parsed.value.detail;

const USER_CARD = "demo/src/UserCard.tsx#UserCard";
const dive: DiveState = { trail: [USER_CARD], pinned: null };

test("diving into a component starts a trail with nothing pinned", () => {
  assert.deepEqual(enterDive(detail, USER_CARD), dive);
});

test("there is no dive into an unknown node, a non-component or a map without detail", () => {
  assert.equal(enterDive(detail, "demo/nowhere"), null);
  assert.equal(enterDive(detail, "demo/src/api.ts#fetchUser"), null);
  assert.equal(enterDive(undefined, USER_CARD), null);
});

test("clicking a row pins it, clicking it again unpins it", () => {
  const pinned = pinInDive(dive, "a");
  assert.equal(pinned.pinned, "a");
  assert.equal(pinInDive(pinned, "b").pinned, "b");
  assert.equal(pinInDive(pinned, "a").pinned, null);
  assert.equal(pinInDive(pinned, null).pinned, null);
});

test("Back on the first level leaves the dive; deeper it goes up one level", () => {
  assert.equal(backDive(dive), null);
  assert.deepEqual(backDive({ trail: [USER_CARD, "next"], pinned: "a" }), dive);
});

test("Esc first clears the pinned row, then goes back", () => {
  assert.deepEqual(escapeDive({ ...dive, pinned: "a" }), dive);
  assert.equal(escapeDive(dive), null);
});

const context: DiveContext = { map: {}, view: "component", reveal: null, selection: {}, lens: null, commit: null, issuesOpen: false };
const after = (change: Partial<DiveContext>) => keepDive(dive, context, { ...context, ...change });

test("the dive stays while nothing points at the map", () => {
  assert.equal(after({}), dive);
  const lit = { ...context, lens: {}, commit: "abc", reveal: {}, issuesOpen: true };
  assert.equal(keepDive(dive, lit, { ...lit, lens: null, commit: null, reveal: null, issuesOpen: false }), dive);
});

test("another map or view, a search result, commit, feature, tool, tour step or Issues leaves the dive", () => {
  assert.equal(after({ map: {} }), null);
  assert.equal(after({ view: "tree" }), null);
  assert.equal(after({ reveal: {} }), null);
  assert.equal(after({ selection: {} }), null);
  assert.equal(after({ lens: {} }), null);
  assert.equal(after({ commit: "abc" }), null);
  assert.equal(after({ issuesOpen: true }), null);
});

const SAVE_BUTTON = "demo/src/SaveButton.tsx#SaveButton";

test("diving from inside a dive adds a level to the trail, with nothing pinned", () => {
  assert.deepEqual(enterDive(detail, SAVE_BUTTON, { ...dive, pinned: "a" }), { trail: [USER_CARD, SAVE_BUTTON], pinned: null });
});

test("diving into a component already in the trail goes back to it", () => {
  const deep = { trail: [USER_CARD, SAVE_BUTTON], pinned: null };
  assert.deepEqual(enterDive(detail, USER_CARD, deep), dive);
  assert.deepEqual(enterDive(detail, SAVE_BUTTON, deep), deep);
});

test("a dive into something that is not a component keeps the current dive", () => {
  assert.equal(enterDive(detail, "demo/nowhere", dive), dive);
});
