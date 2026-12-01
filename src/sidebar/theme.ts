import type { SidebarStorage } from "./layout.ts";

export const THEME_KEY = "codemap-viewer.theme";

export const DOTS_KEY = "codemap-viewer.dots";
export const THEMES = ["dark", "light", "solarized", "sepia"] as const;
export type Theme = (typeof THEMES)[number];
/** `system` follows the OS (Light or Dark) until the user picks a theme. */
export type ThemeChoice = Theme | "system";

function isTheme(value: string | null): value is Theme {
  return THEMES.some((theme) => theme === value);
}

export function readTheme(storage: SidebarStorage): ThemeChoice {
  if (storage === null) return "system";
  try {
    const value = storage.getItem(THEME_KEY);
    return isTheme(value) ? value : "system";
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

export function readDots(storage: SidebarStorage): boolean {
  if (storage === null) return false;
  try {
    return storage.getItem(DOTS_KEY) === "on";
  } catch {
    return false;
  }
}

export function writeDots(storage: SidebarStorage, on: boolean): void {
  if (storage === null) return;
  try {
    storage.setItem(DOTS_KEY, on ? "on" : "off");
  } catch {
    // The choice is just not remembered.
  }
}
