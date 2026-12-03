import assert from "node:assert/strict";
import { test } from "node:test";
import { colourLines } from "./syntax.ts";
import type { Token } from "./syntax.ts";

const coloured = (lines: string[], path: string) =>
  colourLines(lines, path).flat().filter((token) => token.kind !== undefined).map((token) => `${token.kind}:${token.text}`);
const joined = (rows: Token[][]) => rows.map((row) => row.map((token) => token.text).join(""));

test("TypeScript and JavaScript: comments, strings, numbers and keywords", () => {
  assert.deepEqual(coloured(['const total = add(1, 0x1F, 2.5e3, "a \\" b"); // done'], "src/a.ts"), [
    "keyword:const", "number:1", "number:0x1F", "number:2.5e3", 'string:"a \\" b"', "comment:// done",
  ]);
  assert.deepEqual(coloured(["return 'x' /* why */ + `y ${z}`;"], "a.jsx"), ["keyword:return", "string:'x'", "comment:/* why */", "string:`y ${z}`"]);
});

test("names that only contain a keyword or digits stay plain", () => {
  assert.deepEqual(coloured(["constant2 = returned + _if + $new;"], "a.ts"), []);
});

test("an apostrophe in plain text does not colour the rest of the line", () => {
  assert.deepEqual(coloured(["<p>don't stop</p>"], "a.tsx"), []);
});

test("Python: comments, prefixed and plain strings, numbers and keywords", () => {
  assert.deepEqual(coloured(["def f(x=10):  # note 'a'", "    return f\"v {x}\" if x else None"], "m.py"), [
    "keyword:def", "number:10", "comment:# note 'a'", "keyword:return", 'string:f"v {x}"', "keyword:if", "keyword:else", "keyword:None",
  ]);
});

test("constructs spanning lines keep their colour on every line, finished or not", () => {
  assert.deepEqual(coloured(["/* one", "two */ let a"], "a.js"), ["comment:/* one", "comment:two */", "keyword:let"]);
  assert.deepEqual(coloured(['"""Doc', "", 'end"""'], "m.py"), ['string:"""Doc', 'string:end"""']);
  assert.deepEqual(coloured(["x = `open", "still"], "a.ts"), ["string:`open", "string:still"]);
});

test("the text is unchanged, line for line", () => {
  const lines = ["\tif (a) {  ", "", '  s = "<b>&</b>" /* un', "finished", "// 'x"];
  for (const path of ["a.ts", "a.py", "a.txt"]) assert.deepEqual(joined(colourLines(lines, path)), lines);
});

test("an unsupported language, no path or no lines gives plain text", () => {
  assert.deepEqual(colourLines(["if x // y"], "a.rs"), [[{ text: "if x // y" }]]);
  assert.deepEqual(colourLines(["const a"], undefined), [[{ text: "const a" }]]);
  assert.deepEqual(colourLines([], "a.ts"), []);
});

test("a very long line does not fail", () => {
  const line = `"${"a\\n".repeat(200000)}"`;
  assert.deepEqual(coloured([line], "a.ts"), [`string:${line}`]);
});
