import type { SidebarStorage } from "./layout.ts";

export const THEME_KEY = "codemap-viewer.theme";

/** `system` follows the OS until the user picks Light or Dark. */
export type ThemeChoice = "light" | "dark" | "system";
export type Theme = "light" | "dark";

export function readTheme(storage: SidebarStorage): ThemeChoice {
  if (storage === null) return "system";
  try {
    const value = storage.getItem(THEME_KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}

export function writeTheme(storage: SidebarStorage, choice: ThemeChoice): void {
  if (storage === null) return;
  try {
    storage.setItem(THEME_KEY, choice);
  } catch {
    // The choice is just not remembered.
  }
}

export function effectiveTheme(choice: ThemeChoice, systemDark: boolean): Theme {
  if (choice === "system") return systemDark ? "dark" : "light";
  return choice;
}
