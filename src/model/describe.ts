import type { CodeNode, NodeId, NodeKind } from "./types.ts";

export const MAX_DESCRIPTION = 120;

const NOT_SYMBOLS: ReadonlySet<NodeKind> = new Set(["project", "package", "directory", "file", "external"]);

function cleanLine(line: string): string {
  return line.trim().replace(/^\/\*+/, "").replace(/\*+\/$/, "").replace(/^(\/\/+|#+|\*+)/, "").trim();
}

function firstSentence(text: string): string {
  const flat = text.split("\n").map(cleanLine).filter((line) => line !== "").join(" ");
  const end = /^.*?[.!?](?=\s|$)/.exec(flat);
  return end === null ? flat : end[0];
}

/** One short line saying what a node is: the first sentence of its note, else of its doc. */
export function describe(node: CodeNode): string | undefined {
  for (const text of [node.note, node.doc]) {
    if (text === undefined) continue;
    const sentence = firstSentence(text);
    if (sentence === "") continue;
    return sentence.length > MAX_DESCRIPTION ? `${sentence.slice(0, MAX_DESCRIPTION - 1)}…` : sentence;
  }
  return undefined;
}

/** A symbol the code says is not exported. Unknown (no `exported`) is not internal. */
export function isInternal(node: CodeNode): boolean {
  return node.exported === false && !NOT_SYMBOLS.has(node.kind);
}

/** The predicate views use to hide nodes: internal symbols when Public only is on, except the pinned one. */
export function hideInternal(publicOnly: boolean, keep: NodeId | null): ((node: CodeNode) => boolean) | undefined {
  if (!publicOnly) return undefined;
  return (node) => node.id !== keep && isInternal(node);
}
