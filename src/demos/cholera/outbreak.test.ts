import { describe, expect, it } from "vitest";
import { list, part, tableRows } from "@/test/cholera";
import { worlds, type ActionName, type WorldName } from "./model";
import { choleraKey, choleraStream, hiddenWorld, observedCases, uniform, usages } from "./outbreak";

describe("hasard (annexe G)", () => {
  it("la clé vaut graine × 2³² + 3 × 2²⁴ + usage × 2⁸ + étape", () => {
    expect(choleraKey(2026, usages.world, 0)).toBe(BigInt(2026) * BigInt(2 ** 32) + BigInt(3 * 2 ** 24));
    expect(choleraKey(999_999, usages.estimate, 13)).toBe(
      BigInt(999_999) * BigInt(2 ** 32) + BigInt(3 * 2 ** 24 + 3 * 2 ** 8 + 13),
    );
    expect(usages).toEqual({ world: 0, districtA: 1, districtB: 2, estimate: 3 });
  });

  const generator = part("**Hasard**", "**Épidémie cachée**");

  it.each([
    [2026, 0, 0],
    [2026, 1, 8],
    [1, 3, 9],
  ] as const)("graine %i, usage %i, étape %i : trois premières sorties", (seed, usage, stage) => {
    const next = choleraStream(seed, usage, stage);
    const outputs = [next(), next(), next()].join(" ; ");
    expect(generator.toLowerCase()).toContain(`graine ${seed}, usage ${usage}, étape ${stage} : ${outputs}.`);
  });

  it("nombre uniforme : (r + 0,5) / 2³², jamais 0 ni 1", () => {
    expect(uniform(() => 0)).toBe(0.5 / 2 ** 32);
    expect(uniform(() => 2 ** 32 - 1)).toBe(1 - 0.5 / 2 ** 32);
    expect(uniform(() => 2 ** 32 - 1)).toBeLessThan(1);
  });
});

describe("épidémie cachée (annexe G)", () => {
  const line = part("**Épidémie cachée**", "**Modèle**");
  const seeds = (text: string) => text.match(/\d+/g)!.map(Number);
  const [water, contact] = line.split("« contact »").map(seeds);

  it("graines « eau » et « contact » du cahier", () => {
    expect(water).toEqual([1, 4, 7, 8, 2026]);
    expect(contact).toEqual([2, 3, 5, 6, 9, 10, 11, 12]);
    for (const seed of water) expect(hiddenWorld(seed)).toBe("water");
    for (const seed of contact) expect(hiddenWorld(seed)).toBe("contact");
  });
});

describe("cas observés (annexe G, tableau des estimations)", () => {
  const rows = tableRows(part("**Cas observés et estimations"));

  it("a huit lignes", () => {
    expect(rows).toHaveLength(8);
  });

  it.each(rows)("%s, graine %s, %s semaines, action %s", (world, seed, weeks, action, ...rest) => {
    const [caseA, caseB] = rest.slice(3);
    const observed = observedCases(worlds[world as WorldName], Number(seed), Number(weeks), action as ActionName);
    expect(observed).toEqual([list(caseA), list(caseB)]);
  });

  it.each([1, 2, 2026, 999_999])("graine %i : les 9 premières semaines ne dépendent pas de l'action", (seed) => {
    for (const world of [worlds.water, worlds.contact]) {
      const [noneA, noneB] = observedCases(world, seed, 9, "none");
      for (const action of ["water", "contact", "compare"] as const) {
        const [caseA, caseB] = observedCases(world, seed, 13, action);
        expect(caseA.slice(0, 9)).toEqual(noneA);
        expect(caseB.slice(0, 9)).toEqual(noneB);
      }
    }
  });
});
