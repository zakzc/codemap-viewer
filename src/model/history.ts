import type { CodeNode, Commit, MapIndexes, NodeId } from "./types.ts";

export const MAX_COMMIT_RESULTS = 50;

function words(query: string): string[] {
  return query.toLowerCase().split(/\s+/).filter((word) => word !== "");
}

/** Commits whose subject contains every word of `query` (case-insensitive), newest first. */
export function searchCommits(commits: readonly Commit[], query: string, limit = MAX_COMMIT_RESULTS): Commit[] {
  const wanted = words(query);
  if (wanted.length === 0) return [];
  return commits
    .filter((commit) => {
      const subject = commit.subject.toLowerCase();
      return wanted.every((word) => subject.includes(word));
    })
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limit);
}

export function findCommit(commits: readonly Commit[], hash: string): Commit | undefined {
  return commits.find((commit) => commit.hash === hash);
}

/** Files of a commit that exist in the loaded map, and how many do not (deleted, ignored, unloaded shard). */
export function commitFiles(commit: Commit, nodes: ReadonlyMap<NodeId, CodeNode>): { present: NodeId[]; missing: NodeId[] } {
  const present: NodeId[] = [];
  const missing: NodeId[] = [];
  for (const id of new Set(commit.files)) (nodes.has(id) ? present : missing).push(id);
  return { present, missing };
}

/** The file a node lives in (itself for a file, folder or package), so a symbol shares its file's commits. */
function historyNode(id: NodeId, nodes: ReadonlyMap<NodeId, CodeNode>, indexes: MapIndexes): NodeId {
  const node = nodes.get(id);
  if (!node || node.kind === "file" || node.kind === "directory" || node.kind === "package" || node.kind === "project") return id;
  for (const ancestor of indexes.ancestors.get(id) ?? []) {
    if (nodes.get(ancestor)?.kind === "file") return ancestor;
  }
  return id;
}

/** Commits that changed a node (or, for a folder, anything under it), newest first. */
export function commitsTouching(
  commits: readonly Commit[],
  id: NodeId,
  nodes: ReadonlyMap<NodeId, CodeNode>,
  indexes: MapIndexes,
  limit = 10,
): Commit[] {
  const target = historyNode(id, nodes, indexes);
  return commits
    .filter((commit) =>
      commit.files.some((file) => file === target || (indexes.ancestors.get(file) ?? []).includes(target)))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limit);
}

