// Puts a course together from its parts. Every course folder calls this once.
import { readFileSync } from 'node:fs';
const pausesOf = id => { try { return JSON.parse(readFileSync(new URL(`../public/media/${id}/pauses.json`, import.meta.url))); } catch { return {}; } }; // empty until the videos are made

// Lab rubric: four parts, 0–4 points each.
const rubric = [
  ['data', 'Data', 'The table is complete, with units and clear observations.'],
  ['claim', 'Claim', 'The claim answers the lab question.'],
  ['evidence', 'Evidence', 'Numbers or observations from the table support the claim.'],
  ['reasoning', 'Reasoning', 'Science ideas and vocabulary explain why the evidence fits.'],
];
/** `codes` says which practice standards each part of "Go further" teaches. */
export function build({ id, modules, exam, checks, more, codes, deeper = {}, ...rest }) {
  const pauses = pausesOf(id), list = modules.map(m => ({
    ...m, media: `/media/${id}/${m.id}`, video: [...m.video, ...(deeper[m.id] ?? [])], checks: checks[m.id], exam: exam[m.id], pauses: pauses[m.id] ?? [],
    more: { ...more[m.id], codes: { ...codes, theme: [more[m.id].theme[0]] } },
  }));
  /** Every question in an assessment. `key` is 'quiz', 'test', 'exam' (the module's final test) or 'final' (the course final exam). */
  const questionsFor = (moduleId, key) => (moduleId === 'final' ? list.flatMap(m => m.final) : list.find(m => m.id === moduleId)?.[key] ?? null);
  return { rubric, ...rest, id, modules: list, questionsFor };
}
