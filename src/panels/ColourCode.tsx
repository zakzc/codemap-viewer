import { useMemo } from "react";
import { formatPercent } from "../model/overview.ts";
import { legendApproaches, legendLanguages } from "../canvas/legend.ts";
import type { LoadedMap } from "../model/types.ts";
import type { ViewMode } from "../model/views.ts";

function Swatch({ colour }: { colour: string }) {
  return <span className="dot" style={{ background: colour }} aria-hidden="true" />;
}

/** Top-right reference of the colour coding, so the Overview need not be opened to read it. */
export function ColourCode({ map, view }: { map: LoadedMap; view: ViewMode }) {
  const languages = useMemo(() => legendLanguages(map), [map]);
  const approaches = useMemo(() => legendApproaches(map), [map]);
  return (
    <aside className="colour-code" aria-label="Color code">
      {languages.length > 0 && (
        <>
          <h3>Languages</h3>
          <ul>
            {languages.map((language) => (
              <li key={language.name}>
                <Swatch colour={language.colour} />
                {language.name}
                {language.percent !== undefined && <span className="muted"> {formatPercent(language.percent)}</span>}
              </li>
            ))}
          </ul>
        </>
      )}
      {approaches.length > 0 && (
        <>
          <h3>Libraries</h3>
          <ul>
            {approaches.map((approach) => (
              <li key={approach.label}><Swatch colour={approach.colour} />{approach.label}</li>
            ))}
          </ul>
        </>
      )}
      {view === "tree" ? (
        <>
          <h3>Tree rows</h3>
          <ul>
            <li>Dot: language of the file</li>
            <li>Bar under the name: size (<code>loc</code>) against the largest sibling</li>
            <li>↓ used by · ↑ uses (folders add up what they hold)</li>
          </ul>
        </>
      ) : (
        <>
          <h3>Cards</h3>
          <ul>
            <li>Left stripe and header: language</li>
            <li>Coloured border: one language only</li>
            <li>Dashed amber: library</li>
          </ul>
        </>
      )}
      <h3>On click</h3>
      <ul>
        <li><span className="dot" style={{ background: "var(--in)" }} aria-hidden="true" />Before (incoming)</li>
        <li><span className="dot" style={{ background: "var(--out)" }} aria-hidden="true" />After (outgoing)</li>
      </ul>
    </aside>
  );
}
