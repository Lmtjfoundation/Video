import { build } from '../course.js';
import { teks, strands, practices } from './teks.js';
import { official } from './official.js';
import { scopes } from './scopes.js';
import m01 from './m01.js'; import m02 from './m02.js'; import m03 from './m03.js'; import m04 from './m04.js'; import m05 from './m05.js';
import m06 from './m06.js'; import m07 from './m07.js'; import m08 from './m08.js'; import m09 from './m09.js'; import m10 from './m10.js';
import m11 from './m11.js'; import m12 from './m12.js'; import m13 from './m13.js'; import m14 from './m14.js'; import m15 from './m15.js';

export const course = build({
  id: 'grade3', title: 'Grade 3 Science', label: 'Grade 3', rule: '§112.5', review: 'https://im.tea.texas.gov/sites/default/files/2024-12/STEMscopes%20Grade%203.pdf',
  modules: [m01, m02, m03, m04, m05, m06, m07, m08, m09, m10, m11, m12, m13, m14, m15], teks, official, scopes, strands, practices,
  codes: { ask: ['3.1A'], model: ['3.1G', '3.2A'], build: ['3.1B', '3.2D'], talk: ['3.3B', '3.3C'], person: ['3.4A'], job: ['3.4B'] },
  furtherReading: [
    ['Texas Education Agency: science standards', 'https://tea.texas.gov/academics/subject-areas/science'],
    ['NASA Space Place', 'https://spaceplace.nasa.gov'],
    ['National Weather Service', 'https://www.weather.gov'],
    ['USGS Volcano Hazards Program', 'https://www.usgs.gov/programs/VHP'],
    ['Waco Mammoth National Monument', 'https://www.nps.gov/waco/'],
    ['Texas Parks and Wildlife', 'https://tpwd.texas.gov'],
    ['EPA: reduce, reuse, recycle', 'https://www.epa.gov/recycle'],
  ],
});
export const { modules, questionsFor } = course;
