/** The ways to lay out the same codemap. A view appears in `VIEWS` once it is built. */
export type ViewMode = "component" | "tree" | "nested" | "render";

export interface ViewInfo {
  id: ViewMode;
  label: string;
}

export const VIEWS: readonly ViewInfo[] = [
  { id: "component", label: "Component" },
  { id: "tree", label: "File tree" },
  { id: "nested", label: "Nested" },
  { id: "render", label: "Render tree" },
];

export const DEFAULT_VIEW: ViewMode = "component";
