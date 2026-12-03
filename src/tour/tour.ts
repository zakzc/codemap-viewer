import { insightLines, insightsFor } from "../insights/insights.ts";
import { describe } from "../model/describe.ts";
import { nearestVisible } from "../model/resolve.ts";
import { linkEdges } from "../model/sharding.ts";
import type { FeatureRole, LoadedMap, NodeId } from "../model/types.ts";

export type TourGroup = "entry" | "hub" | "core" | "shared";

export interface TourStep {
  id: NodeId;
  group: TourGroup;
  /** One sentence about the item; empty when the map says nothing about it. */
  text: string;
}

const CAPS: Record<TourGroup, number> = { entry: 3, hub: 3, core: 2, shared: 2 };

function filesOf(map: LoadedMap): Set<NodeId> {
  const files = new Set<NodeId>();
  for (const node of map.nodes.values()) if (node.kind === "file") files.add(node.id);
  return files;
}

/** Distinct other files pointing at each file (or its symbols); a test using it does not count. */
export function fanInOf(map: LoadedMap, files: ReadonlySet<NodeId>): Map<NodeId, number> {
  const users = new Map<NodeId, Set<NodeId>>();
  for (const edge of linkEdges(map)) {
    if (edge.kind === "tests") continue;
    const from = nearestVisible(edge.from, map.indexes, files);
    const to = nearestVisible(edge.to, map.indexes, files);
    if (from === null || to === null || from === to) continue;
    users.set(to, (users.get(to) ?? new Set<NodeId>()).add(from));
  }
  return new Map([...users].map(([id, from]) => [id, from.size]));
}

function candidates(map: LoadedMap): Record<TourGroup, NodeId[]> {
  const files = filesOf(map);
  const fanIn = fanInOf(map, files);
  const countOf = (id: NodeId) => {
    const file = nearestVisible(id, map.indexes, files);
    return file === null ? 0 : (fanIn.get(file) ?? 0);
  };
  const nameOf = (id: NodeId) => map.nodes.get(id)?.name ?? id;
  const byName = (a: NodeId, b: NodeId) => nameOf(a).localeCompare(nameOf(b)) || a.localeCompare(b);
  const busiest = (a: NodeId, b: NodeId) => countOf(b) - countOf(a) || byName(a, b);
  const tagged = (tag: string, ids: Iterable<NodeId>) => [...ids].filter((id) => map.nodes.get(id)?.tags?.includes(tag));
  const withRole = (role: FeatureRole) => map.manifest.features.flatMap((feature) => feature.members.filter((member) => member.role === role).map((member) => member.node));
  return {
    entry: [...(map.manifest.project?.entrypoints ?? []), ...tagged("entry", files).sort(byName)],
    hub: [...tagged("hub", map.nodes.keys()).sort(busiest), ...[...fanIn.keys()].sort(busiest)],
    core: withRole("core"),
    shared: withRole("shared"),
  };
}

/** The description of the item, else who uses it, else the first thing the map knows about it. */
function sentence(map: LoadedMap, id: NodeId): string {
  const node = map.nodes.get(id);
  const described = node === undefined ? undefined : describe(node);
  if (described !== undefined) return described;
  const insights = insightsFor(id, map);
  const lines = insights === undefined ? [] : insightLines(insights);
  return lines.find((line) => line.startsWith("Used by ")) ?? lines[0] ?? "";
}

/** A short reading order through the map: where it starts, what most things lean on, then what features are built on. */
export function tourSteps(map: LoadedMap): TourStep[] {
  const found = candidates(map);
  const seen = new Set<NodeId>();
  const steps: TourStep[] = [];
  for (const group of Object.keys(CAPS) as TourGroup[]) {
    let taken = 0;
    for (const id of found[group]) {
      if (taken === CAPS[group]) break;
      if (seen.has(id) || !map.nodes.has(id)) continue;
      seen.add(id);
      steps.push({ id, group, text: sentence(map, id) });
      taken += 1;
    }
  }
  return steps;
}
