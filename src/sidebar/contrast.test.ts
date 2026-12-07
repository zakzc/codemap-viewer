import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { DIVE_TYPE_COLOURS, DIVE_TYPES } from "../dive/diveTypes.ts";
import { THEMES } from "./theme.ts";
import type { Theme } from "./theme.ts";

const css = readFileSync(new URL("../canvas/canvas.css", import.meta.url), "utf8");

/** The colour variables of a theme's block; Light is the plain `:root` block. */
function palette(theme: Theme): Map<string, string> {
  const selector = theme === "light" ? ":root {" : `:root[data-theme="${theme}"] {`;
  const start = css.indexOf(selector);
  assert.notEqual(start, -1, `no block for ${theme}`);
  const block = css.slice(start, css.indexOf("}", start));
  return new Map([...block.matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6})/gi)].map((match) => [match[1], match[2]]));
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(theme: Theme, text: string, background: string): number {
  const colours = palette(theme);
  const [a, b] = [colours.get(text), colours.get(background)];
  assert.ok(a !== undefined && b !== undefined, `${theme}: ${text} or ${background} is missing`);
  return ratioOf(a, b);
}

function ratioOf(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

function assertContrast(theme: Theme, text: string, background: string, minimum: number): void {
  const ratio = contrast(theme, text, background);
  assert.ok(ratio >= minimum, `${theme}: ${text} on ${background} is ${ratio.toFixed(2)}, needs ${minimum}`);
}

test("text and muted text reach 4.5:1 on every background in every theme", () => {
  for (const theme of THEMES) {
    for (const background of ["--bg", "--card", "--header"]) {
      assertContrast(theme, "--text", background, 4.5);
      assertContrast(theme, "--muted", background, 4.5);
    }
  }
});

test("the light palettes keep muted text dark: 7:1 on the page and on cards", () => {
  for (const theme of ["light", "sepia"] as const) {
    for (const background of ["--bg", "--card"]) assertContrast(theme, "--muted", background, 7);
  }
});

/** `percent` of `over` mixed into `under`, as `color-mix(in srgb, …)` does. */
function mix(over: string, under: string, percent: number): string {
  const part = (hex: string, at: number) => parseInt(hex.slice(at, at + 2), 16);
  return `#${[1, 3, 5].map((at) => Math.round(part(over, at) * percent + part(under, at) * (1 - percent)).toString(16).padStart(2, "0")).join("")}`;
}

test("syntax colours reach 4.5:1 on the source background, marked lines included", () => {
  for (const theme of THEMES) {
    const colours = palette(theme);
    const [card, accent] = [colours.get("--card"), colours.get("--accent")];
    assert.ok(card !== undefined && accent !== undefined, `${theme}: --card or --accent is missing`);
    const marked = mix(accent, card, 0.14);
    for (const name of ["--syn-comment", "--syn-string", "--syn-number", "--syn-keyword"]) {
      assertContrast(theme, name, "--card", 4.5);
      const colour = colours.get(name);
      assert.ok(colour !== undefined);
      const ratio = ratioOf(colour, marked);
      assert.ok(ratio >= 4.5, `${theme}: ${name} on a marked line is ${ratio.toFixed(2)}`);
    }
  }
});

test("the dive has its own background and accent, readable in every theme", () => {
  for (const theme of THEMES) {
    const colours = palette(theme);
    assert.notEqual(colours.get("--dive-bg"), colours.get("--bg"), `${theme}: the dive looks like the map`);
    assertContrast(theme, "--text", "--dive-bg", 4.5);
    assertContrast(theme, "--muted", "--dive-bg", 4.5);
    assertContrast(theme, "--dive-accent", "--card", 3);
    assertContrast(theme, "--dive-accent", "--dive-bg", 3);
  }
});

test("each dive type colour reaches 3:1 on cards in every theme", () => {
  for (const theme of THEMES) {
    const card = palette(theme).get("--card");
    assert.ok(card !== undefined, `${theme}: --card is missing`);
    for (const type of DIVE_TYPES) {
      const ratio = ratioOf(DIVE_TYPE_COLOURS[type], card);
      assert.ok(ratio >= 3, `${theme}: the ${type} colour is ${ratio.toFixed(2)}, needs 3`);
    }
  }
});
