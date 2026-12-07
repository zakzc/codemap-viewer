import { isRecord, str } from "./guards.ts";
import type { Raw } from "./guards.ts";
import { defined, toBoolean, toNumber } from "./v5Fields.ts";
import type { FieldReader } from "./v5Fields.ts";
import type { V5FeatureDef, V5Flow, V5FlowStep, V5Label, V5RoleDef, V5Taxonomy } from "./v5Types.ts";

const HEX_COLOUR = /^#[0-9a-f]{6}$/i;

function toLabel(raw: unknown): (V5Label & { source: Raw }) | undefined {
  if (!isRecord(raw)) return undefined;
  const id = str(raw.id);
  const label = str(raw.label);
  return id === undefined || label === undefined ? undefined : { id, label, source: raw };
}

function toPlainLabel(raw: unknown): V5Label | undefined {
  const found = toLabel(raw);
  return found && { id: found.id, label: found.label };
}

function toRole(reader: FieldReader, raw: unknown): V5RoleDef | undefined {
  const found = toLabel(raw);
  if (!found) return undefined;
  const colorHint = reader.optional(found.source.colorHint, (value) => (typeof value === "string" && HEX_COLOUR.test(value) ? value : undefined));
  return defined({ id: found.id, label: found.label, colorHint, detect: reader.json(found.source.detect) });
}

function toFeatureDef(reader: FieldReader, raw: unknown): V5FeatureDef | undefined {
  const found = toLabel(raw);
  if (!found) return undefined;
  return { id: found.id, label: found.label, aliases: reader.strings(found.source.aliases), detect: reader.json(found.source.detect) };
}

function toStep(reader: FieldReader, raw: unknown): V5FlowStep | undefined {
  if (!isRecord(raw)) return undefined;
  const edge = str(raw.edge);
  const direction = str(raw.direction);
  const to = str(raw.to);
  if (edge === undefined || direction === undefined || to === undefined) return undefined;
  return defined({ edge, direction, to, trigger: reader.string(raw.trigger) });
}

function toFlow(reader: FieldReader, raw: Raw): V5Flow {
  const stateFlow = reader.record(raw.stateFlow);
  return defined({
    entryKinds: reader.strings(raw.entryKinds),
    routeChainEdge: reader.string(raw.routeChainEdge),
    routeTargetEdge: reader.string(raw.routeTargetEdge),
    followEdges: reader.strings(raw.followEdges),
    edgeOrderField: reader.string(raw.edgeOrderField),
    note: reader.string(raw.note),
    stateFlow: reader.items(stateFlow?.steps, (step) => toStep(reader, step)),
  });
}

function toInheritance(reader: FieldReader, value: unknown): V5Taxonomy["roleInheritance"] {
  return reader.optional(value, (raw) => {
    if (!isRecord(raw)) return undefined;
    const enabled = toBoolean(raw.enabled);
    const confidencePenalty = toNumber(raw.confidencePenalty);
    if (enabled === undefined || confidencePenalty === undefined) return undefined;
    return defined({ enabled, confidencePenalty, note: reader.string(raw.note) });
  });
}

function toSearch(reader: FieldReader, value: unknown): V5Taxonomy["featureSearch"] {
  return reader.optional(value, (raw) => {
    const strategy = isRecord(raw) ? str(raw.strategy) : undefined;
    return strategy === undefined ? undefined : { strategy };
  });
}

/** The map's vocabulary (roles, effects, triggers, features, flow rules). A missing part is empty. */
export function toTaxonomy(reader: FieldReader, value: unknown): V5Taxonomy {
  const raw = reader.record(value) ?? {};
  const flow = reader.record(raw.flow);
  return defined({
    roles: reader.items(raw.roles, (role) => toRole(reader, role)),
    rolePrecedence: reader.strings(raw.rolePrecedence),
    roleInheritance: toInheritance(reader, raw.roleInheritance),
    effects: reader.items(raw.effects, toPlainLabel),
    importanceReasons: reader.strings(raw.importanceReasons),
    triggers: reader.items(raw.triggers, toPlainLabel),
    features: reader.items(raw.features, (feature) => toFeatureDef(reader, feature)),
    flow: flow && toFlow(reader, flow),
    featureSearch: toSearch(reader, raw.featureSearch),
  });
}
