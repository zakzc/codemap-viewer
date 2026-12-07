import { isOneOf, isRecord, str } from "./guards.ts";
import type { Raw } from "./guards.ts";
import type { NodeId, Result } from "./types.ts";
import { defined, FieldReader, toBoolean, toNumber } from "./v5Fields.ts";
import { toTaxonomy } from "./v5Taxonomy.ts";
import { SCHEMA_VERSION, V5_EDGE_TYPES, V5_META_FIELDS, V5_NODE_KINDS } from "./v5Types.ts";
import type {
  JsonValue, MetaFieldType, V5Detail, V5Edge, V5FeatureTag, V5Node, V5Range, V5Role, V5Signal, V5TypedKind,
} from "./v5Types.ts";

export interface ParsedV5 {
  detail: V5Detail;
  /** Nodes and edges dropped because they were malformed. */
  skipped: number;
}

function toRange(raw: unknown): V5Range | undefined {
  if (!isRecord(raw)) return undefined;
  const { startLine, startCol, endLine, endCol } = raw;
  const values = [startLine, startCol, endLine, endCol];
  if (!values.every((value) => Number.isInteger(value) && (value as number) >= 1)) return undefined;
  return { startLine, startCol, endLine, endCol } as V5Range;
}

function toSignal(reader: FieldReader, raw: unknown): V5Signal | undefined {
  if (!isRecord(raw)) return undefined;
  const type = str(raw.type);
  const detail = str(raw.detail);
  if (type === undefined || detail === undefined) return undefined;
  return defined({ type, detail, ref: reader.string(raw.ref) });
}

function toRole(reader: FieldReader, raw: unknown): V5Role | undefined {
  if (!isRecord(raw)) return undefined;
  const primary = str(raw.primary);
  const confidence = toNumber(raw.confidence);
  const source = str(raw.source);
  if (primary === undefined || confidence === undefined || source === undefined) return undefined;
  return { primary, secondary: reader.strings(raw.secondary), confidence, source, signals: reader.items(raw.signals, (signal) => toSignal(reader, signal)) };
}

function toFeatureTag(reader: FieldReader, raw: unknown): V5FeatureTag | undefined {
  if (!isRecord(raw)) return undefined;
  const id = str(raw.id);
  const confidence = toNumber(raw.confidence);
  const source = str(raw.source);
  if (id === undefined || confidence === undefined || source === undefined) return undefined;
  return defined({ id, confidence, source, evidence: reader.string(raw.evidence) });
}

function toImportance(reader: FieldReader, raw: unknown): V5Node["importance"] {
  if (!isRecord(raw)) return undefined;
  const key = toBoolean(raw.key);
  return key === undefined ? undefined : { key, reasons: reader.strings(raw.reasons) };
}

function isFieldOfType(value: JsonValue, type: MetaFieldType): boolean {
  if (type === "strings") return Array.isArray(value) && value.every((item) => typeof item === "string");
  return typeof value === type;
}

function isTypedKind(kind: string): kind is V5TypedKind {
  return Object.prototype.hasOwnProperty.call(V5_META_FIELDS, kind);
}

/** `meta` as written, minus the fields of a typed kind that have the wrong type. */
function toNodeMeta(reader: FieldReader, kind: string, value: unknown): Record<string, JsonValue> {
  const meta = { ...reader.json(value) };
  if (!isTypedKind(kind)) return meta;
  for (const [field, type] of Object.entries<MetaFieldType>(V5_META_FIELDS[kind])) {
    const item = meta[field];
    if (item === undefined || isFieldOfType(item, type)) continue;
    delete meta[field];
    reader.invalid += 1;
  }
  return meta;
}

function toNode(reader: FieldReader, key: string, raw: unknown): V5Node | null {
  if (!isRecord(raw)) return null;
  const { id, kind, name } = raw;
  if (id !== key || typeof kind !== "string" || typeof name !== "string") return null;
  const metrics = reader.record(raw.metrics);
  return defined({
    id: key,
    kind,
    name,
    parent: reader.string(raw.parent) ?? null,
    file: reader.string(raw.file),
    order: reader.count(raw.order),
    range: reader.optional(raw.range, toRange),
    meta: toNodeMeta(reader, kind, raw.meta),
    effects: reader.strings(raw.effects),
    effectsTransitive: reader.strings(raw.effectsTransitive),
    metrics: metrics && defined({ callers: reader.count(metrics.callers), callees: reader.count(metrics.callees) }),
    role: reader.optional(raw.role, (role) => toRole(reader, role)),
    features: reader.items(raw.features, (feature) => toFeatureTag(reader, feature)),
    featuresTransitive: reader.strings(raw.featuresTransitive),
    importance: reader.optional(raw.importance, (importance) => toImportance(reader, importance)),
  });
}

