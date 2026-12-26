import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "@/i18n/messages/en";
import fr from "@/i18n/messages/fr";
import CholeraDemo, { CholeraView, nextSeed, type ViewProps } from "./cholera-demo";
import { decisionWeek, followUp, worlds } from "./model";
import { observedCases } from "./outbreak";
import { initialState, type State } from "./state";

const messages = { fr, en };
const textsOf = (locale: "fr" | "en") => {
  const { decide, seed, buttons, status, figure, know, twins } = messages[locale].demos.cholera;
  return { decide, seed, buttons, status, figure, know, twins };
};
const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");
const noop = () => {};
/** Boutons radio d'un groupe, quel que soit l'ordre des attributs. */
const radios = (html: string, name: string) =>
  [...html.matchAll(/<input[^>]*>/g)].map((m) => m[0]).filter((input) => input.includes(`name="${name}"`));
/** Bouton dont le texte est donné. */
const button = (html: string, label: string) =>
  [...html.matchAll(/<button([^>]*)>([^<]*)<\/button>/g)].find((m) => text(m[2]).trim() === label)![1];
const on = { choose: noop, seed: noop, run: noop, stop: noop, next: noop, reveal: noop, twin: noop };

const before = observedCases(worlds.water, 2026, decisionWeek, "none");
const after = observedCases(worlds.water, 2026, decisionWeek + followUp, "water");
const result = {
  action: "water" as const,
  before: { low: 0.058541865, middle: 0.599055271, high: 0.96067208 },
  after: { low: 0.673233884, middle: 0.784327769, high: 0.94207994 },
};
const done: State = { ...initialState, choice: "water", result, notice: "done" };

function view(locale: "fr" | "en", props: Partial<ViewProps> = {}) {
  return renderToStaticMarkup(
    <CholeraView
      locale={locale}
      texts={textsOf(locale)}
      state={initialState}
      seedText="2026"
      cases={before}
      revealed={null}
      twin="none"
      on={on}
      {...props}
    />,
  );
}

/** Ce qui trahirait l'épidémie cachée : la révélation et le tableau des cas moyens. */
const secrets = (locale: "fr" | "en") => {
  const { know } = messages[locale].demos.cholera;
  return [know.revealed.water, know.revealed.contact, know.table.caption, know.table.decision];
};

