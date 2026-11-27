import type { CodeNode, LoadedMap, NodeId } from "./types.ts";

export const DEFAULT_TOOL_CATEGORY = "other";

function categoryOf(node: CodeNode, categoryByNode: ReadonlyMap<NodeId, string>): string {
  const own = node.meta?.category;
  if (typeof own === "string" && own !== "") return own;
  return categoryByNode.get(node.id) ?? DEFAULT_TOOL_CATEGORY;
}

/** External nodes grouped by tool category (the node's own `meta.category`, else the manifest's `tools`). */
export function libraryCategories(map: LoadedMap): Map<string, CodeNode[]> {
  const categoryByNode = new Map<NodeId, string>();
  for (const tool of map.manifest.tools) {
    for (const id of tool.nodes) categoryByNode.set(id, tool.category);
  }
  const byCategory = new Map<string, CodeNode[]>();
  for (const node of map.nodes.values()) {
    if (node.kind !== "external") continue;
    const category = categoryOf(node, categoryByNode);
    byCategory.set(category, [...(byCategory.get(category) ?? []), node]);
  }
  return byCategory;
}
