import { arcEdges, arcNodeIds } from "../graph/arcs.ts";
import { stronglyConnected } from "../graph/scc.ts";
import { hasTests } from "../insights/coverage.ts";
import { LAYERS, fileLayers } from "../layers/layers.ts";
import type { LayerId } from "../layers/layers.ts";
import { mergeConfidence, nearestVisible, resolveLines } from "../model/resolve.ts";
import type { VisibleLine } from "../model/resolve.ts";
import { linkEdges } from "../model/sharding.ts";
import { EDGE_KINDS } from "../model/types.ts";
import type { CodeEdge, Confidence, EdgeKind, LoadedMap, NodeId } from "../model/types.ts";

export type IssueKey = "cycles" | "layers" | "god" | "orphans" | "unstable" | "untested";

export interface Issue {
  /** The item a click pins (the first member of a group). */
  id: NodeId;
  members: NodeId[];
  text: string;
  /** A second line: a cycle's weakest link. */
  detail?: string;
  /** Heading shared by neighbouring rows: a layer pair. */
  group?: string;
}

export interface IssueSection {
  key: IssueKey;
  items: Issue[];
  /** Findings before any cap on `items`. */
  total: number;
}

const CYCLE_KINDS: ReadonlySet<EdgeKind> = new Set<EdgeKind>(["imports", "renders"]);
/** A test using the code is not a dependency of the design. */
const DEPENDENCY_KINDS: ReadonlySet<EdgeKind> = new Set<EdgeKind>(EDGE_KINDS.filter((kind) => kind !== "tests"));
const SHOWN_MEMBERS = 3;
const LAYER_ROWS = 50;
const GOD_FLOOR = 5;
const GOD_PERCENTILE = 0.9;
const UNSTABLE_DEPENDANTS = 3;
const UNSTABLE_RATIO = 0.7;

export interface CycleLink {
  from: NodeId;
  to: NodeId;
  confidence: Confidence;
  count: number;
}

const WEAKNESS: Record<Confidence, number> = { heuristic: 0, inferred: 1, exact: 2, manual: 3 };

/** The link easiest to doubt or remove: lowest confidence, then fewest uses, then first by name. */
export function weakestLink(links: readonly CycleLink[], name: (id: NodeId) => string): CycleLink | undefined {
  let best: CycleLink | undefined;
  const compare = (a: CycleLink, b: CycleLink) =>
    WEAKNESS[a.confidence] - WEAKNESS[b.confidence] || a.count - b.count || name(a.from).localeCompare(name(b.from)) || name(a.to).localeCompare(name(b.to));
  for (const link of links) if (best === undefined || compare(link, best) < 0) best = link;
  return best;
}

export function shardNote(map: LoadedMap): string | undefined {
  const missing = map.manifest.shards.filter((shard) => !map.loadedShards.has(shard.id)).length;
  return missing === 0 ? undefined : `Results cover loaded shards only (${missing} not loaded).`;
}

function filesOf(map: LoadedMap): NodeId[] {
  return arcNodeIds(map, "file", false).filter((id) => map.nodes.get(id)?.kind === "file");
}

/** Without a single link between files every finding would be a guess (a map listing libraries only, say). */
export function noLinksNote(map: LoadedMap): string | undefined {
  const files = new Set(filesOf(map));
  const linked = resolveLines(arcEdges(map, files), map.indexes, files, DEPENDENCY_KINDS).some((line) => files.has(line.from) && files.has(line.to));
  return linked ? undefined : "This map records no links between files, so there is nothing to check.";
}

const plural = (count: number, one: string) => `${count} ${count === 1 ? one : `${one}s`}`;
const nameOf = (map: LoadedMap, id: NodeId) => map.nodes.get(id)?.name ?? id;
const byName = (map: LoadedMap) => (a: NodeId, b: NodeId) => nameOf(map, a).localeCompare(nameOf(map, b)) || a.localeCompare(b);

function section(key: IssueKey, items: Issue[], cap = items.length): IssueSection {
  return { key, items: items.slice(0, cap), total: items.length };
}

const single = (id: NodeId, text: string): Issue => ({ id, members: [id], text });

/** One link per ordered pair: removing the dependency means removing all of its kinds. */
function pairLinks(lines: readonly VisibleLine[]): CycleLink[] {
  const pairs = new Map<string, CycleLink>();
  for (const line of lines) {
    const key = `${line.from}\u0000${line.to}`;
    const found = pairs.get(key);
    if (found === undefined) {
      pairs.set(key, { from: line.from, to: line.to, confidence: line.confidence, count: line.count });
      continue;
    }
    found.count += line.count;
    found.confidence = mergeConfidence(found.confidence, line.confidence);
  }
  return [...pairs.values()];
}

