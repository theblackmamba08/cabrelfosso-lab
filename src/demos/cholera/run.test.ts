import { describe, expect, it } from "vitest";
import { list, part, tableRows } from "@/test/cholera";
import { estimate, estimateBoth, sampling } from "./estimate";
import { EstimateRunner, type EstimateMessage, type EstimateRequest, type WorkerLike } from "./estimate-runner";
import { initialState, reducer, type State } from "./state";

const small = { ...sampling, candidates: 200, steps: 300, burn: 100 };
const rows = tableRows(part("**Cas observés et estimations"));
const request: EstimateRequest = {
  seed: 2026,
  action: "water",
  before: [list(rows[0][7]), list(rows[0][8])],
  after: [list(rows[1][7]), list(rows[1][8])],
};

describe("les deux estimations d'une décision", () => {
  it("« avant » : 9 semaines sans action ; « après » : 13 semaines avec l'action choisie", () => {
    const progress: number[] = [];
    const result = estimateBoth(request, (percent) => progress.push(percent), small);
    expect(result).toEqual({
      before: estimate(request.before, 2026, "none", small),
      after: estimate(request.after, 2026, "water", small),
    });
    // Une annonce de progression par tranche de 100 tours, en pour cent entiers, croissante.
    expect(progress).toEqual([16, 33, 50, 66, 83, 100]);
  });
});

const progressMessage = (percent: number) => ({ data: { type: "progress", percent } }) as MessageEvent<EstimateMessage>;
const interval = { low: 0.1, middle: 0.5, high: 0.9 };
const resultMessage = { data: { type: "result", before: interval, after: interval } } as MessageEvent<EstimateMessage>;

class FakeWorker implements WorkerLike {
  requests: EstimateRequest[] = [];
  terminated = false;
  onmessage: WorkerLike["onmessage"] = null;
  onerror: WorkerLike["onerror"] = null;
  postMessage(request: EstimateRequest) {
    this.requests.push(request);
  }
  terminate() {
    this.terminated = true;
  }
}

function setup() {
  const workers: FakeWorker[] = [];
  const events: string[] = [];
  const runner = new EstimateRunner(
    () => {
      const worker = new FakeWorker();
      workers.push(worker);
      return worker;
    },
    {
      onProgress: (percent) => events.push(`progress ${percent}`),
      onResult: ({ before, after }) => events.push(`result ${before.middle} ${after.middle}`),
      onError: () => events.push("error"),
    },
  );
  return { workers, events, runner };
}

describe("EstimateRunner (dialogue avec le Web Worker)", () => {
  it("ne crée aucun Worker avant le bouton", () => {
    expect(setup().workers).toHaveLength(0);
  });

  it("une demande, des messages de progression, un résultat, puis le Worker est terminé", () => {
    const { workers, events, runner } = setup();
    runner.start(request);
    const [worker] = workers;
    expect(worker.requests).toEqual([request]);
    worker.onmessage?.(progressMessage(10));
    worker.onmessage?.(progressMessage(60));
    expect(worker.terminated).toBe(false);
    worker.onmessage?.(resultMessage);
    expect(events).toEqual(["progress 10", "progress 60", "result 0.5 0.5"]);
    expect(worker.terminated).toBe(true);
  });

  it("« Arrêter » termine le Worker ; sa réponse tardive est ignorée", () => {
    const { workers, events, runner } = setup();
    runner.start(request);
    runner.stop();
    expect(workers[0].terminated).toBe(true);
    workers[0].onmessage?.(progressMessage(30));
    workers[0].onmessage?.(resultMessage);
    workers[0].onerror?.({} as ErrorEvent);
    expect(events).toEqual([]);
  });

  it("relancer crée un nouveau Worker et ignore l'ancien", () => {
    const { workers, events, runner } = setup();
    runner.start(request);
    runner.start({ ...request, action: "contact" });
    expect(workers).toHaveLength(2);
    expect(workers[0].terminated).toBe(true);
    workers[0].onmessage?.(resultMessage);
    expect(events).toEqual([]);
    workers[1].onmessage?.(resultMessage);
    expect(events).toEqual(["result 0.5 0.5"]);
  });

  it("une erreur du Worker arrête le calcul", () => {
    const { workers, events, runner } = setup();
    runner.start(request);
    workers[0].onerror?.({} as ErrorEvent);
    expect(events).toEqual(["error"]);
    expect(workers[0].terminated).toBe(true);
  });
});

describe("état de l'expérience", () => {
  const result = { before: interval, after: { low: 0.6, middle: 0.8, high: 0.95 } };
  const run = (...actions: Parameters<typeof reducer>[1][]) => actions.reduce<State>(reducer, initialState);

  it("au départ : aucun choix, aucun résultat", () => {
    expect(initialState).toEqual({ choice: null, status: "idle", percent: 0, result: null, revealed: false, notice: null });
  });

  it("un calcul : progression, puis résultat et annonce de fin", () => {
    const running = run({ type: "choose", choice: "water" }, { type: "start" }, { type: "progress", percent: 42 });
    expect(running).toMatchObject({ status: "running", percent: 42, result: null, notice: null });
    const done = reducer(running, { type: "result", result });
    expect(done).toEqual({
      choice: "water",
      status: "idle",
      percent: 0,
      result: { action: "water", ...result },
      revealed: false,
      notice: "done",
    });
  });

  it("« Arrêter » ou une erreur : « Calcul arrêté. », sans résultat", () => {
    for (const type of ["stop", "error"] as const) {
      const state = run({ type: "choose", choice: "contact" }, { type: "start" }, { type: type });
      expect(state).toMatchObject({ status: "idle", result: null, notice: "stopped" });
    }
    expect(run({ type: "stop" })).toBe(initialState);
  });

  it("pas de calcul sans choix", () => {
    expect(run({ type: "start" })).toBe(initialState);
  });

  it("un résultat qui arrive hors calcul est ignoré", () => {
    expect(run({ type: "result", result }, { type: "progress", percent: 3 })).toBe(initialState);
  });

  it("« Révéler » seulement après un résultat", () => {
    expect(run({ type: "reveal" }).revealed).toBe(false);
    const state = run({ type: "choose", choice: "water" }, { type: "start" }, { type: "result", result }, { type: "reveal" });
    expect(state.revealed).toBe(true);
  });

  it("changer de choix ou de graine efface les résultats ; « Nouvelle épidémie » efface aussi le choix", () => {
    const shown = run({ type: "choose", choice: "water" }, { type: "start" }, { type: "result", result }, { type: "reveal" });
    expect(reducer(shown, { type: "choose", choice: "compare" })).toEqual({ ...initialState, choice: "compare" });
    expect(reducer(shown, { type: "seed" })).toEqual({ ...initialState, choice: "water" });
    expect(reducer(shown, { type: "new" })).toEqual(initialState);
  });

  it("aucun réglage ne change pendant un calcul", () => {
    const running = run({ type: "choose", choice: "water" }, { type: "start" });
    for (const action of [{ type: "choose", choice: "contact" }, { type: "seed" }, { type: "new" }, { type: "start" }] as const) {
      expect(reducer(running, action)).toBe(running);
    }
  });
});
