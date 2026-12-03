import { commitsTouching } from "../model/history.ts";
import { languageLabel, languageOfPath } from "../model/palette.ts";
import { hasUnloadedShards } from "../model/sharding.ts";
import type { CodeNode, LoadedMap, NodeId, NodeKind } from "../model/types.ts";

const TOP = 8;
const RECENT = 3;
const TOP_FILES = 3;
const FOLDER_KINDS: ReadonlySet<NodeKind> = new Set(["package", "directory"]);
const STRUCTURE_KINDS: ReadonlySet<NodeKind> = new Set(["project", "package", "directory", "file"]);

/** The folder or package an edge's other end belongs to. */
export interface GroupCount {
  id: NodeId;
  name: string;
  kind: NodeKind;
  edges: number;
  files: number;
}

export interface Insights {
  id: NodeId;
  name: string;
  kind: NodeKind;
  path?: string;
  composition: { files: number; byKind: [NodeKind, number][]; loc: number; languages: { name: string; percent: number }[]; hiddenSymbols: number };
  usedBy: GroupCount[];
  uses: GroupCount[];
  libraries: { name: string; edges: number }[];
  twoWay: string[];
  oneWay: { from: string; to: string }[];
  signals: { entry: boolean; hubTag: boolean; nothingUsesIt: boolean; fanInRank?: { rank: number; of: number } };
  history: { commits: number; recent: string[]; topFiles: { name: string; commits: number }[] };
  /** Some shards are not loaded: counts may be incomplete. */
  partial: boolean;
}

/** The node and everything below it. */
function subtreeOf(map: LoadedMap, id: NodeId): Set<NodeId> {
  const ids = new Set<NodeId>([id]);
  const stack = [id];
  for (let current = stack.pop(); current !== undefined; current = stack.pop()) {
    for (const child of map.indexes.childrenByParent.get(current) ?? []) {
      if (ids.has(child)) continue;
      ids.add(child);
      stack.push(child);
    }
  }
  return ids;
}

/** The node itself or its nearest ancestor that satisfies `wanted`. */
function nearest(map: LoadedMap, id: NodeId, wanted: (node: CodeNode) => boolean): CodeNode | undefined {
  for (const candidate of [id, ...(map.indexes.ancestors.get(id) ?? [])]) {
    const node = map.nodes.get(candidate);
    if (node !== undefined && wanted(node)) return node;
  }
  return undefined;
}

const isFolder = (node: CodeNode) => FOLDER_KINDS.has(node.kind);
const isFile = (node: CodeNode) => node.kind === "file";

interface Link {
  other: NodeId;
}

/** Edges leaving (`out`) or entering the subtree, with the end outside it; ends missing from the map are skipped. */
function boundaryLinks(map: LoadedMap, inside: ReadonlySet<NodeId>, direction: "out" | "in"): Link[] {
  const links: Link[] = [];
  for (const id of inside) {
    const edges = (direction === "out" ? map.indexes.outgoing : map.indexes.incoming).get(id) ?? [];
    for (const edge of edges) {
      const other = direction === "out" ? edge.to : edge.from;
      if (inside.has(other) || !map.nodes.has(other)) continue;
      links.push({ other });
    }
  }
  return links;
}

function groupLinks(map: LoadedMap, links: readonly Link[]): { groups: GroupCount[]; libraries: { name: string; edges: number }[] } {
  const groups = new Map<NodeId, GroupCount & { fileIds: Set<NodeId> }>();
  const libraries = new Map<string, number>();
  for (const { other } of links) {
    const node = map.nodes.get(other);
    if (node === undefined) continue;
    if (node.kind === "external") {
      libraries.set(node.name, (libraries.get(node.name) ?? 0) + 1);
      continue;
    }
    const folder = nearest(map, other, isFolder) ?? node;
    const group = groups.get(folder.id) ?? { id: folder.id, name: folder.name, kind: folder.kind, edges: 0, files: 0, fileIds: new Set<NodeId>() };
    group.edges += 1;
    group.fileIds.add(nearest(map, other, isFile)?.id ?? other);
    groups.set(folder.id, group);
  }
  const ranked = [...groups.values()]
    .map(({ fileIds, ...group }) => ({ ...group, files: fileIds.size }))
    .sort((a, b) => b.edges - a.edges || a.name.localeCompare(b.name))
    .slice(0, TOP);
  const libs = [...libraries.entries()].map(([name, edges]) => ({ name, edges })).sort((a, b) => b.edges - a.edges || a.name.localeCompare(b.name)).slice(0, TOP);
  return { groups: ranked, libraries: libs };
}

