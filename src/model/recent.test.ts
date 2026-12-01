import assert from "node:assert/strict";
import { test } from "node:test";
import { recentLabel } from "./recent.ts";

test("splits a path into file name and its folder", () => {
  assert.deepEqual(recentLabel("/Users/me/maps/news/map-news-hub.json"), { name: "map-news-hub.json", folder: "maps/news" });
  assert.deepEqual(recentLabel("C:\\maps\\news\\codemap.json"), { name: "codemap.json", folder: "maps/news" });
});

test("short and odd paths do not throw", () => {
  assert.deepEqual(recentLabel("/map.json"), { name: "map.json", folder: "" });
  assert.deepEqual(recentLabel("map.json"), { name: "map.json", folder: "" });
  assert.deepEqual(recentLabel(""), { name: "", folder: "" });
  assert.deepEqual(recentLabel("/a/b/"), { name: "b", folder: "a" });
});
