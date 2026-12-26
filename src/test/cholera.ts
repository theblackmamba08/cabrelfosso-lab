import { between, tableRows } from "./cahier";

/** Valeurs de contrôle du choléra (cahier, annexe G), lues dans le cahier pour les tests. */
export const controlSection = between(
  "#### Valeurs de contrôle du choléra",
  "#### Pour aller plus loin — choléra",
);

/** Partie de la section comprise entre deux repères (le second exclu). */
export function part(start: string, end?: string): string {
  const from = controlSection.indexOf(start);
  if (from === -1) throw new Error(`Repère introuvable : ${start}`);
  const to = end === undefined ? controlSection.length : controlSection.indexOf(end, from + start.length);
  if (to === -1) throw new Error(`Repère introuvable : ${end}`);
  return controlSection.slice(from, to);
}

/** Nombre écrit à la française : « −0,081386 », « 5 983 ». */
export const decimal = (text: string) => Number(text.replace(/\s/g, "").replace("−", "-").replace(",", "."));

/** Liste « 0 ; 2 ; 5 » du cahier. */
export const list = (text: string) => text.split(";").map((value) => decimal(value));

export { tableRows };
