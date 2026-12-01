import { useCallback, useState } from "react";
import { readCollapsed, writeCollapsed } from "./layout.ts";
import type { SidebarStorage } from "./layout.ts";

/** `localStorage`, or null when the webview denies even looking at it. */
export function browserStorage(): SidebarStorage {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** The collapsed state of the sidebar, remembered between launches. */
export function useSidebarCollapsed(): [boolean, (collapsed: boolean) => void] {
  const [collapsed, setCollapsed] = useState(() => readCollapsed(browserStorage()));
  const update = useCallback((next: boolean) => {
    setCollapsed(next);
    writeCollapsed(browserStorage(), next);
  }, []);
  return [collapsed, update];
}
