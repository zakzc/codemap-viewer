import {
  CONFIDENCES, DIAGNOSTIC_LEVELS, EDGE_KINDS, FEATURE_ORIGINS, FEATURE_ROLES, NODE_KINDS,
} from "./types.ts";
import type {
  CodeEdge, CodemapDocument, CodeNode, Diagnostic, Feature, FeatureMember, NodeMetrics,
  ProjectInfo, Result, Rollup, ShardRef, Tool,
} from "./types.ts";

export const FORMAT = "codemap/1";

export interface ParsedDocument {
  doc: CodemapDocument;
  /** Entries dropped because they were malformed. */
  skipped: number;
}

type Raw = Record<string, unknown>;

function isRecord(value: unknown): value is Raw {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isOneOf<T extends string>(values: readonly T[], value: unknown): value is T {
  return typeof value === "string" && (values as readonly string[]).includes(value);
}

function str(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function int(value: unknown, min: number): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value >= min ? value : undefined;
}

function strings(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.filter((item): item is string => typeof item === "string");
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function toMetrics(value: unknown): NodeMetrics | undefined {
  if (!isRecord(value)) return undefined;
  return {
    loc: int(value.loc, 0),
    fanIn: int(value.fanIn, 0),
    fanOut: int(value.fanOut, 0),
    children: int(value.children, 0),
    hiddenSymbols: int(value.hiddenSymbols, 0),
    commits: int(value.commits, 0),
  };
}

function toRange(value: unknown): CodeNode["range"] {
  if (!isRecord(value)) return undefined;
  const start = int(value.start, 1);
  const end = int(value.end, 1);
  if (start === undefined || end === undefined) return undefined;
  return { start, end };
}

function toNode(raw: unknown): CodeNode | null {
  if (!isRecord(raw)) return null;
  const { id, kind, name, parent } = raw;
  if (typeof id !== "string" || !isOneOf(NODE_KINDS, kind) || typeof name !== "string") return null;
  if (parent !== null && typeof parent !== "string") return null;
  return {
    id,
    kind,
    name,
    parent,
    path: str(raw.path),
    range: toRange(raw.range),
    exported: typeof raw.exported === "boolean" ? raw.exported : undefined,
    doc: str(raw.doc),
    note: str(raw.note),
    tags: strings(raw.tags),
    metrics: toMetrics(raw.metrics),
    meta: isRecord(raw.meta) ? raw.meta : undefined,
  };
}

function toLocations(value: unknown): CodeEdge["at"] {
  if (!Array.isArray(value)) return undefined;
  const result: NonNullable<CodeEdge["at"]> = [];
  for (const item of value) {
    if (!isRecord(item)) continue;
    const path = str(item.path);
    const line = int(item.line, 1);
    if (path !== undefined && line !== undefined) result.push({ path, line });
  }
  return result;
}

function toEdge(raw: unknown): CodeEdge | null {
  if (!isRecord(raw)) return null;
  const { from, to, kind } = raw;
  if (typeof from !== "string" || typeof to !== "string" || !isOneOf(EDGE_KINDS, kind)) return null;
  return {
    from,
    to,
    kind,
    confidence: isOneOf(CONFIDENCES, raw.confidence) ? raw.confidence : undefined,
    count: int(raw.count, 1),
    at: toLocations(raw.at),
    meta: isRecord(raw.meta) ? raw.meta : undefined,
  };
}

function toMember(raw: unknown): FeatureMember | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.node !== "string" || !isOneOf(FEATURE_ROLES, raw.role)) return null;
  return {
    node: raw.node,
    role: raw.role,
    distance: int(raw.distance, 0),
    origin: isOneOf(FEATURE_ORIGINS, raw.origin) ? raw.origin : undefined,
  };
}

