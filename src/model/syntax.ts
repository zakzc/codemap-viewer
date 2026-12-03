import { languageOfPath } from "./palette.ts";

export type SyntaxKind = "comment" | "string" | "number" | "keyword";

export interface Token {
  text: string;
  /** Absent for plain code. */
  kind?: SyntaxKind;
}

interface Grammar {
  /** One alternation with the named groups `comment`, `string`, `number` and `word`. */
  pattern: RegExp;
  keywords: ReadonlySet<string>;
}

const words = (list: string) => new Set(list.split(" "));

// Quoted strings only count when they close on their line (an apostrophe in text stays plain).
// Block comments, triple quotes and template literals may run to the end of what is shown.
const QUOTED = String.raw`"[^"\\\n]*(?:\\.[^"\\\n]*)*"|'[^'\\\n]*(?:\\.[^'\\\n]*)*'`;
const NUMBER = String.raw`\b(?:0[xXbBoO][\da-fA-F_]+|\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?)[nj]?\b`;

function grammar(comment: string, string: string, keywords: string): Grammar {
  return {
    pattern: new RegExp(`(?<comment>${comment})|(?<string>${string})|(?<number>${NUMBER})|(?<word>[A-Za-z_$][\\w$]*)`, "g"),
    keywords: words(keywords),
  };
}

const SCRIPT = grammar(
  String.raw`\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)`,
  `${QUOTED}|${String.raw`\`[^\`\\]*(?:\\[\s\S][^\`\\]*)*(?:\`|$)`}`,
  "abstract as async await break case catch class const continue debugger declare default delete do else enum export extends false finally for from function if implements import in instanceof interface keyof let new null of private protected public readonly return satisfies static super switch this throw true try type typeof undefined var void while with yield",
);

const PYTHON = grammar(
  String.raw`#[^\n]*`,
  String.raw`(?:\b[rRbBuUfF]{1,2})?(?:"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|` + `${QUOTED})`,
  "False None True and as assert async await break case class continue def del elif else except finally for from global if import in is lambda match nonlocal not or pass raise return try while with yield",
);

const GRAMMARS: Record<string, Grammar> = { typescript: SCRIPT, javascript: SCRIPT, python: PYTHON };

function tokenize(text: string, { pattern, keywords }: Grammar): Token[] {
  const tokens: Token[] = [];
  let done = 0;
  for (const match of text.matchAll(pattern)) {
    const { comment, string, number, word } = match.groups ?? {};
    let kind: SyntaxKind | undefined;
    if (comment !== undefined) kind = "comment";
    else if (string !== undefined) kind = "string";
    else if (number !== undefined) kind = "number";
    else if (word !== undefined && keywords.has(word)) kind = "keyword";
    if (kind === undefined) continue;
    if (match.index > done) tokens.push({ text: text.slice(done, match.index) });
    tokens.push({ text: match[0], kind });
    done = match.index + match[0].length;
  }
  if (done < text.length) tokens.push({ text: text.slice(done) });
  return tokens;
}

function splitLines(tokens: readonly Token[]): Token[][] {
  let row: Token[] = [];
  const rows = [row];
  for (const token of tokens) {
    token.text.split("\n").forEach((text, index) => {
      if (index > 0) {
        row = [];
        rows.push(row);
      }
      if (text !== "") row.push({ ...token, text });
    });
  }
  return rows;
}

const plain = (lines: readonly string[]): Token[][] => lines.map((text) => [{ text }]);

/** Each line cut into coloured and plain pieces. The text is never changed; other languages come back plain. */
export function colourLines(lines: readonly string[], path: string | undefined): Token[][] {
  const rules = GRAMMARS[languageOfPath(path) ?? ""];
  if (rules === undefined || lines.length === 0) return plain(lines);
  try {
    return splitLines(tokenize(lines.join("\n"), rules));
  } catch {
    return plain(lines);
  }
}