function toEdge(reader: FieldReader, key: string, raw: unknown, nodes: ReadonlyMap<NodeId, V5Node>): V5Edge | null {
  if (!isRecord(raw)) return null;
  const { id, type, from, to } = raw;
  if (id !== key || typeof type !== "string" || typeof from !== "string" || typeof to !== "string") return null;
  if (!nodes.has(from) || !nodes.has(to)) return null;
  const loc = reader.optional(raw.loc, (value) => {
    if (!isRecord(value)) return undefined;
    const file = str(value.file);
    const range = toRange(value.range);
    return file === undefined || range === undefined ? undefined : { file, range };
  });
  return defined({ id: key, type, from, to, confidence: reader.string(raw.confidence), loc, meta: reader.json(raw.meta) });
}

/** Reads the id-keyed object of `nodes` or `edges`, counting the entries `convert` rejects. */
function entries<T>(source: Raw, convert: (key: string, raw: unknown) => T | null): { values: T[]; skipped: number } {
  const values: T[] = [];
  let skipped = 0;
  for (const [key, raw] of Object.entries(source)) {
    const value = convert(key, raw);
    if (value === null) skipped += 1;
    else values.push(value);
  }
  return { values, skipped };
}

function toProfile(reader: FieldReader, raw: unknown): V5Detail["profiles"][number] | undefined {
  const id = isRecord(raw) ? str(raw.id) : undefined;
  if (!isRecord(raw) || id === undefined) return undefined;
  return defined({ id, version: reader.count(raw.version) });
}

/** A value from the file as text for an error message; `String()` can throw on a parsed object. */
function shown(value: unknown): string {
  return JSON.stringify(value) ?? "missing";
}

function fail(reason: string): Result<never> {
  return { ok: false, error: `Cannot read schema ${SCHEMA_VERSION} codemap: ${reason}` };
}

/** Validates a JSON-parsed schema 5 map. Never throws. */
export function parseV5(raw: unknown): Result<ParsedV5> {
  if (!isRecord(raw)) return fail("it is not a JSON object");
  if (raw.schemaVersion !== SCHEMA_VERSION) return fail(`unsupported schemaVersion ${shown(raw.schemaVersion)}`);
  if (!isRecord(raw.nodes)) return fail('"nodes" is not an object keyed by id');
  if (!isRecord(raw.edges)) return fail('"edges" is not an object keyed by id');
  const meta = isRecord(raw.meta) ? raw.meta : {};
  const name = str(meta.name);
  if (name === undefined) return fail('"meta.name" is missing');

  const reader = new FieldReader();
  const parsedNodes = entries(raw.nodes, (key, node) => toNode(reader, key, node));
  const nodes = new Map(parsedNodes.values.map((node) => [node.id, node]));
  const root = str(raw.root);
  if (root === undefined || !nodes.has(root)) return fail(`"root" (${shown(raw.root)}) is not a node of the map`);
  const edges = entries(raw.edges, (key, edge) => toEdge(reader, key, edge, nodes));

  const detail: V5Detail = {
    root,
    meta: defined({ name, generatedAt: reader.string(meta.generatedAt), generator: reader.string(meta.generator), languages: reader.strings(meta.languages) }),
    profiles: reader.items(raw.profiles, (profile) => toProfile(reader, profile)),
    taxonomy: toTaxonomy(reader, raw.taxonomy),
    nodes,
    edges: edges.values,
    warnings: {
      unknownKinds: parsedNodes.values.filter((node) => !isOneOf(V5_NODE_KINDS, node.kind)).length,
      unknownEdges: edges.values.filter((edge) => !isOneOf(V5_EDGE_TYPES, edge.type)).length,
      // Last on purpose: every field above has been read by now.
      invalidFields: reader.invalid,
    },
  };
  return { ok: true, value: { detail, skipped: parsedNodes.skipped + edges.skipped } };
}
