import { build } from '../course.js';
import { teks, strands, practices } from './teks.js';
import { official } from './official.js';
import { scopes } from './scopes.js';
import { checks } from './checks.js';
import { exam } from './exam.js';
import { more, moreCodes as codes } from './more.js';
import { deeper } from './deeper.js';
import m01 from './m01.js'; import m02 from './m02.js'; import m03 from './m03.js';
import m04 from './m04.js'; import m05 from './m05.js'; import m06 from './m06.js';
import m07 from './m07.js'; import m08 from './m08.js'; import m09 from './m09.js';
import m10 from './m10.js'; import m11 from './m11.js'; import m12 from './m12.js';

export const course = build({
  id: 'grade4', title: 'Grade 4 Science', label: 'Grade 4', rule: '§112.6', review: 'https://im.tea.texas.gov/sites/default/files/2024-12/STEMscopes%20Grade%204.pdf',
  modules: [m01, m02, m03, m04, m05, m06, m07, m08, m09, m10, m11, m12], exam, checks, more, codes, deeper, teks, official, scopes, strands, practices,
  // Organizations with free, reliable material for checking or going further.
  furtherReading: [
    ['Texas Education Agency: science standards', 'https://tea.texas.gov/academics/subject-areas/science'],
    ['NASA Space Place', 'https://spaceplace.nasa.gov'],
    ['NOAA education', 'https://www.noaa.gov/education'],
    ['USGS Water Science School', 'https://www.usgs.gov/special-topics/water-science-school'],
    ['U.S. Energy Information Administration: Energy Kids', 'https://www.eia.gov/kids/'],
    ['Texas Parks and Wildlife', 'https://tpwd.texas.gov'],
  ],
});
export const { modules, questionsFor } = course;
