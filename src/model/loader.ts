import {
  CONFIDENCES, EDGE_KINDS, FEATURE_ORIGINS, FEATURE_ROLES, NODE_KINDS, PART_ROLES,
} from "./types.ts";
import { int, isOneOf, isRecord, list, str } from "./guards.ts";
import type { Raw } from "./guards.ts";
import { parseV5 } from "./v5Parse.ts";
import { projectV5 } from "./v5Project.ts";
import { SCHEMA_VERSION } from "./v5Types.ts";
import type {
  CodeEdge, CodemapDocument, CodeNode, Commit, Feature, FeatureMember, LanguageShare, NodeMetrics,
  Notes, Part, ProjectInfo, Result, Rollup, ShardRef, Tool,
} from "./types.ts";

export const FORMAT = "codemap/1";

export interface ParsedDocument {
  doc: CodemapDocument;
  /** Entries dropped because they were malformed. */
  skipped: number;
}

function strings(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.filter((item): item is string => typeof item === "string");
}

function toMetrics(value: unknown): NodeMetrics | undefined {
  if (!isRecord(value)) return undefined;
  return {
    loc: int(value.loc, 0),
    fanIn: int(value.fanIn, 0),
    fanOut: int(value.fanOut, 0),
    hiddenSymbols: int(value.hiddenSymbols, 0),
  };
}

/** The only `meta` keys anything reads; the rest is dropped at load. */
const KEPT_META = ["lazy", "conditional", "category", "version"] as const;

function toMeta(value: unknown): Record<string, unknown> | undefined {
  if (!isRecord(value)) return undefined;
  const kept: Record<string, unknown> = {};
  for (const key of KEPT_META) if (key in value) kept[key] = value[key];
  return Object.keys(kept).length > 0 ? kept : undefined;
}

/** Only the tags that show as badges. */
function toTags(value: unknown): string[] | undefined {
  const tags = strings(value)?.filter((tag) => tag === "entry" || tag === "hub");
  return tags !== undefined && tags.length > 0 ? tags : undefined;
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
    tags: toTags(raw.tags),
    metrics: toMetrics(raw.metrics),
    meta: toMeta(raw.meta),
  };
}

/** Only the first location is used (open in editor). */
function toLocation(value: unknown): CodeEdge["at"] {
  const first: unknown = Array.isArray(value) ? value[0] : undefined;
  if (!isRecord(first)) return undefined;
  const path = str(first.path);
  const line = int(first.line, 1);
  return path !== undefined && line !== undefined ? { path, line } : undefined;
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
    at: toLocation(raw.at),
    meta: toMeta(raw.meta),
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

function toCommit(raw: unknown): Commit | null {
  if (!isRecord(raw)) return null;
  const { hash, date, subject } = raw;
  if (typeof hash !== "string" || typeof date !== "string" || typeof subject !== "string") return null;
  const commit: Commit = { hash, date, subject, files: strings(raw.files) ?? [] };
  if (raw.bulk === true) commit.bulk = true;
  return commit;
}

/** The generator's count when it says the history is cut short; else the commits it listed. */
function toScanned(history: unknown, listed: number): number | undefined {
  if (!isRecord(history) || history.truncated !== true) return undefined;
  return int(history.scanned, 0) ?? listed;
}

function toLanguage(raw: unknown): LanguageShare | null {
  if (!isRecord(raw) || typeof raw.language !== "string" || raw.language === "") return null;
  return { name: raw.language, loc: int(raw.loc, 0) ?? 0, files: int(raw.files, 0) ?? 0 };
}

function toPart(raw: unknown): Part | null {
  if (!isRecord(raw) || typeof raw.name !== "string" || raw.name === "") return null;
  return {
    id: typeof raw.id === "string" ? raw.id : raw.name,
    name: raw.name,
    role: isOneOf(PART_ROLES, raw.role) ? raw.role : "other",
    packages: strings(raw.packages) ?? [],
    languages: strings(raw.languages) ?? [],
    frameworks: strings(raw.frameworks) ?? [],
    libraries: strings(raw.libraries) ?? [],
    platforms: strings(raw.platforms) ?? [],
  };
}

/** Missing or malformed `notes` is not an error: the map just has no overview. */
function toNotes(value: unknown): Notes | undefined {
  if (!isRecord(value)) return undefined;
  return {
    languages: collect(value.languages, toLanguage).values,
    parts: collect(value.parts, toPart).values,
  };
}

function toProject(raw: unknown): ProjectInfo | undefined {
  if (!isRecord(raw) || typeof raw.name !== "string") return undefined;
  return {
    name: raw.name,
    remote: str(raw.remote),
    commit: raw.commit === null ? null : str(raw.commit),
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

/** What the file says it is, for the error about an unsupported one. */
function declaredFormat(raw: Raw): string {
  if (raw.schemaVersion !== undefined) return `schemaVersion ${JSON.stringify(raw.schemaVersion)}`;
  if (raw.format !== undefined) return `format ${JSON.stringify(raw.format)}`;
  return 'neither "format" nor "schemaVersion"';
}

/** Validates a manifest, single-file codemap or shard of either supported format. Never throws. */
export function parseDocument(raw: unknown): Result<ParsedDocument> {
  if (!isRecord(raw)) return { ok: false, error: "Codemap is not a JSON object" };
  if (raw.format === FORMAT) return parseFormatOne(raw);
  if (raw.schemaVersion === SCHEMA_VERSION) {
    const parsed = parseV5(raw);
    return parsed.ok ? { ok: true, value: projectV5(parsed.value) } : parsed;
  }
  return { ok: false, error: `Unsupported codemap: found ${declaredFormat(raw)}; expected "format": "${FORMAT}" or schemaVersion ${SCHEMA_VERSION}` };
}

function parseFormatOne(raw: Raw): Result<ParsedDocument> {

  const nodes = collect(raw.nodes, toNode);
  // `changes-with` edges are not used in v1 (spec OQ 6): not kept in memory, not counted as skipped.
  const edges = collect(raw.edges, toEdge);
  const features = collect(raw.features, toFeature);
  const tools = collect(raw.tools, toTool);
  const history = collect(isRecord(raw.history) ? raw.history.commits : undefined, toCommit);
  const shards = collect(raw.shards, toShardRef);
  // Rollups stand in for shards that are not loaded: a map without shards has no use for them.
  const rollups = shards.values.length > 0 ? collect(raw.rollups, toRollup) : { values: [], skipped: 0 };
  const skipped = [nodes, edges, features, tools, rollups, shards, history]
    .reduce((total, part) => total + part.skipped, 0);

  const doc: CodemapDocument = {
    shard: str(raw.shard),
    project: toProject(raw.project),
    tools: tools.values,
    features: features.values,
    nodes: nodes.values,
    edges: edges.values.filter((edge) => edge.kind !== "changes-with"),
    rollups: rollups.values,
    shards: shards.values,
    history: history.values,
    scannedCommits: toScanned(raw.history, history.values.length),
    notes: toNotes(raw.notes),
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
