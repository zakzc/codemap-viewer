import type { CodeNode, EdgeKind, LoadedMap, NodeId, NodeKind } from "../model/types.ts";

export type RenderRole = "entry" | "provider" | "component" | "hook" | "store" | "function" | "library";

export interface RenderNode {
  id: NodeId;
  name: string;
  kind: NodeKind;
  role: RenderRole;
  /** Has something under it in the flow chart. */
  canExpand: boolean;
  expanded: boolean;
  /** What a collapsed node hides. */
  childCount: number;
}

export interface RenderEdge {
  from: NodeId;
  to: NodeId;
  kind: EdgeKind;
  /** `lazy` and `if` (conditional) from the edge's `meta`, merged over the underlying edges. */
  labels: ("lazy" | "if")[];
  count: number;
}

export interface RenderGraph {
  nodes: RenderNode[];
  edges: RenderEdge[];
  /** Nodes nothing renders (entries first); each starts a tree. */
  roots: NodeId[];
}

const CODE_KINDS: ReadonlySet<NodeKind> = new Set<NodeKind>(["component", "hook", "store", "function"]);
const PROVIDER_NAME = /(Provider|Context)$/;

/** Colour role of a node: `entry` by tag or entrypoint, `provider` by name (the one guess), else its kind. */
export function renderRole(node: CodeNode, entrypoints: ReadonlySet<NodeId>): RenderRole {
  if (node.kind === "external") return "library";
  if ((node.tags ?? []).includes("entry") || entrypoints.has(node.id)) return "entry";
  if (node.kind === "hook") return "hook";
  if (node.kind === "store") return "store";
  if (node.kind === "function") return "function";
  return PROVIDER_NAME.test(node.name) ? "provider" : "component";
}

interface Links {
  edges: RenderEdge[];
  children: Map<NodeId, NodeId[]>;
  incoming: Set<NodeId>;
}

/** The edges of the flow chart: kinds in the filter between code nodes (libraries when included); merged per pair and kind. */
function linksOf(map: LoadedMap, kinds: ReadonlySet<EdgeKind>, includeLibraries: boolean): Links {
  const merged = new Map<string, RenderEdge>();
  for (const edge of map.edges) {
    if (!kinds.has(edge.kind) || edge.from === edge.to) continue;
    const from = map.nodes.get(edge.from);
    const to = map.nodes.get(edge.to);
    if (from === undefined || to === undefined || !CODE_KINDS.has(from.kind)) continue;
    if (!CODE_KINDS.has(to.kind) && !(includeLibraries && to.kind === "external")) continue;
    const key = `${edge.from}\u0000${edge.kind}\u0000${edge.to}`;
    const lazy = edge.meta?.lazy === true;
    const conditional = edge.meta?.conditional === true;
    const found = merged.get(key);
    if (found === undefined) {
      merged.set(key, { from: edge.from, to: edge.to, kind: edge.kind, labels: labelsOf(lazy, conditional), count: edge.count ?? 1 });
      continue;
    }
    found.count += edge.count ?? 1;
    found.labels = labelsOf(lazy || found.labels.includes("lazy"), conditional || found.labels.includes("if"));
  }
  const edges = [...merged.values()];
  const children = new Map<NodeId, NodeId[]>();
  const incoming = new Set<NodeId>();
  for (const edge of edges) {
    const list = children.get(edge.from) ?? [];
    if (!list.includes(edge.to)) list.push(edge.to);
    children.set(edge.from, list);
    incoming.add(edge.to);
  }
  return { edges, children, incoming };
}

function labelsOf(lazy: boolean, conditional: boolean): ("lazy" | "if")[] {
  const labels: ("lazy" | "if")[] = [];
  if (lazy) labels.push("lazy");
  if (conditional) labels.push("if");
  return labels;
}

function entrypointsOf(map: LoadedMap): Set<NodeId> {
  return new Set(map.manifest.project?.entrypoints ?? []);
}

