import { loadPath } from "./loadPath.ts";
import { orderedMembers } from "../model/features.ts";
import { libraryCategories } from "../model/libraries.ts";
import type { LoadedMap, NodeId } from "../model/types.ts";

/** A view that lights a set of items and dims the rest (besides the commit view and hover/pin). */
export type Lens =
  | { type: "feature"; id: string }
  | { type: "tool"; category: string }
  | { type: "loadPath"; id: NodeId };

export interface LensItem {
  id: NodeId;
  label: string;
  detail?: string;
  /** Position in reading order / along the path; absent when order does not matter. */
  order?: number;
}

export interface LensResult {
  title: string;
  /** Status pill text. */
  text: string;
  items: LensItem[];
  /** Items that are not in the loaded map. */
  missing: number;
}

const USE_KINDS = new Set(["uses", "imports"]);

function nameOf(map: LoadedMap, id: NodeId): string {
  return map.nodes.get(id)?.name ?? id;
}

function featureLens(map: LoadedMap, id: string): LensResult | null {
  const feature = map.manifest.features.find((item) => item.id === id);
  if (feature === undefined) return null;
  const { present, missing } = orderedMembers(feature, map.nodes);
  return {
    title: feature.name,
    text: `Feature ${feature.name}: ${present.length} members${missing > 0 ? `, ${missing} not in map` : ""}`,
    items: present.map(({ member, node }, index) => ({ id: node.id, label: node.name, detail: member.role, order: index + 1 })),
    missing,
  };
}

function toolLens(map: LoadedMap, category: string): LensResult | null {
  const tools = libraryCategories(map).get(category);
  if (tools === undefined) return null;
  const items: LensItem[] = tools.map((node) => ({ id: node.id, label: node.name, detail: "library" }));
  const seen = new Set<NodeId>(tools.map((node) => node.id));
  for (const tool of tools) {
    for (const edge of map.indexes.incoming.get(tool.id) ?? []) {
      if (!USE_KINDS.has(edge.kind) || seen.has(edge.from) || !map.nodes.has(edge.from)) continue;
      seen.add(edge.from);
      items.push({ id: edge.from, label: nameOf(map, edge.from), detail: `${edge.kind} ${tool.name}` });
    }
  }
  const users = items.length - tools.length;
  return { title: category, text: `Tools ${category}: ${tools.length} libraries, ${users} users`, items, missing: 0 };
}

function loadPathLens(map: LoadedMap, id: NodeId): LensResult | null {
  const steps = loadPath(id, map.indexes);
  if (steps === null || !map.nodes.has(id)) return null;
  const items: LensItem[] = steps.map((step, index) => {
    const marks = [step.lazy ? "lazy" : "", step.conditional ? "conditional" : ""].filter(Boolean).join(", ");
    return { id: step.id, label: nameOf(map, step.id), detail: marks === "" ? undefined : marks, order: index + 1 };
  });
  return { title: `Load path of ${nameOf(map, id)}`, text: `Load path: ${items.map((item) => item.label).join(" → ")}`, items, missing: 0 };
}

/** What a lens lights up. Null when the lens points at something that is not in the map. */
export function lensResult(map: LoadedMap, lens: Lens): LensResult | null {
  if (lens.type === "feature") return featureLens(map, lens.id);
  if (lens.type === "tool") return toolLens(map, lens.category);
  return loadPathLens(map, lens.id);
}
