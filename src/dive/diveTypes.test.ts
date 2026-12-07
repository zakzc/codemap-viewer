import assert from "node:assert/strict";
import { test } from "node:test";
import { v5Sample } from "../model/fixtures.ts";
import { parseV5 } from "../model/v5Parse.ts";
import { buildDive } from "./diveModel.ts";
import { diveTypeOf, diveTypesIn } from "./diveTypes.ts";

test("each kind of row has its type", () => {
  const cases = [
    ["component", "component"],
    ["hook", "hook"], ["state", "hook"], ["effect", "hook"],
    ["function", "function"], ["selector", "function"], ["action", "function"], ["reducer", "function"],
    ["styleRule", "style"], ["styleToken", "style"],
    ["parameter", "value"], ["variable", "value"],
    ["store", "store"], ["slice", "store"], ["context", "store"],
    ["type", "other"], ["route", "other"], ["endpoint", "other"], ["file", "other"], ["class", "other"],
  ] as const;
  for (const [kind, type] of cases) assert.equal(diveTypeOf(kind, "x"), type, kind);
});

test("a library symbol named use… is a React hook, any other library item is a library", () => {
  for (const name of ["use", "useState", "useSelector", "use3d"]) assert.equal(diveTypeOf("external", name), "hook", name);
  for (const name of ["saveAs", "react", "user", "use-debounce"]) assert.equal(diveTypeOf("external", name), "library", name);
});

test("the rows of a dive carry their type, and the legend lists those present in a fixed order", () => {
  const parsed = parseV5(v5Sample());
  assert.ok(parsed.ok);
  const model = buildDive(parsed.value.detail, "demo/src/UserCard.tsx#UserCard");
  assert.ok(model);
  const typeOf = new Map(model.cards.flatMap((card) => card.rows.map((row) => [row.name, row.diveType])));
  assert.equal(typeOf.get("useState"), "hook");
  assert.equal(typeOf.get("expanded"), "hook");
  assert.equal(typeOf.get("props"), "value");
  assert.equal(typeOf.get(".user-card"), "style");
  assert.deepEqual(diveTypesIn(model.cards), ["component", "hook", "function", "style", "value", "other"]);
});
