import { useMemo } from "react";
import { shardNote } from "../issues/issues.ts";
import type { LoadedMap, NodeId } from "../model/types.ts";
import { tourSteps } from "../tour/tour.ts";
import type { TourGroup } from "../tour/tour.ts";

const GROUPS: Record<TourGroup, string> = { entry: "Entry point", hub: "Hub", core: "Core of a feature", shared: "Shared by features" };

interface TourProps {
  map: LoadedMap;
  index: number;
  onStep: (index: number, id: NodeId) => void;
  onClose: () => void;
}

/** "Start here": a short walk through the map; each step pins its item. Esc closes it (the pin stays). */
export function Tour({ map, index, onStep, onClose }: TourProps) {
  const steps = useMemo(() => tourSteps(map), [map]);
  const partial = shardNote(map);
  // Loading a shard can change the list under the tour.
  const at = Math.min(index, steps.length - 1);
  const step = steps[at];
  const go = (next: number) => {
    const target = steps[next];
    if (target !== undefined) onStep(next, target.id);
  };

  return (
    <section className="tour" aria-label="Start here">
      <header className="panel-header">
        <strong>{step === undefined ? "Start here" : `Step ${at + 1} of ${steps.length}`}</strong>
        <button type="button" className="link" aria-label="Close tour" onClick={onClose}>✕</button>
      </header>
      {partial !== undefined && <p className="note">{partial}</p>}
      {step === undefined ? (
        <p className="muted">Not enough information in this map for a tour.</p>
      ) : (
        <div aria-live="polite">
          <button type="button" className="link tour-name" title={map.nodes.get(step.id)?.path} onClick={() => go(at)}>{map.nodes.get(step.id)?.name ?? step.id}</button>
          <span className="muted"> · {GROUPS[step.group]}</span>
          {step.text !== "" && <p>{step.text}</p>}
          <div className="tour-buttons">
            <button type="button" disabled={at === 0} onClick={() => go(at - 1)}>Previous</button>
            <button type="button" disabled={at === steps.length - 1} onClick={() => go(at + 1)}>Next</button>
          </div>
        </div>
      )}
    </section>
  );
}
