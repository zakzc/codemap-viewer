import assert from "node:assert/strict";
import { test } from "node:test";
import type { CardModel } from "../canvas/cards.ts";
import { lerpLayout, nestingLinks } from "./geometry.ts";
import type { Box, Layout } from "./geometry.ts";

function layoutOf(boxes: Record<string, Box>): Layout {
  return { boxes: new Map(Object.entries(boxes)), width: 100, height: 100 };
}

const box = (x: number, y: number): Box => ({ x, y, width: 10, height: 10 });

test("lerpLayout interpolates shared cards and snaps new ones", () => {
  const from = layoutOf({ a: box(0, 0) });
  const to = layoutOf({ a: box(100, 50), b: box(7, 7) });
  const half = lerpLayout(from, to, 0.5);
  assert.deepEqual(half.boxes.get("a"), { x: 50, y: 25, width: 10, height: 10 });
  assert.deepEqual(half.boxes.get("b"), box(7, 7));
});

test("lerpLayout returns the target at the end or without a start", () => {
  const to = layoutOf({ a: box(1, 1) });
  assert.equal(lerpLayout(null, to, 0.2), to);
  assert.equal(lerpLayout(layoutOf({ a: box(0, 0) }), to, 1), to);
});

test("nestingLinks skips cards without a box", () => {
  const cards: CardModel[] = [
    { id: "p", title: "p", kind: "directory", rows: [], hiddenSymbols: 0, parentCardId: null, hasNote: false },
    { id: "c", title: "c", kind: "directory", rows: [], hiddenSymbols: 0, parentCardId: "p", hasNote: false },
  ];
  assert.deepEqual(nestingLinks(cards, new Map([["p", box(0, 0)]])), []);
  assert.equal(nestingLinks(cards, new Map([["p", box(0, 0)], ["c", box(50, 5)]])).length, 1);
});
