import type { V5Detail } from "./v5Types.ts";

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

export interface NodeMetrics {
  loc?: number;
  fanIn?: number;
  fanOut?: number;
  hiddenSymbols?: number;
}

export interface CodeNode {
  id: NodeId;
  kind: NodeKind;
  /** The schema 5 kind, when `kind` stands in for a different one. */
  sourceKind?: string;
  name: string;
  parent: NodeId | null;
  path?: string;
  range?: { start: number; end: number };
  exported?: boolean;
  doc?: string;
  note?: string;
  tags?: string[];
  metrics?: NodeMetrics;
  /** Only the keys the viewer reads: `lazy`, `conditional`, `category`, `version`. */
  meta?: Record<string, unknown>;
}

export interface CodeEdge {
  from: NodeId;
  to: NodeId;
  kind: EdgeKind;
  confidence?: Confidence;
  count?: number;
  /** First place in the source where the relationship appears (open in editor). */
  at?: { path: string; line: number };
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

export interface ProjectInfo {
  name: string;
  remote?: string;
  commit?: string | null;
  entrypoints?: NodeId[];
}

/** One commit from the generator's `history`; `files` are node ids of the changed files. */
export interface Commit {
  hash: string;
  date: string;
  subject: string;
  files: NodeId[];
  /** Set by the generator on sweeping commits (initial import, mass rename). */
  bulk?: boolean;
}

export const PART_ROLES = ["frontend", "backend", "api", "desktop", "library", "other"] as const;
export type PartRole = (typeof PART_ROLES)[number];

export interface LanguageShare {
  name: string;
  loc: number;
  files: number;
}

/** A main part of the project (frontend, backend…) with its stack. */
export interface Part {
  id: string;
  name: string;
  role: PartRole;
  /** `package` nodes of the part, for "Show on map" and card colours. */
  packages: NodeId[];
  /** Primary first. */
  languages: string[];
  frameworks: string[];
  libraries: string[];
  platforms: string[];
}

/** Project overview computed by the generator. */
export interface Notes {
  languages: LanguageShare[];
  parts: Part[];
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
  history: Commit[];
  /** How many commits the generator scanned, present only when it cut the history there. */
  scannedCommits?: number;
  notes?: Notes;
  /** The whole map as written, for schema 5 maps only. */
  detail?: V5Detail;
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