/** Entries first, then every other node that renders something and is rendered by nothing; a cycle nothing enters gets its first node as a root. */
function rootsOf(map: LoadedMap, links: Links): NodeId[] {
  const entrypoints = entrypointsOf(map);
  const natural: NodeId[] = [];
  for (const node of map.nodes.values()) {
    if (links.children.has(node.id) && !links.incoming.has(node.id)) natural.push(node.id);
  }
  const isEntry = (id: NodeId) => {
    const node = map.nodes.get(id);
    return node !== undefined && renderRole(node, entrypoints) === "entry";
  };
  const roots = [...natural.filter(isEntry), ...natural.filter((id) => !isEntry(id))];
  const reached = new Set<NodeId>();
  const reach = (start: NodeId) => {
    const stack = [start];
    for (let id = stack.pop(); id !== undefined; id = stack.pop()) {
      if (reached.has(id)) continue;
      reached.add(id);
      for (const child of links.children.get(id) ?? []) stack.push(child);
    }
  };
  roots.forEach(reach);
  for (const node of map.nodes.values()) {
    if (!links.children.has(node.id) || reached.has(node.id)) continue;
    roots.push(node.id);
    reach(node.id);
  }
  return roots;
}

/** Breadth-first levels from the roots over every edge (expansion ignored). */
function levelsOf(roots: readonly NodeId[], links: Links): Map<NodeId, number> {
  const level = new Map<NodeId, number>(roots.map((id) => [id, 0]));
  const queue = [...roots];
  for (let head = 0; head < queue.length; head += 1) {
    const id = queue[head] as NodeId;
    for (const child of links.children.get(id) ?? []) {
      if (level.has(child)) continue;
      level.set(child, (level.get(id) ?? 0) + 1);
      queue.push(child);
    }
  }
  return level;
}

/** First view: the roots and their children are open, so the roots and two more levels show. */
export function initialRenderExpanded(map: LoadedMap, kinds: ReadonlySet<EdgeKind>, includeLibraries: boolean): Set<NodeId> {
  const links = linksOf(map, kinds, includeLibraries);
  const open = new Set<NodeId>();
  for (const [id, level] of levelsOf(rootsOf(map, links), links)) {
    if (level <= 1 && links.children.has(id)) open.add(id);
  }
  return open;
}

/** Every node that has something under it (for Expand all). */
export function allExpanders(map: LoadedMap, kinds: ReadonlySet<EdgeKind>, includeLibraries: boolean): NodeId[] {
  return buildRenderGraph(map, "all", kinds, includeLibraries).nodes.filter((node) => node.canExpand).map((node) => node.id);
}

/** `expanded` plus every node on the way from a root to `id`, so `id` is shown. Unknown or unreachable ids change nothing. */
export function revealInRender(expanded: ReadonlySet<NodeId>, id: NodeId, map: LoadedMap, kinds: ReadonlySet<EdgeKind>, includeLibraries: boolean): Set<NodeId> {
  const next = new Set(expanded);
  const links = linksOf(map, kinds, includeLibraries);
  const roots = rootsOf(map, links);
  const parent = new Map<NodeId, NodeId | null>(roots.map((root) => [root, null]));
  const queue = [...roots];
  for (let head = 0; head < queue.length && !parent.has(id); head += 1) {
    const current = queue[head] as NodeId;
    for (const child of links.children.get(current) ?? []) {
      if (parent.has(child)) continue;
      parent.set(child, current);
      queue.push(child);
    }
  }
  if (!parent.has(id)) return next;
  for (let step = parent.get(id); step !== null && step !== undefined; step = parent.get(step)) next.add(step);
  return next;
}

/** The flow chart for the current expansion (`"all"` = everything open, used for highlighting). Shared nodes are drawn once. */
export function buildRenderGraph(map: LoadedMap, expanded: ReadonlySet<NodeId> | "all", kinds: ReadonlySet<EdgeKind>, includeLibraries: boolean): RenderGraph {
  const links = linksOf(map, kinds, includeLibraries);
  const roots = rootsOf(map, links);
  const entrypoints = entrypointsOf(map);
  const isOpen = (id: NodeId) => expanded === "all" || expanded.has(id);

  const nodes: RenderNode[] = [];
  const seen = new Set<NodeId>();
  const queue = [...roots];
  roots.forEach((id) => seen.add(id));
  for (let head = 0; head < queue.length; head += 1) {
    const id = queue[head] as NodeId;
    const node = map.nodes.get(id);
    if (node === undefined) continue;
    const kids = links.children.get(id) ?? [];
    const canExpand = kids.length > 0;
    nodes.push({ id, name: node.name, kind: node.kind, role: renderRole(node, entrypoints), canExpand, expanded: canExpand && isOpen(id), childCount: kids.length });
    if (!canExpand || !isOpen(id)) continue;
    for (const kid of kids) {
      if (seen.has(kid)) continue;
      seen.add(kid);
      queue.push(kid);
    }
  }
  const edges = links.edges.filter((edge) => seen.has(edge.from) && seen.has(edge.to) && isOpen(edge.from));
  return { nodes, edges, roots };
}
