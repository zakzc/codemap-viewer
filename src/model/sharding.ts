import type { CodeEdge, CodeNode, LoadedMap, NodeId, ShardRef } from "./types.ts";

const CONTAINER_KINDS: ReadonlySet<string> = new Set(["package", "directory"]);

/** The unloaded shard that holds what is below `id` (the id itself or its nearest ancestor is a shard root). */
export function unloadedShardOf(map: LoadedMap, id: NodeId): ShardRef | undefined {
  if (map.manifest.shards.length === 0) return undefined;
  const chain = [id, ...(map.indexes.ancestors.get(id) ?? [])];
  for (const candidate of chain) {
    const ref = map.manifest.shards.find((shard) => shard.root === candidate);
    if (ref !== undefined) return map.loadedShards.has(ref.id) ? undefined : ref;
  }
  return undefined;
}

/** A package or directory whose contents are in a shard that is not loaded yet: it can be opened (loading the shard). */
export function needsShard(map: LoadedMap, node: CodeNode): ShardRef | undefined {
  return CONTAINER_KINDS.has(node.kind) ? unloadedShardOf(map, node.id) : undefined;
}

/** Some part of the map is not here yet, so counts of what points at an item may be incomplete (an edge lives in its caller's shard). */
export function hasUnloadedShards(map: LoadedMap): boolean {
  return map.manifest.shards.some((shard) => !map.loadedShards.has(shard.id));
}

/** Path part of a node id (`file:src/a.ts`, `sym:src/a.ts#name`, `dir:src`), or null. */
function pathOfId(id: NodeId): string | null {
  const colon = id.indexOf(":");
  if (colon < 0) return null;
  const rest = id.slice(colon + 1);
  const hash = rest.indexOf("#");
  const path = hash < 0 ? rest : rest.slice(0, hash);
  return path === "" ? null : path;
}

/**
 * Unloaded shards that probably hold the ids that are not in the map: the shard whose root node's path is the
 * longest prefix of the id's path. Ids nothing matches are left out.
 */
export function shardsForIds(map: LoadedMap, ids: readonly NodeId[]): ShardRef[] {
  const found = new Map<string, ShardRef>();
  for (const id of ids) {
    if (map.nodes.has(id)) continue;
    const path = pathOfId(id);
    if (path === null) continue;
    let best: ShardRef | undefined;
    let bestLength = -1;
    for (const ref of map.manifest.shards) {
      const root = map.nodes.get(ref.root)?.path;
      if (root === undefined || root === "." || root === "") continue;
      const inside = path === root || path.startsWith(`${root}/`);
      if (inside && root.length > bestLength) {
        best = ref;
        bestLength = root.length;
      }
    }
    if (best !== undefined && !map.loadedShards.has(best.id)) found.set(best.id, best);
  }
  return [...found.values()];
}

const linkEdgesCache = new WeakMap<LoadedMap, readonly CodeEdge[]>();

/**
 * Edges to draw: the loaded ones plus a stand-in edge per rollup whose `from` end is in a shard that is not
 * loaded (its real edges are not here yet). Rollups of loaded shards are not used, so counts never double.
 */
export function linkEdges(map: LoadedMap): readonly CodeEdge[] {
  if (map.manifest.rollups.length === 0) return map.edges;
  const cached = linkEdgesCache.get(map);
  if (cached !== undefined) return cached;
  const standIns: CodeEdge[] = [];
  for (const rollup of map.manifest.rollups) {
    if (!map.nodes.has(rollup.from) || !map.nodes.has(rollup.to)) continue;
    if (unloadedShardOf(map, rollup.from) === undefined) continue;
    standIns.push({ from: rollup.from, to: rollup.to, kind: rollup.kind, count: rollup.count, confidence: "inferred" });
  }
  const all = standIns.length === 0 ? map.edges : [...map.edges, ...standIns];
  linkEdgesCache.set(map, all);
  return all;
}
