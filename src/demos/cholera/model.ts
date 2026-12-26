/**
 * Modèle SIWR adimensionné de Tien et Earn (2010, équation 2), sans naissances ni décès (cahier,
 * annexe G) :
 *
 *   ds/dt = −(β_I i + β_W w) s ; di/dt = (β_I i + β_W w) s − γ i ; dw/dt = ξ (i − w).
 *
 * Mêmes formules et même ordre des opérations que le dépôt Python de référence
 * `cholera-water-or-contact` (`src/cholera_wc/model.py` et `scenarios.py`).
 */

/** Vitesse de guérison (par jour) : 4 jours d'infection en moyenne. */
export const gamma = 0.25;
/** Runge-Kutta d'ordre 4, pas d'une demi-journée. */
export const stepsPerWeek = 14;

/**
 * Nouvelles infections de chaque semaine, en part de la population, écrites dans `out` (une case
 * par semaine). À partir de l'indice de semaine `start`, les deux transmissions sont multipliées par
 * `waterFactor` et `contactFactor` ; `start = -1` : aucune action. Aucune allocation : l'estimation
 * appelle cette fonction des centaines de milliers de fois.
 */
export function weeklyInfections(
  out: Float64Array,
  betaI: number,
  betaW: number,
  xi: number,
  i0: number,
  start: number,
  waterFactor: number,
  contactFactor: number,
): Float64Array {
  const h = 7.0 / stepsPerWeek;
  let s = 1.0 - i0;
  let i = i0;
  let w = 0.0;
  for (let week = 0; week < out.length; week++) {
    const acting = 0 <= start && start <= week;
    const bi = acting ? betaI * contactFactor : betaI;
    const bw = acting ? betaW * waterFactor : betaW;
    const sBefore = s;
    for (let step = 0; step < stepsPerWeek; step++) {
      // n : nouvelles infections par jour.
      const n1 = (bi * i + bw * w) * s;
      const i1 = n1 - gamma * i;
      const w1 = xi * (i - w);
      let sa = s - (h / 2) * n1;
      let ia = i + (h / 2) * i1;
      let wa = w + (h / 2) * w1;
      const n2 = (bi * ia + bw * wa) * sa;
      const i2 = n2 - gamma * ia;
      const w2 = xi * (ia - wa);
      sa = s - (h / 2) * n2;
      ia = i + (h / 2) * i2;
      wa = w + (h / 2) * w2;
      const n3 = (bi * ia + bw * wa) * sa;
      const i3 = n3 - gamma * ia;
      const w3 = xi * (ia - wa);
      sa = s - h * n3;
      ia = i + h * i3;
      wa = w + h * w3;
      const n4 = (bi * ia + bw * wa) * sa;
      const i4 = n4 - gamma * ia;
      const w4 = xi * (ia - wa);
      s -= (h / 6) * (n1 + 2 * n2 + 2 * n3 + n4);
      i += (h / 6) * (i1 + 2 * i2 + 2 * i3 + i4);
      w += (h / 6) * (w1 + 2 * w2 + 2 * w3 + w4);
    }
    out[week] = sBefore - s;
  }
  return out;
}

/** R₀ : nombre moyen d'infections causées par un cas au début. */
export const reproductionNumber = (betaI: number, betaW: number) => (betaI + betaW) / gamma;

/** p : part de la transmission qui passe par l'eau. */
export const waterShare = (betaI: number, betaW: number) => betaW / (betaI + betaW);

/** Vitesse de croissance du début (par jour) : plus grande racine de λ + γ = β_I + β_W ξ / (ξ + λ). */
export function growthRate(betaI: number, betaW: number, xi: number): number {
  const b = xi + gamma - betaI;
  const c = xi * (gamma - betaI - betaW);
  return (-b + Math.sqrt(b * b - 4 * c)) / 2;
}

/** Habitants de chaque quartier. */
export const population = 100_000;
/** 9 semaines observées avant la décision : l'action commence à la semaine 10 (indice 9). */
export const decisionWeek = 9;
/** Semaines observées après la décision. */
export const followUp = 4;
/** Une action laisse 20 % de la transmission qu'elle vise. */
export const effect = 0.2;
/** Le quartier B commence avec moins d'infections que le quartier A. */
export const districtBStart = 0.6;

export type WorldName = "water" | "contact";

export type World = {
  name: WorldName;
  betaI: number;
  betaW: number;
  xi: number;
  /** Part infectée au départ, quartier A. */
  i0: number;
  /** Part des infections déclarées, ρ. */
  reporting: number;
};

/** Les deux épidémies : valeurs illustratives, choisies pour que les deux courbes se ressemblent. */
export const worlds: Record<WorldName, World> = {
  water: { name: "water", betaI: 0.05, betaW: 0.4, xi: 0.25, i0: 1.0e-4, reporting: 0.1 },
  contact: { name: "contact", betaI: 0.303, betaW: 0.05, xi: 0.7, i0: 3.05e-5, reporting: 0.141 },
};

type Factors = readonly [water: number, contact: number];

/** Action → facteurs (eau, contact) du quartier A, puis du quartier B. */
export const actions = {
  none: [
    [1, 1],
    [1, 1],
  ],
  water: [
    [effect, 1],
    [effect, 1],
  ],
  contact: [
    [1, effect],
    [1, effect],
  ],
  compare: [
    [effect, 1],
    [1, 1],
  ],
} as const satisfies Record<string, readonly [Factors, Factors]>;

export type ActionName = keyof typeof actions;

/** Cas déclarés moyens de chaque semaine, quartier A puis quartier B. */
export function expectedCases(world: World, weeks: number, action: ActionName): [Float64Array, Float64Array] {
  const [factorsA, factorsB] = actions[action];
  const district = ([water, contact]: Factors, i0: number) => {
    const values = weeklyInfections(
      new Float64Array(weeks),
      world.betaI,
      world.betaW,
      world.xi,
      i0,
      decisionWeek,
      water,
      contact,
    );
    const scale = world.reporting * population;
    return values.map((value) => scale * value);
  };
  return [district(factorsA, world.i0), district(factorsB, world.i0 * districtBStart)];
}

/** Durée suivie pour les épidémies jumelles. */
export const twinWeeks = 30;

/** Part des cas moyens du quartier A qui reste avec l'action, sur 30 semaines. */
export function remainingShare(world: World, action: ActionName): number {
  const total = (values: Float64Array) => values.reduce((sum, value) => sum + value, 0);
  return total(expectedCases(world, twinWeeks, action)[0]) / total(expectedCases(world, twinWeeks, "none")[0]);
}
