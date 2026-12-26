/** Résultat de la construction (out/), avant toute mise en ligne. */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import en from "../../src/i18n/messages/en";
import fr from "../../src/i18n/messages/fr";
import { publishedPaths } from "../../src/i18n/published";
import { webAnalyticsToken } from "../../src/lib/analytics";

const out = new URL("../../out/", import.meta.url);
const file = (path: string) => new URL(path, out);
const read = (path: string) => readFileSync(file(path), "utf8");
/** Fichiers des pages publiées. */
const pages = publishedPaths().map((path) => `${path.slice(1)}.html`);
const experiments = [
  "fr/physique/projectile.html",
  "en/physics/projectile.html",
  "fr/physique/pendule-de-newton.html",
  "en/physics/newtons-cradle.html",
  "fr/informatique/transition-de-phase-3-sat.html",
  "en/computing/3-sat-phase-transition.html",
  "fr/physique/refraction.html",
  "en/physics/refraction.html",
  "fr/informatique/pensez-a-un-nombre.html",
  "en/computing/think-of-a-number.html",
  "fr/physique/lentille-convergente.html",
  "en/physics/converging-lens.html",
  "fr/informatique/calculer-pi.html",
  "en/computing/estimating-pi.html",
  "fr/informatique/cholera-eau-ou-contact.html",
  "en/computing/cholera-water-or-contact.html",
];

describe("pages exportées", () => {
  it.each([
    "fr.html",
    "en.html",
    "fr/confidentialite.html",
    "en/privacy.html",
    "fr/physique.html",
    "en/physics.html",
    "fr/informatique.html",
    "en/computing.html",
    ...experiments,
    "404.html",
  ])("%s existe", (path) => {
    expect(existsSync(file(path))).toBe(true);
  });

  it.each([
    "en/confidentialite.html",
    "fr/privacy.html",
    "en/physics/pendule-de-newton.html",
    "fr/physique/newtons-cradle.html",
    "en/physique.html",
    "fr/physics.html",
    "en/informatique.html",
    "fr/computing.html",
    "en/computing/transition-de-phase-3-sat.html",
    "fr/informatique/3-sat-phase-transition.html",
    "fr/physique/transition-de-phase-3-sat.html",
    "en/computing/pensez-a-un-nombre.html",
    "fr/informatique/think-of-a-number.html",
    "en/physics/lentille-convergente.html",
    "fr/physique/converging-lens.html",
    "en/computing/calculer-pi.html",
    "fr/informatique/estimating-pi.html",
    "en/computing/cholera-eau-ou-contact.html",
    "fr/informatique/cholera-water-or-contact.html",
    "index.html",
  ])("%s n’existe pas", (path) => {
    expect(existsSync(file(path))).toBe(false);
  });

  it("chaque page annonce sa langue", () => {
    expect(read("fr/confidentialite.html")).toMatch(/<html lang="fr"/);
    expect(read("en/privacy.html")).toMatch(/<html lang="en"/);
  });

  it("aucun marqueur TODO dans les pages", () => {
    const files = readdirSync(out, { recursive: true, encoding: "utf8" }).filter((name) => /\.(html|txt|xml)$/.test(name));
    expect(files.length).toBeGreaterThanOrEqual(11);
    for (const page of files) expect(read(page.replaceAll("\\", "/")), page).not.toContain("TODO");
  });
});

describe("page 404", () => {
  const html = read("404.html");

  it("est bilingue, avec un lien vers chaque accueil", () => {
    expect(html).toContain("Page introuvable");
    expect(html).toContain("Cette page n’existe pas ou a été déplacée.");
    expect(html).toMatch(/<a [^>]*href="\/fr"[^>]*>Retour à l’accueil du Labo<\/a>/);
    expect(html).toMatch(/<div lang="en"/);
    expect(html).toContain("This page doesn’t exist or has moved.");
    expect(html).toMatch(/<a [^>]*href="\/en"[^>]*>Back to the Lab’s home page<\/a>/);
  });

  it("est noindex, une seule fois, au design du site", () => {
    const robots = [...html.matchAll(/<meta name="robots" content="([^"]*)"/g)].map((m) => m[1]);
    expect(robots).toEqual(["noindex"]);
    expect(html).toContain("dataset.theme");
    expect(html).toMatch(/rel="stylesheet"/);
  });
});

