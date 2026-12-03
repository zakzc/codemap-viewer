import assert from "node:assert/strict";
import { test } from "node:test";
import { loadFixture } from "./fixtures.ts";
import { commitFiles, commitsTouching, findCommit, searchCommits } from "./history.ts";
import { parseDocument } from "./loader.ts";
import { doc } from "./fixtures.ts";
import { searchNodes } from "./search.ts";
import type { Commit } from "./types.ts";

const commits: Commit[] = [
  { hash: "aaa", date: "2026-11-10T10:00:00Z", subject: "Add Following topics", files: ["file:src/a.ts", "file:gone.ts"] },
  { hash: "bbb", date: "2026-11-17T10:00:00Z", subject: "Add Monitor search", files: ["file:src/b.ts"] },
  { hash: "ccc", date: "2026-11-12T10:00:00Z", subject: "Fix search ranking", files: ["file:src/a.ts", "file:src/a.ts"] },
];

test("finds commits whose subject has every word, newest first", () => {
  assert.deepEqual(searchCommits(commits, "search").map((c) => c.hash), ["bbb", "ccc"]);
  assert.deepEqual(searchCommits(commits, "ADD  search").map((c) => c.hash), ["bbb"]);
  assert.deepEqual(searchCommits(commits, "nothing"), []);
  assert.deepEqual(searchCommits(commits, "   "), []);
  assert.equal(searchCommits(commits, "a", 2).length, 2);
  assert.equal(findCommit(commits, "ccc")?.subject, "Fix search ranking");
  assert.equal(findCommit(commits, "zzz"), undefined);
});

test("splits a commit's files into present and missing, once each", async () => {
  const map = await loadFixture();
  assert.deepEqual(commitFiles(commits[0] as Commit, map.nodes), { present: ["file:src/a.ts"], missing: ["file:gone.ts"] });
  assert.deepEqual(commitFiles(commits[2] as Commit, map.nodes).present, ["file:src/a.ts"]);
});

test("commits touching a node: file, its symbol, and a folder", async () => {
  const map = await loadFixture();
  const hashes = (id: string) => commitsTouching(commits, id, map.nodes, map.indexes).map((c) => c.hash);
  assert.deepEqual(hashes("file:src/a.ts"), ["ccc", "aaa"]);
  assert.deepEqual(hashes("sym:src/a.ts#A"), ["ccc", "aaa"]);
  assert.deepEqual(hashes("file:src/b.ts"), ["bbb"]);
  assert.deepEqual(hashes("ghost"), []);
});

test("the loader keeps valid commits only", () => {
  const result = parseDocument(doc({
    history: {
      scanned: 9,
      truncated: true,
      commits: [
        { hash: "a1", date: "2026-11-17T10:00:00Z", subject: "ok", files: ["file:src/a.ts", 3] },
        { hash: "a2", date: "2026-11-17T10:00:00Z" },
        "junk",
      ],
    },
  }));
  assert.ok(result.ok);
  assert.deepEqual(result.value.doc.history, [{ hash: "a1", date: "2026-11-17T10:00:00Z", subject: "ok", files: ["file:src/a.ts"] }]);
  assert.equal(result.value.skipped, 2);
  const none = parseDocument(doc());
  assert.ok(none.ok && none.value.doc.history.length === 0);
});

test("node search ranks exact, prefix, substring, path, then loose matches", async () => {
  const map = await loadFixture();
  assert.deepEqual(searchNodes(map, "a.ts").map((r) => r.node.id), ["file:src/a.ts"]);
  assert.deepEqual(searchNodes(map, "A").map((r) => r.node.id)[0], "sym:src/a.ts#A");
  assert.deepEqual(searchNodes(map, "  ").length, 0);
  assert.ok(!searchNodes(map, "demo").some((r) => r.node.kind === "project"));
  assert.deepEqual(searchNodes(map, "b.t").map((r) => r.node.id), ["file:src/b.ts"]);
});

test("the bulk mark and a truncated history are kept; anything else is not", () => {
  const commit = { hash: "a1", date: "2026-11-17T10:00:00Z", subject: "ok", files: [] };
  const cut = parseDocument(doc({ history: { scanned: 200, truncated: true, commits: [{ ...commit, bulk: true }, { ...commit, bulk: "yes" }] } }));
  assert.ok(cut.ok);
  assert.deepEqual(cut.value.doc.history.map((item) => item.bulk), [true, undefined]);
  assert.equal(cut.value.doc.scannedCommits, 200);
  const whole = parseDocument(doc({ history: { scanned: 2, truncated: false, commits: [commit] } }));
  assert.ok(whole.ok && whole.value.doc.scannedCommits === undefined);
  const unsaid = parseDocument(doc({ history: { scanned: "many", truncated: true, commits: [commit] } }));
  assert.ok(unsaid.ok);
  assert.equal(unsaid.value.doc.scannedCommits, 1);
});
