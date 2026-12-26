import { estimateBoth } from "./estimate";
import type { EstimateMessage, EstimateRequest } from "./estimate-runner";

/** Web Worker du choléra : une demande, des progressions, un résultat. */
addEventListener("message", ({ data }: MessageEvent<EstimateRequest>) => {
  const result = estimateBoth(data, (percent) => postMessage({ type: "progress", percent } satisfies EstimateMessage));
  postMessage({ type: "result", ...result } satisfies EstimateMessage);
});
