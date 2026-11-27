import type { CodeNode, LoadedMap } from "./types.ts";

export const MAX_NODE_RESULTS = 30;

export interface NodeResult {
  node: CodeNode;
  score: number;
}

/** Characters of `needle` appear in `text` in order. */
function isSubsequence(needle: string, text: string): boolean {
  let at = 0;
  for (const char of text) {
    if (char === needle[at]) at += 1;
    if (at === needle.length) return true;
  }
  return needle.length === 0;
}

function scoreNode(node: CodeNode, query: string): number {
  const name = node.name.toLowerCase();
  const path = (node.path ?? "").toLowerCase();
  if (name === query) return 100;
  if (name.startsWith(query)) return 80;
  if (name.includes(query)) return 60;
  if (path.includes(query)) return 40;
  if (isSubsequence(query, name)) return 20;
  return 0;
}

/**
 * Fuzzy match on `name` and `path` (a substring beats a loose subsequence; shorter names first).
 * The project root is not a result. Nodes of unloaded shards are not in the map, so they are not found.
 */
export function searchNodes(map: LoadedMap, query: string, limit = MAX_NODE_RESULTS): NodeResult[] {
  const needle = query.trim().toLowerCase();
  if (needle === "") return [];
  const results: NodeResult[] = [];
  for (const node of map.nodes.values()) {
    if (node.kind === "project") continue;
    const score = scoreNode(node, needle);
    if (score > 0) results.push({ node, score });
  }
  return results
    .sort((a, b) => b.score - a.score || a.node.name.length - b.node.name.length || a.node.name.localeCompare(b.node.name))
    .slice(0, limit);
}
