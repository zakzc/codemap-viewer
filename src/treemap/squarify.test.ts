import assert from "node:assert/strict";
import { test } from "node:test";
import { squarify } from "./squarify.ts";

const area = (r: { w: number; h: number }) => r.w * r.h;
const BOX = { x: 0, y: 0, w: 100, h: 60 };

test("areas are proportional to the values and fill the box", () => {
  const rects = squarify([6, 6, 4, 3, 2, 2, 1], BOX);
  const total = 24;
  rects.forEach((rect, i) => {
    const value = [6, 6, 4, 3, 2, 2, 1][i] ?? 0;
    assert.ok(Math.abs(area(rect) - (value / total) * 6000) < 1e-6);
  });
  assert.ok(Math.abs(rects.reduce((sum, r) => sum + area(r), 0) - 6000) < 1e-6);
});

test("rectangles stay inside the box and do not overlap", () => {
  const rects = squarify([5, 3, 8, 1, 2, 9, 4], BOX);
  for (const r of rects) {
    assert.ok(r.x >= -1e-9 && r.y >= -1e-9 && r.x + r.w <= 100 + 1e-9 && r.y + r.h <= 60 + 1e-9);
  }
  for (let i = 0; i < rects.length; i += 1) {
    for (let j = i + 1; j < rects.length; j += 1) {
      const a = rects[i];
      const b = rects[j];
      if (a === undefined || b === undefined) continue;
      const overlapW = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      const overlapH = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      assert.ok(overlapW <= 1e-9 || overlapH <= 1e-9, `rects ${i} and ${j} overlap`);
    }
  }
});

test("results come back in the input order", () => {
  const rects = squarify([1, 9], BOX);
  assert.ok(area(rects[0] ?? { w: 0, h: 0 }) < area(rects[1] ?? { w: 0, h: 0 }));
});

test("empty input, zero values and an empty box give no NaN", () => {
  assert.deepEqual(squarify([], BOX), []);
  const zeros = squarify([0, 0], BOX);
  assert.equal(zeros.length, 2);
  assert.ok(zeros.every((r) => r.w === 0 && r.h === 0));
  const flat = squarify([3, 4], { x: 0, y: 0, w: 0, h: 50 });
  assert.ok(flat.every((r) => Number.isFinite(r.x) && Number.isFinite(r.w) && Number.isFinite(r.h)));
});
