import { MAX_ROW_DEPTH } from "../canvas/cards.ts";
import type { CardModel, RowModel } from "../canvas/cards.ts";
import { isOneOf } from "../model/guards.ts";
import { ancestorsOf } from "../model/indexes.ts";
import { lineKey } from "../model/resolve.ts";
import type { CodeEdge, NodeId } from "../model/types.ts";
import { byMapOrder, fileOf, projectEdges, shownKind } from "../model/v5Project.ts";
import type { V5Detail, V5Node } from "../model/v5Types.ts";
import { diveTypeOf } from "./diveTypes.ts";

export type DiveColumn = "usedBy" | "component" | "uses";

export type DiveCard = CardModel & { column: DiveColumn };

/** What the dive into one component shows. */
export interface DiveModel {
  componentId: NodeId;
  cards: DiveCard[];
  /** Links with an end inside the component; their ends are row ids. */
  edges: CodeEdge[];
  /** Set when there is nothing to show but the component itself. */
  message?: string;
}

/** Kinds inside a component that get a row of their own; everything else folds into the row above. */
const INNER_ROW_KINDS = ["parameter", "state", "effect", "variable", "function", "hook", "component"] as const;

function rowFor(id: NodeId, kind: RowModel["kind"], name: string, depth: number): RowModel {
  return { id, kind, name, badges: [], hasNote: false, canExpand: false, expanded: false, depth, diveType: diveTypeOf(kind, name) };
}

function childrenByParent(detail: V5Detail): Map<NodeId, V5Node[]> {
  const children = new Map<NodeId, V5Node[]>();
  for (const node of [...detail.nodes.values()].sort(byMapOrder)) {
    if (node.parent === null) continue;
    const siblings = children.get(node.parent);
    if (siblings) siblings.push(node);
    else children.set(node.parent, [node]);
  }
  return children;
}

function cardFor(id: string, column: DiveColumn, title: string, kind: CardModel["kind"], rows: RowModel[]): DiveCard {
  return { id, column, title, kind, rows, hiddenSymbols: 0, parentCardId: null, hasNote: false };
}

/**
 * The component's own row, then one per inner item, depth first in map order.
 * `rowOf` gives, for every node inside the component, the row that stands for it.
 */
function componentRows(detail: V5Detail, component: V5Node): { rows: RowModel[]; rowOf: Map<NodeId, NodeId> } {
  const children = childrenByParent(detail);
  const rows = [rowFor(component.id, "component", component.name, 0)];
  const rowOf = new Map<NodeId, NodeId>([[component.id, component.id]]);
  // A stack instead of recursion: the nesting comes from outside and may be arbitrarily deep.
  type Pending = { node: V5Node; parentRow: NodeId; depth: number };
  const stack: Pending[] = [];
  const queueChildren = (parent: NodeId, parentRow: NodeId, depth: number) => {
    const found = children.get(parent) ?? [];
    // Reversed, so the first child is the next one popped.
    for (const node of [...found].reverse()) stack.push({ node, parentRow, depth });
  };
  queueChildren(component.id, component.id, 0);
  for (let next = stack.pop(); next !== undefined; next = stack.pop()) {
    const { node, parentRow, depth } = next;
    if (rowOf.has(node.id)) continue;
    const kind = node.kind;
    if (!isOneOf(INNER_ROW_KINDS, kind)) {
      rowOf.set(node.id, parentRow);
      queueChildren(node.id, parentRow, depth);
      continue;
    }
    rowOf.set(node.id, node.id);
    rows.push(rowFor(node.id, kind, node.name, Math.min(depth, MAX_ROW_DEPTH)));
    queueChildren(node.id, node.id, depth + 1);
  }
  return { rows, rowOf };
}

/** The kind of an outside row, or null if the node is folded. Style rules and library symbols stay themselves. */
function outsideKind(node: V5Node, root: NodeId): RowModel["kind"] | null {
  if (node.kind === "external" || node.kind === "styleRule" || node.kind === "styleToken") return node.kind;
  return shownKind(node, root);
}

/** The outside node that stands for `id`: itself or its nearest ancestor that can be a row. */
function outsideEnd(detail: V5Detail, id: NodeId): NodeId | null {
  const node = detail.nodes.get(id);
  if (node === undefined) return null;
  for (const candidateId of [id, ...ancestorsOf(node, detail.nodes)]) {
    const candidate = detail.nodes.get(candidateId);
    if (candidate !== undefined && outsideKind(candidate, detail.root) !== null) return candidateId;
  }
  return null;
}

/** The node whose card holds an outside row: a library symbol's package, otherwise the file. */
function cardOwner(detail: V5Detail, node: V5Node): V5Node {
  const chain = ancestorsOf(node, detail.nodes);
  let ownerId: NodeId | null | undefined;
  if (node.kind === "external") ownerId = [node.id, ...chain].find((id) => detail.nodes.get(id)?.parent === detail.root);
  else ownerId = fileOf(node, chain, detail) ?? node.parent;
  return detail.nodes.get(ownerId ?? node.id) ?? node;
}

