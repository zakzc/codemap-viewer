import { useEffect, useRef, useState } from "react";
import { lerpLayout } from "../layout/geometry.ts";
import type { Layout } from "../layout/geometry.ts";
import { runElkInWorker } from "../layout/elkClient.ts";
import { computeLayout } from "../layout/layout.ts";
import type { CardModel } from "./cards.ts";

export const ANIMATION_MS = 150;

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Latest finished layout for `cards`. Out-of-date results are dropped; a failure keeps the previous layout. */
export function useLayout(cards: readonly CardModel[]): { layout: Layout | null; error: string | null } {
  const [state, setState] = useState<{ layout: Layout | null; error: string | null }>({ layout: null, error: null });

  useEffect(() => {
    let stale = false;
    computeLayout(cards, runElkInWorker).then(
      (layout) => {
        if (!stale) setState({ layout, error: null });
      },
      (error: unknown) => {
        if (stale) return;
        const reason = error instanceof Error ? error.message : String(error);
        setState((previous) => ({ ...previous, error: `Layout failed: ${reason}` }));
      },
    );
    return () => {
      stale = true;
    };
  }, [cards]);

  return state;
}

/** Moves from the layout on screen to `target` in ~150 ms (instant with Reduce Motion). */
export function useAnimatedLayout(target: Layout | null): Layout | null {
  const [shown, setShown] = useState<Layout | null>(target);
  const current = useRef<Layout | null>(target);

  useEffect(() => {
    if (!target) return;
    const from = current.current;
    if (!from || prefersReducedMotion()) {
      current.current = target;
      setShown(target);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min((now - start) / ANIMATION_MS, 1);
      const next = lerpLayout(from, target, 1 - (1 - t) * (1 - t));
      current.current = next;
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);

  return shown;
}
