import { int, isOneOf, str } from "./guards.ts";
import { ancestorsOf, createIndexes } from "./indexes.ts";
import type { ParsedDocument } from "./loader.ts";
import { plural } from "./plural.ts";
import { lineKey, mergeConfidence, nearestVisible } from "./resolve.ts";
import { CONFIDENCES } from "./types.ts";
import type { CodeEdge, CodeNode, Confidence, EdgeKind, Feature, FeatureRole, NodeId, NodeKind } from "./types.ts";
import { defined, toBoolean } from "./v5Fields.ts";
import type { ParsedV5 } from "./v5Parse.ts";
import { V5_EDGE_TYPES, V5_NODE_KINDS } from "./v5Types.ts";
import type { V5Detail, V5Edge, V5EdgeType, V5Node, V5NodeKind } from "./v5Types.ts";

/** The app kind a schema 5 kind is shown as; `null` folds it into its nearest shown ancestor. */
const NODE_KIND: Record<V5NodeKind, NodeKind | null> = {
  repo: "project", directory: "directory", file: "file", external: "external", component: "component",
  hook: "hook", function: "function", class: "class", route: "route", interface: "type", slice: "store",
  context: "store", action: "function", reducer: "function", selector: "function", endpointRef: "endpoint",
  import: null, parameter: null, variable: null, property: null, field: null, method: null, scope: null,
  effect: null, state: null, styleRule: null, styleToken: null,
};

/** The app link kind of each schema 5 edge type; `null` keeps the edge in the data only. */
const EDGE_KIND: Record<V5EdgeType, EdgeKind | null> = {
  imports: "imports", calls: "calls", reads: "reads", writes: "writes", renders: "renders", requests: "requests",
  extends: "extends", tests: "tests", spawns: "spawns", configures: "configures", lazyLoads: "renders",
  routesTo: "routes", triggers: "calls", listens: "calls", dispatches: "calls", usesHook: "uses", usesStyle: "uses",
  usesToken: "uses", consumes: "uses", provides: "uses", selects: "uses", handles: "uses", instantiates: "uses",
  typeOf: "uses", returns: "uses", loads: "uses", resolvesTo: null, nestedIn: null, matchesEndpoint: null,
};

/** Each node's ancestors, nearest first; a chain that never reaches the root is replaced by the root. */
function ancestry(detail: V5Detail): { chains: Map<NodeId, NodeId[]>; detached: number } {
  const chains = new Map<NodeId, NodeId[]>();
  let detached = 0;
  for (const node of detail.nodes.values()) {
    if (node.id === detail.root) {
      chains.set(node.id, []);
      continue;
    }
    const chain = ancestorsOf(node, detail.nodes);
    if (chain.includes(detail.root)) {
      chains.set(node.id, chain.slice(0, chain.indexOf(detail.root) + 1));
    } else {
      chains.set(node.id, [detail.root]);
      detached += 1;
    }
  }
  return { chains, detached };
}

/** The app kind of a node, or null if it is folded. A package's symbols are folded into the package. */
export function shownKind(node: V5Node, root: NodeId): NodeKind | null {
  if (node.id === root) return "project";
  if (!isOneOf(V5_NODE_KINDS, node.kind)) return null;
  if (node.kind === "external" && node.parent !== root) return null;
  return NODE_KIND[node.kind];
}

/** The id without the `<root>/` prefix; undefined for ids outside the repo. */
function repoPath(id: NodeId | undefined, root: NodeId): string | undefined {
  const prefix = `${root}/`;
  return id?.startsWith(prefix) ? id.slice(prefix.length) : undefined;
}

/** The file a node is, or is in. */
export function fileOf(node: V5Node, chain: readonly NodeId[], detail: V5Detail): NodeId | undefined {
  if (node.kind === "file" || node.kind === "directory") return node.id;
  return node.file ?? chain.find((id) => detail.nodes.get(id)?.kind === "file");
}

/** A library's category and version, which Tools and the library rows read. */
function libraryMeta(node: V5Node): CodeNode["meta"] {
  const meta = defined({ category: str(node.meta.category), version: str(node.meta.version) });
  return Object.keys(meta).length > 0 ? meta : undefined;
}

function toCodeNode(node: V5Node, kind: NodeKind, parent: NodeId | null, path: string | undefined): CodeNode {
  const loc = int(node.meta.loc, 0);
  return defined({
    id: node.id,
    kind,
    sourceKind: node.kind === kind ? undefined : node.kind,
    name: node.name,
    parent,
    path,
    range: node.range && { start: node.range.startLine, end: node.range.endLine },
    exported: toBoolean(node.meta.exported),
    metrics: loc === undefined ? undefined : { loc },
    tags: node.importance?.reasons.includes("high-fan-in") ? ["hub"] : undefined,
    meta: kind === "external" ? libraryMeta(node) : undefined,
  });
}

/** Sort order of siblings: the map's `order`, nodes without one last. */
export function byMapOrder(a: V5Node, b: V5Node): number {
  return (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER);
}

function projectNodes(detail: V5Detail, chains: ReadonlyMap<NodeId, NodeId[]>, shown: ReadonlyMap<NodeId, NodeKind>): CodeNode[] {
  const ordered = [...detail.nodes.values()].sort(byMapOrder);
  const nodes: CodeNode[] = [];
  for (const node of ordered) {
    const kind = shown.get(node.id);
    if (kind === undefined) continue;
    const chain = chains.get(node.id) ?? [];
    const parent = chain.find((id) => shown.has(id)) ?? null;
    nodes.push(toCodeNode(node, kind, parent, repoPath(fileOf(node, chain, detail), detail.root)));
  }
  return nodes;
}