function compositionOf(map: LoadedMap, node: CodeNode, inside: ReadonlySet<NodeId>): Insights["composition"] {
  const kinds = new Map<NodeKind, number>();
  const perLanguage = new Map<string, number>();
  let files = 0;
  let fileLoc = 0;
  let hidden = 0;
  for (const id of inside) {
    const found = map.nodes.get(id);
    if (found === undefined) continue;
    hidden += found.metrics?.hiddenSymbols ?? 0;
    if (id !== node.id) kinds.set(found.kind, (kinds.get(found.kind) ?? 0) + 1);
    if (found.kind !== "file") continue;
    files += 1;
    const loc = found.metrics?.loc ?? 0;
    fileLoc += loc;
    const language = languageOfPath(found.path);
    if (language !== undefined && loc > 0) perLanguage.set(language, (perLanguage.get(language) ?? 0) + loc);
  }
  const total = [...perLanguage.values()].reduce((sum, v) => sum + v, 0);
  const languages = [...perLanguage.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, loc]) => ({ name: languageLabel(name), percent: Math.round((loc / total) * 100) }));
  return {
    files,
    byKind: [...kinds.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
    loc: node.metrics?.loc ?? fileLoc,
    languages,
    hiddenSymbols: hidden,
  };
}

/** Number of edges coming into a subtree from outside it. */
function incomingCount(map: LoadedMap, id: NodeId): number {
  return boundaryLinks(map, subtreeOf(map, id), "in").length;
}

function directionBetweenSiblings(map: LoadedMap, node: CodeNode, inside: ReadonlySet<NodeId>, outLinks: readonly Link[], inLinks: readonly Link[]): Pick<Insights, "twoWay" | "oneWay"> {
  const empty = { twoWay: [], oneWay: [] };
  if (!isFolder(node) || node.parent === null) return empty;
  const siblings = (map.indexes.childrenByParent.get(node.parent) ?? []).filter((id) => id !== node.id && isFolder(map.nodes.get(id) ?? node));
  const siblingOf = (other: NodeId): NodeId | undefined => [other, ...(map.indexes.ancestors.get(other) ?? [])].find((id) => siblings.includes(id));
  const used = new Set(outLinks.map((link) => siblingOf(link.other)).filter((id): id is NodeId => id !== undefined));
  const usedBy = new Set(inLinks.map((link) => siblingOf(link.other)).filter((id): id is NodeId => id !== undefined));
  void inside;
  const name = (id: NodeId) => map.nodes.get(id)?.name ?? id;
  const twoWay = siblings.filter((id) => used.has(id) && usedBy.has(id)).map(name);
  const oneWay = [
    ...siblings.filter((id) => usedBy.has(id) && !used.has(id)).map((id) => ({ from: name(id), to: node.name })),
    ...siblings.filter((id) => used.has(id) && !usedBy.has(id)).map((id) => ({ from: node.name, to: name(id) })),
  ];
  return { twoWay, oneWay };
}

function historyOf(map: LoadedMap, node: CodeNode, inside: ReadonlySet<NodeId>): Insights["history"] {
  const commits = commitsTouching(map.manifest.history, node.id, map.nodes, map.indexes, Number.MAX_SAFE_INTEGER);
  const perFile = new Map<NodeId, number>();
  for (const commit of commits) {
    for (const file of new Set(commit.files)) {
      if (inside.has(file) && map.nodes.get(file)?.kind === "file") perFile.set(file, (perFile.get(file) ?? 0) + 1);
    }
  }
  const topFiles = node.kind === "file" ? [] : [...perFile.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, TOP_FILES)
    .map(([id, count]) => ({ name: map.nodes.get(id)?.name ?? id, commits: count }));
  return { commits: commits.length, recent: commits.slice(0, RECENT).map((commit) => commit.subject), topFiles };
}

function fanInRank(map: LoadedMap, node: CodeNode, own: number): Insights["signals"]["fanInRank"] {
  if (node.parent === null) return undefined;
  const siblings = (map.indexes.childrenByParent.get(node.parent) ?? []).filter((id) => map.nodes.get(id)?.kind === node.kind);
  if (siblings.length < 2) return undefined;
  const counts = siblings.map((id) => (id === node.id ? own : incomingCount(map, id)));
  return { rank: 1 + counts.filter((count) => count > own).length, of: siblings.length };
}

