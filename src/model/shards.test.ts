import assert from "node:assert/strict";
import { test } from "node:test";
import { doc, v5Doc, v5Sample } from "./fixtures.ts";
import { hasUnloadedShards } from "./sharding.ts";
import { loadCodemap, loadShard } from "./shards.ts";
import type { ReadFile } from "./shards.ts";

function reader(files: Record<string, unknown | string>): ReadFile {
  return async (path) => {
    const content = files[path];
    if (content === undefined) throw new Error("not found");
    return typeof content === "string" ? content : JSON.stringify(content);
  };
}

const manifest = doc({
  nodes: [
    { id: "project:", kind: "project", name: "demo", parent: null },
    { id: "pkg:src", kind: "package", name: "src", parent: "project:" },
  ],
  edges: [],
  shards: [{ id: "src", path: "shards/src.json", root: "pkg:src" }],
});

const shard = {
  format: "codemap/1",
  shard: "src",
  nodes: [
    { id: "pkg:src", kind: "package", name: "src", parent: "project:" },
    { id: "file:src/a.ts", kind: "file", name: "a.ts", parent: "pkg:src" },
  ],
  edges: [{ from: "file:src/a.ts", to: "pkg:src", kind: "imports" }],
};

test("loads a single-file codemap with indexes", async () => {
  const result = await loadCodemap(reader({ "codemap.json": doc() }));
  assert.ok(result.ok);
  assert.equal(result.value.nodes.size, 5);
  assert.deepEqual(result.value.indexes.ancestors.get("sym:src/a.ts#A"), ["file:src/a.ts", "dir:src", "project:"]);
  assert.equal(result.value.indexes.incoming.get("file:src/b.ts")?.length, 1);
});

test("loads a codemap file with any name", async () => {
  const result = await loadCodemap(reader({ "map-news-hub.json": doc() }), "map-news-hub.json");
  assert.ok(result.ok);
  assert.equal(result.value.nodes.size, 5);
});

test("returns errors instead of throwing", async () => {
  assert.equal((await loadCodemap(reader({}))).ok, false);
  assert.equal((await loadCodemap(reader({ "codemap.json": "{bad" }))).ok, false);
  assert.equal((await loadCodemap(reader({ "codemap.json": { format: "codemap/1" } }))).ok, false);
});

test("loads a shard on demand and ignores a second load", async () => {
  const read = reader({ "codemap.json": manifest, "shards/src.json": shard });
  const loaded = await loadCodemap(read);
  assert.ok(loaded.ok);
  assert.equal(loaded.value.nodes.size, 2);

  const withShard = await loadShard(loaded.value, "src", read);
  assert.ok(withShard.ok);
  assert.equal(withShard.value.nodes.size, 3);
  assert.equal(withShard.value.edges.length, 1);
  assert.deepEqual(withShard.value.indexes.ancestors.get("file:src/a.ts"), ["pkg:src", "project:"]);
  assert.equal(loaded.value.nodes.size, 2, "original map is not mutated");

  const again = await loadShard(withShard.value, "src", read);
  assert.ok(again.ok);
  assert.equal(again.value, withShard.value);
});

test("rejects unknown, unreadable and mismatched shards", async () => {
  const read = reader({ "codemap.json": manifest, "shards/src.json": { ...shard, shard: "other" } });
  const loaded = await loadCodemap(read);
  assert.ok(loaded.ok);
  assert.equal((await loadShard(loaded.value, "nope", read)).ok, false);
  assert.equal((await loadShard(loaded.value, "src", read)).ok, false);
  assert.equal((await loadShard(loaded.value, "src", reader({ "codemap.json": manifest }))).ok, false);
});

test("a map has unloaded shards until every shard is loaded; a single file has none", async () => {
  const single = await loadCodemap(reader({ "codemap.json": doc() }));
  assert.ok(single.ok);
  assert.equal(hasUnloadedShards(single.value), false);
  const read = reader({ "codemap.json": manifest, "shards/src.json": shard });
  const loaded = await loadCodemap(read);
  assert.ok(loaded.ok);
  assert.equal(hasUnloadedShards(loaded.value), true);
  const all = await loadShard(loaded.value, "src", read);
  assert.ok(all.ok);
  assert.equal(hasUnloadedShards(all.value), false);
});

test("a schema 5 map loads whole through loadCodemap", async () => {
  const result = await loadCodemap(reader({ "codemap.json": v5Sample() }));
  assert.ok(result.ok);
  assert.equal(result.value.nodes.size, 38);
  assert.equal(result.value.edges.length, result.value.manifest.edges.length);
  assert.equal(result.value.skipped, 0);
  assert.equal(result.value.manifest.detail?.nodes.size, 89);
  assert.equal(hasUnloadedShards(result.value), false);
});

test("a schema 5 file cannot be a shard", async () => {
  const read = reader({ "codemap.json": manifest, "shards/src.json": v5Doc() });
  const loaded = await loadCodemap(read);
  assert.ok(loaded.ok);
  const result = await loadShard(loaded.value, "src", read);
  assert.equal(result.ok, false);
  assert.match(result.ok ? "" : result.error, /shards\/src\.json.*schema 5/);
});
