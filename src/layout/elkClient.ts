import type { ElkNode } from "elkjs/lib/elk-api";
import type { ElkRequest, ElkResponse } from "./elk.worker.ts";
import type { RunElk } from "./layout.ts";

interface Pending {
  resolve: (result: ElkNode) => void;
  reject: (error: Error) => void;
}

let worker: Worker | null = null;
let nextId = 0;
const pending = new Map<number, Pending>();

function rejectAll(message: string): void {
  for (const request of pending.values()) request.reject(new Error(message));
  pending.clear();
}

function getWorker(): Worker {
  if (worker) return worker;
  const created = new Worker(new URL("./elk.worker.ts", import.meta.url), { type: "module" });
  created.onmessage = (event: MessageEvent<ElkResponse>) => {
    const response = event.data;
    const request = pending.get(response.id);
    if (!request) return;
    pending.delete(response.id);
    if ("error" in response) request.reject(new Error(response.error));
    else request.resolve(response.result);
  };
  created.onerror = () => {
    rejectAll("Layout worker failed");
    created.terminate();
    worker = null;
  };
  worker = created;
  return created;
}

export const runElkInWorker: RunElk = (graph) =>
  new Promise<ElkNode>((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    const request: ElkRequest = { id, graph };
    try {
      getWorker().postMessage(request);
    } catch (error) {
      pending.delete(id);
      reject(error instanceof Error ? error : new Error(String(error)));
    }
  });
