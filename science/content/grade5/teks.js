// Grade 5 Science TEKS, 19 TAC §112.7 (adopted 2021), paraphrased in short form.
// Official text: https://tea.texas.gov/about-tea/laws-and-rules/texas-administrative-code/19-tac-chapter-112
export { strands } from '../grade4/teks.js';
import { practices as four } from '../grade4/teks.js';
export const teks = {
  '5.6A': 'Compare matter by mass, magnetism, density, state, volume, solubility and how well it conducts',
  '5.6B': 'Show that some mixtures keep the physical properties of their parts',
  '5.6C': 'Compare substances before and after they form a solution, and show that matter is conserved',
  '5.6D': 'Illustrate that matter is made of particles too small to be seen',
  '5.7A': 'Explain how equal and unequal forces cause patterns of motion and transfer of energy',
  '5.7B': 'Design a simple experiment that tests the effect of force on an object',
  '5.8A': 'Describe how energy changes form in a system',
  '5.8B': 'Show what a working circuit needs, and how it makes motion, light, sound or heat',
  '5.8C': 'Explain how light travels in a straight line and can be reflected, refracted or absorbed',
  '5.9': "Show that Earth's rotation causes day and night, the Sun's path in the sky and changing shadows",
  '5.10A': 'Explain how the Sun and the ocean interact in the water cycle and affect weather',
  '5.10B': 'Model how sedimentary rocks and fossil fuels formed',
  '5.10C': 'Model how wind, water and ice form deltas, canyons and sand dunes',
  '5.11': 'Design solutions such as conservation, recycling or proper disposal',
  '5.12A': 'Describe how organisms survive by interacting with biotic and abiotic factors',
  '5.12B': 'Predict how changes in an ecosystem affect a food web',
  '5.12C': 'Describe a healthy ecosystem and how people help or harm one',
  '5.13A': 'Analyze how structures help different species survive in the same environment',
  '5.13B': 'Explain how instincts and learned behaviors help organisms survive',
};
// The practices and themes have the same short form in Grade 4 and Grade 5. Only the number changes.
export const practices = Object.fromEntries(Object.entries(four).map(([k, v]) => [k.replace(/^4/, '5'), v]));
