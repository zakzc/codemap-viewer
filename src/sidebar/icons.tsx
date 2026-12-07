import type { ReactNode } from "react";
import type { ViewMode } from "../model/views.ts";

export type IconName =
  | "panel" | "open" | "recent" | "boxes" | "tree" | "nested" | "flow" | "arcs" | "treemap" | "layers" | "orgchart" | "search" | "overview"
  | "features" | "tools" | "library" | "palette" | "info" | "sun" | "moon" | "dots" | "description" | "public" | "issues" | "compass" | "sequence" | "arrow-left" | "arrow-right" | "chevron-right" | "chevron-down" | "folder" | "folder-open" | "around";

/** Hand-written 24×24 line icons (no icon dependency). Decorative: the control carries the name. */
const PATHS: Record<IconName, ReactNode> = {
  panel: <><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M9 4v16" /></>,
  open: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />,
  recent: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  boxes: <><rect x="3" y="4" width="8" height="7" rx="1.5" /><rect x="13" y="13" width="8" height="7" rx="1.5" /><path d="M11 7.5h2v9" /></>,
  tree: <><path d="M5 4v15M5 8h5M5 15h5" /><rect x="11" y="6" width="9" height="4" rx="1" /><rect x="11" y="13" width="9" height="4" rx="1" /></>,
  nested: <><rect x="3" y="3" width="18" height="18" rx="2" /><rect x="7" y="8" width="10" height="10" rx="1.5" /><rect x="10" y="12" width="4" height="4" rx="1" /></>,
  flow: <><rect x="9" y="3" width="6" height="4" rx="1" /><rect x="3" y="17" width="6" height="4" rx="1" /><rect x="15" y="17" width="6" height="4" rx="1" /><path d="M12 7v4M6 17v-3h12v3" /></>,
  arcs: <><path d="M3 18h18" /><path d="M5 18a7 7 0 0 1 14 0" /><path d="M8 18a4 4 0 0 1 8 0" /></>,
  treemap: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M13 4v16M13 11h8M8 4v0M3 12h10" /></>,
  layers: <><path d="M12 4l9 5-9 5-9-5z" /><path d="M3 14l9 5 9-5" /></>,
  orgchart: <><rect x="8" y="3" width="8" height="5" rx="1" /><rect x="2" y="16" width="6" height="5" rx="1" /><rect x="9" y="16" width="6" height="5" rx="1" /><rect x="16" y="16" width="6" height="5" rx="1" /><path d="M12 8v4M5 16v-4h14v4M12 12v4" /></>,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16l5 5" /></>,
  overview: <path d="M5 20V10M12 20V4M19 20v-8" />,
  features: <path d="M5 6h2M5 12h2M5 18h2M10 6h10M10 12h10M10 18h10" />,
  tools: <path d="M14.5 5.5a4 4 0 0 0-5 5L4 16l4 4 5.5-5.5a4 4 0 0 0 5-5l-2.5 2.5-2.5-.5-.5-2.5z" />,
  library: <><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z" /><path d="M5 17a3 3 0 0 1 3-3h11" /></>,
  palette: <><circle cx="12" cy="12" r="9" /><circle cx="8.5" cy="10" r="1" /><circle cx="12" cy="7.5" r="1" /><circle cx="15.5" cy="10" r="1" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.5" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4" /></>,
  sequence: <><path d="M6 3v18M18 3v18M6 8h12M18 15H6" /><path d="M15 5.5L18 8l-3 2.5M9 12.5L6 15l3 2.5" /></>,
  compass: <><circle cx="12" cy="12" r="9" /><path d="M15.5 8.5l-2 5-5 2 2-5z" /></>,
  issues: <><path d="M12 4l9 16H3z" /><path d="M12 10v4M12 17v.5" /></>,
  description: <path d="M4 7h16M4 12h10M4 17h13" />,
  public: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  dots: <>{[6, 12, 18].flatMap((x) => [6, 12, 18].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.3" />))}</>,
  "arrow-left": <path d="M19 12H5M11 6l-6 6 6 6" />,
  "arrow-right": <path d="M5 12h14M13 6l6 6-6 6" />,
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />,
  "chevron-right": <path d="M9 6l6 6-6 6" />,
  "chevron-down": <path d="M6 9l6 6 6-6" />,
  folder: <path className="folder-fill" d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />,
  around: <><circle cx="12" cy="12" r="3.5" /><circle cx="4" cy="6" r="2" /><circle cx="4" cy="18" r="2" /><circle cx="20" cy="6" r="2" /><circle cx="20" cy="18" r="2" /><path d="M5.7 7.2L9 10M5.7 16.8L9 14M15 10l3.3-2.8M15 14l3.3 2.8" /></>,
  "folder-open": <><path d="M3 17V7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v2" /><path className="folder-fill" d="M3 18l3-7h16l-3 7a1.5 1.5 0 0 1-1.4 1H4.4A1.4 1.4 0 0 1 3 18z" /></>,
};

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg className="sb-icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {PATHS[name]}
    </svg>
  );
}

/** The icon of each view; a new view must be given one (the record is exhaustive). */
export const VIEW_ICONS: Record<ViewMode, IconName> = {
  component: "boxes",
  tree: "tree",
  nested: "nested",
  render: "flow",
  deps: "arcs",
  treemap: "treemap",
  layers: "layers",
  chart: "orgchart",
  flow: "sequence",
  neighbourhood: "around",
};