function toFeature(raw: unknown): Feature | null {
  if (!isRecord(raw) || typeof raw.id !== "string" || typeof raw.name !== "string") return null;
  const members: FeatureMember[] = [];
  for (const item of list(raw.members)) {
    const member = toMember(item);
    if (member) members.push(member);
  }
  return {
    id: raw.id,
    name: raw.name,
    description: str(raw.description),
    source: str(raw.source),
    members,
  };
}

function toTool(raw: unknown): Tool | null {
  if (!isRecord(raw) || typeof raw.category !== "string") return null;
  return { category: raw.category, nodes: strings(raw.nodes) ?? [] };
}

function toRollup(raw: unknown): Rollup | null {
  if (!isRecord(raw)) return null;
  const count = int(raw.count, 1);
  if (typeof raw.from !== "string" || typeof raw.to !== "string") return null;
  if (!isOneOf(EDGE_KINDS, raw.kind) || count === undefined) return null;
  return { from: raw.from, to: raw.to, kind: raw.kind, count };
}

function toShardRef(raw: unknown): ShardRef | null {
  if (!isRecord(raw)) return null;
  const { id, path, root } = raw;
  if (typeof id !== "string" || typeof path !== "string" || typeof root !== "string") return null;
  return { id, path, root, nodes: int(raw.nodes, 0), edges: int(raw.edges, 0) };
}

function toDiagnostic(raw: unknown): Diagnostic | null {
  if (!isRecord(raw) || !isOneOf(DIAGNOSTIC_LEVELS, raw.level)) return null;
  if (typeof raw.code !== "string" || typeof raw.message !== "string") return null;
  return { level: raw.level, code: raw.code, message: raw.message, path: str(raw.path), line: int(raw.line, 1) };
}

function toProject(raw: unknown): ProjectInfo | undefined {
  if (!isRecord(raw) || typeof raw.name !== "string") return undefined;
  return {
    name: raw.name,
    root: str(raw.root) ?? ".",
    remote: str(raw.remote),
    commit: raw.commit === null ? null : str(raw.commit),
    languages: strings(raw.languages),
    entrypoints: strings(raw.entrypoints),
  };
}

/** Keeps the valid entries of `items` and counts the rest. */
function collect<T>(items: unknown, convert: (raw: unknown) => T | null): { values: T[]; skipped: number } {
  const values: T[] = [];
  let skipped = 0;
  for (const item of list(items)) {
    const value = convert(item);
    if (value === null) skipped += 1;
    else values.push(value);
  }
  return { values, skipped };
}

/** Validates the shape of a manifest, single-file codemap or shard. Never throws. */
export function parseDocument(raw: unknown): Result<ParsedDocument> {
  if (!isRecord(raw)) return { ok: false, error: "Codemap is not a JSON object" };
  if (raw.format !== FORMAT) return { ok: false, error: `Unsupported format: expected "${FORMAT}"` };

  const nodes = collect(raw.nodes, toNode);
  const edges = collect(raw.edges, toEdge);
  const features = collect(raw.features, toFeature);
  const tools = collect(raw.tools, toTool);
  const rollups = collect(raw.rollups, toRollup);
  const shards = collect(raw.shards, toShardRef);
  const diagnostics = collect(raw.diagnostics, toDiagnostic);
  const skipped = [nodes, edges, features, tools, rollups, shards, diagnostics]
    .reduce((total, part) => total + part.skipped, 0);

  const doc: CodemapDocument = {
    shard: str(raw.shard),
    project: toProject(raw.project),
    tools: tools.values,
    features: features.values,
    nodes: nodes.values,
    edges: edges.values,
    rollups: rollups.values,
    shards: shards.values,
    diagnostics: diagnostics.values,
  };
  return { ok: true, value: { doc, skipped } };
}

/** Parses JSON text, then validates it. Never throws. */
export function parseCodemapText(text: string): Result<ParsedDocument> {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { ok: false, error: `Invalid JSON: ${reason}` };
  }
  return parseDocument(raw);
}