/** Facts about one item computed from the map alone (no AI). Undefined for an id that is not in the map. */
export function insightsFor(id: NodeId, map: LoadedMap): Insights | undefined {
  const node = map.nodes.get(id);
  if (node === undefined) return undefined;
  const inside = subtreeOf(map, id);
  const outLinks = boundaryLinks(map, inside, "out");
  const inLinks = boundaryLinks(map, inside, "in");
  const usedBy = groupLinks(map, inLinks);
  const uses = groupLinks(map, outLinks);
  const tags = node.tags ?? [];
  return {
    id,
    name: node.name,
    kind: node.kind,
    path: node.path,
    composition: compositionOf(map, node, inside),
    usedBy: usedBy.groups,
    uses: uses.groups,
    libraries: uses.libraries,
    ...directionBetweenSiblings(map, node, inside, outLinks, inLinks),
    signals: {
      entry: tags.includes("entry"),
      hubTag: tags.includes("hub"),
      nothingUsesIt: inLinks.length === 0,
      fanInRank: fanInRank(map, node, inLinks.length),
    },
    history: historyOf(map, node, inside),
    partial: hasUnloadedShards(map),
  };
}

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

function groupText(groups: readonly GroupCount[]): string {
  return groups.map((group) => `${group.name} (${plural(group.edges, "link")}, ${plural(group.files, "file")})`).join(", ");
}

/** One sentence per fact that exists; nothing is said about empty ones. */
export function insightLines(ins: Insights): string[] {
  const lines: string[] = [];
  const { composition: c } = ins;
  const symbols = c.byKind.filter(([kind]) => !STRUCTURE_KINDS.has(kind)).map(([kind, count]) => plural(count, kind));
  const parts = [c.files > 0 ? plural(c.files, "file") : "", c.loc > 0 ? `${c.loc.toLocaleString()} lines` : "", symbols.join(", ")].filter(Boolean);
  if (parts.length > 0) lines.push(`Holds ${parts.join("; ")}.`);
  if (c.languages.length > 0) lines.push(`Languages: ${c.languages.slice(0, 3).map((l) => `${l.name} ${l.percent}%`).join(", ")}.`);
  if (c.hiddenSymbols > 0) lines.push(`${plural(c.hiddenSymbols, "symbol")} not shown in the map.`);
  if (ins.usedBy.length > 0) lines.push(`Used by ${groupText(ins.usedBy)}.`);
  if (ins.uses.length > 0) lines.push(`Uses ${groupText(ins.uses)}.`);
  if (ins.libraries.length > 0) lines.push(`Libraries: ${ins.libraries.map((l) => `${l.name} (${l.edges})`).join(", ")}.`);
  if (ins.twoWay.length > 0) lines.push(`Two-way with ${ins.twoWay.join(", ")}.`);
  // A link lives in its caller's shard, so with a shard unloaded the reverse one may just not be here yet.
  const oneWayEnd = ins.partial ? "; no link back among what is loaded." : ", never the reverse.";
  for (const pair of ins.oneWay) lines.push(`${pair.from} → ${pair.to}${oneWayEnd}`);
  if (ins.signals.entry) lines.push("An entry point.");
  if (ins.signals.hubTag) lines.push("Tagged as a hub: many things depend on it.");
  if (ins.signals.nothingUsesIt) lines.push(ins.partial ? "Nothing loaded so far depends on it." : "Nothing in the map depends on it.");
  if (ins.signals.fanInRank !== undefined) lines.push(`Ranks ${ins.signals.fanInRank.rank} of ${ins.signals.fanInRank.of} among its siblings by incoming links.`);
  if (ins.history.commits > 0) {
    lines.push(`Touched by ${plural(ins.history.commits, "commit")}; latest: ${ins.history.recent.map((s) => `“${s}”`).join(", ")}.`);
  }
  if (ins.history.topFiles.length > 0) lines.push(`Most changed: ${ins.history.topFiles.map((f) => `${f.name} (${f.commits})`).join(", ")}.`);
  if (ins.partial) lines.push("Some shards are not loaded, so the counts may be incomplete.");
  return lines;
}
