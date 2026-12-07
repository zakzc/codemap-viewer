import { useMemo } from "react";
import { formatPercent } from "../model/overview.ts";
import { legendApproaches, legendLanguages } from "../canvas/legend.ts";
import { DIVE_TYPE_COLOURS, DIVE_TYPE_LABELS } from "../dive/diveTypes.ts";
import type { DiveType } from "../dive/diveTypes.ts";
import type { LoadedMap } from "../model/types.ts";
import type { ViewMode } from "../model/views.ts";
import { ROLE_COLOURS, ROLE_LABELS, ROLE_ORDER } from "../render/roles.ts";

function Swatch({ colour }: { colour: string }) {
  return <span className="dot" style={{ background: colour }} aria-hidden="true" />;
}

/** The view-specific part of the legend: what the shapes and marks of the current view mean. */
function legendGroup(view: ViewMode) {
  if (view === "tree") {
    return (
      <>
        <h3>Tree rows</h3>
        <ul>
          <li>Dot: language of the file</li>
          <li>Bar under the name: size (<code>loc</code>) against the largest sibling</li>
          <li>↓ used by · ↑ uses (folders add up what they hold)</li>
        </ul>
      </>
    );
  }
  if (view === "chart") {
    return (
      <>
        <h3>Tree diagram</h3>
        <ul>
          <li><span className="dot" style={{ background: "var(--root)" }} aria-hidden="true" />Root (first tier)</li>
          <li>White box: a folder or package; grey box: a file, symbol or library</li>
          <li>Tag in the corner: what it is; ↓ used by · ↑ uses</li>
          <li>Round button: open or close; double-click shows only that part</li>
        </ul>
      </>
    );
  }
  if (view === "flow") {
    return (
      <>
        <h3>Flow</h3>
        <ul>
          <li>Lifeline: a file (or a library)</li>
          <li>Numbered arrow: a call, render, request, route, spawn, read or write, in reading order</li>
          <li>Dashed arrow ↺: back to something already on the way; not followed</li>
          <li><span className="dot" style={{ background: "var(--accent)" }} aria-hidden="true" />The clicked item</li>
        </ul>
      </>
    );
  }
  if (view === "neighbourhood") {
    return (
      <>
        <h3>Neighbourhood</h3>
        <ul>
          <li><span className="dot" style={{ background: "var(--accent)" }} aria-hidden="true" />Middle: the clicked item</li>
          <li><span className="dot" style={{ background: "var(--in)" }} aria-hidden="true" />Left: what uses it directly</li>
          <li><span className="dot" style={{ background: "var(--out)" }} aria-hidden="true" />Right: what it uses directly</li>
          <li>×N: number of links; most first, 12 a side</li>
        </ul>
      </>
    );
  }
  if (view === "layers") {
    return (
      <>
        <h3>Layers</h3>
        <ul>
          <li>Bands top to bottom: UI, Logic, Server, Libraries (from the kind of a file's symbols)</li>
          <li>Chips: files, grouped by package</li>
          <li>Arrow: dependencies between layers, ×N links</li>
          <li><span className="dot" style={{ background: "var(--cycle)" }} aria-hidden="true" />Against the flow (a lower layer using a higher one)</li>
        </ul>
      </>
    );
  }
  if (view === "treemap") {
    return (
      <>
        <h3>Treemap</h3>
        <ul>
          <li>Area: lines of code (files without a size get a small cell)</li>
          <li>Folders: header with the name; double-click to open one</li>
          <li>Colour: language, or how often the file changed (darker = more commits)</li>
          <li>Hotspots: darker = higher rank of commits × (1 + files depending on it); never changed = uncoloured</li>
        </ul>
      </>
    );
  }
  if (view === "deps") {
    return (
      <>
        <h3>Dependencies</h3>
        <ul>
          <li>Left to right: tree order (libraries first, when on)</li>
          <li>Bigger circle: used by more items</li>
          <li>Arc: A depends on B (arrow at B); thicker = more links</li>
          <li><span className="dot" style={{ background: "var(--cycle)" }} aria-hidden="true" />In a cycle</li>
        </ul>
      </>
    );
  }
  if (view === "render") {
    return (
      <>
        <h3>Render tree</h3>
        <ul>
          {ROLE_ORDER.map((role) => (
            <li key={role}><Swatch colour={ROLE_COLOURS[role]} />{ROLE_LABELS[role]}</li>
          ))}
          <li><em>lazy</em> / <em>if</em>: loaded lazily / rendered conditionally</li>
          <li>+N: collapsed, hides N nodes</li>
        </ul>
      </>
    );
  }
  if (view === "nested") {
    return (
      <>
        <h3>Nested boxes</h3>
        <ul>
          <li>A box inside a box: contained in it</li>
          <li>Darker fill: deeper level</li>
          <li>Page icon: a file; pill: a symbol</li>
          <li>Accent border: the clicked item</li>
          <li>↓ used by · ↑ uses</li>
        </ul>
      </>
    );
  }
  return (
    <>
      <h3>Cards</h3>
      <ul>
        <li>Left stripe and header: language</li>
        <li>Coloured border: one language only</li>
        <li>Dashed amber: library</li>
      </ul>
    </>
  );
}

/** What the two highlight colours mean. */
function OnClickLegend() {
  return (
    <>
      <h3>On click</h3>
      <ul>
        <li><span className="dot" style={{ background: "var(--in)" }} aria-hidden="true" />Before (incoming)</li>
        <li><span className="dot" style={{ background: "var(--out)" }} aria-hidden="true" />After (outgoing)</li>
      </ul>
    </>
  );
}

/** The legend over a dive: the row types it holds. */
export function DiveColourCode({ types }: { types: readonly DiveType[] }) {
  return (
    <aside className="colour-code" aria-label="Color code">
      <h3>Rows</h3>
      <ul>
        {types.map((type) => (
          <li key={type}><Swatch colour={DIVE_TYPE_COLOURS[type]} />{DIVE_TYPE_LABELS[type]}</li>
        ))}
      </ul>
      <OnClickLegend />
    </aside>
  );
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
      {legendGroup(view)}
      {view !== "flow" && view !== "neighbourhood" && <OnClickLegend />}
    </aside>
  );
}
