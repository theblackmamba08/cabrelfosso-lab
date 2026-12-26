import { describe, expect, it } from "vitest";
import { actionLineX, bar, caseTicks, gapToPeak, percentAt, plot, weekAt, yAt } from "./chart";
import { expectedCases, worlds } from "./model";

describe("graduations des cas (axe vertical à partir de 0)", () => {
  it.each([
    [0, [0, 5, 10]],
    [3, [0, 5, 10]],
    [10, [0, 5, 10]],
    [11, [0, 5, 10, 15]],
    [266, [0, 100, 200, 300]],
    [775, [0, 200, 400, 600, 800]],
    [1189, [0, 500, 1000, 1500]],
    [6000, [0, 2000, 4000, 6000]],
  ])("maximum %d → %o", (max, ticks) => {
    expect(caseTicks(max)).toEqual(ticks);
  });

  it("le haut de l'axe couvre toujours le maximum, avec 3 à 6 intervalles", () => {
    for (let max = 0; max < 20_000; max += 7) {
      const ticks = caseTicks(max);
      expect(ticks.at(-1)!).toBeGreaterThanOrEqual(max);
      expect(ticks.length - 1).toBeGreaterThanOrEqual(2);
      expect(ticks.length - 1).toBeLessThanOrEqual(6);
    }
  });
});

describe("positions dans le repère du SVG", () => {
  it("semaine 1 au bord gauche, dernière semaine au bord droit", () => {
    expect(weekAt(1, 13)).toBe(plot.left);
    expect(weekAt(13, 13)).toBe(plot.left + plot.width);
    expect(weekAt(30, 30)).toBe(plot.left + plot.width);
  });

  it("trait de l'action entre les semaines 9 et 10", () => {
    expect(actionLineX(13)).toBe((weekAt(9, 13) + weekAt(10, 13)) / 2);
  });

  it("0 en bas, le haut de l'axe en haut", () => {
    expect(yAt(0, 600)).toBe(plot.top + plot.height);
    expect(yAt(600, 600)).toBe(plot.top);
  });

  it("échelle des intervalles : 0 à 100 %", () => {
    expect(percentAt(0)).toBe(bar.left);
    expect(percentAt(1)).toBe(bar.left + bar.width);
    expect(percentAt(0.5)).toBe(bar.left + bar.width / 2);
  });
});

describe("épidémies jumelles sans action (annexe G)", () => {
  it("l'écart entre les deux courbes ne dépasse jamais 2,2 % du pic", () => {
    const [water] = expectedCases(worlds.water, 30, "none");
    const [contact] = expectedCases(worlds.contact, 30, "none");
    expect((100 * gapToPeak(water, contact)).toFixed(1)).toBe("2.2");
  });
});

describe("place des textes", () => {
  it("le titre de l'axe vertical tient au-dessus de la zone de tracé, même en texte de 26 unités", () => {
    expect(plot.top - 16 - 26).toBeGreaterThanOrEqual(0);
  });
});
