import assert from "node:assert/strict";
import { test } from "node:test";
import { DOTS_KEY, THEMES, THEME_KEY, effectiveTheme, readDots, readTheme, writeDots, writeTheme } from "./theme.ts";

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

test("all four themes are stored and read back; anything else means system", () => {
  assert.deepEqual([...THEMES], ["dark", "light", "solarized", "sepia"]);
  for (const theme of THEMES) {
    const s = storage();
    writeTheme(s, theme);
    assert.equal(readTheme(s), theme);
    assert.equal(effectiveTheme(theme, true), theme);
  }
  assert.equal(readTheme(storage({ [THEME_KEY]: "Sepia" })), "system");
});

test("the dotted background is off by default, remembered, and safe without storage", () => {
  assert.equal(readDots(storage()), false);
  assert.equal(readDots(storage({ [DOTS_KEY]: "yes" })), false);
  const s = storage();
  writeDots(s, true);
  assert.equal(readDots(s), true);
  writeDots(s, false);
  assert.equal(readDots(s), false);
  const broken = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("full"); } };
  assert.equal(readDots(broken), false);
  assert.equal(readDots(null), false);
  assert.doesNotThrow(() => writeDots(broken, true));
  assert.doesNotThrow(() => writeDots(null, true));
});
