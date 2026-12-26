"use client";

import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { PageSection } from "@/components/page-section";
import { panelClassName as panel } from "@/components/ui/card";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages/fr";
import { fill } from "../fill";
import { ActionButton } from "../three-sat/action-button";
import { parseSeed, seedRange } from "../three-sat/puzzle";
import { CasesFigure } from "./cases-figure";
import { EstimateRunner, type WorkerLike } from "./estimate-runner";
import { IntervalFigure } from "./interval-figure";
import { decisionWeek, followUp, worlds, type WorldName } from "./model";
import { hiddenWorld, observedCases } from "./outbreak";
import { choices, initialState, reducer, type Choice, type State } from "./state";
import { TwinsFigure } from "./twins-figure";
import { averageRows, casesDuringAction, type TwinAction } from "./view";

type Texts = Pick<
  Messages["demos"]["cholera"],
  "decide" | "seed" | "buttons" | "status" | "figure" | "know" | "twins"
>;

type Cases = readonly [readonly number[], readonly number[]];

const fieldClassName =
  "mt-1 block min-h-11 w-full rounded-control border border-ink-muted bg-paper px-3 text-ink disabled:cursor-not-allowed disabled:opacity-60";

const radioClassName = "mt-1 size-5 shrink-0 accent-accent disabled:cursor-not-allowed";

const createWorker = (): WorkerLike =>
  new Worker(new URL("./estimate.worker.ts", import.meta.url), { type: "module" });

const twinActions = ["none", "water", "contact"] as const satisfies readonly TwinAction[];

/** Graine suivante : après 999 999, retour à 1. */
export const nextSeed = (seed: number) => (seed >= seedRange.max ? seedRange.min : seed + 1);

