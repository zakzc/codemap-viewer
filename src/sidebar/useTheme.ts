import { useCallback, useEffect, useState } from "react";
import { browserStorage } from "./useSidebarCollapsed.ts";
import { effectiveTheme, readDots, readTheme, writeDots, writeTheme } from "./theme.ts";
import type { Theme, ThemeChoice } from "./theme.ts";

const DARK_QUERY = "(prefers-color-scheme: dark)";

function systemDark(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia(DARK_QUERY).matches;
}

function apply(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}

function applyDots(on: boolean): void {
  document.documentElement.dataset.dots = on ? "on" : "off";
}

/** Sets the theme before the first paint (called from `main.tsx`), so there is no flash. */
export function initTheme(): void {
  apply(effectiveTheme(readTheme(browserStorage()), systemDark()));
  applyDots(readDots(browserStorage()));
}

/** The theme in use, the dotted-background flag, and ways to change them; the theme follows the system until one is picked. */
export function useTheme(): { theme: Theme; choose: (theme: Theme) => void; dots: boolean; toggleDots: () => void } {
  const [choice, setChoice] = useState<ThemeChoice>(() => readTheme(browserStorage()));
  const [dark, setDark] = useState(systemDark);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia(DARK_QUERY);
    const onChange = () => setDark(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  const [dots, setDots] = useState(() => readDots(browserStorage()));
  useEffect(() => applyDots(dots), [dots]);
  const toggleDots = useCallback(() => {
    setDots((on) => {
      writeDots(browserStorage(), !on);
      return !on;
    });
  }, []);
  const theme = effectiveTheme(choice, dark);
  useEffect(() => apply(theme), [theme]);
  const choose = useCallback((next: Theme) => {
    setChoice(next);
    writeTheme(browserStorage(), next);
  }, []);
  return { theme, choose, dots, toggleDots };
}
