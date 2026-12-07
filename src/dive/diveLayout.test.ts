import assert from "node:assert/strict";
import { test } from "node:test";
import { cardHeight } from "../layout/geometry.ts";
import type { Box } from "../layout/geometry.ts";
import { LOOP_ROOM, layoutDive } from "./diveLayout.ts";
import type { DiveCard, DiveColumn } from "./diveModel.ts";

function card(id: string, column: DiveColumn, rows = 1): DiveCard {
  return {
    id, column, title: id, kind: "file", hiddenSymbols: 0, parentCardId: null, hasNote: false,
    rows: Array.from({ length: rows }, (_, index) => ({
      id: `${id}-${index}`, kind: "function", name: id, badges: [], hasNote: false, canExpand: false, expanded: false, depth: 0,
    })),
  };
}

const overlap = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

const cards = [card("route", "usedBy"), card("own", "component", 5), card("api", "uses", 3), card("react", "uses", 2)];

test("what uses the component is left of it, what it uses is right of it", () => {
  const { boxes } = layoutDive(cards);
  const [usedBy, own, api, react] = cards.map((item) => boxes.get(item.id)!);
  assert.ok(usedBy!.x + usedBy!.width < own!.x);
  assert.ok(own!.x + own!.width < api!.x);
  assert.equal(api!.x, react!.x);
});

test("cards keep their height, never overlap and fit inside the layout", () => {
  const layout = layoutDive(cards);
  const boxes = cards.map((item) => layout.boxes.get(item.id)!);
  boxes.forEach((box, index) => {
    assert.equal(box.height, cardHeight(cards[index]!));
    assert.ok(box.x + box.width < layout.width && box.y + box.height < layout.height);
    for (const other of boxes.slice(index + 1)) assert.equal(overlap(box, other), false);
  });
});

test("an empty column takes no space", () => {
  const alone = layoutDive([card("own", "component")]).boxes.get("own")!;
  const withUses = layoutDive([card("own", "component"), card("api", "uses")]).boxes.get("own")!;
  assert.deepEqual(alone, withUses);
});

test("room is left for the loops on the component card's left edge", () => {
  assert.ok(layoutDive([card("own", "component")]).boxes.get("own")!.x >= LOOP_ROOM);
});
