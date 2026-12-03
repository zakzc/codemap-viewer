/** The ways to lay out the same codemap. A view appears in `VIEWS` once it is built. */
export type ViewMode = "component" | "tree" | "nested" | "render" | "deps" | "treemap" | "layers" | "chart" | "flow" | "neighbourhood";

export interface ViewInfo {
  id: ViewMode;
  label: string;
}

export const VIEWS: readonly ViewInfo[] = [
  { id: "component", label: "Component" },
  { id: "tree", label: "File tree" },
  { id: "chart", label: "Tree diagram" },
  { id: "nested", label: "Nested" },
  { id: "render", label: "Render tree" },
  { id: "deps", label: "Dependencies" },
  { id: "treemap", label: "Treemap" },
  { id: "layers", label: "Layers" },
  { id: "flow", label: "Flow" },
  { id: "neighbourhood", label: "Neighbourhood" },
];

export const DEFAULT_VIEW: ViewMode = "component";
