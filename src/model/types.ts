export type NodeId = string;

export const NODE_KINDS = [
  "project", "package", "directory", "file", "component", "hook", "function", "class",
  "type", "store", "route", "endpoint", "command", "external", "asset",
] as const;
export type NodeKind = (typeof NODE_KINDS)[number];

export const EDGE_KINDS = [
  "imports", "renders", "calls", "uses", "reads", "writes", "requests", "routes",
  "extends", "tests", "spawns", "configures", "changes-with",
] as const;
export type EdgeKind = (typeof EDGE_KINDS)[number];

/** `changes-with` is undirected and heuristic: it does not fit the in/out highlight model (v1). */
export const DEFAULT_KIND_FILTER: ReadonlySet<EdgeKind> = new Set<EdgeKind>([
  "imports", "renders", "reads", "writes", "requests",
]);

export const CONFIDENCES = ["exact", "inferred", "heuristic", "manual"] as const;
export type Confidence = (typeof CONFIDENCES)[number];

export const FEATURE_ROLES = ["entry", "core", "support", "shared"] as const;
export type FeatureRole = (typeof FEATURE_ROLES)[number];

export const FEATURE_ORIGINS = ["auto", "user", "history"] as const;
export type FeatureOrigin = (typeof FEATURE_ORIGINS)[number];

export const DIAGNOSTIC_LEVELS = ["info", "warn", "error"] as const;
export type DiagnosticLevel = (typeof DIAGNOSTIC_LEVELS)[number];

export interface NodeMetrics {
  loc?: number;
  fanIn?: number;
  fanOut?: number;
  children?: number;
  hiddenSymbols?: number;
  commits?: number;
}

export interface CodeNode {
  id: NodeId;
  kind: NodeKind;
  name: string;
  parent: NodeId | null;
  path?: string;
  range?: { start: number; end: number };
  exported?: boolean;
  doc?: string;
  note?: string;
  tags?: string[];
  metrics?: NodeMetrics;
  meta?: Record<string, unknown>;
}

export interface CodeEdge {
  from: NodeId;
  to: NodeId;
  kind: EdgeKind;
  confidence?: Confidence;
  count?: number;
  at?: { path: string; line: number }[];
  meta?: Record<string, unknown>;
}

export interface FeatureMember {
  node: NodeId;
  role: FeatureRole;
  distance?: number;
  origin?: FeatureOrigin;
}

export interface Feature {
  id: string;
  name: string;
  description?: string;
  source?: string;
  members: FeatureMember[];
}

export interface Tool {
  category: string;
  nodes: NodeId[];
}

export interface Rollup {
  from: NodeId;
  to: NodeId;
  kind: EdgeKind;
  count: number;
}

export interface ShardRef {
  id: string;
  path: string;
  root: NodeId;
  nodes?: number;
  edges?: number;
}

export interface Diagnostic {
  level: DiagnosticLevel;
  code: string;
  message: string;
  path?: string;
  line?: number;
}

export interface ProjectInfo {
  name: string;
  root: string;
  remote?: string;
  commit?: string | null;
  languages?: string[];
  entrypoints?: NodeId[];
}

/** A manifest, a single-file codemap or a shard. Unknown fields are dropped. */
export interface CodemapDocument {
  shard?: string;
  project?: ProjectInfo;
  tools: Tool[];
  features: Feature[];
  nodes: CodeNode[];
  edges: CodeEdge[];
  rollups: Rollup[];
  shards: ShardRef[];
  diagnostics: Diagnostic[];
}

export interface MapIndexes {
  childrenByParent: Map<NodeId, NodeId[]>;
  outgoing: Map<NodeId, CodeEdge[]>;
  incoming: Map<NodeId, CodeEdge[]>;
  /** Nearest first, root last, self excluded. Stops at a missing parent or a cycle. */
  ancestors: Map<NodeId, NodeId[]>;
}

export interface LoadedMap {
  manifest: CodemapDocument;
  nodes: Map<NodeId, CodeNode>;
  edges: CodeEdge[];
  indexes: MapIndexes;
  loadedShards: Set<string>;
  /** Nodes, edges and other entries dropped because they were malformed. */
  skipped: number;
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };
