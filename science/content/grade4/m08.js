import { mc, multi, order } from '../q.js';
export default {
  id: 'm08', title: 'Weathering, Erosion, Deposition', strand: 'earth', teks: ['4.10B'],
  question: 'How do water, wind and ice slowly change the land?',
  hook: 'A river helped carve Palo Duro Canyon in Texas. How can water cut through rock?',
  video: [
    'Weathering breaks rock into smaller pieces. Water can seep into a crack and freeze. Ice takes up more space than water, so it pushes the crack wider. After many winters, the rock splits.',
    'Erosion is the movement of those pieces. Water, wind, and ice pick up bits of rock and soil, called sediment, and carry them away.',
    'Deposition happens when the moving sediment is dropped in a new place. When a river slows down, it cannot carry as much. The sand and mud settle and build up new land, like a delta.',
    'Wind can do the same work. It carries sand and drops it in piles called dunes. You can see dunes at Monahans Sandhills in West Texas. Glaciers, huge bodies of moving ice, scrape and carry rock as well.',
    'These changes are usually slow. Palo Duro Canyon formed as flowing water, wind, and weather wore away layers of rock over hundreds of thousands of years.',
  ],
  recap: 'Weathering breaks it. Erosion takes it. Deposition drops it. Together, they slowly reshape the surface of Earth.',
  vocab: [
    ['weathering', 'The breaking down of rock by water, wind, ice or living things'],
    ['erosion', 'The movement of rock and soil by water, wind or ice'],
    ['deposition', 'The dropping of rock and soil in a new place'],
    ['sediment', 'Small pieces of rock, sand, soil and shell'],
    ['delta', 'Land that forms where a river drops sediment as it enters still water'],
    ['glacier', 'A huge body of ice that moves slowly over land'],
  ],
  reading: [
    { h: 'Weathering breaks rock', fig: 1, cap: 'Water freezes in a crack and pushes the rock apart.', p: [
      '**Weathering** breaks rock into smaller pieces. Water seeps into cracks. When it freezes, it takes up more space and pushes the crack wider. Over many years, the rock breaks apart.',
      'Water can also dissolve some rock, such as limestone, a little at a time. Plant roots can split rock too. Rocks also break as they tumble and bump in a stream. Their sharp edges wear away, and they become smooth and round.' ] },
    { h: 'Erosion moves it', fig: 2, cap: 'Moving water carries sediment downstream.', p: [
      '**Erosion** is the movement of rock and soil. The small pieces are called **sediment**. Water, wind and ice can carry sediment away. After a heavy rain, a creek may look brown because it is carrying soil.',
      'Faster water carries more sediment and bigger pieces. A slow stream may move only fine mud. A flood can move boulders.' ] },
    { h: 'Deposition drops it', fig: 3, cap: 'A river slows down and drops sediment to build a delta.', p: [
      '**Deposition** happens when water, wind or ice slows down or melts and drops its sediment. A river slows when it reaches a lake or the ocean. The sediment settles and can build a **delta**. Beaches and sandbars are made by deposition too.' ] },
    { h: 'Wind and ice', fig: 4, cap: 'Wind builds sand dunes. Glaciers scrape the land.', p: [
      'Wind can pick up sand and blow it for long distances. When the wind slows, the sand drops and piles up into dunes. Monahans Sandhills State Park in West Texas has large dunes.',
      'A **glacier** is a huge body of ice that moves slowly over land. It scrapes rock, carries pieces along and drops them when the ice melts. Texas has no glaciers today, but they shaped many valleys in other places.' ] },
    { h: 'Slow changes, big results', fig: 5, cap: 'Layers of rock show in the walls of Palo Duro Canyon.', p: [
      'Most of these changes are too slow to notice in one day. Over a very long time, they add up. In the Texas Panhandle, a branch of the Red River helped carve Palo Duro Canyon by carrying away layers of rock, little by little.',
      'The three steps work together. Weathering breaks the rock, erosion carries it away, and deposition drops it somewhere new.' ] },
  ],
  lab: {
    title: 'Build a River', minutes: 50, practices: ['4.1D', '4.1E', '4.1G', '4.2A', '4.2B'],
    question: 'How does the slope of the land change erosion and deposition?',
    materials: ['Long paint tray or foil pan', 'Damp sand and a little soil', 'Cup with a small hole in the bottom', 'Water', '2 books to raise the tray', 'Ruler', 'Bucket and towels', 'Camera or paper for drawings'],
    safety: ['Wear safety goggles.', 'Keep the floor dry. Put towels under the tray.', 'Wash your hands after touching soil.'],
    steps: ['Pack damp sand in the top two-thirds of the tray. Leave the low end empty for a lake.', 'Raise the high end with 1 book. Draw or photograph the land.', 'Hold the cup over the high end. Pour in 250 mL of water and let it run out of the hole.', 'Measure the width and depth of the channel and the length of the delta, in centimeters.', 'Smooth the sand and empty the lake. Repeat with 2 books. Use the same amount of water.', 'Label weathering, erosion and deposition on your drawing. Circle any part your model does not show well.'],
    table: { cols: ['Slope', 'Channel width (cm)', 'Channel depth (cm)', 'Delta length (cm)', 'What I saw'], rows: ['1 book', '2 books'] },
    claimPrompt: 'How did the steeper slope change erosion and deposition?',
    teacherNote: 'This model shows erosion and deposition clearly, but weathering hardly at all, because the sand is already broken up. It also shows in minutes what can take thousands of years. Both are good points for 4.2A.',
  },
  quiz: [
    mc('4.10B', 'What is weathering?', ['Rock breaking into smaller pieces', 'Sediment being carried away', 'Sediment being dropped in a new place', 'The daily change in temperature'], 'Weathering breaks rock. Erosion moves it, and deposition drops it.'),
    mc('4.10B', 'Wind blows sand from one place to another. What is the movement of the sand called?', ['Erosion', 'Weathering', 'Deposition', 'Condensation'], 'Erosion is the movement of rock and soil by water, wind or ice.'),
    mc('4.10B', 'A river slows down and drops mud where it meets the ocean. What is this called?', ['Deposition', 'Weathering', 'Erosion', 'Evaporation'], 'Deposition is the dropping of sediment in a new place.'),
    mc('4.10B', 'How can freezing water break a rock?', ['Ice takes up more space and pushes the crack wider', 'Ice melts the rock', 'Ice makes the rock lighter', 'Ice glues the crack closed'], 'Water expands when it freezes. In a crack, it pushes the rock apart.'),
    multi('4.10B', 'Which TWO landforms are built by deposition?', ['A sand dune', 'A river delta'], ['A canyon', 'A crack in a boulder', 'A hole worn in a cliff'], 'Dunes and deltas are made of dropped sediment. The others form when rock breaks or is removed.'),
    mc('4.10B', 'Why are many rocks in a stream smooth and round?', ['They bump and rub against each other', 'They were formed that way in a day', 'They melted in the sun', 'They grew from sand'], 'Tumbling in water wears away the sharp edges. That is weathering.'),
    mc('4.10B', 'After a storm, a creek looks brown. What is the most likely reason?', ['It is carrying soil', 'It is full of leaves only', 'It froze overnight', 'It is evaporating'], 'Runoff picked up soil and is carrying it. That is erosion.'),
    mc('4.10B', 'Which of these changes is the slowest?', ['A river carving a canyon', 'A wave washing over a sand castle', 'Wind blowing dust off a car', 'A puddle drying in the sun'], 'Carving a canyon can take hundreds of thousands of years or more.'),
  ],
  test: [
    order('4.10B', 'Put these events in the order they would happen to a piece of rock.', ['Ice cracks a small piece off a cliff', 'Rain washes the piece into a stream', 'The stream carries the piece downhill', 'The stream slows and drops the piece'], 'First weathering, then erosion, then deposition.'),
    mc('4.10B', 'A stream flows fast down a mountain and slow across a flat valley. Where will it drop the most sediment?', ['In the flat valley', 'On the steep mountain', 'At the very top', 'Nowhere'], 'Slow water cannot carry as much sediment, so it drops it.'),
    mc('4.10B', 'Use the data. What do the results show?', ['A steeper slope caused more erosion', 'A flatter slope caused more erosion', 'Slope made no difference', 'Sand appeared from nowhere'], 'The amount of sand moved went up as the slope got steeper.', { table: { cols: ['Slope of tray', 'Sand moved (g)'], rows: [['Low', '35'], ['Medium', '80'], ['High', '140']] } }),
    mc('4.10B', 'What helped form Palo Duro Canyon?', ['Flowing water wearing away rock', 'People digging with machines', 'A single windy day', 'Snow piling up into walls'], 'Water, wind and weather wore away layers of rock over a very long time.'),
    mc('4.10B', 'How do plant roots cause weathering?', ['They grow in cracks and push rock apart', 'They carry sand to the ocean', 'They turn rock into water', 'They cover rock with dunes'], 'Growing roots can widen cracks until the rock breaks.'),
    mc('4.10B', 'How are erosion and deposition different?', ['Erosion moves sediment; deposition drops it', 'Erosion drops sediment; deposition moves it', 'Erosion breaks rock; deposition moves it', 'They are two names for the same thing'], 'Erosion carries sediment away. Deposition leaves it in a new place.'),
    multi('4.10B', 'Which TWO are examples of erosion?', ['A river carrying sand downstream', 'A glacier dragging rocks along'], ['Ice splitting a boulder', 'Sand settling in a lake', 'A root cracking a sidewalk'], 'Erosion is movement. Splitting and cracking are weathering, and settling is deposition.'),
    mc('4.10B', 'A farmer plants grass on a bare hill. How does this help the soil?', ['Roots hold the soil so less washes away', 'Grass makes the hill steeper', 'Grass stops all rain', 'Roots turn soil into rock'], 'Roots and leaves protect the soil, which slows erosion.'),
    mc('4.10B', 'A model river in a tray shows a canyon forming in 10 minutes. What is one limit of this model?', ['Real canyons take much longer to form', 'Real rivers do not carry sediment', 'Water does not flow downhill', 'Sand cannot be moved by water'], 'The model shows the process but not the real amount of time.'),
    mc('4.10B', 'Sand dunes form when wind slows down. Which process makes the dune grow?', ['Deposition', 'Weathering', 'Condensation', 'Evaporation'], 'When wind slows, it drops the sand it was carrying.'),
  ],
  final: [
    mc('4.10B', 'Which list shows the three processes in the order they usually happen?', ['Weathering, erosion, deposition', 'Deposition, erosion, weathering', 'Erosion, weathering, deposition', 'Deposition, weathering, erosion'], 'Rock breaks, then moves, then is dropped.'),
    mc('4.10B', 'A beach grows wider as waves drop sand on it. What process is this?', ['Deposition', 'Weathering', 'Evaporation', 'Precipitation'], 'Sand is being dropped in a new place.'),
    mc('4.10B', 'Which could carry away the largest rocks?', ['A fast flood', 'A slow stream', 'A light breeze', 'A still pond'], 'Fast-moving water has more energy, so it can move larger pieces.'),
    mc('4.10B', 'Ice, wind and water are alike because each one can', ['move sediment from place to place', 'make rock grow bigger', 'stop all changes on Earth', 'turn sand into metal'], 'All three can cause erosion by carrying sediment.'),
  ],
};
