import type { LoadedMap, NodeId } from "../model/types.ts";
import { fanInOf } from "../tour/tour.ts";
import { commitCounts } from "./treemap.ts";

/**
 * Where change and dependence meet: commits × (1 + files depending on it), as the share of files scoring no higher.
 * Files that never changed are left out, so a map without history scores nothing.
 */
export function hotspotScore(map: LoadedMap): Map<NodeId, number> {
  const files = new Set<NodeId>();
  for (const node of map.nodes.values()) if (node.kind === "file") files.add(node.id);
  const commits = commitCounts(map.manifest.history);
  const fanIn = fanInOf(map, files);
  const raw = [...files].map((id) => ({ id, value: (commits.get(id) ?? 0) * (1 + (fanIn.get(id) ?? 0)) }));
  raw.sort((a, b) => a.value - b.value);
  const atMost = new Map<number, number>();
  raw.forEach((item, index) => atMost.set(item.value, index + 1));
  return new Map(raw.filter((item) => item.value > 0).map((item) => [item.id, (atMost.get(item.value) ?? 0) / raw.length]));
}
