import assert from "node:assert/strict";
import { test } from "node:test";
import { readFlag, writeFlag } from "./preferences.ts";

function storage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
}

test("a flag falls back to its default until one is stored", () => {
  assert.equal(readFlag(storage(), "k", true), true);
  assert.equal(readFlag(storage(), "k", false), false);
  assert.equal(readFlag(storage({ k: "maybe" }), "k", true), true);
  const s = storage();
  writeFlag(s, "k", false);
  assert.equal(readFlag(s, "k", true), false);
  writeFlag(s, "k", true);
  assert.equal(readFlag(s, "k", false), true);
});

test("a missing or throwing storage never throws and gives the default", () => {
  const broken = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("full"); } };
  assert.equal(readFlag(null, "k", true), true);
  assert.equal(readFlag(broken, "k", false), false);
  assert.doesNotThrow(() => writeFlag(broken, "k", true));
  assert.doesNotThrow(() => writeFlag(null, "k", true));
});
