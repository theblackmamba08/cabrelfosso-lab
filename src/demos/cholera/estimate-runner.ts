import type { DecisionCases, Estimates } from "./estimate";

/** Demande au Worker : les cas observés avant et après la décision. */
export type EstimateRequest = DecisionCases;

/** Réponses du Worker : des progressions, puis un résultat. */
export type EstimateMessage = { type: "progress"; percent: number } | ({ type: "result" } & Estimates);

/** Ce que le calcul utilise d'un Worker ; les tests en donnent un faux. */
export type WorkerLike = {
  onmessage: ((event: MessageEvent<EstimateMessage>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  postMessage: (request: EstimateRequest) => void;
  terminate: () => void;
};

/**
 * Les deux estimations dans un Web Worker (modèle de `three-sat/curve-runner.ts`) : une demande,
 * des messages de progression, un résultat. « Arrêter » termine le Worker ; chaque calcul a le sien,
 * et la réponse d'un Worker arrêté est ignorée.
 */
export class EstimateRunner {
  private worker: WorkerLike | null = null;

  constructor(
    private readonly createWorker: () => WorkerLike,
    private readonly events: {
      onProgress: (percent: number) => void;
      onResult: (result: Estimates) => void;
      onError: () => void;
    },
  ) {}

  start(request: EstimateRequest) {
    this.stop();
    const worker = this.createWorker();
    this.worker = worker;
    worker.onmessage = ({ data }) => {
      // Réponse d'un Worker déjà arrêté.
      if (this.worker !== worker) return;
      if (data.type === "progress") {
        this.events.onProgress(data.percent);
        return;
      }
      this.stop();
      this.events.onResult({ before: data.before, after: data.after });
    };
    worker.onerror = () => {
      if (this.worker !== worker) return;
      this.stop();
      this.events.onError();
    };
    worker.postMessage(request);
  }

  stop() {
    this.worker?.terminate();
    this.worker = null;
  }
}
