import { actions, decisionWeek, gamma, population, weeklyInfections, type ActionName } from "./model";
import { choleraStream, noiseK, uniform, usages } from "./outbreak";

/**
 * Estimation bayésienne (cahier, annexe G ; dépôt de référence, `inference.py`) : marche d'ensemble
 * invariante par transformation affine de Goodman et Weare (2010).
 *
 * Inconnues, dans cet ordre : R₀ ; p ; ln ξ ; ln i₀ (A) ; ln ρ ; ln i₀ (B). A priori uniforme dans
 * la boîte, bornes exclues. Connus : γ, l'effet de l'action, k.
 */
export const box = {
  low: [1.0, 0.0, Math.log(0.03), Math.log(1e-7), Math.log(0.01), Math.log(1e-7)],
  high: [4.0, 1.0, Math.log(3.0), Math.log(1e-3), 0.0, Math.log(1e-3)],
} as const;

const dimensions = 6;

export const sampling = { walkers: 60, candidates: 6000, steps: 6000, burn: 2000, thin: 10 } as const;

export type Sampling = { [key in keyof typeof sampling]: number };

/** Cas déclarés observés : quartier A, puis quartier B. */
export type Cases = readonly [readonly number[], readonly number[]];

export type Interval = { low: number; middle: number; high: number };

/** Log-densité a posteriori, à une constante près ; tampons réutilisés, aucune allocation par appel. */
class Likelihood {
  private readonly caseA: Float64Array;
  private readonly caseB: Float64Array;
  private readonly newA: Float64Array;
  private readonly newB: Float64Array;
  private readonly factors: (typeof actions)[ActionName];

  constructor(cases: Cases, action: ActionName) {
    this.caseA = Float64Array.from(cases[0]);
    this.caseB = Float64Array.from(cases[1]);
    this.newA = new Float64Array(this.caseA.length);
    this.newB = new Float64Array(this.caseB.length);
    this.factors = actions[action];
  }

  /** Les six inconnues sont lues dans `theta` à partir de `offset`. */
  at(theta: Float64Array, offset: number): number {
    for (let j = 0; j < dimensions; j++) {
      const value = theta[offset + j];
      if (!(box.low[j] < value && value < box.high[j])) return -Infinity;
    }
    const [[waterA, contactA], [waterB, contactB]] = this.factors;
    const a = this.district(this.caseA, this.newA, theta, offset, Math.exp(theta[offset + 3]), waterA, contactA);
    const b = this.district(this.caseB, this.newB, theta, offset, Math.exp(theta[offset + 5]), waterB, contactB);
    return a + b;
  }

  private district(
    cases: Float64Array,
    out: Float64Array,
    theta: Float64Array,
    offset: number,
    i0: number,
    waterFactor: number,
    contactFactor: number,
  ): number {
    const beta = theta[offset] * gamma;
    const p = theta[offset + 1];
    weeklyInfections(out, beta * (1 - p), beta * p, Math.exp(theta[offset + 2]), i0, decisionWeek, waterFactor, contactFactor);
    const scale = Math.exp(theta[offset + 4]) * population;
    const k = noiseK;
    let total = 0.0;
    for (let week = 0; week < cases.length; week++) {
      const mean = scale * out[week];
      if (!(mean > 0)) return -Infinity;
      total += cases[week] * Math.log(mean / (mean + k)) - k * Math.log1p(mean / k);
    }
    return total;
  }
}

/** Log-densité d'un point (pour les tests ; la marche réutilise une seule `Likelihood`). */
export function logDensity(theta: Float64Array, offset: number, cases: Cases, action: ActionName): number {
  return new Likelihood(cases, action).at(theta, offset);
}

/** Intervalle à 90 % et médiane : valeurs triées de rangs ⌊0,05 n⌋, ⌊0,5 n⌋ et ⌊0,95 n⌋. */
export function interval(values: Float64Array): Interval {
  const ordered = Float64Array.from(values).sort();
  const n = ordered.length;
  const at = (q: number) => ordered[Math.min(n - 1, Math.floor(q * n))];
  return { low: at(0.05), middle: at(0.5), high: at(0.95) };
}

/**
 * Marche d'ensemble, par tranches de tours : le Worker annonce sa progression entre deux tranches,
 * et le résultat ne dépend pas de leur taille. Le constructeur fait les tirages de départ.
 */
export class EnsembleSampler {
  /** Part de l'eau p de chaque marcheur gardé. */
  readonly kept: Float64Array;
  private readonly likelihood: Likelihood;
  private readonly next: () => number;
  private readonly settings: Sampling;
  private readonly x: Float64Array;
  private readonly lp: Float64Array;
  private readonly proposal = new Float64Array(dimensions);
  private step = 0;
  private stored = 0;

