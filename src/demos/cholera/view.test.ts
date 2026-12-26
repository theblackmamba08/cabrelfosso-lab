import { describe, expect, it } from "vitest";
import { decimal, part, tableRows } from "@/test/cholera";
import {
  averageRows,
  casesDuringAction,
  formatCount,
  formatPercent,
  intervalText,
  percentOf,
  twinSummary,
  weekSummaries,
} from "./view";

describe("affichage", () => {
  it("nombres de cas entiers, avec séparateur de milliers", () => {
    expect(formatCount(2851, "en")).toBe("2,851");
    expect(formatCount(2851, "fr").replace(/\s/, " ")).toBe("2 851");
    expect(formatCount(12.6, "en")).toBe("13");
  });

  it("pourcentages arrondis à l'entier", () => {
    expect([percentOf(0.058541865), percentOf(0.960672080), percentOf(0.005)]).toEqual([6, 96, 1]);
    expect([formatPercent(6, "fr"), formatPercent(6, "en")]).toEqual(["6 %", "6%"]);
  });

  it("intervalles de la graine 2026, comme dans « À essayer »", () => {
    const rows = tableRows(part("**Cas observés et estimations"));
    const shown = (index: number) => {
      const [low, middle, high] = rows[index].slice(4, 7).map(decimal);
      return intervalText({ low, middle, high }, "{bas}–{haut} ({milieu})");
    };
    expect([shown(0), shown(1), shown(2)]).toEqual(["6–96 (60)", "67–94 (78)", "78–99 (91)"]);
    expect(intervalText({ low: 0.1, middle: 0.5, high: 0.9 }, "{low} {middle} {high}")).toBe("10 50 90");
  });

  it("une phrase par semaine, et les cas pendant l'action", () => {
    const cases = [
      [0, 2, 5, 18, 20, 56, 41, 224, 266, 118, 44, 19, 1600],
      [2, 2, 3, 7, 5, 21, 47, 93, 187, 73, 35, 12, 11],
    ] as const;
    const lines = weekSummaries(cases, "Week {week}: {a} and {b}.", "en");
    expect(lines).toHaveLength(13);
    expect(lines[12]).toBe("Week 13: 1,600 and 11.");
    expect(weekSummaries(cases, "Semaine {semaine} : {a}", "fr")[0]).toBe("Semaine 1 : 0");
    expect(casesDuringAction(cases, "{a} / {b}", "en")).toBe("1,781 / 131");
  });
});

describe("tableau des cas moyens (annexe G)", () => {
  const rows = tableRows(part("**Cas moyens**", "Cas moyens du quartier A sans action"));

  it.each(["water", "contact"] as const)("épidémie %s : total affiché de chaque décision", (world) => {
    const expected = rows.filter((row) => row[0] === world).map((row) => [row[1], decimal(row[4])]);
    const shown = averageRows(world, "fr").map(({ action, cases }) => [action, decimal(cases)]);
    expect(shown).toEqual(expected);
  });
});

describe("épidémies jumelles", () => {
  const texts = { summary: "{eau} | {water} | {contact}", summaryNone: "sans action" };

  it("parts affichées de l'annexe G", () => {
    expect(twinSummary("water", texts)).toBe("11 | 11 | 74");
    expect(twinSummary("contact", texts)).toBe("91 | 91 | 10");
    expect(twinSummary("none", texts)).toBe("sans action");
  });
});
