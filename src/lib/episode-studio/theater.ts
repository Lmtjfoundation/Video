import type { EpisodePlan } from "./plan";

/**
 * Theater: what a cinema release has that a social video doesn't. The opening studio title, and the end credits that
 * roll over the last of the score. Pure, so tests pin it down; the drawing is in scripts/episode/finish.py.
 */

export const DEFAULT_STUDIO = "VUEIO PICTURES";

/** A studio name for the opening title: capitals, letters, digits and simple punctuation, up to 32 characters. */
export function cleanStudio(name: unknown): string | undefined {
  const s = String(name ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9 &.'-]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 32)
    .trim();
  return s.length >= 2 ? s : undefined;
}

/** One line of the credits roll, drawn top to bottom. */
export type CreditLine =
  | { kind: "title"; text: string }
  | { kind: "subtitle"; text: string }
  | { kind: "heading"; text: string }
  | { kind: "pair"; left: string; right: string }
  | { kind: "line"; text: string }
  | { kind: "space" };

/**
 * The end credits: the film's title, its characters (there are no actors to credit), how it was made, and the fiction
 * notice. Only what is true of every Episode Studio film; nothing is invented.
 */
export function creditsRoll(plan: EpisodePlan, o: { engine?: "gemini" | "own"; writersRoom?: boolean }): CreditLine[] {
  const out: CreditLine[] = [{ kind: "title", text: plan.series.toUpperCase() }];
  if (plan.title && plan.title.toUpperCase() !== plan.series.toUpperCase()) out.push({ kind: "subtitle", text: plan.title });
  out.push({ kind: "space" }, { kind: "space" });
  if (plan.cast.length) {
    out.push({ kind: "heading", text: "CHARACTERS" });
    for (const c of plan.cast) out.push({ kind: "pair", left: c.name, right: c.role.replace(/\s*·\s*/g, " · ") });
    out.push({ kind: "space" });
  }
  out.push(
    { kind: "heading", text: "MADE WITH VUEIO" },
    { kind: "pair", left: "Story & screenplay", right: o.writersRoom ? "Vueio Writers Room" : "Vueio Episode Studio" },
    { kind: "pair", left: "Picture", right: o.engine === "gemini" ? "4K cinema camera" : "Vueio Video Engine" },
    { kind: "pair", left: "Voices, score & sound", right: "Vueio" },
    { kind: "pair", left: "Finishing", right: "Vueio 4K finish" },
    { kind: "space" },
    { kind: "space" },
    { kind: "line", text: "This is a work of fiction. The characters and events are invented;" },
    { kind: "line", text: "any resemblance to real people or events is coincidental." },
  );
  return out;
}
