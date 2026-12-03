import { commitsTouching } from "../model/history.ts";
import { nearestVisible } from "../model/resolve.ts";
import { linkEdges } from "../model/sharding.ts";
import type { Commit, LoadedMap, NodeId, NodeKind } from "../model/types.ts";

const STORY_KINDS: ReadonlySet<NodeKind> = new Set<NodeKind>(["project", "package", "directory", "file"]);
const BIGGEST = 3;
const GROUPS = 5;
const WHY = 3;
const WHY_WORDS = ["because", "revert", "instead", "workaround", "migrate", "fix"];
const SHARED_FLOOR = 3;
const WIDE_COMMIT = 30;
const COUPLED = 5;

export interface SubjectGroup {
  name: string;
  count: number;
}

export interface Story {
  count: number;
  first: Commit;
  last: Commit;
  /** The commits touching most files, bulk ones aside. */
  biggest: Commit[];
  groups: SubjectGroup[];
  /** Commits whose subject hints at a reason. */
  why: Commit[];
  /** Present when the map holds only part of the history. */
  note?: string;
}

export interface CoChange {
  id: NodeId;
  shared: number;
  /** An edge joins the two files (or their symbols), in either direction. */
  linked: boolean;
}

/** "fix(ui): x" → "fix", "Add search" → "add". Empty for an empty subject. */
function prefixOf(subject: string): string {
  const text = subject.trim().toLowerCase();
  const mark = text.search(/[:(]/);
  const prefix = mark > 0 ? text.slice(0, mark).trim() : "";
  if (prefix !== "") return prefix;
  return text.split(/\s+/)[0] ?? "";
}

function groupsOf(commits: readonly Commit[]): SubjectGroup[] {
  const counts = new Map<string, number>();
  for (const commit of commits) {
    const name = prefixOf(commit.subject);
    if (name !== "") counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, GROUPS);
}

const saysWhy = (commit: Commit) => {
  const subject = commit.subject.toLowerCase();
  return WHY_WORDS.some((word) => subject.includes(word));
};

/** How a file or folder came to be, from the commits that touched it. Undefined when there is nothing to tell. */
export function storyOf(map: LoadedMap, id: NodeId): Story | undefined {
  const node = map.nodes.get(id);
  if (node === undefined || !STORY_KINDS.has(node.kind)) return undefined;
  const { history, scannedCommits } = map.manifest;
  const commits = commitsTouching(history, id, map.nodes, map.indexes, history.length);
  const last = commits[0];
  const first = commits[commits.length - 1];
  if (last === undefined || first === undefined) return undefined;
  const biggest = commits
    .filter((commit) => commit.bulk !== true)
    .sort((a, b) => b.files.length - a.files.length || b.date.localeCompare(a.date))
    .slice(0, BIGGEST);
  const note = scannedCommits === undefined ? undefined : `Covers the last ${scannedCommits} scanned commits.`;
  return { count: commits.length, first, last, biggest, groups: groupsOf(commits), why: commits.filter(saysWhy).slice(0, WHY), note };
}

function filesOf(map: LoadedMap): Set<NodeId> {
  const files = new Set<NodeId>();
  for (const node of map.nodes.values()) if (node.kind === "file") files.add(node.id);
  return files;
}

function linkedTo(map: LoadedMap, id: NodeId, files: ReadonlySet<NodeId>): Set<NodeId> {
  const linked = new Set<NodeId>();
  for (const edge of linkEdges(map)) {
    const from = nearestVisible(edge.from, map.indexes, files);
    const to = nearestVisible(edge.to, map.indexes, files);
    if (from === id && to !== null) linked.add(to);
    if (to === id && from !== null) linked.add(from);
  }
  return linked;
}

/** Files that keep changing in the same commits as this one; sweeping commits say nothing about coupling. */
export function coChange(map: LoadedMap, id: NodeId): CoChange[] {
  if (map.nodes.get(id)?.kind !== "file") return [];
  const files = filesOf(map);
  const shared = new Map<NodeId, number>();
  for (const commit of map.manifest.history) {
    const touched = new Set(commit.files);
    if (commit.bulk === true || touched.size > WIDE_COMMIT || !touched.has(id)) continue;
    for (const other of touched) if (other !== id && files.has(other)) shared.set(other, (shared.get(other) ?? 0) + 1);
  }
  const nameOf = (other: NodeId) => map.nodes.get(other)?.name ?? other;
  const found = [...shared]
    .filter(([, count]) => count >= SHARED_FLOOR)
    .sort((a, b) => b[1] - a[1] || nameOf(a[0]).localeCompare(nameOf(b[0])) || a[0].localeCompare(b[0]))
    .slice(0, COUPLED);
  if (found.length === 0) return [];
  const linked = linkedTo(map, id, files);
  return found.map(([other, count]) => ({ id: other, shared: count, linked: linked.has(other) }));
}