function cycleText(map: LoadedMap, members: readonly NodeId[]): string {
  const names = members.slice(0, SHOWN_MEMBERS).map((id) => nameOf(map, id));
  if (members.length === 2) return `${names[0]} and ${names[1]} depend on each other.`;
  const more = members.length - names.length;
  if (more > 0) names.push(`+${more} more`);
  return `${members.length} files depend on each other: ${names.join(", ")}.`;
}

function cycles(map: LoadedMap, files: readonly NodeId[], edges: readonly CodeEdge[], visible: ReadonlySet<NodeId>): Issue[] {
  const links = pairLinks(resolveLines(edges, map.indexes, visible, CYCLE_KINDS));
  const groups = stronglyConnected(files, links).filter((group) => group.length > 1);
  const groupOf = new Map<NodeId, number>();
  groups.forEach((group, index) => group.forEach((id) => groupOf.set(id, index)));
  const inside: CycleLink[][] = groups.map(() => []);
  for (const link of links) {
    const group = groupOf.get(link.from);
    if (group !== undefined && group === groupOf.get(link.to)) inside[group]?.push(link);
  }
  const found = groups.map((group, index): Issue => {
    const members = [...group].sort(byName(map));
    const weakest = weakestLink(inside[index] ?? [], (id) => nameOf(map, id));
    const detail = weakest && `Weakest link: ${nameOf(map, weakest.from)} → ${nameOf(map, weakest.to)} (${weakest.confidence}, ×${weakest.count})`;
    return { id: members[0] as NodeId, members, text: cycleText(map, members), detail };
  });
  return found.sort((a, b) => b.members.length - a.members.length || byName(map)(a.id, b.id));
}

function againstLayers(map: LoadedMap, files: readonly NodeId[], links: readonly CycleLink[]): Issue[] {
  const layers = fileLayers(map, files);
  const rank = (layer: LayerId) => LAYERS.findIndex((item) => item.id === layer);
  const label = (layer: LayerId) => LAYERS[rank(layer)]?.label ?? layer;
  const found: { from: number; to: number; issue: Issue }[] = [];
  for (const link of links) {
    const from = layers.get(link.from);
    const to = layers.get(link.to);
    if (from === undefined || to === undefined || rank(from) <= rank(to)) continue;
    const issue = { id: link.from, members: [link.from, link.to], text: `${nameOf(map, link.from)} → ${nameOf(map, link.to)}`, group: `${label(from)} → ${label(to)}` };
    found.push({ from: rank(from), to: rank(to), issue });
  }
  found.sort((a, b) => a.from - b.from || a.to - b.to || byName(map)(a.issue.id, b.issue.id) || a.issue.text.localeCompare(b.issue.text));
  return found.map((item) => item.issue);
}

/** Distinct neighbours per item: who points at it and whom it points at. */
function neighbours(links: readonly CycleLink[]): { users: Map<NodeId, Set<NodeId>>; used: Map<NodeId, Set<NodeId>> } {
  const users = new Map<NodeId, Set<NodeId>>();
  const used = new Map<NodeId, Set<NodeId>>();
  const add = (into: Map<NodeId, Set<NodeId>>, key: NodeId, value: NodeId) => into.set(key, (into.get(key) ?? new Set<NodeId>()).add(value));
  for (const link of links) {
    add(users, link.to, link.from);
    add(used, link.from, link.to);
  }
  return { users, used };
}

/** Nearest-rank percentile; 0 for no values. */
function percentile(values: readonly number[], fraction: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * fraction) - 1] ?? 0;
}

function godFiles(map: LoadedMap, files: readonly NodeId[], links: readonly CycleLink[]): Issue[] {
  const { users, used } = neighbours(links);
  const counts = files.map((id) => ({ id, in: users.get(id)?.size ?? 0, out: used.get(id)?.size ?? 0 }));
  const minIn = Math.max(GOD_FLOOR, percentile(counts.map((item) => item.in), GOD_PERCENTILE));
  const minOut = Math.max(GOD_FLOOR, percentile(counts.map((item) => item.out), GOD_PERCENTILE));
  return counts
    .filter((item) => item.in >= minIn && item.out >= minOut)
    .sort((a, b) => b.in + b.out - (a.in + a.out) || byName(map)(a.id, b.id))
    .map((item) => single(item.id, `${nameOf(map, item.id)}: used by ${plural(item.in, "file")}, uses ${item.out}.`));
}