/** The map's confidence; absent means exact, an unrecognised one is not trusted. */
function confidenceOf(value: string | undefined): Confidence {
  if (value === undefined) return "exact";
  return isOneOf(CONFIDENCES, value) ? value : "heuristic";
}

/** The marks the Render tree and load paths read. */
function flagsOf(edge: V5Edge): { lazy?: true; conditional?: true } {
  return defined({
    lazy: edge.type === "lazyLoads" ? true : undefined,
    conditional: edge.type === "renders" && edge.meta.condition !== undefined ? true : undefined,
  });
}

/** One schema 5 edge as an app link between shown nodes, or null if it is not drawn. */
function toCodeEdge(edge: V5Edge, shownEnd: (id: NodeId) => NodeId | null): CodeEdge | null {
  const kind = isOneOf(V5_EDGE_TYPES, edge.type) ? EDGE_KIND[edge.type] : null;
  const from = shownEnd(edge.from);
  const to = shownEnd(edge.to);
  if (kind === null || from === null || to === null || from === to) return null;
  const flags = flagsOf(edge);
  return defined({
    from,
    to,
    kind,
    confidence: confidenceOf(edge.confidence),
    count: int(edge.meta.count, 1) ?? 1,
    meta: Object.keys(flags).length > 0 ? flags : undefined,
  });
}

/** Where in the source the edge happens, if its file is in the repo. */
function locationOf(edge: V5Edge, root: NodeId): CodeEdge["at"] {
  const path = repoPath(edge.loc?.file, root);
  if (path === undefined || edge.loc === undefined) return undefined;
  return { path, line: edge.loc.range.startLine };
}

/** Moves every edge to shown ends and merges those with the same ends and kind. */
export function projectEdges(detail: V5Detail, shownSelf: (id: NodeId) => NodeId | null): CodeEdge[] {
  const merged = new Map<string, CodeEdge>();
  for (const source of detail.edges) {
    const edge = toCodeEdge(source, shownSelf);
    if (edge === null) continue;
    const at = locationOf(source, detail.root);
    const key = lineKey(edge);
    const found = merged.get(key);
    if (found === undefined) {
      merged.set(key, defined({ ...edge, at }));
      continue;
    }
    found.count = (found.count ?? 1) + (edge.count ?? 1);
    found.confidence = mergeConfidence(found.confidence ?? "exact", edge.confidence ?? "exact");
    if (found.at === undefined && at !== undefined) found.at = at;
    if (edge.meta !== undefined) found.meta = { ...found.meta, ...edge.meta };
  }
  return [...merged.values()];
}

/** Components that a route points to. */
function entryPoints(edges: readonly CodeEdge[], shown: ReadonlyMap<NodeId, NodeKind>): NodeId[] {
  const targets = edges.filter((edge) => edge.kind === "routes" && shown.get(edge.to) === "component").map((edge) => edge.to);
  return [...new Set(targets)];
}

/**
 * The taxonomy's features with their shown members. A member is `core` if it, or something folded
 * into it, has the feature directly, and `support` if only transitively.
 */
function projectFeatures(detail: V5Detail, shownSelf: (id: NodeId) => NodeId | null): Feature[] {
  const members = new Map<string, Map<NodeId, FeatureRole>>(detail.taxonomy.features.map((feature) => [feature.id, new Map()]));
  for (const node of detail.nodes.values()) {
    const target = shownSelf(node.id);
    if (target === null) continue;
    for (const { id } of node.features) members.get(id)?.set(target, "core");
    for (const id of node.featuresTransitive) {
      const found = members.get(id);
      if (found && !found.has(target)) found.set(target, "support");
    }
  }
  return detail.taxonomy.features.flatMap(({ id, label }) => {
    const found = [...(members.get(id) ?? [])].map(([node, role]) => ({ node, role }));
    return found.length > 0 ? [{ id, name: label, members: found }] : [];
  });
}

/** Turns a schema 5 map into the app's model at the level of detail the views show; the full data rides along. */
export function projectV5({ detail, skipped }: ParsedV5): ParsedDocument {
  const { chains, detached } = ancestry(detail);
  const shown = new Map<NodeId, NodeKind>();
  for (const node of detail.nodes.values()) {
    const kind = shownKind(node, detail.root);
    if (kind !== null) shown.set(node.id, kind);
  }
  const indexes = { ...createIndexes(), ancestors: chains };
  const visible = new Set(shown.keys());
  const shownSelf = (id: NodeId) => nearestVisible(id, indexes, visible);
  const edges = projectEdges(detail, shownSelf);
  const warnings = { ...detail.warnings, invalidFields: detail.warnings.invalidFields + detached };
  return {
    skipped,
    doc: {
      project: { name: detail.meta.name, entrypoints: entryPoints(edges, shown) },
      nodes: projectNodes(detail, chains, shown),
      edges,
      features: projectFeatures(detail, shownSelf),
      tools: [],
      rollups: [],
      shards: [],
      history: [],
      detail: { ...detail, warnings },
    },
  };
}

/** The sidebar footer's notes about what a schema 5 map holds that was dropped or is not shown. */
export function warningNotes(detail: V5Detail | undefined): string[] {
  if (detail === undefined) return [];
  const { invalidFields, unknownKinds, unknownEdges } = detail.warnings;
  const notes: string[] = [];
  if (invalidFields > 0) notes.push(`${plural(invalidFields, "invalid field")} dropped`);
  if (unknownKinds > 0) notes.push(`${plural(unknownKinds, "item")} of unknown kind not shown`);
  if (unknownEdges > 0) notes.push(`${plural(unknownEdges, "link")} of unknown type not shown`);
  return notes;
}
