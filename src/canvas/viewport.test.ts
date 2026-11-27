import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_SCALE, MIN_SCALE, centerOn, clampScale, fitTransform, toContent, visibleRect, zoomAt, zoomTo } from "./viewport.ts";

const view = { width: 800, height: 600 };

test("fit never zooms above 100% and centres small content", () => {
  const t = fitTransform({ width: 200, height: 100 }, view);
  assert.equal(t.k, 1);
  assert.deepEqual([t.x, t.y], [300, 250]);
});

test("fit shrinks large content to the view", () => {
  const t = fitTransform({ width: 4000, height: 1000 }, view);
  assert.ok(t.k < 0.2 && t.k >= MIN_SCALE);
  assert.ok(Math.abs(t.x + (4000 * t.k) / 2 - 400) < 1e-9);
});

test("fit with empty content or view is the identity", () => {
  assert.deepEqual(fitTransform({ width: 0, height: 0 }, view), { x: 0, y: 0, k: 1 });
  assert.deepEqual(fitTransform({ width: 10, height: 10 }, { width: 0, height: 0 }), { x: 0, y: 0, k: 1 });
});

test("zoomAt keeps the point under the cursor fixed", () => {
  const t = { x: 30, y: -20, k: 1 };
  const before = toContent(t, 200, 150);
  const next = zoomAt(t, 2, 200, 150);
  const after = toContent(next, 200, 150);
  assert.ok(Math.abs(before.x - after.x) < 1e-9 && Math.abs(before.y - after.y) < 1e-9);
});

test("scale is clamped, and bad numbers fall back to 100%", () => {
  assert.equal(clampScale(100), MAX_SCALE);
  assert.equal(clampScale(0), MIN_SCALE);
  assert.equal(clampScale(Number.NaN), 1);
  assert.equal(zoomAt({ x: 0, y: 0, k: MAX_SCALE }, 2, 0, 0).k, MAX_SCALE);
});

test("zoomTo keeps the view centre fixed", () => {
  const t = { x: 0, y: 0, k: 0.5 };
  const next = zoomTo(t, 1, view);
  assert.deepEqual(toContent(next, 400, 300), toContent(t, 400, 300));
  assert.equal(next.k, 1);
});

test("centerOn puts the point in the middle of the view", () => {
  const t = centerOn({ x: 0, y: 0, k: 2 }, 100, 50, view);
  assert.deepEqual(toContent(t, 400, 300), { x: 100, y: 50 });
});

test("visibleRect is the content seen through the view", () => {
  assert.deepEqual(visibleRect({ x: -100, y: -50, k: 0.5 }, view), { x: 200, y: 100, width: 1600, height: 1200 });
});
