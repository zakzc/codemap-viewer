import assert from "node:assert/strict";
import { test } from "node:test";
import { loadFixture } from "../model/fixtures.ts";
import { coChange, storyOf } from "./story.ts";

const file = (name: string, parent = "dir:a") => ({ id: `file:${name}`, kind: "file", name: `${name}.ts`, path: `${name}.ts`, parent });
const nodes = [
  { id: "project:", kind: "project", name: "demo", parent: null },
  { id: "dir:a", kind: "directory", name: "a", parent: "project:" },
  { id: "dir:b", kind: "directory", name: "b", parent: "project:" },
  file("x"), file("y"), file("z"), file("w", "dir:b"), file("quiet", "dir:b"),
  { id: "sym:x#f", kind: "function", name: "f", parent: "file:x" },
  { id: "sym:y#g", kind: "function", name: "g", parent: "file:y" },
];
let next = 0;
const commit = (subject: string, files: string[], extra: Record<string, unknown> = {}) => {
  next += 1;
  return { hash: `h${next}`, date: `2026-01-${String(next).padStart(2, "0")}`, subject, files: files.map((name) => `file:${name}`), ...extra };
};
const many = Array.from({ length: 29 }, (_, i) => `gone${i}`);
const commits = [
  commit("Initial commit: everything", ["x", "y", "z", "w", "quiet"], { bulk: true }),
  commit("fix(ui): button", ["x", "y"]),
  commit("feat: list", ["x", "y", "z"]),
  commit("Add search", ["x", "y", "z", "w"]),
  commit("add paging because it was slow", ["x", "z", "w"]),
  commit("Revert \"add paging\"", ["x", "w"]),
  commit("fix: typo", ["x"]),
  commit("docs: <b>why</b>", ["x"]),
  commit("sweeping rename", ["x", "quiet", ...many]),
];
const load = (extra: Record<string, unknown> = {}) => loadFixture({ nodes, edges: [{ from: "sym:x#f", to: "sym:y#g", kind: "calls" }], history: { commits }, ...extra });
const subjects = (list: readonly { subject: string }[]) => list.map((item) => item.subject);

test("story: first, last and count of the commits touching a file", async () => {
  const story = storyOf(await load(), "file:x");
  assert.equal(story?.count, 9);
  assert.equal(story?.first.subject, "Initial commit: everything");
  assert.equal(story?.last.subject, "sweeping rename");
  assert.equal(story?.note, undefined);
});

test("story: the three biggest commits leave bulk ones out; ties go to the newest", async () => {
  const story = storyOf(await load(), "file:x");
  assert.deepEqual(subjects(story?.biggest ?? []), ["sweeping rename", "Add search", "add paging because it was slow"]);
});

test("story: subjects are grouped by prefix, lower case, top five by count then name", async () => {
  const story = storyOf(await load(), "file:x");
  assert.deepEqual(story?.groups, [
    { name: "add", count: 2 },
    { name: "fix", count: 2 },
    { name: "docs", count: 1 },
    { name: "feat", count: 1 },
    { name: "initial commit", count: 1 },
  ]);
});

test("story: up to three commits that say why, newest first", async () => {
  const story = storyOf(await load(), "file:x");
  assert.deepEqual(subjects(story?.why ?? []), ["fix: typo", "Revert \"add paging\"", "add paging because it was slow"]);
});

test("story: a folder tells the story of what is under it", async () => {
  const story = storyOf(await load(), "dir:b");
  assert.equal(story?.count, 5);
  assert.equal(story?.last.subject, "sweeping rename");
});

test("story: nothing for a symbol, an unknown id, a map without history or an untouched item", async () => {
  const map = await load();
  assert.equal(storyOf(map, "sym:x#f"), undefined);
  assert.equal(storyOf(map, "nope"), undefined);
  assert.equal(storyOf(await load({ history: { commits: [] } }), "file:x"), undefined);
  assert.equal(storyOf(await load({ history: { commits: commits.slice(1, 3) } }), "file:quiet"), undefined);
});

test("story: a truncated history says how far it looked", async () => {
  const scanned = storyOf(await load({ history: { commits, scanned: 500, truncated: true } }), "file:x");
  assert.equal(scanned?.note, "Covers the last 500 scanned commits.");
  const unsaid = storyOf(await load({ history: { commits, truncated: true } }), "file:x");
  assert.equal(unsaid?.note, "Covers the last 9 scanned commits.");
  const whole = storyOf(await load({ history: { commits, scanned: 9, truncated: false } }), "file:x");
  assert.equal(whole?.note, undefined);
});

test("changes together: at least three shared commits, bulk and over-30-file commits ignored", async () => {
  const found = coChange(await load(), "file:x");
  assert.deepEqual(found.map((item) => [item.id, item.shared]), [["file:y", 3], ["file:z", 3], ["file:w", 3]].sort((a, b) => String(a[0]).localeCompare(String(b[0]))));
});

test("changes together: says when the map draws no link, in either direction", async () => {
  const map = await load();
  const linked = Object.fromEntries(coChange(map, "file:x").map((item) => [item.id, item.linked]));
  assert.deepEqual(linked, { "file:w": false, "file:y": true, "file:z": false });
  assert.equal(coChange(map, "file:y").find((item) => item.id === "file:x")?.linked, true);
});

test("changes together: five at most, most shared first, then by name", async () => {
  const others = ["f", "e", "d", "c", "b", "a"];
  const shared = [1, 2, 3].map((n) => ({ hash: `s${n}`, date: `2026-02-0${n}`, subject: "s", files: ["file:x", ...others.map((o) => `file:${o}`)] }));
  const extra = { hash: "s4", date: "2026-02-04", subject: "s", files: ["file:x", "file:f"] };
  const map = await loadFixture({ nodes: [...nodes, ...others.map((o) => file(o))], edges: [], history: { commits: [...shared, extra] } });
  assert.deepEqual(coChange(map, "file:x").map((item) => item.id), ["file:f", "file:a", "file:b", "file:c", "file:d"]);
});

test("changes together: only for a file, and empty without history", async () => {
  const map = await load();
  assert.deepEqual(coChange(map, "dir:a"), []);
  assert.deepEqual(coChange(map, "nope"), []);
  assert.deepEqual(coChange(await load({ history: { commits: [] } }), "file:x"), []);
});