/** Groupe de boutons radio natifs, dans un `fieldset` avec sa `legend`. */
function RadioGroup<T extends string>({
  name,
  legend,
  options,
  value,
  disabled = false,
  describedBy,
  onChange,
}: {
  name: string;
  legend: string;
  options: ReadonlyArray<readonly [T, string]>;
  value: T | null;
  disabled?: boolean;
  describedBy?: string;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset disabled={disabled} aria-describedby={describedBy} className="min-w-0">
      <legend className="font-semibold">{legend}</legend>
      <div className="mt-3 grid gap-3">
        {options.map(([option, label]) => (
          <label key={option} className="flex min-h-11 cursor-pointer items-start gap-3">
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              className={radioClassName}
            />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export type ViewProps = {
  locale: Locale;
  texts: Texts;
  state: State;
  seedText: string;
  /** Cas affichés : 9 semaines, ou 13 après un calcul. */
  cases: Cases;
  /** L'épidémie cachée : `null` tant que le visiteur n'a pas cliqué sur « Révéler ». */
  revealed: WorldName | null;
  twin: TwinAction;
  seedInput?: React.Ref<HTMLInputElement>;
  on: {
    choose: (choice: Choice) => void;
    seed: (text: string) => void;
    run: () => void;
    stop: () => void;
    next: () => void;
    reveal: () => void;
    twin: (action: TwinAction) => void;
  };
};

/** Vue sans état : elle ne reçoit l'épidémie cachée qu'après « Révéler ». */
export function CholeraView({ locale, texts, state, seedText, cases, revealed, twin, seedInput, on }: ViewProps) {
  const { decide, seed: seedTexts, buttons, status, figure, know, twins } = texts;
  const busy = state.status === "running";
  const seedValid = parseSeed(seedText) !== null;
  const { result, notice } = state;

  return (
    <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-20">
      <PageSection id="decidez" title={decide.title}>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
          <div className={`${panel} grid gap-6 self-start`}>
            <p>{decide.situation}</p>
            <div>
              <RadioGroup
                name="cholera-choix"
                legend={decide.question}
                options={choices.map((choice) => [choice, decide.choices[choice]] as const)}
                value={state.choice}
                disabled={busy}
                describedBy="cholera-aide-choix"
                onChange={on.choose}
              />
              <p id="cholera-aide-choix" className="mt-3 text-sm text-ink-muted">
                {decide.help}
              </p>
            </div>
            <div>
              <label htmlFor="cholera-graine" className="block font-semibold">
                {seedTexts.label}
              </label>
              {/* Champ de texte au clavier numérique, comme pour 3-SAT. */}
              <input
                ref={seedInput}
                id="cholera-graine"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={seedText}
                disabled={busy}
                aria-invalid={!seedValid || undefined}
                aria-describedby={seedValid ? "cholera-aide-graine" : "cholera-erreur-graine cholera-aide-graine"}
                onChange={(event) => on.seed(event.currentTarget.value)}
                className={fieldClassName}
              />
              {!seedValid && (
                <p id="cholera-erreur-graine" className="mt-1 text-sm font-semibold">
                  {seedTexts.error}
                </p>
              )}
              <p id="cholera-aide-graine" className="mt-1 text-sm text-ink-muted">
                {seedTexts.help}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <ActionButton variant="primary" unavailable={busy || state.choice === null} onPress={on.run}>
                {buttons.run}
              </ActionButton>
              <ActionButton unavailable={!busy} onPress={on.stop}>
                {buttons.stop}
              </ActionButton>
              <ActionButton unavailable={busy} onPress={on.next}>
                {buttons.next}
              </ActionButton>
            </div>
            <div className="min-h-7">
              {busy && (
                <p className="tabular-nums" data-progress="">
                  {fill(status.progress, { pourcentage: String(state.percent), percent: String(state.percent) })}
                </p>
              )}
              {/* Annonce à la fin ou à l'arrêt seulement : la progression est en dehors. */}
              <p aria-live="polite">
                {notice === "done" && status.done}
                {notice === "stopped" && status.stopped}
              </p>
            </div>
          </div>
          <div className={`${panel} order-first lg:order-last`}>
            <CasesFigure cases={cases} texts={figure} locale={locale} />
          </div>
        </div>
      </PageSection>

      <PageSection id="que-savez-vous" title={know.title}>
        {result === null ? (
          <p>{know.empty}</p>
        ) : (
          <div className="grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-6" data-result="">
            <div className={panel}>
              <IntervalFigure before={result.before} after={result.after} texts={know.bars} locale={locale} />
            </div>
            <p>{know.explanation}</p>
            <p>{casesDuringAction(cases, know.during, locale)}</p>
            <div>
              <ActionButton unavailable={revealed !== null} onPress={on.reveal}>
                {know.reveal}
              </ActionButton>
            </div>
            <p aria-live="polite" className="font-semibold">
              {revealed && know.revealed[revealed]}
            </p>
            {revealed && (
              <div role="region" aria-label={know.table.caption} tabIndex={0} className="max-w-full overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <caption className="mb-2 text-left font-semibold">{know.table.caption}</caption>
                  <thead>
                    <tr>
                      <th scope="col" className="border-b border-line px-3 py-2 font-semibold">
                        {know.table.decision}
                      </th>
                      <th scope="col" className="border-b border-line px-3 py-2 text-right font-semibold">
                        {know.table.cases}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {averageRows(revealed, locale).map(({ action, cases: count }) => (
                      <tr key={action}>
                        <th scope="row" className="border-b border-line px-3 py-2 font-normal">
                          {know.table.rows[action]}
                        </th>
                        <td className="border-b border-line px-3 py-2 text-right tabular-nums">{count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </PageSection>

      <PageSection id="jumelles" title={twins.title}>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
          <div className={`${panel} grid gap-6 self-start`}>
            <p>{twins.intro}</p>
            <RadioGroup
              name="cholera-jumelles"
              legend={twins.label}
              options={twinActions.map((action) => [action, twins.choices[action]] as const)}
              value={twin}
              onChange={on.twin}
            />
          </div>
          <div className={`${panel} order-first lg:order-last`}>
            <TwinsFigure action={twin} texts={{ ...figure, ...twins }} locale={locale} />
          </div>
        </div>
      </PageSection>
    </div>
  );
}

export default function CholeraDemo({ locale, texts }: { locale: Locale; texts: Texts }) {
  const [seedText, setSeedText] = useState("2026");
  /** Dernière graine valide : celle de l'épidémie affichée. */
  const [seed, setSeed] = useState(2026);
  const [state, dispatch] = useReducer(reducer, initialState);
  const [twin, setTwin] = useState<TwinAction>("none");
  const runner = useRef<EstimateRunner | null>(null);
  const seedInput = useRef<HTMLInputElement>(null);

  useEffect(() => () => runner.current?.stop(), []);

  // L'épidémie cachée reste en mémoire : la vue ne la reçoit qu'après « Révéler ».
  const world = useMemo(() => worlds[hiddenWorld(seed)], [seed]);
  const before = useMemo(() => observedCases(world, seed, decisionWeek, "none"), [world, seed]);
  const action = state.result?.action;
  const after = useMemo(
    () => (action ? observedCases(world, seed, decisionWeek + followUp, action) : null),
    [world, seed, action],
  );

  function changeSeed(text: string) {
    setSeedText(text);
    const valid = parseSeed(text);
    if (valid !== null) setSeed(valid);
    dispatch({ type: "seed" });
  }

  function run() {
    const valid = parseSeed(seedText);
    if (valid === null) {
      seedInput.current?.focus();
      return;
    }
    if (state.choice === null) return;
    runner.current ??= new EstimateRunner(createWorker, {
      onProgress: (percent) => dispatch({ type: "progress", percent }),
      onResult: (result) => dispatch({ type: "result", result }),
      onError: () => dispatch({ type: "error" }),
    });
    dispatch({ type: "start" });
    runner.current.start({
      seed: valid,
      action: state.choice,
      before,
      after: observedCases(world, valid, decisionWeek + followUp, state.choice),
    });
  }

  function stop() {
    runner.current?.stop();
    dispatch({ type: "stop" });
  }

  function next() {
    const following = nextSeed(seed);
    setSeedText(String(following));
    setSeed(following);
    dispatch({ type: "new" });
  }

  return (
    <CholeraView
      locale={locale}
      texts={texts}
      state={state}
      seedText={seedText}
      cases={after ?? before}
      revealed={state.revealed ? world.name : null}
      twin={twin}
      seedInput={seedInput}
      on={{
        choose: (choice) => dispatch({ type: "choose", choice }),
        seed: changeSeed,
        run,
        stop,
        next,
        reveal: () => dispatch({ type: "reveal" }),
        twin: setTwin,
      }}
    />
  );
}
