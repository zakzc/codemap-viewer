import { useEffect, useRef } from "react";
import { formatPercent, languageBar } from "../model/overview.ts";
import { APPROACH_COLOURS, languageColour, languageLabel } from "../model/palette.ts";
import type { LoadedMap, Notes, Part } from "../model/types.ts";

interface OverviewProps {
  map: LoadedMap;
  notes: Notes;
  onShowPart: (root: string) => void;
  onClose: () => void;
}

function Chip({ text, colour }: { text: string; colour: string }) {
  return (
    <li className="chip">
      <span className="dot" style={{ background: colour }} aria-hidden="true" />
      {text}
    </li>
  );
}

function ChipRow({ label, items, colour }: { label: string; items: string[]; colour: (item: string) => string }) {
  if (items.length === 0) return null;
  return (
    <div className="chip-row">
      <h4>{label}</h4>
      <ul>{items.map((item) => <Chip key={item} text={languageLabelOr(label, item)} colour={colour(item)} />)}</ul>
    </div>
  );
}

function languageLabelOr(label: string, item: string): string {
  return label === "Languages" ? languageLabel(item) : item;
}

function PartCard({ part, map, onShow }: { part: Part; map: LoadedMap; onShow: (root: string) => void }) {
  const root = part.packages.find((id) => map.nodes.has(id)) ?? null;
  return (
    <section className="part-card">
      <header>
        <span className="part-kind">{part.role}</span>
        <h3>{part.name}</h3>
      </header>
      <ChipRow label="Languages" items={part.languages} colour={languageColour} />
      <ChipRow label="Frameworks" items={part.frameworks} colour={() => APPROACH_COLOURS.framework} />
      <ChipRow label="Libraries" items={part.libraries} colour={() => APPROACH_COLOURS.library} />
      <ChipRow label="Platforms" items={part.platforms} colour={() => APPROACH_COLOURS.platform} />
      <button type="button" disabled={root === null} onClick={() => root !== null && onShow(root)}>Show on map</button>
    </section>
  );
}

/** Quick report: language bar with legend, then one card per project part. */
export function Overview({ map, notes, onShowPart, onClose }: OverviewProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (element !== null && !element.open) element.showModal();
  }, []);
  const slices = languageBar(notes);
  const summary = slices.map((slice) => `${slice.name} ${formatPercent(slice.percent)}`).join(", ");

  return (
    <dialog
      ref={dialog}
      className="overview"
      aria-label="Project overview"
      onClose={onClose}
      onKeyDown={(event) => {
        if (event.key === "Escape") event.stopPropagation();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="overview-body">
        <header className="panel-header">
          <h2>{map.manifest.project?.name ?? "Overview"}</h2>
          <button type="button" onClick={onClose}>Close</button>
        </header>
        <h3>Languages</h3>
        {slices.length === 0 ? (
          <p className="muted">No language data</p>
        ) : (
          <>
            <div className="lang-bar" role="img" aria-label={summary}>
              {slices.map((slice) => (
                <span key={slice.name} style={{ flexGrow: slice.percent, background: slice.colour }} />
              ))}
            </div>
            <ul className="lang-legend">
              {slices.map((slice) => (
                <li key={slice.name}>
                  <span className="dot" style={{ background: slice.colour }} aria-hidden="true" />
                  <strong>{slice.name}</strong> <span className="muted">{formatPercent(slice.percent)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        <h3>Parts</h3>
        {notes.parts.length === 0 ? (
          <p className="muted">No parts detected</p>
        ) : (
          <div className="parts">
            {notes.parts.map((part, index) => (
              <PartCard key={`${part.id}:${index}`} part={part} map={map} onShow={(root) => { onShowPart(root); onClose(); }} />
            ))}
          </div>
        )}
      </div>
    </dialog>
  );
}
