import type { DiveType } from "../dive/diveTypes.ts";
import { describe } from "../model/describe.ts";
import { needsShard } from "../model/sharding.ts";
import { libraryCategories } from "../model/libraries.ts";
import { partApproaches } from "../model/overview.ts";
import { APPROACH_COLOURS, languageColour, languageOfPath } from "../model/palette.ts";
import type { CodeNode, LoadedMap, NodeId, NodeKind } from "../model/types.ts";
import type { V5NodeKind } from "../model/v5Types.ts";

export interface RowModel {
  /** The node id. Also the id of the card this row opens. */
  id: NodeId;
  /** A schema 5 kind for the rows of a dive that the map's views do not show. */
  kind: NodeKind | V5NodeKind;
  name: string;
  badges: string[];
  hasNote: boolean;
  /** First sentence of the note or doc (a tooltip). */
  description?: string;
  loc?: number;
  /** Short text shown at the right of the row instead of `loc` (a library's version). */
  detail?: string;
  canExpand: boolean;
  expanded: boolean;
  /** The row has an eye button that shows what is inside it. */
  canDive?: boolean;
  /** Set on the rows of a dive: gives the row its colour. */
  diveType?: DiveType;
  /** 0 = plain row; n = the row is rendered/imported by a row above it (n levels deep). */
  depth: number;
}

export interface CardModel {
  /** A node id, or `tools:<category>` for a Tools card. */
  id: string;
  title: string;
  kind: NodeKind | "tools";
  rows: RowModel[];
  /** Symbols not emitted for this file: drawn as a muted "+N internal" row. */
  hiddenSymbols: number;
  /** The card holding this card's row; null for roots and Tools cards. */
  parentCardId: string | null;
  hasNote: boolean;
  description?: string;
  /** Colour coding: language for code cards, framework/library/tool for library cards. */
  accent?: { kind: "language" | "framework" | "library" | "tool"; colour: string; /** Everything in the card is one language: its border takes the colour. */ solo?: boolean };
}

export const TOOLS_CARD_PREFIX = "tools:";

export function hasText(value: string | undefined): boolean {
  return value !== undefined && value !== "";
}

/** The nodes below `id` (not libraries), minus those `hide` says to leave out. */
export function childNodes(map: LoadedMap, id: NodeId, hide?: (node: CodeNode) => boolean): CodeNode[] {
  const children: CodeNode[] = [];
  for (const childId of map.indexes.childrenByParent.get(id) ?? []) {
    const child = map.nodes.get(childId);
    if (child && child.kind !== "external" && hide?.(child) !== true) children.push(child);
  }
  return children;
}

const COMPOSITION_KINDS: ReadonlySet<string> = new Set(["renders", "imports"]);
export const MAX_ROW_DEPTH = 3;

/**
 * Orders sibling rows so that a row rendered/imported by another row follows it, indented.
 * An edge ending inside a sibling (a file in a sibling folder) counts for that sibling.
 * Each row has one parent (the sibling using most siblings); cycles and self-use are ignored.
 */
