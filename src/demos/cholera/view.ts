import type { Locale } from "@/i18n/config";
import { fill } from "../fill";
import type { Interval } from "./estimate";
import { decisionWeek, expectedCases, remainingShare, worlds, type ActionName, type WorldName } from "./model";

/** Nombre de cas : entier, avec séparateur de milliers. */
export const formatCount = (value: number, locale: Locale) => new Intl.NumberFormat(locale).format(Math.round(value));

/** Part de 0 à 1 en pourcentage entier. */
export const percentOf = (share: number) => Math.round(100 * share);

/** « 55 % » avec une espace insécable en français, « 55% » en anglais. */
export const formatPercent = (value: number, locale: Locale) => (locale === "fr" ? `${value} %` : `${value}%`);

const sum = (values: readonly number[], from = 0) => values.slice(from).reduce((total, value) => total + value, 0);

/** Une phrase par semaine affichée : « Semaine {semaine} : {a} cas déclarés… ». */
export function weekSummaries(cases: readonly [readonly number[], readonly number[]], template: string, locale: Locale) {
  const [caseA, caseB] = cases;
  return caseA.map((a, k) => {
    const week = String(k + 1);
    return fill(template, { semaine: week, week, a: formatCount(a, locale), b: formatCount(caseB[k], locale) });
  });
}

/** Cas déclarés pendant l'action, semaines 10 à 13, dans chaque quartier. */
export function casesDuringAction(cases: readonly [readonly number[], readonly number[]], template: string, locale: Locale) {
  const [caseA, caseB] = cases;
  return fill(template, {
    a: formatCount(sum(caseA, decisionWeek), locale),
    b: formatCount(sum(caseB, decisionWeek), locale),
  });
}

/** « entre {bas} % et {haut} %, valeur centrale {milieu} % ». */
export function intervalText({ low, middle, high }: Interval, template: string) {
  const [bas, milieu, haut] = [low, middle, high].map((share) => String(percentOf(share)));
  return fill(template, { bas, milieu, haut, low: bas, middle: milieu, high: haut });
}

/** Cas déclarés moyens des deux quartiers, semaines 10 à 13, pour chaque décision. */
export function averageRows(world: WorldName, locale: Locale) {
  return (["none", "water", "contact", "compare"] as const).map((action) => {
    const [caseA, caseB] = expectedCases(worlds[world], decisionWeek + 4, action);
    const total = sum(Array.from(caseA), decisionWeek) + sum(Array.from(caseB), decisionWeek);
    return { action, cases: formatCount(total, locale) };
  });
}

export type TwinAction = Extract<ActionName, "none" | "water" | "contact">;

/** Résumé des épidémies jumelles : part des cas qui reste dans chacune, ou l'écart sans action. */
export function twinSummary(action: TwinAction, texts: { summary: string; summaryNone: string }) {
  if (action === "none") return texts.summaryNone;
  const [water, contact] = (["water", "contact"] as const).map((world) =>
    String(percentOf(remainingShare(worlds[world], action))),
  );
  return fill(texts.summary, { eau: water, water, contact });
}
