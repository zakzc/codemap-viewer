import { useCallback, useEffect, useState } from "react";
import { browserStorage } from "./useSidebarCollapsed.ts";
import { effectiveTheme, readTheme, writeTheme } from "./theme.ts";
import type { Theme, ThemeChoice } from "./theme.ts";

const DARK_QUERY = "(prefers-color-scheme: dark)";

function systemDark(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia(DARK_QUERY).matches;
}

function apply(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}

/** Sets the theme before the first paint (called from `main.tsx`), so there is no flash. */
export function initTheme(): void {
  apply(effectiveTheme(readTheme(browserStorage()), systemDark()));
}

/** The theme in use and a way to pick Light or Dark; follows the system until one is picked. */
export function useTheme(): { theme: Theme; choose: (theme: Theme) => void } {
  const [choice, setChoice] = useState<ThemeChoice>(() => readTheme(browserStorage()));
  const [dark, setDark] = useState(systemDark);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia(DARK_QUERY);
    const onChange = () => setDark(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  const theme = effectiveTheme(choice, dark);
  useEffect(() => apply(theme), [theme]);
  const choose = useCallback((next: Theme) => {
    setChoice(next);
    writeTheme(browserStorage(), next);
  }, []);
  return { theme, choose };
}
