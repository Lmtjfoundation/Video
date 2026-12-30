import { readFileSync } from 'node:fs';
import { teks, strands, practices } from './teks.js';
import { official } from './official.js';
import { scopes } from './scopes.js';
import { checks } from './checks.js';
import { more, moreCodes } from './more.js';
import m01 from './m01.js'; import m02 from './m02.js'; import m03 from './m03.js';
import m04 from './m04.js'; import m05 from './m05.js'; import m06 from './m06.js';
import m07 from './m07.js'; import m08 from './m08.js'; import m09 from './m09.js';
import m10 from './m10.js'; import m11 from './m11.js'; import m12 from './m12.js';

const pauses = JSON.parse(readFileSync(new URL('../../public/media/pauses.json', import.meta.url)));
export const modules = [m01, m02, m03, m04, m05, m06, m07, m08, m09, m10, m11, m12].map(m => ({ ...m, checks: checks[m.id], pauses: pauses[m.id], more: { ...more[m.id], codes: { ...moreCodes, theme: [more[m.id].theme[0]] } } }));
export const course = {
  id: 'grade4', title: 'Grade 4 Science', modules, teks, official, scopes, strands, practices,
  // Lab rubric: four parts, 0–4 points each.
  rubric: [
    ['data', 'Data', 'The table is complete, with units and clear observations.'],
    ['claim', 'Claim', 'The claim answers the lab question.'],
    ['evidence', 'Evidence', 'Numbers or observations from the table support the claim.'],
    ['reasoning', 'Reasoning', 'Science ideas and vocabulary explain why the evidence fits.'],
  ],
  // Organizations with free, reliable material for checking or going further.
  furtherReading: [
    ['Texas Education Agency: science standards', 'https://tea.texas.gov/academics/subject-areas/science'],
    ['NASA Space Place', 'https://spaceplace.nasa.gov'],
    ['NOAA education', 'https://www.noaa.gov/education'],
    ['USGS Water Science School', 'https://www.usgs.gov/special-topics/water-science-school'],
    ['U.S. Energy Information Administration: Energy Kids', 'https://www.eia.gov/kids/'],
    ['Texas Parks and Wildlife', 'https://tpwd.texas.gov'],
  ],
};
/** Every question in an assessment. `key` is 'quiz', 'test' or 'final'. */
export function questionsFor(moduleId, key) {
  if (moduleId === 'final') return modules.flatMap(m => m.final);
  return modules.find(m => m.id === moduleId)?.[key] ?? null;
}
