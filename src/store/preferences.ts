import type { SidebarStorage } from "../sidebar/layout.ts";

export const DESCRIPTIONS_KEY = "codemap-viewer.descriptions";
export const PUBLIC_ONLY_KEY = "codemap-viewer.public-only";

/** A remembered on/off choice; `fallback` until one is stored, and when storage is missing or throws. */
export function readFlag(storage: SidebarStorage, key: string, fallback: boolean): boolean {
  if (storage === null) return fallback;
  try {
    const value = storage.getItem(key);
    if (value === "on") return true;
    return value === "off" ? false : fallback;
  } catch {
    return fallback;
  }
}

export function writeFlag(storage: SidebarStorage, key: string, on: boolean): void {
  if (storage === null) return;
  try {
    storage.setItem(key, on ? "on" : "off");
  } catch {
    // The choice is just not remembered.
  }
}
