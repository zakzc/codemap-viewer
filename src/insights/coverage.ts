import { nearestVisible } from "../model/resolve.ts";
import { linkEdges } from "../model/sharding.ts";
import type { CodeEdge, LoadedMap, NodeId } from "../model/types.ts";

export const MAX_COVERAGE = 10;

export interface Coverage {
  ids: NodeId[];
  more: number;
}

/** Whether the map records any test link; without one, nothing may be called tested or untested. */
export function hasTests(map: LoadedMap): boolean {
  return linkEdges(map).some((edge) => edge.kind === "tests");
}

const isInside = (map: LoadedMap, id: NodeId, root: NodeId) => id === root || (map.indexes.ancestors.get(id)?.includes(root) ?? false);

/** The other ends of the `tests` edges picked by `end`, as files where they are in one, by name. */
function collect(map: LoadedMap, id: NodeId, end: (edge: CodeEdge) => { near: NodeId; far: NodeId }): Coverage | undefined {
  const files = new Set<NodeId>();
  for (const node of map.nodes.values()) if (node.kind === "file") files.add(node.id);
  const found = new Set<NodeId>();
  for (const edge of linkEdges(map)) {
    if (edge.kind !== "tests") continue;
    const { near, far } = end(edge);
    if (!map.nodes.has(far) || !isInside(map, near, id)) continue;
    found.add(nearestVisible(far, map.indexes, files) ?? far);
  }
  if (found.size === 0) return undefined;
  const name = (item: NodeId) => map.nodes.get(item)?.name ?? item;
  const sorted = [...found].sort((a, b) => name(a).localeCompare(name(b)) || a.localeCompare(b));
  return { ids: sorted.slice(0, MAX_COVERAGE), more: Math.max(0, sorted.length - MAX_COVERAGE) };
}

/** The test files with a `tests` edge to the item or to anything inside it. */
export function testedBy(map: LoadedMap, id: NodeId): Coverage | undefined {
  if (!map.nodes.has(id)) return undefined;
  return collect(map, id, (edge) => ({ near: edge.to, far: edge.from }));
}

/** What a test file covers. Undefined for anything that is not a file with `tests` edges. */
export function testsOf(map: LoadedMap, id: NodeId): Coverage | undefined {
  if (map.nodes.get(id)?.kind !== "file") return undefined;
  return collect(map, id, (edge) => ({ near: edge.from, far: edge.to }));
}
