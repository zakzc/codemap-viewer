import assert from "node:assert/strict";
import { test } from "node:test";
import { THEME_KEY, effectiveTheme, readTheme, writeTheme } from "./theme.ts";

function storage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
}

test("the theme follows the system until a choice is stored", () => {
  assert.equal(readTheme(storage()), "system");
  assert.equal(readTheme(storage({ [THEME_KEY]: "dark" })), "dark");
  assert.equal(readTheme(storage({ [THEME_KEY]: "light" })), "light");
  assert.equal(readTheme(storage({ [THEME_KEY]: "banana" })), "system");
  const s = storage();
  writeTheme(s, "dark");
  assert.equal(readTheme(s), "dark");
});

test("a missing or throwing storage never throws and means system", () => {
  assert.equal(readTheme(null), "system");
  const broken = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("full"); } };
  assert.equal(readTheme(broken), "system");
  assert.doesNotThrow(() => writeTheme(broken, "dark"));
  assert.doesNotThrow(() => writeTheme(null, "light"));
});

test("the effective theme is the choice, or the system's when the choice is system", () => {
  assert.equal(effectiveTheme("light", true), "light");
  assert.equal(effectiveTheme("dark", false), "dark");
  assert.equal(effectiveTheme("system", true), "dark");
  assert.equal(effectiveTheme("system", false), "light");
});
