// Grade 3 Science TEKS, 19 TAC §112.5 (adopted 2021), paraphrased in short form.
// Official text: https://tea.texas.gov/about-tea/laws-and-rules/texas-administrative-code/19-tac-chapter-112
export { strands } from '../grade4/teks.js';
import { practices as four } from '../grade4/teks.js';
export const teks = {
  '3.6A': 'Measure and test matter: temperature, mass, magnetism, and sinking or floating',
  '3.6B': 'Describe and sort matter as solids, liquids and gases',
  '3.6C': 'Predict and record how heating or cooling changes the state of matter',
  '3.6D': 'Combine materials to make or change an object, and tell why each one was chosen',
  '3.7A': 'Show and describe forces that touch and forces that work at a distance',
  '3.7B': 'Plan a test of how pushes and pulls change position and motion',
  '3.8A': 'Find everyday examples of light, sound, thermal and mechanical energy',
  '3.8B': 'Test how the speed of an object is related to its mechanical energy',
  '3.9A': 'Model and explain the orbits of the Sun, Earth and Moon',
  '3.9B': 'Put the planets in order from the Sun',
  '3.10A': 'Compare the weather in different places at the same time',
  '3.10B': 'Explain how soil forms from weathered rock and decomposed plants and animals',
  '3.10C': 'Model rapid changes to land: volcanoes, earthquakes and landslides',
  '3.11A': 'Explain how people use natural resources to build, grow food, travel and make things',
  '3.11B': 'Explain why it is important to conserve natural resources',
  '3.11C': 'Find ways to reduce, reuse and recycle',
  '3.12A': 'Explain how temperature and precipitation affect animals (migration, hibernation) and plants (dormancy)',
  '3.12B': 'Describe the flow of energy in a food chain and predict what happens when one part changes',
  '3.12C': 'Describe how floods and droughts help some living things and make others die or move',
  '3.12D': 'Use fossils, including Texas fossils, as evidence of past living things and places',
  '3.13A': 'Explain how the outside parts of animals help them survive',
  '3.13B': 'Compare the life cycles of beetles, crickets, radishes and lima beans',
};
// The practices and themes have the same short form in Grade 3 and Grade 4. Only the number changes.
export const practices = Object.fromEntries(Object.entries(four).map(([k, v]) => [k.replace(/^4/, '3'), v]));