describe("mesure d’audience : l’extrait et son paragraphe vont ensemble", () => {
  const active = webAnalyticsToken !== null;

  it.each(["fr/confidentialite.html", "en/privacy.html"])("%s ne la décrit que si elle est active", (path) => {
    expect(read(path).includes("Cloudflare Web Analytics")).toBe(active);
  });

  it.each([...pages, "404.html"])(
    "%s ne charge l’extrait que si elle est active",
    (path) => {
      expect(read(path).includes("static.cloudflareinsights.com")).toBe(active);
    },
  );
});

describe("fichier technique /_not-found de Next.js (cahier, section 4)", () => {
  it("est gardé, en noindex", () => {
    expect(read("_not-found.html")).toContain('<meta name="robots" content="noindex"/>');
  });

  it("n’est ni dans le sitemap, ni lié depuis une page publiée", () => {
    expect(read("sitemap.xml")).not.toContain("_not-found");
    for (const path of pages) {
      expect(read(path), path).not.toMatch(/href="[^"]*_not-found/);
    }
  });
});

/** Code JavaScript cité par une page (balises et données de Next.js). */
const scripts = (path: string) =>
  [...new Set([...read(path).matchAll(/_next\/static\/chunks\/[\w.~-]+\.js/g)].map((m) => m[0]))].map(read).join("\n");

describe("code des simulations, chargé seulement sur sa page", () => {
  // Chaînes propres à projectile/physics.ts et à newtons-cradle/newtons-cradle-demo.tsx.
  const projectile = "earth:9.8,moon:1.6,mars:3.7";
  const cradle = "aide-restitution";
  // Propre à three-sat-demo.tsx, et constante de SplitMix64 (three-sat/random.ts), gardée par la minification.
  const threeSat = "erreur-graine";
  const solver = /0x9e3779b97f4a7c15/i;
  // Constantes de refraction/optics.ts ; attribut propre à think-of-a-number-demo.tsx.
  const refraction = /water:1\.33,glass:1\.52,diamond:2\.42/;
  const number = "data-number-answers";
  // Attributs propres à converging-lens/lens-figure.tsx et à estimating-pi/pi-figure.tsx.
  const lens = "data-lens-rays";
  const pi = "data-pi-points";
  // Identifiant propre à cholera/cholera-demo.tsx ; message propre à cholera/estimate.ts (code du Worker).
  const cholera = "cholera-aide-choix";
  const estimate = "Estimation inachevée";

  it.each([
    "fr.html",
    "en.html",
    "fr/physique.html",
    "en/physics.html",
    "fr/informatique.html",
    "en/computing.html",
    "fr/confidentialite.html",
  ])("%s : aucun", (path) => {
    expect(scripts(path).length).toBeGreaterThan(1000);
    expect(scripts(path)).not.toContain(projectile);
    expect(scripts(path)).not.toContain(cradle);
    expect(scripts(path)).not.toContain(threeSat);
    expect(scripts(path)).not.toMatch(solver);
    expect(scripts(path)).not.toMatch(refraction);
    expect(scripts(path)).not.toContain(number);
    expect(scripts(path)).not.toContain(lens);
    expect(scripts(path)).not.toContain(pi);
    expect(scripts(path)).not.toContain(cholera);
    expect(scripts(path)).not.toContain(estimate);
  });

  it.each(experiments)("%s : le sien seulement", (path) => {
    expect(scripts(path).includes(projectile)).toBe(path.includes("projectile"));
    expect(scripts(path).includes(cradle)).toBe(/pendule|cradle/.test(path));
    expect(scripts(path).includes(threeSat)).toBe(path.includes("3-sat"));
    expect(scripts(path).includes(threeSat)).toBe(path.includes("3-sat"));
    // π et le choléra reprennent le générateur de 3-SAT (SplitMix64), pas son solveur.
    expect(solver.test(scripts(path))).toBe(/3-sat|-pi|cholera/.test(path));
    expect(refraction.test(scripts(path))).toBe(path.includes("refraction"));
    expect(scripts(path).includes(number)).toBe(/nombre|number/.test(path));
    expect(scripts(path).includes(lens)).toBe(/lentille|lens/.test(path));
    expect(scripts(path).includes(pi)).toBe(/-pi/.test(path));
    expect(scripts(path).includes(cholera)).toBe(path.includes("cholera"));
    // L'estimation n'est que dans le Worker, chargé à la demande.
    expect(scripts(path)).not.toContain(estimate);
  });

  it.each(experiments)("%s : réglages et résultats déjà dans le HTML, sans JavaScript", (path) => {
    const control = /-pi/.test(path)
      ? /<input[^>]*inputMode="numeric"/
      : /cholera/.test(path)
        ? /<input[^>]*type="radio"/
        : /3-sat|nombre|number/.test(path)
          ? /<select/
          : /<input[^>]*type="range"/;
    expect(read(path)).toMatch(control);
    expect(read(path)).toMatch(/<svg[^>]*role="img"/);
  });
});

