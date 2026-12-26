import type { Estimates } from "./estimate";
import type { ActionName } from "./model";

/** Choix du visiteur : « aucune action » n'en est pas un. */
export type Choice = Exclude<ActionName, "none">;

export const choices = ["water", "contact", "compare"] as const satisfies readonly Choice[];

export type State = {
  choice: Choice | null;
  status: "idle" | "running";
  /** Progression du calcul en cours, en pour cent. */
  percent: number;
  /** Résultat du dernier calcul, avec l'action qu'il a utilisée. */
  result: ({ action: Choice } & Estimates) | null;
  revealed: boolean;
  /** Annonce aux lecteurs d'écran : seulement à la fin ou à l'arrêt. */
  notice: "done" | "stopped" | null;
};

export type Action =
  | { type: "choose"; choice: Choice }
  | { type: "start" }
  | { type: "progress"; percent: number }
  | { type: "result"; result: Estimates }
  | { type: "stop" | "error" | "reveal" | "seed" | "new" };

export const initialState: State = {
  choice: null,
  status: "idle",
  percent: 0,
  result: null,
  revealed: false,
  notice: null,
};

/**
 * État de l'expérience. Pendant un calcul, aucun réglage ne change. Changer de choix ou de graine
 * efface les résultats ; « Nouvelle épidémie » efface aussi le choix.
 */
export function reducer(state: State, action: Action): State {
  const running = state.status === "running";
  switch (action.type) {
    case "choose":
      return running || action.choice === state.choice ? state : { ...initialState, choice: action.choice };
    case "seed":
      return running ? state : { ...initialState, choice: state.choice };
    case "new":
      return running ? state : initialState;
    case "start":
      return running || state.choice === null ? state : { ...initialState, choice: state.choice, status: "running" };
    case "progress":
      return running ? { ...state, percent: action.percent } : state;
    case "result":
      if (!running || state.choice === null) return state;
      return { ...state, status: "idle", percent: 0, result: { action: state.choice, ...action.result }, notice: "done" };
    case "stop":
    case "error":
      return running ? { ...state, status: "idle", percent: 0, notice: "stopped" } : state;
    case "reveal":
      return state.result ? { ...state, revealed: true } : state;
  }
}
