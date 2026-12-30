import { mc, multi, order } from '../q.js';
export default {
  id: 'm10', title: 'Producers and Food Webs', strand: 'life', teks: ['4.12A', '4.12B'],
  question: 'How do energy and matter move through an ecosystem?',
  hook: 'A hawk has never eaten a plant. So why would it go hungry without them?',
  video: [
    'Most producers, like plants and algae, make their own food. They use energy from sunlight, plus water and a gas called carbon dioxide. This is called photosynthesis.',
    'Plants take in water through their roots and carbon dioxide through tiny openings in their leaves. They make sugar, which is their food, and they give off oxygen.',
    'Consumers cannot make their own food. They eat other living things. A grasshopper eats grass. A mouse eats seeds and grasshoppers. A hawk eats the mouse.',
    'A food web shows many food chains that connect. The arrows show which way the energy flows, from the food to the animal that eats it. The energy starts with the Sun.',
    'Decomposers, like mushrooms and bacteria, break down dead plants and animals. They return nutrients to the soil, and plants use them to grow. Matter cycles again and again.',
  ],
  recap: 'Energy flows from the Sun to producers to consumers. Matter cycles, with help from decomposers. That is why the hawk needs plants.',
  vocab: [
    ['producer', 'A living thing that makes its own food'],
    ['consumer', 'A living thing that eats other living things'],
    ['decomposer', 'A living thing that breaks down dead matter'],
    ['photosynthesis', 'How plants make food from sunlight, water and carbon dioxide'],
    ['food web', 'Many food chains that are connected'],
    ['nutrients', 'Matter in soil or food that living things need to grow'],
  ],
  reading: [
    { h: 'Producers make food', fig: 1, cap: 'A plant uses sunlight, water and carbon dioxide.', p: [
      '**Producers** make their own food. Plants and algae are producers. Most producers use **photosynthesis**. They take in water and a gas called carbon dioxide, and they use energy from sunlight to change them into sugar.',
      'The sugar is the plant’s food. Soil gives plants water and nutrients, but soil is not their food. Most of the matter in a tree came from carbon dioxide and water.' ] },
    { h: 'In and out', fig: 2, cap: 'Water and carbon dioxide go in. Sugar is made and oxygen goes out.', p: [
      'Roots take in water. Tiny openings in the leaves take in carbon dioxide. During photosynthesis the plant gives off oxygen, the gas that people and animals need to breathe.' ] },
    { h: 'Consumers eat', fig: 3, cap: 'Consumers get energy by eating other living things.', p: [
      '**Consumers** cannot make their own food, so they eat other living things. A grasshopper eats plants. A hawk eats other animals. A raccoon eats both.' ] },
    { h: 'Food webs show energy flow', fig: 4, cap: 'Arrows point the way the energy goes.', p: [
      'A food chain is one path of energy: grass → grasshopper → mouse → hawk. Most animals eat more than one thing, so food chains connect to make a **food web**.',
      'Arrows point from the food to the eater, because that is the way the energy goes. All of the energy in this web started with the Sun. If one living thing disappears, others in the web are affected.' ] },
    { h: 'Decomposers cycle matter', fig: 5, cap: 'Decomposers return nutrients to the soil.', p: [
      'When plants and animals die, **decomposers** such as mushrooms and bacteria break them down. They return **nutrients** to the soil, and plants use the nutrients to grow.',
      'Matter is used again and again. Energy is different. Living things use energy and give some off as heat, so an ecosystem always needs more energy from the Sun.' ] },
  ],
  lab: {
    title: 'Sunlight and Leaves', minutes: 45, practices: ['4.1B', '4.1C', '4.1E', '4.2B', '4.3A'],
    question: 'What evidence shows that leaves use sunlight to do work?',
    materials: ['2 fresh green leaves, just picked (spinach or ivy)', '2 clear cups', 'Water', 'Hand lens', 'Sunny window or bright lamp', 'Dark cabinet or box', 'Clock', 'Yarn and index cards for the food web'],
    safety: ['Wash your hands after touching plants.', 'Do not eat the leaves.', 'Do not touch a hot lamp.'],
    steps: ['Put one leaf in each cup and cover it with water. Gently tap off any bubbles.', 'Put one cup in bright light and the other in the dark.', 'After 1 hour, look at each leaf with a hand lens. Count the bubbles on the leaf.', 'Check again after 2 hours.', 'Next, make cards for the Sun, grass, grasshopper, mouse, hawk and mushroom. Use yarn arrows to build a food web. Arrows point to the eater.', 'Take away the grass card. Talk about what would happen to the others.'],
    table: { cols: ['Leaf', 'Bubbles after 1 hour', 'Bubbles after 2 hours', 'Other things I noticed'], rows: ['Leaf in light', 'Leaf in the dark'] },
    claimPrompt: 'What does the light do for the leaf? Why does the whole food web depend on it?',
    teacherNote: 'Some bubbles are air coming out of warming water, so a few may appear in the dark too. Compare the two counts, and discuss this as a source of error.',
  },
  quiz: [
    multi('4.12A', 'Which TWO things do plants need for photosynthesis?', ['Carbon dioxide', 'Water'], ['Sugar from the soil', 'Meat', 'Darkness'], 'Plants use water, carbon dioxide and energy from sunlight to make sugar.'),
    mc('4.12A', 'Where does a plant’s food come from?', ['The plant makes it', 'It is soaked up from the soil', 'It comes from animals', 'It falls with the rain'], 'Plants make their own sugar by photosynthesis. Soil gives water and nutrients, not food.'),
    mc('4.12B', 'Which living thing is a producer?', ['Oak tree', 'Mushroom', 'Rabbit', 'Hawk'], 'An oak tree makes its own food. A mushroom is a decomposer.'),
    mc('4.12B', 'In a food web, what do the arrows show?', ['The way energy flows', 'Which animal is bigger', 'Where animals live', 'Who is the fastest'], 'Arrows point from the food to the eater, the way energy flows.'),
    mc('4.12B', 'What is the job of decomposers?', ['To break down dead matter', 'To make food from sunlight', 'To hunt other animals', 'To carry water to leaves'], 'Decomposers break down dead plants and animals and return nutrients to the soil.'),
    mc('4.12B', 'Where does the energy in most food webs begin?', ['The Sun', 'The soil', 'The largest animal', 'The water'], 'Producers use sunlight to make food, and the energy passes on from there.'),
    mc('4.12B', 'Which food chain is correct?', ['Grass → rabbit → fox', 'Fox → rabbit → grass', 'Rabbit → grass → fox', 'Grass → fox → rabbit'], 'The energy goes from the grass to the rabbit to the fox.'),
    mc('4.12A', 'What gas do plants give off during photosynthesis?', ['Oxygen', 'Carbon dioxide', 'Helium', 'Smoke'], 'Plants take in carbon dioxide and give off oxygen.'),
  ],
  test: [
    mc('4.12A', 'What is the job of sunlight in photosynthesis?', ['It gives the energy to make sugar', 'It gives the plant water', 'It gives the plant soil', 'It turns the plant into a consumer'], 'Sunlight is the energy source. Water and carbon dioxide are the matter.'),
    mc('4.12A', 'Two bean plants get water and air. One is in the light and one is in a dark closet for three weeks. What will most likely happen?', ['The plant in the dark will grow weak', 'The plant in the dark will make more food', 'Both will make the same amount of food', 'The plant in the light will stop making food'], 'Without light, the plant cannot make food, so it becomes weak.'),
    order('4.12B', 'Put these in order to show how energy flows.', ['Sun', 'Grass', 'Grasshopper', 'Lizard', 'Hawk'], 'Energy goes from the Sun to a producer, and then to consumers.'),
    mc('4.12B', 'Use the data. If all the grasshoppers disappeared, which animal would lose its only food?', ['Lizard', 'Hawk', 'Rabbit', 'Mouse'], 'The table shows that the lizard eats only grasshoppers.', { table: { cols: ['Animal', 'What it eats in this web'], rows: [['Grasshopper', 'Grass'], ['Rabbit', 'Grass'], ['Lizard', 'Grasshoppers'], ['Mouse', 'Seeds and grasshoppers'], ['Hawk', 'Rabbits, mice, lizards']] } }),
    multi('4.12B', 'Which TWO are decomposers?', ['Mushrooms', 'Soil bacteria'], ['Grass', 'Deer', 'Owls'], 'Mushrooms and many bacteria break down dead matter.'),
    mc('4.12B', 'What would most likely happen if an ecosystem had no decomposers?', ['Dead matter would pile up', 'Plants would get more nutrients', 'The Sun would stop shining', 'All animals would become producers'], 'Decomposers break down dead matter. Without them, it would pile up and nutrients would not return to the soil.'),
    mc('4.12B', 'How does matter move through an ecosystem?', ['It is used again and again', 'It is used once and destroyed', 'It comes only from the Sun', 'It never leaves the soil'], 'Matter cycles between living things and the soil, water and air.'),
    mc('4.12B', 'Why does a hawk depend on grass, even though it does not eat it?', ['The hawk eats animals that eat grass', 'The hawk hides in the grass', 'Grass gives the hawk its color', 'Grass eats the hawk’s enemies'], 'Energy from grass passes to small animals, and then to the hawk.'),
    mc('4.12A', 'A tree grows from a seed to a huge oak. Where did most of its matter come from?', ['Carbon dioxide and water', 'Only the soil', 'Sunlight turning into wood', 'Worms and insects'], 'The tree uses carbon dioxide and water to build sugar and wood. Sunlight is energy, not matter.'),
    mc('4.12B', 'A raccoon eats berries and frogs. What is the raccoon?', ['A consumer', 'A producer', 'A decomposer', 'A nutrient'], 'It eats other living things, so it is a consumer.'),
  ],
  final: [
    mc('4.12A', 'Which three things do most plants need to make food?', ['Sunlight, water, carbon dioxide', 'Soil, oxygen, sugar', 'Sunlight, sugar, meat', 'Water, oxygen, soil'], 'Plants use the energy in sunlight to turn water and carbon dioxide into sugar.'),
    mc('4.12B', 'A disease kills most of the grass in a field. What will most likely happen first?', ['Animals that eat grass will have less food', 'Hawks will start to eat soil', 'There will be more grasshoppers', 'Mushrooms will make their own food'], 'Plant eaters depend directly on the grass. Then the animals that eat them are affected.'),
    mc('4.12B', 'A log rots on the forest floor. What is happening?', ['Decomposers are returning nutrients to the soil', 'The log is making its own food', 'The log is turning into sunlight', 'Consumers are planting seeds'], 'Decomposers break down the log and return its nutrients.'),
    mc('4.12B', 'Which one gets its energy directly from the Sun?', ['Algae', 'Fish', 'Heron', 'Bacteria on a dead leaf'], 'Algae are producers that use sunlight to make food.'),
  ],
};