interface FileFacts {
  /** Edges arriving from outside the file, `tests` included. */
  incoming: Map<NodeId, number>;
  tested: Set<NodeId>;
  tests: Set<NodeId>;
}

/** What each file (with its symbols) receives; the other end may be anything, in the map or not under a file. */
function fileFacts(map: LoadedMap, edges: readonly CodeEdge[], files: ReadonlySet<NodeId>): FileFacts {
  const facts: FileFacts = { incoming: new Map(), tested: new Set(), tests: new Set() };
  for (const edge of edges) {
    const from = nearestVisible(edge.from, map.indexes, files);
    const to = nearestVisible(edge.to, map.indexes, files);
    if (edge.kind === "tests" && from !== null) facts.tests.add(from);
    if (to === null || to === from) continue;
    facts.incoming.set(to, (facts.incoming.get(to) ?? 0) + 1);
    if (edge.kind === "tests") facts.tested.add(to);
  }
  return facts;
}

function entryFiles(map: LoadedMap, files: ReadonlySet<NodeId>): Set<NodeId> {
  const entries = [...(map.manifest.project?.entrypoints ?? [])];
  for (const node of map.nodes.values()) if (node.tags?.includes("entry")) entries.push(node.id);
  return new Set(entries.map((id) => nearestVisible(id, map.indexes, files)).filter((id): id is NodeId => id !== null));
}

function orphans(map: LoadedMap, files: readonly NodeId[], facts: FileFacts, entries: ReadonlySet<NodeId>): Issue[] {
  const loc = (id: NodeId) => map.nodes.get(id)?.metrics?.loc ?? 0;
  return files
    .filter((id) => !facts.incoming.has(id) && !entries.has(id) && !facts.tests.has(id))
    .sort((a, b) => loc(b) - loc(a) || byName(map)(a, b))
    .map((id) => single(id, loc(id) > 0 ? `${nameOf(map, id)} (${plural(loc(id), "line")})` : nameOf(map, id)));
}

function untested(map: LoadedMap, files: readonly NodeId[], facts: FileFacts): Issue[] {
  const incoming = (id: NodeId) => facts.incoming.get(id) ?? 0;
  return files
    .filter((id) => !facts.tested.has(id) && !facts.tests.has(id))
    .sort((a, b) => incoming(b) - incoming(a) || byName(map)(a, b))
    .map((id) => single(id, `${nameOf(map, id)} (${plural(incoming(id), "incoming link")})`));
}

function unstablePackages(map: LoadedMap, edges: readonly CodeEdge[]): Issue[] {
  const packages = new Set<NodeId>();
  for (const node of map.nodes.values()) if (node.kind === "package") packages.add(node.id);
  const { users, used } = neighbours(pairLinks(resolveLines(edges, map.indexes, packages, DEPENDENCY_KINDS)));
  return [...packages]
    .map((id) => {
      const dependants = users.get(id)?.size ?? 0;
      const dependencies = used.get(id)?.size ?? 0;
      return { id, dependants, dependencies, instability: dependencies / (dependants + dependencies) };
    })
    .filter((item) => item.dependants >= UNSTABLE_DEPENDANTS && item.instability >= UNSTABLE_RATIO)
    .sort((a, b) => b.dependants - a.dependants || byName(map)(a.id, b.id))
    .map((item) => single(item.id, `${nameOf(map, item.id)}: ${plural(item.dependants, "package")} depend on it, it depends on ${item.dependencies} (instability ${item.instability.toFixed(2)}).`));
}

/** Design problems readable from the map alone, one section per kind; "untested" only where the map records tests. */
export function issuesFor(map: LoadedMap): IssueSection[] {
  const files = filesOf(map);
  const visible = new Set(files);
  const fileEdges = arcEdges(map, visible);
  const links = pairLinks(resolveLines(fileEdges, map.indexes, visible, DEPENDENCY_KINDS));
  const edges = linkEdges(map);
  const facts = fileFacts(map, edges, visible);
  const sections = [
    section("cycles", cycles(map, files, fileEdges, visible)),
    section("layers", againstLayers(map, files, links), LAYER_ROWS),
    section("god", godFiles(map, files, links)),
    section("orphans", orphans(map, files, facts, entryFiles(map, visible))),
    section("unstable", unstablePackages(map, edges)),
  ];
  if (hasTests(map)) sections.push(section("untested", untested(map, files, facts)));
  return sections;
}