/** One card per file, then one per library, each side sorted by title. */
function outsideCards(detail: V5Detail, ids: ReadonlySet<NodeId>, column: "usedBy" | "uses"): DiveCard[] {
  const cards = new Map<string, DiveCard>();
  const nodes = [...ids].flatMap((id) => detail.nodes.get(id) ?? []).sort(byMapOrder);
  for (const node of nodes) {
    const kind = outsideKind(node, detail.root);
    if (kind === null) continue;
    const owner = cardOwner(detail, node);
    const cardId = `dive-${column}:${owner.id}`;
    let card = cards.get(cardId);
    if (card === undefined) {
      const cardKind = owner.kind === "external" ? "tools" : (shownKind(owner, detail.root) ?? "file");
      card = cardFor(cardId, column, owner.name, cardKind, []);
      cards.set(cardId, card);
    }
    card.rows.push({ ...rowFor(node.id, kind, node.name, 0), canDive: node.kind === "component" });
  }
  const libraryLast = (card: DiveCard) => Number(card.kind === "tools");
  return [...cards.values()].sort((a, b) => libraryLast(a) - libraryLast(b) || a.title.localeCompare(b.title));
}

/**
 * The map records a hook's call on the component (or function) that holds the effect or state, not
 * on that item. Where such a call exists, it is drawn from the effect or state row instead.
 */
function attributeHooks(
  detail: V5Detail,
  rows: readonly RowModel[],
  rowOf: ReadonlyMap<NodeId, NodeId>,
  edges: readonly CodeEdge[],
): CodeEdge[] {
  const added: CodeEdge[] = [];
  const replaced = new Set<CodeEdge>();
  for (const row of rows) {
    const node = detail.nodes.get(row.id);
    const hook = node?.meta.hook;
    if (node === undefined || node.parent === null || (node.kind !== "effect" && node.kind !== "state")) continue;
    const owner = rowOf.get(node.parent);
    const call = edges.find((edge) => {
      const target = detail.nodes.get(edge.to);
      return edge.from === owner && target?.kind === "external" && target.name === hook;
    });
    if (call === undefined) continue;
    replaced.add(call);
    const recorded = edges.some((edge) => edge.from === row.id && edge.to === call.to && edge.kind === call.kind);
    if (!recorded) added.push({ from: row.id, to: call.to, kind: call.kind, confidence: call.confidence });
  }
  return [...edges.filter((edge) => !replaced.has(edge)), ...added];
}

/**
 * The map records reading a prop as reading a property of the props' type (a link that would leave
 * the component), or as an effect's dependency. Both are drawn as a read of the parameter's row.
 */
function attributeParameters(
  detail: V5Detail,
  component: V5Node,
  rows: readonly RowModel[],
  rowOf: ReadonlyMap<NodeId, NodeId>,
  edges: readonly CodeEdge[],
): CodeEdge[] {
  const parameters = rows.flatMap((row) => {
    const node = detail.nodes.get(row.id);
    return node?.kind === "parameter" && node.parent === component.id ? [node] : [];
  });
  const result = new Map(edges.map((edge) => [lineKey(edge), edge]));
  const read = (from: NodeId, to: NodeId, confidence: CodeEdge["confidence"]) => {
    const edge: CodeEdge = { from, to, kind: "reads", confidence };
    if (from !== to) result.set(lineKey(edge), edge);
  };
  for (const parameter of parameters) {
    const type = detail.edges.find((edge) => edge.type === "typeOf" && edge.from === parameter.id)?.to;
    for (const edge of detail.edges) {
      const reader = rowOf.get(edge.from);
      if (type === undefined || reader === undefined || edge.type !== "reads" || detail.nodes.get(edge.to)?.parent !== type) continue;
      const replaced: CodeEdge = { from: reader, to: type, kind: "reads" };
      const confidence = result.get(lineKey(replaced))?.confidence;
      result.delete(lineKey(replaced));
      read(reader, parameter.id, confidence ?? "inferred");
    }
    for (const row of rows) {
      const deps = detail.nodes.get(row.id)?.meta.deps;
      const names = (dep: unknown) => dep === parameter.name || (typeof dep === "string" && dep.startsWith(`${parameter.name}.`));
      if (Array.isArray(deps) && deps.some(names)) read(row.id, parameter.id, "exact");
    }
  }
  return [...result.values()];
}

/** The dive into a component, or null if `id` is not a component of the map. */
export function buildDive(detail: V5Detail, id: NodeId): DiveModel | null {
  const component = detail.nodes.get(id);
  if (component === undefined || component.kind !== "component") return null;
  const { rows, rowOf } = componentRows(detail, component);

  const touching = detail.edges.filter((edge) => rowOf.has(edge.from) || rowOf.has(edge.to));
  const recordedEdges = projectEdges({ ...detail, edges: touching }, (end) => rowOf.get(end) ?? outsideEnd(detail, end));
  const edges = attributeParameters(detail, component, rows, rowOf, attributeHooks(detail, rows, rowOf, recordedEdges));

  const inside = new Set(rowOf.values());
  const uses = new Set(edges.filter((edge) => !inside.has(edge.to)).map((edge) => edge.to));
  const usedBy = new Set(edges.filter((edge) => !inside.has(edge.from) && !uses.has(edge.from)).map((edge) => edge.from));

  const cards = [
    ...outsideCards(detail, usedBy, "usedBy"),
    cardFor(`dive:${id}`, "component", component.name, "component", rows),
    ...outsideCards(detail, uses, "uses"),
  ];
  const empty = rows.length === 1 && edges.length === 0;
  return { componentId: id, cards, edges, message: empty ? `Nothing recorded inside ${component.name}` : undefined };
}