  constructor(cases: Cases, seed: number, action: ActionName, settings: Sampling = sampling) {
    this.settings = settings;
    this.likelihood = new Likelihood(cases, action);
    this.next = choleraStream(seed, usages.estimate, cases[0].length);
    const { walkers, candidates, steps, burn, thin } = settings;

    // Départ : les meilleurs de nombreux tirages dans la boîte (tri stable, log-densité décroissante).
    const draws = new Float64Array(candidates * dimensions);
    const values = new Float64Array(candidates);
    for (let c = 0; c < candidates; c++) {
      for (let j = 0; j < dimensions; j++) {
        draws[c * dimensions + j] = box.low[j] + uniform(this.next) * (box.high[j] - box.low[j]);
      }
      values[c] = this.likelihood.at(draws, c * dimensions);
    }
    const order = Array.from({ length: candidates }, (_, c) => c).sort((a, b) =>
      values[a] > values[b] ? -1 : values[a] < values[b] ? 1 : 0,
    );
    this.x = new Float64Array(walkers * dimensions);
    this.lp = new Float64Array(walkers);
    for (let a = 0; a < walkers; a++) {
      const c = order[a];
      this.x.set(draws.subarray(c * dimensions, (c + 1) * dimensions), a * dimensions);
      this.lp[a] = values[c];
    }
    this.kept = new Float64Array(Math.ceil((steps - burn) / thin) * walkers);
  }

  get done(): boolean {
    return this.step >= this.settings.steps;
  }

  /** Part des tours déjà faits, de 0 à 1. */
  get progress(): number {
    return this.step / this.settings.steps;
  }

  /** Fait au plus `count` tours. */
  advance(count: number): void {
    const { walkers, steps, burn, thin } = this.settings;
    const { x, lp, proposal, next } = this;
    const half = walkers / 2;
    const end = Math.min(steps, this.step + count);
    for (; this.step < end; this.step++) {
      for (let a = 0; a < walkers; a++) {
        // Déplacement « étirement » : sur la droite qui mène à un marcheur de l'autre moitié.
        const other = (a < half ? half : 0) + Math.floor(uniform(next) * half);
        const u = 1 + uniform(next);
        const z = (u * u) / 2;
        for (let j = 0; j < dimensions; j++) {
          proposal[j] = x[other * dimensions + j] + z * (x[a * dimensions + j] - x[other * dimensions + j]);
        }
        const value = this.likelihood.at(proposal, 0);
        // Le troisième nombre est tiré même si la proposition sort de la boîte.
        if (Math.log(uniform(next)) < 5 * Math.log(z) + value - lp[a]) {
          x.set(proposal, a * dimensions);
          lp[a] = value;
        }
      }
      if (this.step >= burn && (this.step - burn) % thin === 0) {
        for (let a = 0; a < walkers; a++) this.kept[this.stored++] = x[a * dimensions + 1];
      }
    }
  }

  /** Intervalle de la part de l'eau, une fois tous les tours faits. */
  interval(): Interval {
    if (!this.done) throw new Error("Estimation inachevée");
    return interval(this.kept);
  }
}

/** Tours par tranche : le Worker annonce sa progression entre deux tranches. */
export const chunkSteps = 100;

/** Ce que demande le bouton : les cas observés avant et après la décision. */
export type DecisionCases = { seed: number; action: ActionName; before: Cases; after: Cases };

export type Estimates = { before: Interval; after: Interval };

/**
 * Les deux estimations d'une décision : « avant » (9 semaines, sans action), puis « après »
 * (13 semaines, action choisie). `onProgress` reçoit un pourcentage entier après chaque tranche.
 */
export function estimateBoth(
  { seed, action, before, after }: DecisionCases,
  onProgress: (percent: number) => void,
  settings: Sampling = sampling,
): Estimates {
  const jobs = [
    [before, "none"],
    [after, action],
  ] as const;
  const [first, second] = jobs.map(([cases, jobAction], index) => {
    const sampler = new EnsembleSampler(cases, seed, jobAction, settings);
    while (!sampler.done) {
      sampler.advance(chunkSteps);
      onProgress(Math.floor(((index + sampler.progress) / jobs.length) * 100));
    }
    return sampler.interval();
  });
  return { before: first, after: second };
}

/** Estimation complète, d'un seul tenant. */
export function estimate(cases: Cases, seed: number, action: ActionName, settings: Sampling = sampling): Interval {
  const sampler = new EnsembleSampler(cases, seed, action, settings);
  sampler.advance(settings.steps);
  return sampler.interval();
}
