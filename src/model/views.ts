/** The ways to lay out the same codemap. A view appears in `VIEWS` once it is built. */
export type ViewMode = "component" | "tree";

export interface ViewInfo {
  id: ViewMode;
  label: string;
}

export const VIEWS: readonly ViewInfo[] = [
  { id: "component", label: "Component view" },
  { id: "tree", label: "File tree" },
];

export const DEFAULT_VIEW: ViewMode = "component";