describe("expérience 3-SAT", () => {
  it.each([
    ["fr/informatique/transition-de-phase-3-sat.html", fr, "Cette expérience n’apporte pas de réponse à la question P = NP."],
    ["en/computing/3-sat-phase-transition.html", en, "This experiment does not answer the P = NP question."],
  ] as const)("%s : le gabarit, dans l’ordre, et la phrase sur P = NP", (path, messages, sentence) => {
    const html = read(path);
    const t = messages.demos["three-sat"];
    const order = [
      t.subtitle,
      t.intro,
      t.controls.title,
      t.buttons.run,
      t.status.empty,
      t.charts.share,
      t.charts.choices,
      t.steps.title,
      t.problem.title,
      t.threshold.title,
      t.complexity.title,
      t.assumptions.title,
      t.tryThis.title,
      messages.experiment.sources,
      messages.experiment.portfolio,
    ].map((text) => html.indexOf(`>${text}</`));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(html).toContain(sentence);
    // Énigme n° 2 de la graine 2026, déjà dans le HTML ; aucune courbe calculée.
    expect(html).toContain(t.steps.number.replace(/\{.*\}/, "2"));
    expect(html).not.toContain("<polyline");
  });

  // Turbopack démarre le Worker par un fichier du site, auquel la page donne la liste de ses morceaux.
  it("le Web Worker et son code sont des fichiers du site", () => {
    const page = scripts("fr/informatique/transition-de-phase-3-sat.html");
    const [, entry, list] =
      page.match(/"(static\/chunks\/turbopack-worker-[\w.~-]+\.js)",(\[[^\]]*\])/) ?? [];
    const chunks: string[] = JSON.parse(list ?? "[]");
    expect(chunks.length).toBeGreaterThan(0);
    for (const chunk of [entry, ...chunks]) expect(existsSync(file(`_next/${chunk}`)), chunk).toBe(true);
    expect(chunks.map((chunk) => read(`_next/${chunk}`)).join("\n")).toMatch(/0x9e3779b97f4a7c15/i);
    // Pas d'adresse blob: : la CSP (worker-src 'self') la refuserait.
    expect(read(`_next/${entry}`)).not.toContain("blob:");
  });
});

describe("série « découverte » : le gabarit, dans l’ordre, sans JavaScript", () => {
  const inOrder = (html: string, texts: string[]) => {
    const order = texts.map((text) => html.indexOf(`>${text}</`));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  };

  it.each([
    ["fr/physique/refraction.html", fr, "28,9°"],
    ["en/physics/refraction.html", en, "28.9°"],
  ] as const)("%s", (path, messages, angle) => {
    const t = messages.demos.refraction;
    inOrder(read(path), [
      t.title,
      t.intro,
      t.controls.title,
      t.legend.incident,
      t.results.title,
      angle,
      t.laws.title,
      t.assumptions.title,
      t.tryThis.title,
      messages.experiment.sources,
      messages.experiment.portfolio,
    ]);
  });

  it.each([
    ["fr/informatique/pensez-a-un-nombre.html", fr],
    ["en/computing/think-of-a-number.html", en],
  ] as const)("%s", (path, messages) => {
    const t = messages.demos["think-of-a-number"];
    inOrder(read(path), [
      t.title,
      t.subtitle,
      t.intro,
      t.controls.range,
      t.buttons.ready,
      t.how.title,
      t.assumptions.title,
      t.tryThis.title,
      messages.experiment.sources,
      messages.experiment.portfolio,
    ]);
  });
});

