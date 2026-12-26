import { describe, expect, it } from "vitest";
import { decimal, part, tableRows } from "@/test/cholera";
import {
  actions,
  decisionWeek,
  expectedCases,
  growthRate,
  remainingShare,
  reproductionNumber,
  waterShare,
  weeklyInfections,
  worlds,
  type ActionName,
  type WorldName,
} from "./model";

const sum = (values: Float64Array, from = 0) => values.slice(from).reduce((total, value) => total + value, 0);

describe("modèle (annexe G, tableau « Modèle »)", () => {
  const rows = tableRows(part("**Modèle**", "**Cas moyens**"));

  it("a deux lignes", () => {
    expect(rows.map(([name]) => name)).toEqual(["eau", "contact"]);
  });

  it.each(rows)("épidémie %s : R₀, p, λ et λ avec β_W × 0,2", (name, r0, p, before, after) => {
    const { betaI, betaW, xi } = worlds[name === "eau" ? "water" : "contact"];
    expect(reproductionNumber(betaI, betaW).toFixed(6)).toBe(decimal(r0).toFixed(6));
    expect(waterShare(betaI, betaW).toFixed(6)).toBe(decimal(p).toFixed(6));
    expect(growthRate(betaI, betaW, xi).toFixed(6)).toBe(decimal(before).toFixed(6));
    expect(growthRate(betaI, betaW * 0.2, xi).toFixed(6)).toBe(decimal(after).toFixed(6));
  });
});

describe("cas moyens (annexe G, tableau « Cas moyens »)", () => {
  const rows = tableRows(part("**Cas moyens**", "Cas moyens du quartier A sans action"));

  it("a huit lignes", () => {
    expect(rows).toHaveLength(8);
  });

  it.each(rows)("%s, action %s : semaines 10 à 13 et part restante en A", (world, action, a, b, shown, left) => {
    const [caseA, caseB] = expectedCases(worlds[world as WorldName], 13, action as ActionName);
    expect(sum(caseA, decisionWeek)).toBeCloseTo(decimal(a), 4);
    expect(sum(caseB, decisionWeek)).toBeCloseTo(decimal(b), 4);
    expect(Math.round(sum(caseA, decisionWeek) + sum(caseB, decisionWeek))).toBe(decimal(shown));
    expect(remainingShare(worlds[world as WorldName], action as ActionName)).toBeCloseTo(decimal(left), 4);
  });

  it("quartier A sans action, semaines 1, 9, 13 et 30", () => {
    const line = part("Cas moyens du quartier A sans action", "Parts affichées");
    const [, water, contact] = line.split(/ eau | contact /);
    for (const [name, text] of [
      ["water", water],
      ["contact", contact],
    ] as const) {
      const expected = text.trim().replace(/\.$/, "").split(";").slice(0, 4).map(decimal);
      const [caseA] = expectedCases(worlds[name], 30, "none");
      [0, 8, 12, 29].forEach((week, index) => expect(caseA[week]).toBeCloseTo(expected[index], 4));
    }
  });

  it("parts affichées pour les épidémies jumelles", () => {
    expect(part("Parts affichées", "**Cas observés")).toContain(
      "traiter l'eau, 11 % et 74 % ; réduire les contacts, 91 % et 10 %",
    );
    const percent = (world: WorldName, action: ActionName) => Math.round(100 * remainingShare(worlds[world], action));
    expect([percent("water", "water"), percent("contact", "water")]).toEqual([11, 74]);
    expect([percent("water", "contact"), percent("contact", "contact")]).toEqual([91, 10]);
  });
});

describe("actions", () => {
  it("une action supprime 80 % de la transmission qu'elle vise, dans les quartiers choisis", () => {
    expect(actions).toEqual({
      none: [
        [1, 1],
        [1, 1],
      ],
      water: [
        [0.2, 1],
        [0.2, 1],
      ],
      contact: [
        [1, 0.2],
        [1, 0.2],
      ],
      compare: [
        [0.2, 1],
        [1, 1],
      ],
    });
  });

  it.each(["water", "contact"] as const)("épidémie %s : rien ne change avant la semaine 10", (name) => {
    const [noneA, noneB] = expectedCases(worlds[name], 13, "none");
    for (const action of ["water", "contact", "compare"] as const) {
      const [caseA, caseB] = expectedCases(worlds[name], 13, action);
      expect(caseA.slice(0, 9)).toEqual(noneA.slice(0, 9));
      expect(caseB.slice(0, 9)).toEqual(noneB.slice(0, 9));
      expect(caseA[9]).not.toBe(noneA[9]);
    }
  });

  it("le quartier B commence avec 0,6 fois les infections du quartier A", () => {
    const { betaI, betaW, xi, i0 } = worlds.water;
    const [, caseB] = expectedCases(worlds.water, 5, "none");
    const direct = weeklyInfections(new Float64Array(5), betaI, betaW, xi, i0 * 0.6, decisionWeek, 1, 1);
    expect(caseB).toEqual(direct.map((value) => 0.1 * 100_000 * value));
  });
});
