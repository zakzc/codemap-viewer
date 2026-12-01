import { useEffect, useState } from "react";
import { runElkInWorker } from "../layout/elkClient.ts";
import { layoutRender } from "./renderLayout.ts";
import type { RenderLayout } from "./renderLayout.ts";
import type { RenderGraph } from "./renderGraph.ts";

/** Latest finished layout for `graph`. A result for an older graph is dropped; a failure keeps the previous layout. */
export function useRenderLayout(graph: RenderGraph): { layout: RenderLayout | null; error: string | null } {
  const [state, setState] = useState<{ layout: RenderLayout | null; error: string | null }>({ layout: null, error: null });
  useEffect(() => {
    let stale = false;
    layoutRender(graph, runElkInWorker).then(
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
  }, [graph]);
  return state;
}
