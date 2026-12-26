import { xoshiro128pp, xoshiroState } from "../three-sat/random";
import { expectedCases, type ActionName, type World, type WorldName } from "./model";

/**
 * Hasard et cas déclarés (cahier, annexe G ; dépôt de référence, `rng.py` et `scenarios.py`).
 * Un flux par usage : ajouter une semaine ne change aucun autre tirage.
 */
export const usages = { world: 0, districtA: 1, districtB: 2, estimate: 3 } as const;

export type Usage = (typeof usages)[keyof typeof usages];

/** Clé de 64 bits : graine × 2³² + 3 × 2²⁴ + usage × 2⁸ + étape. */
export function choleraKey(seed: number, usage: Usage, stage: number): bigint {
  return BigInt(seed) * BigInt(2 ** 32) + BigInt(3 * 2 ** 24 + usage * 2 ** 8 + stage);
}

/** Flux de sorties entières de 0 à 2³² − 1 (générateur de l'annexe D.2). */
export function choleraStream(seed: number, usage: Usage, stage: number): () => number {
  return xoshiro128pp(xoshiroState(choleraKey(seed, usage, stage)));
}

/** Nombre uniforme strictement entre 0 et 1, sans danger dans un logarithme. */
export const uniform = (next: () => number) => (next() + 0.5) / 4294967296.0;

/** Tirage de Poisson : arrivées d'un processus de taux 1 avant l'instant `mean`. */
export function poisson(next: () => number, mean: number): number {
  let count = 0;
  let time = -Math.log(uniform(next));
  while (time < mean) {
    count += 1;
    time -= Math.log(uniform(next));
  }
  return count;
}

/** Tirage gamma de forme entière et d'échelle 1 : somme de tirages exponentiels. */
export function gammaInteger(next: () => number, shape: number): number {
  let total = 0.0;
  for (let k = 0; k < shape; k++) total -= Math.log(uniform(next));
  return total;
}

/** Bruit des déclarations : loi binomiale négative de paramètre k = 20. */
export const noiseK = 20;

/** Épidémie tirée par la graine. */
export function hiddenWorld(seed: number): WorldName {
  return uniform(choleraStream(seed, usages.world, 0)) < 0.5 ? "water" : "contact";
}

/** Cas déclarés de chaque semaine, quartier A puis quartier B : une loi de Poisson mélangée par une loi gamma. */
export function observedCases(world: World, seed: number, weeks: number, action: ActionName): [number[], number[]] {
  const expected = expectedCases(world, weeks, action);
  const district = (means: Float64Array, usage: Usage) =>
    Array.from(means, (mean, week) => {
      const next = choleraStream(seed, usage, week);
      const noise = gammaInteger(next, noiseK) / noiseK;
      return poisson(next, mean * noise);
    });
  return [district(expected[0], usages.districtA), district(expected[1], usages.districtB)];
}