describe("suite de la série : le gabarit, dans l’ordre, sans JavaScript", () => {
  const inOrder = (html: string, texts: string[]) => {
    const order = texts.map((text) => html.indexOf(`>${text}</`));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  };

  it.each([
    ["fr/physique/lentille-convergente.html", fr, "7,50\u00a0cm"],
    ["en/physics/converging-lens.html", en, "7.50\u00a0cm"],
  ] as const)("%s", (path, messages, position) => {
    const t = messages.demos["converging-lens"];
    inOrder(read(path), [
      t.title,
      t.intro,
      t.controls.title,
      t.legend.object,
      t.results.title,
      position,
      t.laws.title,
      t.assumptions.title,
      t.tryThis.title,
      messages.experiment.sources,
      messages.experiment.portfolio,
    ]);
  });

  it.each([
    ["fr/informatique/calculer-pi.html", fr],
    ["en/computing/estimating-pi.html", en],
  ] as const)("%s", (path, messages) => {
    const t = messages.demos["estimating-pi"];
    inOrder(read(path), [
      t.title,
      t.subtitle,
      t.intro,
      t.seed.label,
      t.buttons.add100,
      t.legend.inside,
      t.results.title,
      t.empty,
      t.how.title,
      t.assumptions.title,
      t.tryThis.title,
      messages.experiment.sources,
      messages.experiment.portfolio,
    ]);
  });
});

describe("expérience du choléra : le gabarit, dans l’ordre, sans JavaScript", () => {
  it.each([
    ["fr/informatique/cholera-eau-ou-contact.html", fr],
    ["en/computing/cholera-water-or-contact.html", en],
  ] as const)("%s", (path, messages) => {
    const html = read(path);
    const t = messages.demos.cholera;
    const order = [
      t.title,
      t.subtitle,
      t.intro,
      t.notice,
      t.decide.title,
      t.decide.question,
      t.buttons.run,
      t.figure.title,
      t.know.title,
      t.know.empty,
      t.twins.title,
      t.twins.label,
      t.study.title,
      t.how.title,
      t.assumptions.title,
      t.tryThis.title,
      messages.experiment.sources,
      messages.experiment.portfolio,
    ].map((text) => html.indexOf(`>${text}</`));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it.each([
    ["fr/informatique/cholera-eau-ou-contact.html", fr],
    ["en/computing/cholera-water-or-contact.html", en],
  ] as const)("%s : rien d’estimé, l’épidémie cachée absente", (path, messages) => {
    const html = read(path);
    const { know } = messages.demos.cholera;
    // Le DOM, sans les données des scripts : aucune révélation, aucun tableau des cas moyens.
    const dom = html.replace(/<script[\s\S]*?<\/script>/g, "");
    expect(dom).not.toContain("data-result");
    for (const secret of [know.revealed.water, know.revealed.contact, know.table.caption]) expect(dom).not.toContain(secret);
    // Les textes passés au composant contiennent les deux révélations, autant de fois l'une que l'autre :
    // ils ne disent pas laquelle est la bonne.
    const count = (value: string) => html.split(value).length - 1;
    expect(count(know.revealed.water)).toBe(count(know.revealed.contact));
  });

  // Turbopack démarre le Worker par un fichier du site, auquel la page donne la liste de ses morceaux.
  it("le Web Worker et son code sont des fichiers du site", () => {
    const page = scripts("fr/informatique/cholera-eau-ou-contact.html");
    const [, entry, list] = page.match(/"(static\/chunks\/turbopack-worker-[\w.~-]+\.js)",(\[[^\]]*\])/) ?? [];
    const chunks: string[] = JSON.parse(list ?? "[]");
    expect(chunks.length).toBeGreaterThan(0);
    for (const chunk of [entry, ...chunks]) expect(existsSync(file(`_next/${chunk}`)), chunk).toBe(true);
    expect(chunks.map((chunk) => read(`_next/${chunk}`)).join("\n")).toContain("Estimation inachevée");
    expect(read(`_next/${entry}`)).not.toContain("blob:");
  });
});

describe("sous-ensemble grec de JetBrains Mono", () => {
  // π, dans les titres et le texte courant, ne vient pas de JetBrains Mono : il n'appelle pas ce sous-ensemble.
  const greek = /[α-ορ-ωΑ-Ω]/;
  const body = (path: string) => read(path).replace(/<script[\s\S]*?<\/script>/g, "");

  it("est publié, jamais préchargé", () => {
    const media = readdirSync(file("_next/static/media/")).filter((name) => /greek.*\.woff2$/.test(name));
    expect(media).toHaveLength(1);
    for (const path of pages) expect(read(path), path).not.toMatch(/<link[^>]*rel="preload"[^>]*greek/);
  });

  // Le navigateur ne télécharge une police que pour un caractère qu'elle seule contient.
  it("ne sert que sur les pages des expériences qui ont des lettres grecques", () => {
    for (const path of pages) expect(greek.test(body(path)), path).toBe(/projectile|pendule|cradle|3-sat|fr\/physique\/lentille|cholera/.test(path));
  });
});

describe("images de partage", () => {
  it.each(publishedPaths().map((path) => `og${path}.png`))(
    "%s est un PNG de 1200 × 630",
    (path) => {
      const bytes = readFileSync(file(path));
      expect(bytes.subarray(1, 4).toString("latin1")).toBe("PNG");
      expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1200, 630]);
    },
  );

  it("il n’y en a pas d’autre", () => {
    const images = readdirSync(file("og/"), { recursive: true, encoding: "utf8" }).filter((name) => name.endsWith(".png"));
    expect(images).toHaveLength(24);
  });
});

