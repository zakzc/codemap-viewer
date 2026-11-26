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
