import type { Token } from "../model/syntax.ts";

/** One line of source, coloured. */
export function CodeText({ tokens }: { tokens: readonly Token[] | undefined }) {
  return tokens?.map((token, index) =>
    token.kind === undefined ? token.text : <span key={index} className={`syn-${token.kind}`}>{token.text}</span>,
  );
}
