import type { NodeId } from "./types.ts";

/** Types of the `schemaVersion: 5` codemap (docs/specs/07-codemap-v5-data/). */

export const SCHEMA_VERSION = 5;

export const V5_NODE_KINDS = [
  "repo", "directory", "file", "external", "component", "hook", "function", "class", "interface",
  "route", "slice", "context", "action", "reducer", "selector", "endpointRef", "import", "parameter",
  "variable", "property", "field", "method", "scope", "effect", "state", "styleRule", "styleToken",
] as const;
export type V5NodeKind = (typeof V5_NODE_KINDS)[number];

export const V5_EDGE_TYPES = [
  "imports", "calls", "reads", "writes", "renders", "requests", "extends", "tests", "spawns", "configures",
  "lazyLoads", "routesTo", "triggers", "listens", "dispatches", "usesHook", "usesStyle", "usesToken",
  "consumes", "provides", "selects", "handles", "instantiates", "typeOf", "returns", "loads",
  "resolvesTo", "nestedIn", "matchesEndpoint",
] as const;
export type V5EdgeType = (typeof V5_EDGE_TYPES)[number];

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** The `meta` fields with a checked type, per kind. Enum values are left to the map. */
export const V5_META_FIELDS = {
  component: { componentType: "string", framework: "string", exported: "boolean", displayName: "string", propsType: "string", isPage: "boolean", isLayout: "boolean" },
  hook: { custom: "boolean", exported: "boolean", hooksUsed: "strings" },
  effect: { hook: "string", depsKind: "string", deps: "strings", cleanup: "boolean" },
  state: { hook: "string", setter: "string", initialText: "string", typeText: "string" },
  context: { defaultText: "string", exported: "boolean" },
  route: { routeKind: "string", path: "string", fullPath: "string", framework: "string", params: "strings", source: "string" },
  endpointRef: { method: "string", urlTemplate: "string", client: "string", dynamic: "boolean", resolved: "boolean", resolvedTo: "string" },
} as const;

export type V5TypedKind = keyof typeof V5_META_FIELDS;

interface MetaFieldValues {
  string: string;
  boolean: boolean;
  strings: string[];
}
export type MetaFieldType = keyof MetaFieldValues;

export type V5Meta<K extends V5TypedKind> = {
  -readonly [F in keyof (typeof V5_META_FIELDS)[K]]?: MetaFieldValues[(typeof V5_META_FIELDS)[K][F] & MetaFieldType];
};

export interface V5Range {
  startLine: number;
  startCol: number;
  endLine: number;
  endCol: number;
}

export interface V5Signal {
  type: string;
  detail: string;
  ref?: string;
}

export interface V5Role {
  primary: string;
  secondary: string[];
  confidence: number;
  source: string;
  signals: V5Signal[];
}

export interface V5FeatureTag {
  id: string;
  confidence: number;
  source: string;
  evidence?: string;
}

export interface V5Node {
  id: NodeId;
  /** Usually a `V5NodeKind`; unknown kinds are kept. */
  kind: string;
  name: string;
  parent: NodeId | null;
  file?: NodeId;
  order?: number;
  range?: V5Range;
  meta: Record<string, JsonValue>;
  effects: string[];
  effectsTransitive: string[];
  metrics?: { callers?: number; callees?: number };
  role?: V5Role;
  features: V5FeatureTag[];
  featuresTransitive: string[];
  importance?: { key: boolean; reasons: string[] };
}

export interface V5Edge {
  id: string;
  /** Usually a `V5EdgeType`; unknown types are kept. */
  type: string;
  from: NodeId;
  to: NodeId;
  confidence?: string;
  loc?: { file: NodeId; range: V5Range };
  meta: Record<string, JsonValue>;
}

export interface V5Label {
  id: string;
  label: string;
}

export interface V5RoleDef extends V5Label {
  /** `#rrggbb`. */
  colorHint?: string;
  detect: Record<string, JsonValue>;
}

export interface V5FeatureDef extends V5Label {
  aliases: string[];
  detect: Record<string, JsonValue>;
}

export interface V5FlowStep {
  edge: string;
  direction: string;
  to: string;
  trigger?: string;
}

export interface V5Flow {
  entryKinds: string[];
  routeChainEdge?: string;
  routeTargetEdge?: string;
  followEdges: string[];
  edgeOrderField?: string;
  note?: string;
  stateFlow: V5FlowStep[];
}

export interface V5Taxonomy {
  roles: V5RoleDef[];
  rolePrecedence: string[];
  roleInheritance?: { enabled: boolean; confidencePenalty: number; note?: string };
  effects: V5Label[];
  importanceReasons: string[];
  triggers: V5Label[];
  features: V5FeatureDef[];
  flow?: V5Flow;
  featureSearch?: { strategy: string };
}

/** What was kept but not understood, and fields dropped for having a wrong type. */
export interface V5Warnings {
  unknownKinds: number;
  unknownEdges: number;
  invalidFields: number;
}

/** Everything a schema 5 map holds. */
export interface V5Detail {
  root: NodeId;
  meta: { name: string; generatedAt?: string; generator?: string; languages: string[] };
  profiles: { id: string; version?: number }[];
  taxonomy: V5Taxonomy;
  nodes: Map<NodeId, V5Node>;
  edges: V5Edge[];
  warnings: V5Warnings;
}

/** Narrows a parsed node to a kind whose `meta` fields `parseV5` has type-checked. */
export function isV5Kind<K extends V5TypedKind>(node: V5Node, kind: K): node is V5Node & { meta: V5Meta<K> } {
  return node.kind === kind;
}
