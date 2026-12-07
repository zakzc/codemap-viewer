import { createIndexes, indexEdges, indexNodes } from "./indexes.ts";
import { parseCodemapText } from "./loader.ts";
import type { ParsedDocument } from "./loader.ts";
import type { CodeEdge, CodemapDocument, CodeNode, LoadedMap, NodeId, Result } from "./types.ts";

/** Reads a file of the opened codemap folder by relative path. May reject. */
export type ReadFile = (relativePath: string) => Promise<string>;

export const MANIFEST_PATH = "codemap.json";

function edgeKey(edge: CodeEdge): string {
  return `${edge.from}\u0000${edge.kind}\u0000${edge.to}`;
}

/**
 * Returns a new map with `parsed` merged in. Nodes and edges already present are ignored
 * (a shard may repeat its root, an edge may be listed twice); only malformed entries count as skipped.
 */
function mergeDocument(map: LoadedMap, parsed: ParsedDocument, shardId?: string): LoadedMap {
  const nodes = new Map<NodeId, CodeNode>(map.nodes);
  const addedNodes: CodeNode[] = [];
  const skipped = map.skipped + parsed.skipped;
  for (const node of parsed.doc.nodes) {
    if (nodes.has(node.id)) continue;
    nodes.set(node.id, node);
    addedNodes.push(node);
  }

  const known = new Set(map.edges.map(edgeKey));
  const addedEdges: CodeEdge[] = [];
  for (const edge of parsed.doc.edges) {
    const key = edgeKey(edge);
    if (known.has(key)) continue;
    known.add(key);
    addedEdges.push(edge);
  }

  const indexes = cloneIndexes(map);
  indexNodes(indexes, addedNodes, nodes);
  indexEdges(indexes, addedEdges);

  const loadedShards = new Set(map.loadedShards);
  if (shardId !== undefined) loadedShards.add(shardId);
  return {
    manifest: map.manifest,
    nodes,
    edges: [...map.edges, ...addedEdges],
    indexes,
    loadedShards,
    skipped,
  };
}

function cloneIndexes(map: LoadedMap): LoadedMap["indexes"] {
  const copy = createIndexes();
  for (const [key, value] of map.indexes.childrenByParent) copy.childrenByParent.set(key, [...value]);
  for (const [key, value] of map.indexes.outgoing) copy.outgoing.set(key, [...value]);
  for (const [key, value] of map.indexes.incoming) copy.incoming.set(key, [...value]);
  for (const [key, value] of map.indexes.ancestors) copy.ancestors.set(key, value);
  return copy;
}

function emptyMap(manifest: CodemapDocument): LoadedMap {
  return {
    manifest,
    nodes: new Map(),
    edges: [],
    indexes: createIndexes(),
    loadedShards: new Set(),
    skipped: 0,
  };
}

async function readParsed(readFile: ReadFile, path: string): Promise<Result<ParsedDocument>> {
  let text: string;
  try {
    text = await readFile(path);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { ok: false, error: `Cannot read ${path}: ${reason}` };
  }
  return parseCodemapText(text);
}

/** Loads the codemap file (default `codemap.json`): a single file in full, or a manifest (shards load later). */
export async function loadCodemap(readFile: ReadFile, manifestPath = MANIFEST_PATH): Promise<Result<LoadedMap>> {
  const parsed = await readParsed(readFile, manifestPath);
  if (!parsed.ok) return parsed;
  if (!parsed.value.doc.project) return { ok: false, error: "Codemap has no valid project" };
  return { ok: true, value: mergeDocument(emptyMap(parsed.value.doc), parsed.value) };
}

/** Reads and validates one shard file without touching the map (the caller merges it when it is still wanted). */
export async function readShard(
  map: LoadedMap,
  shardId: string,
  readFile: ReadFile,
): Promise<Result<ParsedDocument>> {
  const ref = map.manifest.shards.find((shard) => shard.id === shardId);
  if (!ref) return { ok: false, error: `Unknown shard: ${shardId}` };
  const parsed = await readParsed(readFile, ref.path);
  if (!parsed.ok) return parsed;
  if (parsed.value.doc.detail !== undefined) {
    return { ok: false, error: `Shard file ${ref.path} is a schema 5 map; shards must be "codemap/1"` };
  }
  if (parsed.value.doc.shard !== undefined && parsed.value.doc.shard !== shardId) {
    return { ok: false, error: `Shard file ${ref.path} declares "${parsed.value.doc.shard}", expected "${shardId}"` };
  }
  return parsed;
}

/** Merges a shard read with `readShard` into the map as it is now. An already loaded shard returns the same map. */
export function mergeShard(map: LoadedMap, parsed: ParsedDocument, shardId: string): LoadedMap {
  if (map.loadedShards.has(shardId)) return map;
  return mergeDocument(map, parsed, shardId);
}

/** Loads one shard of a manifest. Already-loaded shards return the same map. */
export async function loadShard(
  map: LoadedMap,
  shardId: string,
  readFile: ReadFile,
): Promise<Result<LoadedMap>> {
  if (map.loadedShards.has(shardId)) return { ok: true, value: map };
  const parsed = await readShard(map, shardId, readFile);
  if (!parsed.ok) return parsed;
  return { ok: true, value: mergeShard(map, parsed.value, shardId) };
}
