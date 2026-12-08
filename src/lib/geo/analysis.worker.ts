import { analyst, type Input, type Job } from "./analysis";

let run: ReturnType<typeof analyst> | undefined;
self.onmessage = (e: MessageEvent<{ id: number; input?: Input; job?: Job }>) => {
  const { id, input, job } = e.data; if (input) run = analyst(input);
  if (job) try { self.postMessage({ id, value: run!(job) }); } catch (x) { self.postMessage({ id, error: (x as Error).message }); }
};
