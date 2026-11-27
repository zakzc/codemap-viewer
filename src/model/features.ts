import type { CodeNode, Feature, FeatureMember, FeatureRole, NodeId } from "./types.ts";

const ROLE_ORDER: Record<FeatureRole, number> = { entry: 0, core: 1, support: 2, shared: 3 };

export interface OrderedMember {
  member: FeatureMember;
  node: CodeNode;
}

/**
 * Members that exist in the map, in reading order: role (`entry` → `shared`), then `distance`
 * (members without one, such as history-derived ones, last within their role). `missing` counts the rest.
 */
export function orderedMembers(feature: Feature, nodes: ReadonlyMap<NodeId, CodeNode>): { present: OrderedMember[]; missing: number } {
  const present: OrderedMember[] = [];
  let missing = 0;
  for (const member of feature.members) {
    const node = nodes.get(member.node);
    if (node === undefined) missing += 1;
    else present.push({ member, node });
  }
  present.sort((a, b) => {
    const byRole = ROLE_ORDER[a.member.role] - ROLE_ORDER[b.member.role];
    if (byRole !== 0) return byRole;
    return (a.member.distance ?? Number.POSITIVE_INFINITY) - (b.member.distance ?? Number.POSITIVE_INFINITY);
  });
  return { present, missing };
}
