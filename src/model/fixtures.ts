import { readFileSync } from "node:fs";

export function doc(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    format: "codemap/1",
    project: { name: "demo", root: "." },
    nodes: [
      { id: "project:", kind: "project", name: "demo", parent: null },
      { id: "dir:src", kind: "directory", name: "src", parent: "project:" },
      { id: "file:src/a.ts", kind: "file", name: "a.ts", parent: "dir:src" },
      { id: "sym:src/a.ts#A", kind: "component", name: "A", parent: "file:src/a.ts" },
      { id: "file:src/b.ts", kind: "file", name: "b.ts", parent: "dir:src" },
    ],
    edges: [
      { from: "sym:src/a.ts#A", to: "file:src/b.ts", kind: "imports", count: 2 },
    ],
    ...extra,
  };
}

import { loadCodemap } from "./shards.ts";
import type { LoadedMap } from "./types.ts";

export async function loadFixture(extra: Record<string, unknown> = {}): Promise<LoadedMap> {
  const result = await loadCodemap(async () => JSON.stringify(doc(extra)));
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

type Entry = { id: string } & Record<string, unknown>;

/** A minimal schema 5 map (repo and one file) plus the given nodes and edges, and any other top-level keys. */
export function v5Doc({ nodes = [], edges = [], ...extra }: { nodes?: Entry[]; edges?: Entry[] } & Record<string, unknown> = {}): Record<string, unknown> {
  const base = [
    { id: "demo", kind: "repo", name: "demo" },
    { id: "demo/a.ts", kind: "file", name: "a.ts", parent: "demo", meta: { loc: 12 } },
  ];
  const keyed = (items: Entry[]) => Object.fromEntries(items.map((item) => [item.id, item]));
  return { schemaVersion: 5, meta: { name: "demo" }, root: "demo", nodes: keyed([...base, ...nodes]), edges: keyed(edges), ...extra };
}

/** The sample schema 5 map of `docs/NewCodemapJson/`, freshly parsed JSON. */
export function v5Sample() {
  const path = new URL("../../docs/NewCodemapJson/sample-react-app.json", import.meta.url);
  return JSON.parse(readFileSync(path, "utf8"));
}
