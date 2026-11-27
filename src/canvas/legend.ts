import { libraryCategories } from "../model/libraries.ts";
import { languageBar, partApproaches } from "../model/overview.ts";
import { APPROACH_COLOURS, languageColour, languageLabel, languageOfPath } from "../model/palette.ts";
import type { LoadedMap } from "../model/types.ts";
import { libraryAccent } from "./cards.ts";

export interface LegendLanguage {
  name: string;
  colour: string;
  /** Share of the code; absent when the languages come from file extensions. */
  percent?: number;
}

export interface LegendApproach {
  label: string;
  colour: string;
}

const APPROACH_LABELS = { framework: "Framework", library: "Library", tool: "Tool", platform: "Platform" } as const;
const APPROACH_ORDER = ["framework", "library", "tool", "platform"] as const;

function languagesFromFiles(map: LoadedMap): LegendLanguage[] {
  const found = new Set<string>();
  for (const node of map.nodes.values()) {
    const language = node.kind === "file" ? languageOfPath(node.path) : undefined;
    if (language !== undefined) found.add(language);
  }
  return [...found].sort().map((language) => ({ name: languageLabel(language), colour: languageColour(language) }));
}

/** Languages as in the Overview (from `notes`), else the ones found in the map's files by extension. */
export function legendLanguages(map: LoadedMap): LegendLanguage[] {
  const notes = map.manifest.notes;
  const slices = notes === undefined ? [] : languageBar(notes);
  if (slices.length > 0) return slices;
  return languagesFromFiles(map);
}

/** Library colours that occur in this map, built with the same rules as the library cards. */
export function legendApproaches(map: LoadedMap): LegendApproach[] {
  const notes = map.manifest.notes;
  const approaches = partApproaches(notes);
  const present = new Set<string>();
  for (const [category, nodes] of libraryCategories(map)) {
    present.add(libraryAccent(category, nodes.map((node) => node.name), approaches).kind);
  }
  if (notes?.parts.some((part) => part.platforms.length > 0) === true) present.add("platform");
  return APPROACH_ORDER.filter((kind) => present.has(kind)).map((kind) => ({
    label: APPROACH_LABELS[kind],
    colour: APPROACH_COLOURS[kind],
  }));
}
