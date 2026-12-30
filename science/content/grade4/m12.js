import { mc, multi, order } from '../q.js';
export default {
  id: 'm12', title: 'Plant Structures and Traits', strand: 'life', teks: ['4.13A', '4.13B'],
  question: 'What helps living things survive, and where do their traits come from?',
  hook: 'A prickly pear cactus lives through hot, dry Texas summers. What is its secret?',
  video: [
    'Plants have structures that help them survive. A structure is a part, and its function is the job it does. Roots take in water. Stems hold the plant up and carry water to the leaves.',
    'A prickly pear stores water in thick, flat stems called pads. A waxy coat keeps the water in. Its spines are changed leaves. They lose little water, and they keep many animals away.',
    'A mesquite tree has a different answer. Its roots can grow very deep, often more than ten meters, to reach water far under the ground. Water lilies have wide, flat leaves that float and catch sunlight.',
    'Traits are features of a living thing. Inherited traits are passed from parents to their young. Eye color, the shape of a leaf, and the number of legs on a dog are inherited.',
    'Acquired traits come during life. A scar, a pierced ear, or a tree bent by the wind is acquired. Acquired traits are not passed on to the young.',
  ],
  recap: 'Structures do jobs that help plants survive. Inherited traits come from parents. Acquired traits come from life.',
  vocab: [
    ['structure', 'A part of a living thing'],
    ['function', 'The job that a part does'],
    ['trait', 'A feature of a living thing'],
    ['inherited trait', 'A trait passed from parents to their young'],
    ['acquired trait', 'A trait gained during life that is not passed on'],
    ['environment', 'Everything around a living thing'],
  ],
  reading: [
    { h: 'Every part has a job', fig: 1, cap: 'Roots, stem, leaves and flower each have a function.', p: [
      'A **structure** is a part of a living thing. Its **function** is the job it does. Roots hold a plant in the ground and take in water. The stem holds the plant up and carries water. Leaves make food. Flowers make seeds.' ] },
    { h: 'Living with little water', fig: 2, cap: 'Waxy pads store water. Spines protect the plant.', p: [
      'The prickly pear grows all over Texas. Its thick pads are stems that store water. A waxy coat slows the water from escaping. Its leaves have become sharp spines, which lose very little water and keep many hungry animals away.',
      'Many plants with waxy leaves, like the live oak, can hold on to water during hot, dry weather.' ] },
    { h: 'Deep roots and floating leaves', fig: 3, cap: 'Mesquite reaches down for water. A water lily reaches out for light.', p: [
      'Mesquite trees have deep roots. Many reach more than 10 meters down to find water that other plants cannot reach. Grasses do the opposite. Many have shallow roots that spread out and soak up rain quickly.',
      'Water lilies live in ponds, where water is easy to find. Their wide, flat leaves float on top to catch sunlight. Each plant’s structures match its environment.' ] },
    { h: 'Inherited traits', fig: 4, cap: 'Puppies inherit traits from both parents.', p: [
      '**Inherited traits** are passed from parents to their young. Fur color, eye color, leaf shape and flower color are inherited. Young living things look like their parents, but they are not always exactly the same.' ] },
    { h: 'Acquired traits', fig: 5, cap: 'The tree was bent by wind. Its seeds can still grow straight.', p: [
      '**Acquired traits** are gained during life. They can come from the environment, from an injury or from practice. A scar, a dog’s trimmed fur and a tree bent by wind are acquired. So are big muscles from exercise.',
      'Acquired traits are not passed on to the young. If wind bends a tree, its seeds can still grow into straight trees.' ] },
  ],
  lab: {
    title: 'Can Wax Save Water?', minutes: 45, practices: ['4.1B', '4.1D', '4.1E', '4.2C', '4.3A'],
    question: 'How does a waxy coat help a leaf keep its water?',
    materials: ['Paper towels', 'Scissors', 'Waxed paper', 'Tape', 'Water', 'Digital scale', '3 plates', 'Sunny window or fan', 'Leaves from outside, such as live oak and a soft garden leaf'],
    safety: ['Use scissors with care.', 'Do not touch cactus or plants you do not know.', 'Wash your hands after touching plants.'],
    steps: ['Cut three paper-towel leaves that are the same size and shape.', 'Wet all three the same amount. Let extra water drip off.', 'Leave leaf A flat. Roll leaf B up. Wrap leaf C in waxed paper and tape it closed.', 'Find the mass of each leaf in grams. This is the start mass.', 'Put all three in the sun or in front of a fan. Predict which one will keep the most water.', 'After 24 hours, find the mass again. Subtract to find how much water each leaf lost.', 'Look at the real leaves. Which one feels waxy? Where might it live?'],
    table: { cols: ['Leaf model', 'Start mass (g)', 'Mass after 24 hours (g)', 'Water lost (g)'], rows: ['A: flat', 'B: rolled', 'C: waxed'] },
    claimPrompt: 'How does a waxy coat help a plant survive in a dry place?',
    teacherNote: 'Weigh leaf C with its waxed paper and tape both times, so the wrapper cancels out when students subtract.',
  },
  quiz: [
    mc('4.13A', 'What is the main function of roots?', ['To take in water and hold the plant', 'To make seeds', 'To catch sunlight', 'To attract bees'], 'Roots take in water and nutrients and hold the plant in the ground.'),
    mc('4.13A', 'How does a waxy coat help a plant in a dry place?', ['It keeps water from escaping', 'It makes the plant taste good', 'It pulls water from the air', 'It makes the leaves fall off'], 'Wax slows the loss of water.'),
    mc('4.13A', 'Why can mesquite trees live where the surface is very dry?', ['Their deep roots reach water far below', 'They do not need any water', 'They grow only in ponds', 'Their flowers store water'], 'Deep roots reach water that other plants cannot get to.'),
    mc('4.13B', 'Which is an inherited trait?', ['Natural eye color', 'A scar on the knee', 'A pierced ear', 'A new haircut'], 'Eye color is passed from parents to their young.'),
    mc('4.13B', 'Which is an acquired trait?', ['A tree bent by strong wind', 'The shape of an oak leaf', 'The color of a rose', 'The number of legs on a spider'], 'The wind changed the tree during its life.'),
    multi('4.13B', 'Which TWO traits does a puppy inherit?', ['Its natural fur color', 'The shape of its ears'], ['A trick it learned', 'A scratch on its nose', 'The collar it wears'], 'Fur color and ear shape are passed from its parents.'),
    mc('4.13A', 'What is the function of cactus spines?', ['To protect the plant and lose little water', 'To make food for birds', 'To soak up rain from the ground', 'To hold the cactus in the soil'], 'Spines keep many animals away and lose far less water than wide leaves.'),
    mc('4.13B', 'A dog’s tail was cut short. It has puppies. What will the puppies’ tails most likely be like?', ['Natural length for that kind of dog', 'Short like the cut tail', 'Missing', 'Twice as long'], 'A cut tail is acquired, so it is not passed on.'),
  ],
  test: [
    mc('4.13A', 'A plant has thick stems that store water and a waxy coat. Where does it most likely live?', ['A desert', 'A lake', 'A rain forest floor', 'An ocean'], 'Storing water and keeping it in are helpful where there is little rain.'),
    mc('4.13A', 'How do wide, floating leaves help a water lily?', ['They catch sunlight on top of the water', 'They store water for dry days', 'They keep the roots warm', 'They scare fish away'], 'The leaves float where the light is, so the plant can make food.'),
    mc('4.13B', 'Which list shows only acquired traits?', ['A scar, a sunburn, a haircut', 'Eye color, a scar, leaf shape', 'Fur color, height, a sunburn', 'Leaf shape, petal color, a haircut'], 'All three happen during life and are not passed on.'),
    mc('4.13B', 'A red rose bush is trimmed into the shape of a ball. What will its young plants inherit?', ['The way its flowers are colored, not the ball shape', 'The ball shape, not the flower color', 'Both the ball shape and the trim marks', 'Nothing from the parent'], 'Trimming is acquired. Flower color comes from information passed down by the parents.'),
    mc('4.13A', 'Use the data. Which leaf model is most like a plant that lives in a dry place?', ['Model C', 'Model A', 'Model B', 'All of them equally'], 'Model C lost the least water, and saving water helps a plant survive in a dry place.', { table: { cols: ['Leaf model', 'Water lost in one day (g)'], rows: [['A: flat', '14'], ['B: rolled', '8'], ['C: waxed', '2']] } }),
    multi('4.13A', 'Which TWO structures help a cactus survive with little rain?', ['A waxy coat', 'A thick stem that stores water'], ['Large thin leaves', 'Bright flowers', 'Leaves that float'], 'Wax keeps water in, and thick stems store it.'),
    mc('4.13B', 'Maya’s parents both speak two languages. Maya learns to speak them too. Is this inherited?', ['No, because she learned it', 'Yes, because her parents do it', 'Yes, because all people do it', 'No, because parents pass on nothing'], 'A language is learned during life, so it is acquired.'),
    order('4.13A', 'Put the path of water through a plant in order.', ['Rain soaks into the soil', 'Roots take in the water', 'The stem carries the water up', 'Leaves use the water to make food'], 'Water moves from the soil to the roots, up the stem and into the leaves.'),
    mc('4.13B', 'Two plants grew from seeds of the same parent. One is short and yellow because it had no sunlight. What kind of trait is its yellow color?', ['Acquired from its environment', 'Inherited from its parent', 'Passed on to all its seeds', 'A structure for storing water'], 'The lack of light caused the yellow color during the plant’s life.'),
    mc('4.13A', 'Many grasses have shallow roots that spread wide. How does this help them?', ['They soak up rain quickly near the surface', 'They reach water 20 meters down', 'They keep rain from landing', 'They make the grass taller than trees'], 'Wide, shallow roots catch rain before it dries up or sinks deeper.'),
  ],
  final: [
    mc('4.13A', 'What is the best match of structure and function?', ['Leaf: makes food', 'Root: makes seeds', 'Flower: takes in water', 'Stem: catches insects'], 'Leaves use sunlight to make food.'),
    mc('4.13B', 'Which sentence about traits is true?', ['Inherited traits come from parents', 'Acquired traits come from parents', 'All traits are learned', 'Scars are inherited'], 'Inherited traits are passed from parents to their young.'),
    mc('4.13A', 'A plant with soft, thin, uncoated leaves is moved from a wet forest to a desert. What will most likely happen?', ['It will lose water and wilt', 'It will grow spines in a day', 'It will store water in its flowers', 'It will grow faster'], 'Thin leaves without wax lose water quickly, so the plant is not suited to a dry place.'),
    mc('4.13B', 'A bird is born with a curved beak like its parents. It also has a band that a scientist put on its leg. Which is true?', ['The beak is inherited; the band is not a trait it was born with', 'The band is inherited; the beak is not', 'Both are inherited', 'Neither one can be observed'], 'The beak shape was passed from its parents. The band was added during its life.'),
  ],
};
