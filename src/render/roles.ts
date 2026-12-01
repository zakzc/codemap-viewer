import type { RenderRole } from "./renderGraph.ts";

/** One colour per role, readable (about 3:1 or better) on the card background in the light and the dark theme. */
export const ROLE_COLOURS: Record<RenderRole, string> = {
  entry: "#d97706",
  provider: "#3b6fe0",
  component: "#3a9d5d",
  hook: "#1f9aa3",
  store: "#c0509a",
  function: "#6b7a8d",
  library: "#9b59d0",
};

export const ROLE_LABELS: Record<RenderRole, string> = {
  entry: "Entry",
  provider: "Provider (by name)",
  component: "Component",
  hook: "Hook",
  store: "Store",
  function: "Function",
  library: "Library",
};

export const ROLE_ORDER: readonly RenderRole[] = ["entry", "provider", "component", "hook", "store", "function", "library"];
