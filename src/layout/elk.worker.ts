import ELK from "elkjs/lib/elk.bundled.js";
import type { ElkNode } from "elkjs/lib/elk-api";

export interface ElkRequest {
  id: number;
  graph: ElkNode;
}

export type ElkResponse =
  | { id: number; result: ElkNode }
  | { id: number; error: string };

const elk = new ELK();

self.onmessage = async (event: MessageEvent<ElkRequest>) => {
  const { id, graph } = event.data;
  try {
    const response: ElkResponse = { id, result: await elk.layout(graph) };
    self.postMessage(response);
  } catch (error) {
    const response: ElkResponse = { id, error: error instanceof Error ? error.message : String(error) };
    self.postMessage(response);
  }
};