describe.each(["fr", "en"] as const)("expérience du choléra (%s)", (locale) => {
  const t = messages[locale].demos.cholera;

  it("au départ : 9 semaines observées des deux quartiers, aucun choix, rien d'estimé", () => {
    const html = renderToStaticMarkup(<CholeraDemo locale={locale} texts={textsOf(locale)} />);
    expect(html.match(/data-series="a"[^]*?<\/g>/)![0].match(/<circle /g)).toHaveLength(9);
    expect(html.match(/data-series="b"[^]*?<\/g>/)![0].match(/<rect /g)).toHaveLength(9);
    expect(html).toContain("data-action-line");
    expect(radios(html, "cholera-choix").filter((input) => input.includes("checked"))).toHaveLength(0);
    expect(text(html)).toContain(t.know.empty);
    expect(html).not.toContain("data-result");
    for (const secret of secrets(locale)) expect(text(html)).not.toContain(secret);
  });

  it("choix en boutons radio natifs, dans un fieldset avec sa légende", () => {
    const html = view(locale);
    const group = html.match(/<fieldset[^>]*>[^]*?<\/fieldset>/)![0];
    expect(group).toContain(`<legend class="font-semibold">${t.decide.question.replace(/'/g, "&#x27;")}</legend>`);
    expect(radios(group, "cholera-choix").filter((input) => input.includes('type="radio"'))).toHaveLength(3);
    expect(text(group)).toContain(t.decide.choices.compare);
    expect(group).toContain('aria-describedby="cholera-aide-choix"');
  });

  it("pendant un calcul : réglages désactivés, progression visible, « Arrêter » utilisable, rien d'annoncé", () => {
    const html = view(locale, { state: { ...initialState, choice: "contact", status: "running", percent: 42 } });
    expect(html.match(/<fieldset disabled=""/g)).toHaveLength(1);
    expect(html).toMatch(/id="cholera-graine"[^>]*disabled=""/);
    const progress = html.match(/data-progress="">([^<]*)</)![1];
    expect(progress.replace(/ /g, " ")).toBe(locale === "fr" ? "Calcul en cours : 42 %" : "Calculating: 42%");
    expect(button(html, t.buttons.stop)).not.toContain('aria-disabled="true"');
    expect(button(html, t.buttons.run)).toContain('aria-disabled="true"');
    expect(button(html, t.buttons.next)).toContain('aria-disabled="true"');
    expect(html).toMatch(/<p aria-live="polite"><\/p>/);
  });

  it("à la fin : 13 semaines, deux intervalles, annonce « Calcul terminé. »", () => {
    const html = view(locale, { state: done, cases: after });
    expect(html.match(/data-series="a"[^]*?<\/g>/)![0].match(/<circle /g)).toHaveLength(13);
    expect(html.match(/data-interval=""/g)).toHaveLength(2);
    const values = [...html.matchAll(/data-interval=""><p>[^<]*<\/p><p[^>]*>([^<]*)</g)].map((m) =>
      m[1].replace(/ /g, " "),
    );
    expect(values).toEqual(
      locale === "fr"
        ? ["entre 6 % et 96 %, valeur centrale 60 %", "entre 67 % et 94 %, valeur centrale 78 %"]
        : ["between 6% and 96%, central value 60%", "between 67% and 94%, central value 78%"],
    );
    expect(text(html)).toContain(t.status.done);
    expect(text(html).replace(/\s+/g, " ")).toContain(
      locale === "fr"
        ? "de la semaine 10 à la semaine 13 : 197 dans le quartier A, 131 dans le quartier B."
        : "from week 10 to week 13: 197 in district A, 131 in district B.",
    );
  });

  it("l'épidémie cachée n'apparaît nulle part avant « Révéler »", () => {
    const html = view(locale, { state: done, cases: after });
    for (const secret of secrets(locale)) expect(text(html)).not.toContain(secret);
    expect(html).toMatch(/<p aria-live="polite" class="font-semibold"><\/p>/);
    // Les mêmes données et le même résultat donnent la même page, quelle que soit l'épidémie cachée.
    expect(html).not.toMatch(/data-world|hidden-world/);
  });

  it("« Révéler » : la révélation et le tableau des cas moyens, avec caption et en-têtes", () => {
    const html = view(locale, { state: { ...done, revealed: true }, cases: after, revealed: "water" });
    expect(text(html)).toContain(t.know.revealed.water);
    expect(text(html)).not.toContain(t.know.revealed.contact);
    const table = html.match(/<table[^>]*>[^]*?<\/table>/)![0];
    expect(table).toMatch(/<caption[^>]*>[^<]+<\/caption>/);
    expect(table.match(/scope="col"/g)).toHaveLength(2);
    expect(table.match(/scope="row"/g)).toHaveLength(4);
    const counts = [...table.matchAll(/<td[^>]*>([^<]*)<\/td>/g)].map((m) => m[1].replace(/\D/g, ""));
    expect(counts).toEqual(["5983", "324", "4405", "2851"]);
    expect(button(html, t.know.reveal)).toContain('aria-disabled="true"');
  });

  it("graine invalide : message d'erreur relié au champ", () => {
    const html = view(locale, { seedText: "abc" });
    expect(html).toMatch(/aria-invalid="true"/);
    expect(html).toContain('aria-describedby="cholera-erreur-graine cholera-aide-graine"');
    expect(text(html).replace(/ /g, " ")).toContain(t.seed.error.replace(/ /g, " "));
  });

  it("épidémies jumelles : trois actions, deux courbes de 30 semaines, résumé", () => {
    for (const [twin, summary] of [
      ["none", t.twins.summaryNone],
      ["water", locale === "fr" ? "11 %" : "11%"],
      ["contact", locale === "fr" ? "10 %" : "10%"],
    ] as const) {
      const html = view(locale, { twin });
      const inputs = radios(html, "cholera-jumelles");
      expect(inputs).toHaveLength(3);
      expect(inputs.filter((input) => input.includes("checked"))).toEqual([inputs.find((input) => input.includes(`value="${twin}"`))]);
      const twins = html.slice(html.indexOf('data-series="water"'));
      expect(twins.match(/data-series="water"[^]*?<\/g>/)![0].match(/<circle /g)).toHaveLength(30);
      expect(twins.match(/data-series="contact"[^]*?<\/g>/)![0].match(/<rect /g)).toHaveLength(30);
      expect(html.match(/data-twin-summary="">([^<]*)</)![1].replace(/ /g, " ")).toContain(
        summary.replace(/ /g, " "),
      );
    }
  });

  it("figures aux jetons du design system, sans animation", () => {
    const html = view(locale, { state: done, cases: after });
    expect(html).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i);
    const figures = [...html.matchAll(/<svg[^]*?<\/svg>/g)].map((m) => m[0]).join("");
    expect(figures).not.toMatch(/<animate|transition|animation/);
    expect(html).toMatch(/var\(--accent\)/);
  });
});

describe("Nouvelle épidémie", () => {
  it("graine suivante ; après 999 999, retour à 1", () => {
    expect([nextSeed(1), nextSeed(2026), nextSeed(999_999)]).toEqual([2, 2027, 1]);
  });
});
