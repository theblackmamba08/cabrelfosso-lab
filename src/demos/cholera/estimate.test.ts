import { describe, expect, it } from "vitest";
import { decimal, list, part, tableRows } from "@/test/cholera";
import { box, EnsembleSampler, estimate, interval, logDensity, sampling, type Cases } from "./estimate";

const rows = tableRows(part("**Cas observés et estimations"));
const tolerance = 1e-6;
const casesOf = (row: string[]): Cases => [list(row[7]), list(row[8])];

const expectInterval = (result: { low: number; middle: number; high: number }, row: string[]) => {
  const [low, middle, high] = row.slice(4, 7).map(decimal);
  expect(Math.abs(result.low - low)).toBeLessThan(tolerance);
  expect(Math.abs(result.middle - middle)).toBeLessThan(tolerance);
  expect(Math.abs(result.high - high)).toBeLessThan(tolerance);
};

describe("estimation de la part de l'eau (annexe G, tableau des estimations)", () => {
  it("réglages de l'annexe G", () => {
    expect(sampling).toEqual({ walkers: 60, candidates: 6000, steps: 6000, burn: 2000, thin: 10 });
  });

  it("a huit lignes", () => {
    expect(rows).toHaveLength(8);
  });

  it.each(rows)(
    "%s, graine %s, %s semaines, action %s : bornes à 5 %, 50 % et 95 %",
    (...row) => {
      const [, seed, , action] = row;
      expectInterval(estimate(casesOf(row), Number(seed), action as "none"), row);
    },
    60_000,
  );

  it("même résultat quelle que soit la taille des tranches", { timeout: 60_000 }, () => {
    const row = rows[1];
    for (const chunk of [37, sampling.steps]) {
      const sampler = new EnsembleSampler(casesOf(row), Number(row[1]), "water");
      let calls = 0;
      while (!sampler.done) {
        sampler.advance(chunk);
        calls++;
      }
      expect(calls).toBe(Math.ceil(sampling.steps / chunk));
      expect(sampler.progress).toBe(1);
      expectInterval(sampler.interval(), row);
    }
  });
});

describe("tours par tranches", () => {
  it("la progression va de 0 à 1 et s'arrête au dernier tour", () => {
    const sampler = new EnsembleSampler(casesOf(rows[0]), 2026, "none", {
      ...sampling,
      candidates: 100,
      steps: 30,
      burn: 10,
    });
    expect(sampler.progress).toBe(0);
    sampler.advance(12);
    expect(sampler.progress).toBeCloseTo(0.4, 12);
    expect(sampler.done).toBe(false);
    sampler.advance(100);
    expect([sampler.progress, sampler.done]).toEqual([1, true]);
    sampler.advance(100);
    expect(sampler.progress).toBe(1);
    // On garde tous les marcheurs un tour sur dix après les tours jetés : 2 tours × 60 marcheurs.
    expect(sampler.kept).toHaveLength(120);
  });

  it("refuse un intervalle avant la fin", () => {
    const sampler = new EnsembleSampler(casesOf(rows[0]), 2026, "none", { ...sampling, candidates: 100 });
    expect(() => sampler.interval()).toThrow();
  });
});

describe("log-densité", () => {
  const cases = casesOf(rows[0]);
  const inside = [2, 0.5, Math.log(0.3), Math.log(1e-5), Math.log(0.1), Math.log(1e-5)];

  it("vaut −∞ hors de la boîte, bornes exclues", () => {
    expect(Number.isFinite(logDensity(Float64Array.from(inside), 0, cases, "none"))).toBe(true);
    for (let j = 0; j < 6; j++) {
      for (const value of [box.low[j], box.high[j], box.low[j] - 1, box.high[j] + 1, Number.NaN]) {
        const theta = Float64Array.from(inside);
        theta[j] = value;
        expect(logDensity(theta, 0, cases, "none")).toBe(-Infinity);
      }
    }
  });

  it("lit les six inconnues à partir d'un décalage", () => {
    const values = Float64Array.from([9, 9, 9, ...inside]);
    expect(logDensity(values, 3, cases, "none")).toBe(logDensity(Float64Array.from(inside), 0, cases, "none"));
  });

  it("boîte de l'annexe G", () => {
    expect(box.low).toEqual([1, 0, Math.log(0.03), Math.log(1e-7), Math.log(0.01), Math.log(1e-7)]);
    expect(box.high).toEqual([4, 1, Math.log(3), Math.log(1e-3), 0, Math.log(1e-3)]);
  });
});

describe("intervalle à 90 %", () => {
  it("rangs ⌊0,05 n⌋, ⌊0,5 n⌋ et ⌊0,95 n⌋ des valeurs triées", () => {
    const values = Float64Array.from({ length: 100 }, (_, k) => (k * 37) % 100);
    expect(interval(values)).toEqual({ low: 5, middle: 50, high: 95 });
    expect(interval(Float64Array.from([3, 1, 2]))).toEqual({ low: 1, middle: 2, high: 3 });
  });

  it("ne modifie pas les valeurs", () => {
    const values = Float64Array.from([3, 1, 2]);
    interval(values);
    expect(Array.from(values)).toEqual([3, 1, 2]);
  });
});
