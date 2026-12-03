import { linkEdges } from "../model/sharding.ts";
import type { CodeEdge, EdgeKind, LoadedMap, NodeId } from "../model/types.ts";

/** A step is "this calls that": relationships that happen when the code runs. */
const FLOW_KINDS: ReadonlySet<EdgeKind> = new Set<EdgeKind>(["calls", "renders", "requests", "routes", "spawns", "reads", "writes"]);
export const MAX_DEPTH = 6;
export const MAX_STEPS = 60;
/** Steps beyond the drawing are counted up to here; a dense graph has too many paths to count them all. */
const COUNT_LIMIT = 1000;

export interface FlowStep {
  n: number;
  from: NodeId;
  to: NodeId;
  kind: EdgeKind;
  /** The target is already on the way here: drawn, not followed. */
  back: boolean;
}

export interface FlowResult {
  steps: FlowStep[];
  /** Steps found but not drawn. */
  hidden: number;
  /** There are more than `hidden`; the walk did not go on to count them. */
  orMore: boolean;
}

/** The diagram's root: the first item pinned, until another is made root or nothing is pinned. */
export function keepFlowRoot(root: NodeId | null, pinned: NodeId | null): NodeId | null {
  return pinned === null ? null : (root ?? pinned);
}

export function noCallsNote(map: LoadedMap): string | undefined {
  return linkEdges(map).some((edge) => FLOW_KINDS.has(edge.kind)) ? undefined : "This map records no calls, so there is no flow to draw.";
}

function bySource(map: LoadedMap): (a: CodeEdge, b: CodeEdge) => number {
  const name = (id: NodeId) => map.nodes.get(id)?.name ?? id;
  const byName = (a: CodeEdge, b: CodeEdge) => name(a.to).localeCompare(name(b.to)) || a.to.localeCompare(b.to) || a.from.localeCompare(b.from) || a.kind.localeCompare(b.kind);
  return (a, b) => {
    if (a.at !== undefined && b.at !== undefined) return a.at.path.localeCompare(b.at.path) || a.at.line - b.at.line || byName(a, b);
    if (a.at !== undefined) return -1;
    if (b.at !== undefined) return 1;
    return byName(a, b);
  };
}

/** For an item: what it and everything inside it calls outside of itself, in source order. */
function callsReader(map: LoadedMap, includeLibraries: boolean): (id: NodeId) => readonly CodeEdge[] {
  const outgoing = new Map<NodeId, CodeEdge[]>();
  for (const edge of linkEdges(map)) {
    if (!FLOW_KINDS.has(edge.kind)) continue;
    const target = map.nodes.get(edge.to);
    if (target === undefined || (!includeLibraries && target.kind === "external")) continue;
    const list = outgoing.get(edge.from);
    if (list === undefined) outgoing.set(edge.from, [edge]);
    else list.push(edge);
  }
  const order = bySource(map);
  const known = new Map<NodeId, CodeEdge[]>();
  return (id) => {
    const cached = known.get(id);
    if (cached !== undefined) return cached;
    const inside = new Set<NodeId>([id]);
    for (const current of inside) for (const child of map.indexes.childrenByParent.get(current) ?? []) inside.add(child);
    const calls: CodeEdge[] = [];
    for (const current of inside) for (const edge of outgoing.get(current) ?? []) if (!inside.has(edge.to)) calls.push(edge);
    calls.sort(order);
    known.set(id, calls);
    return calls;
  };
}

/** The calls leaving `root`, each followed to its own calls before the next one (depth first, without recursion). */
export function flowSteps(map: LoadedMap, root: NodeId, includeLibraries: boolean): FlowResult {
  const result: FlowResult = { steps: [], hidden: 0, orMore: false };
  if (!map.nodes.has(root)) return result;
  const callsOf = callsReader(map, includeLibraries);
  const stack = [{ id: root, calls: callsOf(root), next: 0 }];
  const path = new Set<NodeId>([root]);
  for (let frame = stack[stack.length - 1]; frame !== undefined; frame = stack[stack.length - 1]) {
    const edge = frame.calls[frame.next];
    if (edge === undefined) {
      stack.pop();
      path.delete(frame.id);
      continue;
    }
    if (result.steps.length === MAX_STEPS && result.hidden >= COUNT_LIMIT) {
      result.orMore = true;
      break;
    }
    frame.next += 1;
    const back = path.has(edge.to);
    if (result.steps.length < MAX_STEPS) result.steps.push({ n: result.steps.length + 1, from: edge.from, to: edge.to, kind: edge.kind, back });
    else result.hidden += 1;
    if (back) continue;
    const calls = callsOf(edge.to);
    if (calls.length === 0) continue;
    if (stack.length < MAX_DEPTH) {
      stack.push({ id: edge.to, calls, next: 0 });
      path.add(edge.to);
      continue;
    }
    result.hidden += calls.length;
    if (calls.some((call) => call.to !== edge.to && !path.has(call.to) && callsOf(call.to).length > 0)) result.orMore = true;
  }
  return result;
}

export const MAX_LANES = 8;
export const LANE_W = 180;
export const HEADER_H = 44;
export const ROW_H = 36;
const PAD = 20;
const MORE = "more";

export interface FlowLane {
  key: string;
  /** Null for the lane standing for the files that did not fit. */
  id: NodeId | null;
  name: string;
  x: number;
}

export interface FlowRow {
  step: FlowStep;
  label: string;
  x1: number;
  x2: number;
  y: number;
}

export interface FlowLayout {
  lanes: FlowLane[];
  rows: FlowRow[];
  width: number;
  height: number;
}

/** The file an item is in; a library or a folder has a lifeline of its own. */
function laneOf(map: LoadedMap, id: NodeId): NodeId {
  return [id, ...(map.indexes.ancestors.get(id) ?? [])].find((candidate) => map.nodes.get(candidate)?.kind === "file") ?? id;
}

/** One lifeline per file in order of appearance (the root's first), one arrow per step below the one before. */
export function layoutFlow(map: LoadedMap, root: NodeId, steps: readonly FlowStep[]): FlowLayout {
  const name = (id: NodeId) => map.nodes.get(id)?.name ?? id;
  const files = [...new Set([laneOf(map, root), ...steps.flatMap((step) => [laneOf(map, step.from), laneOf(map, step.to)])])];
  const shown = files.length > MAX_LANES ? files.slice(0, MAX_LANES - 1) : files;
  const place = (index: number) => PAD + index * LANE_W + LANE_W / 2;
  const lanes: FlowLane[] = shown.map((id, index) => ({ key: id, id, name: name(id), x: place(index) }));
  if (shown.length < files.length) lanes.push({ key: MORE, id: null, name: `+${files.length - shown.length} more files`, x: place(shown.length) });
  const xs = new Map(lanes.map((lane) => [lane.key, lane.x]));
  const xOf = (id: NodeId) => xs.get(laneOf(map, id)) ?? xs.get(MORE) ?? place(0);
  const rows = steps.map((step, index): FlowRow => ({
    step,
    label: step.back ? `${step.n}. ↺ back to ${name(step.to)}` : `${step.n}. ${step.kind} ${name(step.to)}`,
    x1: xOf(step.from),
    x2: xOf(step.to),
    y: HEADER_H + (index + 1) * ROW_H,
  }));
  return { lanes, rows, width: PAD * 2 + lanes.length * LANE_W, height: HEADER_H + (rows.length + 1) * ROW_H + PAD };
}
