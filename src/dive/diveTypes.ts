import type { CardModel, RowModel } from "../canvas/cards.ts";
import { ROLE_COLOURS } from "../render/roles.ts";

/** What a row of the dive is, for its colour; in legend order. */
export const DIVE_TYPES = ["component", "hook", "function", "style", "value", "store", "library", "other"] as const;
export type DiveType = (typeof DIVE_TYPES)[number];

export const DIVE_TYPE_LABELS: Record<DiveType, string> = {
  component: "Component",
  hook: "React hook",
  function: "Function",
  style: "Style",
  value: "Value",
  store: "Store",
  library: "Library",
  other: "Other",
};

/** At least 3:1 on cards in every theme. The Render tree's colours are used where they reach that. */
export const DIVE_TYPE_COLOURS: Record<DiveType, string> = {
  component: ROLE_COLOURS.component,
  hook: ROLE_COLOURS.hook,
  store: ROLE_COLOURS.store,
  function: "#718093",
  library: "#a061d4",
  style: "#d44d70",
  value: "#b7791f",
  other: "#7d7d7d",
};

const BY_KIND: Partial<Record<RowModel["kind"], DiveType>> = {
  component: "component",
  hook: "hook", state: "hook", effect: "hook",
  function: "function", selector: "function", action: "function", reducer: "function",
  styleRule: "style", styleToken: "style",
  parameter: "value", variable: "value",
  store: "store", slice: "store", context: "store",
};

/** `use`, `useState`, …: the map does not mark which library symbols are hooks. */
const HOOK_NAME = /^use($|[A-Z0-9])/;

export function diveTypeOf(kind: RowModel["kind"], name: string): DiveType {
  if (kind === "external") return HOOK_NAME.test(name) ? "hook" : "library";
  return BY_KIND[kind] ?? "other";
}

/** The types present on the cards, in legend order. */
export function diveTypesIn(cards: readonly CardModel[]): DiveType[] {
  const present = new Set(cards.flatMap((card) => card.rows.map((row) => row.diveType)));
  return DIVE_TYPES.filter((type) => present.has(type));
}
