import { OTHER_COLOUR, OTHER_LANGUAGE, languageColour, languageLabel } from "./palette.ts";
import type { Approach } from "./palette.ts";
import type { Notes } from "./types.ts";

/** Shares under this many percent are merged into "Other". */
export const OTHER_BELOW = 0.5;

export interface LanguageSlice {
  name: string;
  percent: number;
  colour: string;
}

/** Languages as shares of the total `loc`, largest first, small ones merged into a last "Other". */
export function languageBar(notes: Notes): LanguageSlice[] {
  const total = notes.languages.reduce((sum, language) => sum + Math.max(0, language.loc), 0);
  if (!(total > 0)) return [];
  const slices: LanguageSlice[] = [];
  let other = 0;
  for (const language of [...notes.languages].sort((a, b) => b.loc - a.loc)) {
    const percent = (Math.max(0, language.loc) / total) * 100;
    if (percent <= 0) continue;
    if (percent < OTHER_BELOW) other += percent;
    else slices.push({ name: languageLabel(language.name), percent, colour: languageColour(language.name) });
  }
  if (other > 0) slices.push({ name: OTHER_LANGUAGE, percent: other, colour: OTHER_COLOUR });
  return slices;
}

export function formatPercent(percent: number): string {
  if (percent < 0.1) return "<0.1%";
  return `${percent.toFixed(1)}%`;
}

/** Library name (lower case) → whether some part lists it as a framework or as a library. Frameworks win. */
export function partApproaches(notes: Notes | undefined): Map<string, Extract<Approach, "framework" | "library">> {
  const found = new Map<string, Extract<Approach, "framework" | "library">>();
  for (const part of notes?.parts ?? []) {
    for (const name of part.libraries) if (!found.has(name.toLowerCase())) found.set(name.toLowerCase(), "library");
    for (const name of part.frameworks) found.set(name.toLowerCase(), "framework");
  }
  return found;
}