export function composeRows(children: readonly CodeNode[], map: LoadedMap): { node: CodeNode; depth: number }[] {
  const siblings = new Set(children.map((child) => child.id));
  const users = new Map<NodeId, Set<NodeId>>();
  for (const child of children) {
    for (const edge of map.indexes.outgoing.get(child.id) ?? []) {
      if (!COMPOSITION_KINDS.has(edge.kind)) continue;
      const target = [edge.to, ...(map.indexes.ancestors.get(edge.to) ?? [])].find((id) => siblings.has(id));
      if (target === undefined || target === child.id) continue;
      users.set(target, (users.get(target) ?? new Set()).add(child.id));
    }
  }
  const reach = new Map<NodeId, number>();
  for (const [, set] of users) for (const user of set) reach.set(user, (reach.get(user) ?? 0) + 1);

  const parentOf = new Map<NodeId, NodeId>();
  const rootsOf = (id: NodeId): boolean => {
    for (let at: NodeId | undefined = parentOf.get(id); at !== undefined; at = parentOf.get(at)) {
      if (at === id) return false;
    }
    return true;
  };
  for (const child of children) {
    const best = [...(users.get(child.id) ?? [])].sort((a, b) => (reach.get(b) ?? 0) - (reach.get(a) ?? 0))[0];
    if (best === undefined) continue;
    parentOf.set(child.id, best);
    if (!rootsOf(child.id)) parentOf.delete(child.id);
  }

  const ordered: { node: CodeNode; depth: number }[] = [];
  const placed = new Set<NodeId>();
  const place = (node: CodeNode, depth: number): void => {
    if (placed.has(node.id)) return;
    placed.add(node.id);
    ordered.push({ node, depth: Math.min(depth, MAX_ROW_DEPTH) });
    for (const child of children) if (parentOf.get(child.id) === node.id) place(child, depth + 1);
  };
  for (const child of children) if (!parentOf.has(child.id)) place(child, 0);
  for (const child of children) place(child, 0);
  return ordered;
}

export function badgesFor(node: CodeNode, entrypoints: ReadonlySet<NodeId>): string[] {
  const badges: string[] = [];
  const tags = node.tags ?? [];
  if (tags.includes("entry") || entrypoints.has(node.id)) badges.push("entry");
  if (tags.includes("hub")) badges.push("hub");
  if (node.meta?.lazy === true) badges.push("lazy");
  if (node.exported === true) badges.push("exported");
  return badges;
}

function rowFor(
  node: CodeNode,
  map: LoadedMap,
  openCards: ReadonlySet<NodeId>,
  entrypoints: ReadonlySet<NodeId>,
  depth: number,
  hide?: (node: CodeNode) => boolean,
): RowModel {
  const canExpand = childNodes(map, node.id, hide).length > 0 || needsShard(map, node) !== undefined;
  return {
    id: node.id,
    kind: node.kind,
    name: node.name,
    badges: badgesFor(node, entrypoints),
    hasNote: hasText(node.note),
    description: describe(node),
    loc: node.metrics?.loc,
    canExpand,
    expanded: canExpand && openCards.has(node.id),
    // Only schema 5 maps record what is inside a component.
    canDive: map.manifest.detail?.nodes.get(node.id)?.kind === "component",
    depth,
  };
}

export function libraryVersion(node: CodeNode): string | undefined {
  const version = node.meta?.version;
  return typeof version === "string" && version !== "" ? version : undefined;
}

const TOOL_CATEGORIES: ReadonlySet<string> = new Set(["build", "testing"]);

type Accent = NonNullable<CardModel["accent"]>;

/** Library card: tool for build/testing categories, framework if any row is one, else library. */
export function libraryAccent(category: string, names: readonly string[], approaches: ReadonlyMap<string, string>): Accent {
  if (TOOL_CATEGORIES.has(category)) return { kind: "tool", colour: APPROACH_COLOURS.tool };
  if (names.some((name) => approaches.get(name.toLowerCase()) === "framework")) {
    return { kind: "framework", colour: APPROACH_COLOURS.framework };
  }
  return { kind: "library", colour: APPROACH_COLOURS.library };
}

const languageSetsCache = new WeakMap<LoadedMap, Map<NodeId, ReadonlySet<string>>>();

/** The generator writes no per-node language: a file's language comes from its extension. */
function languageOfNode(node: CodeNode | undefined): string | undefined {
  return node?.kind === "file" ? languageOfPath(node.path) : undefined;
}

