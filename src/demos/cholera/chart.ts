import { decisionWeek } from "./model";

/** Zone de tracé, dans le repère du SVG (viewBox 0 0 560 300) ; au-dessus, la place du titre de l'axe vertical. */
export const plot = { left: 84, top: 44, width: 456, height: 188 } as const;

export const viewBox = { width: 560, height: 300 } as const;

const bottom = plot.top + plot.height;

/** Graduations de l'axe des cas : pas de 1, 2 ou 5 × 10ⁿ, au plus 4 intervalles, haut au moins 10. */
export function caseTicks(max: number): number[] {
  const top = Math.max(max, 10);
  let step = 1;
  for (let k = 1; Math.ceil(top / step) > 4; k++) step = [1, 2, 5][k % 3] * 10 ** Math.floor(k / 3);
  return Array.from({ length: Math.ceil(top / step) + 1 }, (_, index) => index * step);
}

/** Abscisse d'une semaine (de 1 à `weeks`). */
export const weekAt = (week: number, weeks: number) => plot.left + ((week - 1) / (weeks - 1)) * plot.width;

/** Trait vertical entre la dernière semaine observée avant la décision et la première de l'action. */
export const actionLineX = (weeks: number) => (weekAt(decisionWeek, weeks) + weekAt(decisionWeek + 1, weeks)) / 2;

/** Ordonnée d'un nombre de cas, de 0 (en bas) à `top`. */
export const yAt = (value: number, top: number) => bottom - (value / top) * plot.height;

/** Échelle des intervalles, de 0 à 100 % : marges assez larges pour les graduations « 0 % » et « 100 % ». */
export const bar = { left: 40, width: 480 } as const;

/** Abscisse d'une part, de 0 à 1, sur l'échelle des intervalles. */
export const percentAt = (share: number) => bar.left + share * bar.width;

/** Plus grand écart entre deux courbes, rapporté au plus haut des deux pics. */
export function gapToPeak(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let gap = 0;
  let peak = 0;
  for (let k = 0; k < a.length; k++) {
    gap = Math.max(gap, Math.abs(a[k] - b[k]));
    peak = Math.max(peak, a[k], b[k]);
  }
  return gap / peak;
}
