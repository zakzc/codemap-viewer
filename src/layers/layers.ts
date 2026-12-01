import { childNodes } from "../canvas/cards.ts";
import type { VisibleLine } from "../model/resolve.ts";
import type { LoadedMap, NodeId, NodeKind } from "../model/types.ts";

export type LayerId = "ui" | "logic" | "server" | "libraries";

/** Top to bottom: the flow of a request goes down. */
export const LAYERS: readonly { id: LayerId; label: string }[] = [
  { id: "ui", label: "UI" },
  { id: "logic", label: "Logic" },
  { id: "server", label: "Server" },
  { id: "libraries", label: "Libraries" },
];

const ORDER: Record<LayerId, number> = { ui: 0, logic: 1, server: 2, libraries: 3 };

/** The layer a node kind belongs to; structure kinds (project, package, directory, file, asset) have none. Exhaustive over `NodeKind`. */
const BY_KIND: Record<NodeKind, LayerId | undefined> = {
  project: undefined, package: undefined, directory: undefined, file: undefined, asset: undefined,
  component: "ui", hook: "ui",
  function: "logic", class: "logic", type: "logic", store: "logic",
  route: "server", endpoint: "server", command: "server",
  external: "libraries",
};

export function layerOf(kind: NodeKind): LayerId | undefined {
  return BY_KIND[kind];
}

/** A file takes the layer most of its symbols have (a tie goes to the upper layer); a file with no layered symbol counts as logic; a library is a library. */
export function fileLayers(map: LoadedMap, ids: readonly NodeId[]): Map<NodeId, LayerId> {
  const result = new Map<NodeId, LayerId>();
  for (const id of ids) {
    const node = map.nodes.get(id);
    if (node === undefined) continue;
    const own = layerOf(node.kind);
    if (own !== undefined) {
      result.set(id, own);
      continue;
    }
    const tally = new Map<LayerId, number>();
    for (const child of childNodes(map, id)) {
      const layer = layerOf(child.kind);
      if (layer !== undefined) tally.set(layer, (tally.get(layer) ?? 0) + 1);
    }
    let best: LayerId = "logic";
    let most = 0;
    for (const layer of LAYERS) {
      const count = tally.get(layer.id) ?? 0;
      if (count > most) {
        best = layer.id;
        most = count;
      }
    }
    result.set(id, best);
  }
  return result;
}

export interface LayerGroup {
  key: string;
  name: string;
  ids: NodeId[];
}

export interface LayerBand {
  id: LayerId;
  label: string;
  groups: LayerGroup[];
}

function packageOf(map: LoadedMap, id: NodeId): { key: string; name: string } {
  const node = map.nodes.get(id);
  if (node?.kind === "external") return { key: "libraries", name: "Libraries" };
  for (const ancestor of map.indexes.ancestors.get(id) ?? []) {
    const found = map.nodes.get(ancestor);
    if (found?.kind === "package" || found?.kind === "project") return { key: found.id, name: found.name };
  }
  return { key: "", name: "" };
}

/** Non-empty bands in order, each with its items grouped by package (in the order the items come). */
export function layerGroups(map: LoadedMap, ids: readonly NodeId[], layers: ReadonlyMap<NodeId, LayerId>): LayerBand[] {
  const bands: LayerBand[] = [];
  for (const layer of LAYERS) {
    const groups = new Map<string, LayerGroup>();
    for (const id of ids) {
      if (layers.get(id) !== layer.id) continue;
      const pkg = packageOf(map, id);
      const group = groups.get(pkg.key) ?? { key: pkg.key, name: pkg.name, ids: [] };
      group.ids.push(id);
      groups.set(pkg.key, group);
    }
    if (groups.size > 0) bands.push({ id: layer.id, label: layer.label, groups: [...groups.values()] });
  }
  return bands;
}

export interface LayerEdge {
  from: LayerId;
  to: LayerId;
  count: number;
  /** From a lower layer to a higher one (a library or the server using the UI). */
  against: boolean;
}

/** Lines between layers added up; lines inside one layer and lines to items without a layer are left out. */
export function layerEdges(lines: readonly Pick<VisibleLine, "from" | "to" | "count">[], layers: ReadonlyMap<NodeId, LayerId>): LayerEdge[] {
  const sums = new Map<string, LayerEdge>();
  for (const line of lines) {
    const from = layers.get(line.from);
    const to = layers.get(line.to);
    if (from === undefined || to === undefined || from === to) continue;
    const key = `${from}>${to}`;
    const edge = sums.get(key) ?? { from, to, count: 0, against: ORDER[from] > ORDER[to] };
    edge.count += line.count;
    sums.set(key, edge);
  }
  return [...sums.values()];
}

export const CHIP_W = 150;
export const CHIP_H = 22;
const PAD = 12;
const BAND_HEADER = 26;
const GROUP_TITLE = 16;
const GAP = 8;
const BAND_GAP = 14;

export interface PlacedChip { id: NodeId; layer: LayerId; x: number; y: number; w: number; h: number }
export interface PlacedBand { id: LayerId; label: string; y: number; h: number }
export interface PlacedTitle { key: string; layer: LayerId; name: string; x: number; y: number }
export interface LayersLayout { bands: PlacedBand[]; chips: PlacedChip[]; titles: PlacedTitle[]; height: number }

/** Bands stacked top to bottom; in each, a title per package and its chips flowing left to right and wrapping at `width`. */
export function layoutLayers(bands: readonly LayerBand[], width: number): LayersLayout {
  const out: LayersLayout = { bands: [], chips: [], titles: [], height: 0 };
  let y = 0;
  for (const band of bands) {
    const top = y;
    let cursor = top + BAND_HEADER;
    for (const group of band.groups) {
      if (group.name !== "") out.titles.push({ key: group.key, layer: band.id, name: group.name, x: PAD, y: cursor + GROUP_TITLE / 2 });
      cursor += group.name === "" ? 0 : GROUP_TITLE;
      let x = PAD;
      for (const id of group.ids) {
        if (x > PAD && x + CHIP_W > width - PAD) {
          x = PAD;
          cursor += CHIP_H + GAP;
        }
        out.chips.push({ id, layer: band.id, x, y: cursor, w: CHIP_W, h: CHIP_H });
        x += CHIP_W + GAP;
      }
      cursor += CHIP_H + GAP;
    }
    const h = cursor - top + PAD - GAP;
    out.bands.push({ id: band.id, label: band.label, y: top, h });
    y = top + h + BAND_GAP;
  }
  out.height = Math.max(0, y - BAND_GAP);
  return out;
}
