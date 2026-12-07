import { libraryCategories } from "../model/libraries.ts";
import type { LoadedMap } from "../model/types.ts";

export const COLLAPSED_KEY = "codemap-viewer.sidebar-collapsed";

/** The part of `Storage` the sidebar needs; `null` when the webview gives none. */
export type SidebarStorage = Pick<Storage, "getItem" | "setItem"> | null;

/** The saved state: expanded unless "1" is stored. A missing, invalid or throwing storage means expanded. */
export function readCollapsed(storage: SidebarStorage): boolean {
  if (storage === null) return false;
  try {
    return storage.getItem(COLLAPSED_KEY) === "1";
  } catch {
    return false;
  }
}

/** Saves the state; a storage that is missing, full or denied is ignored (the bar still works for this session). */
export function writeCollapsed(storage: SidebarStorage, collapsed: boolean): void {
  if (storage === null) return;
  try {
    storage.setItem(COLLAPSED_KEY, collapsed ? "1" : "0");
  } catch {
    // Nothing to do: the choice is just not remembered.
  }
}

export interface ControlState {
  enabled: boolean;
  /** Why the control is disabled; null when enabled. */
  hint: string | null;
}

export interface ControlStates {
  overview: ControlState;
  features: ControlState;
  tools: ControlState;
  libraries: ControlState;
}

const ENABLED: ControlState = { enabled: true, hint: null };

function needs(ok: boolean, hint: string): ControlState {
  return ok ? ENABLED : { enabled: false, hint };
}

/** Why a map without `notes` has no overview. */
function overviewHint(map: LoadedMap): string {
  if (map.manifest.detail !== undefined) return "Schema 5 maps have no overview";
  return "This map has no overview (regenerate it with a newer generator)";
}

/** Which map-dependent controls can be used, and the hint to show when one cannot. */
export function controlStates(map: LoadedMap | null): ControlStates {
  if (map === null) {
    const off: ControlState = { enabled: false, hint: "Open a codemap first" };
    return { overview: off, features: off, tools: off, libraries: off };
  }
  const hasLibraries = libraryCategories(map).size > 0;
  return {
    overview: needs(map.manifest.notes !== undefined, overviewHint(map)),
    features: needs(map.manifest.features.length > 0, "This map has no features"),
    tools: needs(hasLibraries, "This map has no libraries"),
    libraries: needs(hasLibraries, "This map has no libraries"),
  };
}
