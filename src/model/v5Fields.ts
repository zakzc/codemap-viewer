import { int, isRecord, list, str } from "./guards.ts";
import type { Raw } from "./guards.ts";
import type { JsonValue } from "./v5Types.ts";

/**
 * Reads optional fields of a JSON-parsed map. An absent field is simply left out;
 * a field of the wrong type is dropped and counted in `invalid`.
 */
export class FieldReader {
  invalid = 0;

  /** `convert(value)`, counting a present value that it rejects. */
  optional<T>(value: unknown, convert: (value: unknown) => T | undefined): T | undefined {
    if (value === undefined || value === null) return undefined;
    const converted = convert(value);
    if (converted === undefined) this.invalid += 1;
    return converted;
  }

  string(value: unknown): string | undefined {
    return this.optional(value, str);
  }

  boolean(value: unknown): boolean | undefined {
    return this.optional(value, toBoolean);
  }

  number(value: unknown): number | undefined {
    return this.optional(value, toNumber);
  }

  /** A non-negative integer. */
  count(value: unknown): number | undefined {
    return this.optional(value, (item) => int(item, 0));
  }

  record(value: unknown): Raw | undefined {
    return this.optional(value, (item) => (isRecord(item) ? item : undefined));
  }

  /** An object from `JSON.parse`, so all it holds is JSON; empty if absent or wrong. */
  json(value: unknown): Record<string, JsonValue> {
    return (this.record(value) ?? {}) as Record<string, JsonValue>;
  }

  /** The items of an array that `convert` accepts; each rejected one is counted. */
  items<T>(value: unknown, convert: (item: unknown) => T | undefined): T[] {
    const array = this.optional(value, (item) => (Array.isArray(item) ? list(item) : undefined)) ?? [];
    const result: T[] = [];
    for (const item of array) {
      const converted = convert(item);
      if (converted === undefined) this.invalid += 1;
      else result.push(converted);
    }
    return result;
  }

  strings(value: unknown): string[] {
    return this.items(value, str);
  }
}

export function toBoolean(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

export function toNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

/** Removes the keys whose value is undefined, so absent fields stay absent. */
export function defined<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined)) as T;
}
