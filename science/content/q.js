// Question builders. The correct answers are always written first here; the server
// shuffles the choices for every attempt and never sends the key to the browser.
export const mc = (teks, stem, choices, why, extra = {}) =>
  ({ type: 'mc', teks, stem, choices, correct: [0], why, ...extra });
export const multi = (teks, stem, right, wrong, why, extra = {}) =>
  ({ type: 'multi', teks, stem, choices: [...right, ...wrong], correct: right.map((_, i) => i), why, ...extra });
export const order = (teks, stem, steps, why, extra = {}) =>
  ({ type: 'order', teks, stem, choices: steps, correct: steps.map((_, i) => i), why, ...extra });
/** A stop-and-think question. It is never graded. The right answer is written first, and the course puts it in a different place each time. */
export const think = (stem, choices, why) => ({ stem, choices, why });
/** A small table to go with a question. */
export const data = (cols, ...rows) => ({ table: { cols, rows } });