describe("sitemap.xml et robots.txt", () => {
  it("le sitemap liste les vingt-quatre adresses, avec leurs équivalents", () => {
    const xml = read("sitemap.xml");
    expect([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])).toEqual([
      "https://lab.cabrelfosso.com/fr",
      "https://lab.cabrelfosso.com/en",
      "https://lab.cabrelfosso.com/fr/confidentialite",
      "https://lab.cabrelfosso.com/en/privacy",
      "https://lab.cabrelfosso.com/fr/physique",
      "https://lab.cabrelfosso.com/en/physics",
      "https://lab.cabrelfosso.com/fr/informatique",
      "https://lab.cabrelfosso.com/en/computing",
      "https://lab.cabrelfosso.com/fr/physique/projectile",
      "https://lab.cabrelfosso.com/en/physics/projectile",
      "https://lab.cabrelfosso.com/fr/physique/pendule-de-newton",
      "https://lab.cabrelfosso.com/en/physics/newtons-cradle",
      "https://lab.cabrelfosso.com/fr/physique/refraction",
      "https://lab.cabrelfosso.com/en/physics/refraction",
      "https://lab.cabrelfosso.com/fr/physique/lentille-convergente",
      "https://lab.cabrelfosso.com/en/physics/converging-lens",
      "https://lab.cabrelfosso.com/fr/informatique/transition-de-phase-3-sat",
      "https://lab.cabrelfosso.com/en/computing/3-sat-phase-transition",
      "https://lab.cabrelfosso.com/fr/informatique/pensez-a-un-nombre",
      "https://lab.cabrelfosso.com/en/computing/think-of-a-number",
      "https://lab.cabrelfosso.com/fr/informatique/calculer-pi",
      "https://lab.cabrelfosso.com/en/computing/estimating-pi",
      "https://lab.cabrelfosso.com/fr/informatique/cholera-eau-ou-contact",
      "https://lab.cabrelfosso.com/en/computing/cholera-water-or-contact",
    ]);
    expect(xml.match(/<xhtml:link /g)).toHaveLength(72);
    expect(xml).toContain('hreflang="x-default" href="https://lab.cabrelfosso.com/fr/confidentialite"');
  });

  it("robots.txt autorise tout et donne le sitemap", () => {
    const robots = read("robots.txt");
    expect(robots).toMatch(/User-Agent: \*\nAllow: \/\n/i);
    expect(robots).not.toMatch(/Disallow/i);
    expect(robots).toContain("Sitemap: https://lab.cabrelfosso.com/sitemap.xml");
  });
});