/** Distinct languages (lower case) of a node and everything below it. */
function languageSets(map: LoadedMap): Map<NodeId, ReadonlySet<string>> {
  const cached = languageSetsCache.get(map);
  if (cached !== undefined) return cached;
  const sets = new Map<NodeId, ReadonlySet<string>>();
  const inProgress = new Set<NodeId>();
  function collect(id: NodeId): ReadonlySet<string> {
    const known = sets.get(id);
    if (known !== undefined) return known;
    if (inProgress.has(id)) return new Set();
    inProgress.add(id);
    const found = new Set<string>();
    const own = languageOfNode(map.nodes.get(id));
    if (own !== undefined) found.add(own);
    for (const childId of map.indexes.childrenByParent.get(id) ?? []) {
      for (const language of collect(childId)) found.add(language);
    }
    inProgress.delete(id);
    sets.set(id, found);
    return found;
  }
  for (const id of map.nodes.keys()) collect(id);
  languageSetsCache.set(map, sets);
  return sets;
}

/**
 * Language of a code card: the only language below it, else its own file's, else the primary
 * language of the part that contains it. `solo` when everything in the card is that one language.
 */
function codeAccent(node: CodeNode, map: LoadedMap, languageByRoot: ReadonlyMap<NodeId, string>): Accent | undefined {
  const below = languageSets(map).get(node.id) ?? new Set<string>();
  const only = below.size === 1 ? [...below][0] : undefined;
  let language = only ?? languageOfNode(node);
  if (language === undefined) {
    for (const id of [node.id, ...(map.indexes.ancestors.get(node.id) ?? [])]) {
      language = languageByRoot.get(id);
      if (language !== undefined) break;
    }
  }
  if (language === undefined) return undefined;
  return { kind: "language", colour: languageColour(language), solo: only !== undefined };
}

function primaryLanguages(map: LoadedMap): Map<NodeId, string> {
  const found = new Map<NodeId, string>();
  for (const part of map.manifest.notes?.parts ?? []) {
    const language = part.languages[0];
    if (language === undefined) continue;
    for (const root of part.packages) found.set(root, language);
  }
  return found;
}

function toolsCards(map: LoadedMap): CardModel[] {
  const approaches = partApproaches(map.manifest.notes);
  const byCategory = libraryCategories(map);
  return [...byCategory.keys()].sort().map((category) => ({
    id: `${TOOLS_CARD_PREFIX}${category}`,
    title: category,
    kind: "tools",
    rows: (byCategory.get(category) ?? []).map((node) => ({
      id: node.id,
      kind: node.kind,
      name: node.name,
      badges: [],
      hasNote: hasText(node.note),
      loc: undefined,
      detail: libraryVersion(node),
      canExpand: false,
      expanded: false,
      depth: 0,
    })),
    hiddenSymbols: 0,
    parentCardId: null,
    hasNote: false,
    accent: libraryAccent(category, (byCategory.get(category) ?? []).map((node) => node.name), approaches),
  }));
}

/**
 * One card per open node, parents before children (row order), then one Tools card
 * per category for `external` nodes.
 */
export function buildCards(map: LoadedMap, openCards: ReadonlySet<NodeId>, hide?: (node: CodeNode) => boolean): CardModel[] {
  const entrypoints = new Set(map.manifest.project?.entrypoints ?? []);
  const languageByRoot = primaryLanguages(map);
  const cards: CardModel[] = [];
  const visited = new Set<NodeId>();

  function visit(id: NodeId, parentCardId: string | null): void {
    const node = map.nodes.get(id);
    if (!node || visited.has(id)) return;
    visited.add(id);
    const children = childNodes(map, id, hide);
    cards.push({
      id,
      title: node.name,
      kind: node.kind,
      rows: composeRows(children, map).map(({ node: child, depth }) => rowFor(child, map, openCards, entrypoints, depth, hide)),
      hiddenSymbols: node.metrics?.hiddenSymbols ?? 0,
      parentCardId,
      hasNote: hasText(node.note),
      description: describe(node),
      accent: codeAccent(node, map, languageByRoot),
    });
    for (const child of children) {
      if (openCards.has(child.id)) visit(child.id, id);
    }
  }

  for (const id of openCards) {
    const parent = map.nodes.get(id)?.parent ?? null;
    if (parent === null || !openCards.has(parent)) visit(id, null);
  }
  return [...cards, ...toolsCards(map)];
}
