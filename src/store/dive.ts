import type { NodeId } from "../model/types.ts";
import type { V5Detail } from "../model/v5Types.ts";
import type { ViewMode } from "../model/views.ts";

export interface DiveState {
  /** Components dived through; never empty, the last one is shown. */
  trail: NodeId[];
  /** The row whose links are lit. */
  pinned: NodeId | null;
}

/**
 * The dive into a component, from the map or from the dive `from`. A component already in the
 * trail is gone back to. If `id` is not a component of the map, the result is `from`.
 */
export function enterDive(detail: V5Detail | undefined, id: NodeId, from: DiveState | null = null): DiveState | null {
  if (detail?.nodes.get(id)?.kind !== "component") return from;
  const trail = from?.trail ?? [];
  const seenAt = trail.indexOf(id);
  return { trail: seenAt >= 0 ? trail.slice(0, seenAt + 1) : [...trail, id], pinned: null };
}

/** Pins a row, or unpins it when it is already pinned; null clears. */
export function pinInDive(dive: DiveState, id: NodeId | null): DiveState {
  return { ...dive, pinned: dive.pinned === id ? null : id };
}

/** One level up; null leaves the dive. */
export function backDive(dive: DiveState): DiveState | null {
  const trail = dive.trail.slice(0, -1);
  return trail.length > 0 ? { trail, pinned: null } : null;
}

export function escapeDive(dive: DiveState): DiveState | null {
  return dive.pinned !== null ? { ...dive, pinned: null } : backDive(dive);
}

/** The parts of the store that, when they change, point the user at the map. */
export interface DiveContext {
  map: unknown;
  view: ViewMode;
  reveal: unknown;
  selection: unknown;
  lens: unknown;
  commit: string | null;
  issuesOpen: boolean;
}

/** The dive cannot show what these point at, so it closes. Clearing a lens, commit or panel does not. */
export function keepDive(dive: DiveState | null, before: DiveContext, after: DiveContext): DiveState | null {
  const replaced = after.map !== before.map || after.view !== before.view || after.selection !== before.selection;
  const picked = (["reveal", "lens", "commit"] as const).some((key) => after[key] !== null && after[key] !== before[key]);
  const issuesOpened = after.issuesOpen && !before.issuesOpen;
  return replaced || picked || issuesOpened ? null : dive;
}
