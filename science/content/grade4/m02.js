import { mc, multi, order } from '../q.js';
export default {
  id: 'm02', title: 'Mixtures and Solutions', strand: 'matter', teks: ['4.6B', '4.6C'],
  question: 'What happens to matter when we mix things together?',
  hook: 'Stir sugar into water, and the sugar seems to disappear. Is it really gone?',
  video: [
    'A mixture is two or more kinds of matter put together. In a trail mix, the raisins are still raisins and the nuts are still nuts. You can pick them apart.',
    'Different mixtures come apart in different ways. A magnet pulls iron filings out of sand. A filter catches sand and lets the water go through.',
    'A solution is a special mixture. One material spreads out evenly in another, in pieces too small to see. When salt dissolves in water, every sip tastes the same.',
    'Solutions can also be a liquid in a liquid. Food coloring spreads evenly through water. But oil and water do not form a solution. The oil floats on top in its own layer.',
    'Matter is conserved when we mix. One hundred grams of water plus ten grams of salt makes one hundred ten grams of salt water. Nothing was lost, even though you cannot see the salt.',
  ],
  recap: 'Mixtures can be separated, solutions are mixed evenly, and the total mass before and after mixing stays the same.',
  vocab: [
    ['mixture', 'Two or more kinds of matter put together that can be separated again'],
    ['solution', 'A mixture in which one material spreads out evenly in another'],
    ['dissolve', 'To break into pieces too small to see and spread evenly through a liquid'],
    ['filter', 'A tool that lets some matter pass through and holds other matter back'],
    ['evaporate', 'To change from a liquid to a gas'],
    ['conserved', 'Kept the same in total amount'],
  ],
  reading: [
    { h: 'What is a mixture?', fig: 1, cap: 'Each part of a mixture keeps its own properties.', p: [
      'A **mixture** is made when two or more kinds of matter are put together and each one keeps its own properties. Trail mix, a salad, and soil are mixtures.',
      'The parts of a mixture can be separated again. You can pick the raisins out of trail mix with your fingers.' ] },
    { h: 'Taking mixtures apart', fig: 2, cap: 'A filter holds back the sand and lets the water pass.', p: [
      'To separate a mixture, look for a property that is different in each part. A magnet pulls iron filings out of sand, because iron is magnetic and sand is not. A sieve separates big pebbles from small grains of sand.',
      'A **filter** separates sand from water. The water passes through tiny holes in the paper, but the grains of sand are too big.' ] },
    { h: 'Solutions', fig: 3, cap: 'Dissolved salt spreads evenly through all of the water.', p: [
      'A **solution** is a mixture in which one material spreads evenly through another. When you stir salt into water, the salt **dissolves**. It breaks into pieces much too small to see. The salt is still there, and it makes the water salty.',
      'A filter cannot take dissolved salt out of water, because the pieces are too small. But if you let the water **evaporate**, the salt is left behind.' ] },
    { h: 'Liquids mixed with liquids', fig: 4, cap: 'Food coloring makes a solution with water. Oil does not.', p: [
      'Solutions can be made of two liquids. Vinegar is a solution of acetic acid and water. Food coloring spreads through water until the color is the same everywhere.',
      'Not every pair of liquids makes a solution. Shake oil and water together, then wait. The oil separates and floats on top. Oil and water are a mixture, but they are not a solution.' ] },
    { h: 'Matter is conserved', fig: 5, cap: '100 g of water and 10 g of salt make 110 g of salt water.', p: [
      'When you make a mixture, the total mass does not change. Scientists say that matter is **conserved**. If you mix 100 g of water and 10 g of salt, you get 110 g of salt water.',
      'The same is true for soil and water, or oil and water. Add the mass of the parts, and you have the mass of the mixture. If your number comes out a little low, look for matter that spilled or stuck to a cup.' ] },
  ],
  lab: {
    title: 'Does Mixing Change the Mass?', minutes: 50, practices: ['4.1C', '4.1D', '4.1E', '4.2B', '4.2C'],
    question: 'Is the mass of a mixture the same as the mass of its parts?',
    materials: ['Digital scale', '4 clear plastic cups', 'Water', 'Table salt', 'Clean sand or soil', 'Vegetable oil', 'Spoon', 'Coffee filter', 'Paper towels'],
    safety: ['Wear safety goggles.', 'Do not taste anything in the lab.', 'Wipe up oil and water spills right away.', 'Pour oil into the trash with a paper towel, not down the sink.'],
    steps: ['Put an empty cup on the scale and set the scale to zero. Measure 100 g of water into the cup.', 'Zero the scale with a second cup. Measure 10 g of salt.', 'Add the two masses. This is your prediction for the mixture.', 'Zero the scale with an empty cup, then pour in both parts. Measure the mass of the mixture. Then stir and record what you see.', 'Repeat with 100 g of water and 10 g of soil. Repeat with 100 g of water and 10 g of oil.', 'Pour the soil and water mixture through a coffee filter. Describe what is left on the filter.'],
    table: { cols: ['Mixture', 'Mass of part 1 (g)', 'Mass of part 2 (g)', 'Predicted total (g)', 'Measured total (g)', 'What I saw after stirring'], rows: ['Water + salt', 'Water + soil', 'Water + oil'] },
    claimPrompt: 'Does mixing change the total mass? Which mixture was a solution?',
    teacherNote: 'Expect readings 1–2 g low when salt or oil clings to its first cup. That is a good discussion of sources of error (4.2B), not proof that mass was lost.',
  },
  quiz: [
    mc('4.6B', 'Which of these is a mixture but NOT a solution?', ['Sand and water', 'Salt water', 'Sugar water', 'Vinegar'], 'Sand does not spread evenly through water. It settles to the bottom, so sand and water is not a solution.'),
    mc('4.6B', 'What happens to sugar when it dissolves in water?', ['It breaks into pieces too small to see', 'It disappears and is gone forever', 'It turns into water', 'It floats on top of the water'], 'Dissolved sugar is still in the water. Its pieces are just too small to see.'),
    mc('4.6B', 'What is the best way to get iron filings out of a pile of sand?', ['Use a magnet', 'Use a thermometer', 'Freeze the pile', 'Use a balance'], 'Iron is magnetic and sand is not, so a magnet pulls the iron out.'),
    mc('4.6C', 'Mia mixes 200 g of water with 30 g of sugar. What is the mass of the solution?', ['230 g', '200 g', '170 g', '30 g'], 'Matter is conserved: 200 g + 30 g = 230 g.'),
    mc('4.6B', 'How could you get the salt back from salt water?', ['Let the water evaporate', 'Pour it through a filter', 'Hold a magnet near it', 'Stir it faster'], 'When the water evaporates, the salt is left behind. Dissolved salt passes through a filter.'),
    mc('4.6B', 'Oil and water are shaken together. After a few minutes, what will you see?', ['The oil floats on top of the water', 'The oil sinks below the water', 'The oil dissolves in the water', 'The oil turns into water'], 'Oil does not dissolve in water, and it is less dense, so it floats on top.'),
    multi('4.6B', 'Which TWO are solutions?', ['Salt stirred into water until it dissolves', 'Food coloring spread evenly in water'], ['Raisins and nuts in a bowl', 'Pebbles in a jar of water', 'Lettuce and tomatoes in a salad'], 'In a solution, one material spreads evenly through another. The parts of the others stay in separate pieces.'),
    mc('4.6C', 'A mixture of soil and water has a mass of 150 g. The water was 120 g. What was the mass of the soil?', ['30 g', '270 g', '120 g', '150 g'], 'The parts add up to the total, so 150 g − 120 g = 30 g of soil.'),
  ],
  test: [
    mc('4.6B', 'Which statement is true about every mixture?', ['Its parts keep their own properties', 'Its parts are spread out evenly', 'Its parts can never be separated', 'It always contains water'], 'In a mixture each kind of matter keeps its own properties, which is why mixtures can be separated.'),
    mc('4.6B', 'A student pours a mixture through a filter. Clear water drips through and sand stays on the paper. Why did the sand stay?', ['The grains are too big to pass through', 'The sand dissolved in the water', 'The sand is magnetic', 'The grains turned into a gas'], 'A filter holds back pieces that are bigger than its holes.'),
    mc('4.6C', 'Use the data. What number belongs in the empty box?', ['125 g', '100 g', '75 g', '150 g'], 'Matter is conserved, so 100 g + 25 g = 125 g.', { table: { cols: ['Part 1', 'Part 2', 'Mixture'], rows: [['Water: 100 g', 'Salt: 10 g', '110 g'], ['Water: 100 g', 'Soil: 25 g', '?']] } }),
    mc('4.6B', 'Lemonade powder is stirred into water. Every sip tastes the same. Why?', ['The powder is spread evenly in the water', 'The powder sank to the bottom', 'The powder floated to the top', 'The powder changed into plain water'], 'The powder dissolved, so it is spread evenly and every sip has the same amount.'),
    mc('4.6B', 'How are a solution and trail mix alike?', ['Both are mixtures', 'Both are liquids', 'Both have parts too small to see', 'Both can be separated by hand'], 'A solution is one kind of mixture. Trail mix is a mixture too, but its parts are easy to see.'),
    mc('4.6C', 'Leo mixed 50 g of oil with 100 g of water. His scale read 147 g. What most likely happened?', ['Some oil stuck to the first cup', 'The oil lost mass when it floated', 'Mixing destroyed 3 g of matter', 'The water pushed up on the oil'], 'Matter is conserved, so the missing 3 g is somewhere else. A little oil left in the first cup is the most likely reason.'),
    multi('4.6B', 'A jar holds iron filings, salt and sand. Which TWO steps would help separate them?', ['Pull out the iron with a magnet', 'Add water and filter out the sand'], ['Shake the jar until it is even', 'Put the jar in a dark closet', 'Measure the mass of the jar'], 'The magnet removes iron. Water dissolves the salt so that a filter can catch the sand.'),
    order('4.6B', 'Put the steps in order to separate a mixture of sand and salt.', ['Stir the mixture into water', 'Pour it through a filter to catch the sand', 'Collect the salt water in a dish', 'Let the water evaporate to leave the salt'], 'Dissolve the salt first, filter out the sand, then evaporate the water to get the salt back.'),
    mc('4.6B', 'Which pair of liquids does NOT make a solution?', ['Oil and water', 'Food coloring and water', 'Vinegar and water', 'Rubbing alcohol and water'], 'Oil does not spread evenly in water. It separates and floats on top.'),
    mc('4.6C', 'Salt dissolves in a cup of water and can no longer be seen. Which evidence best shows the salt is still there?', ['The mass went up by the mass of the salt', 'The water is still clear', 'The water is still a liquid', 'The cup is the same size'], 'If the total mass equals the water plus the salt, the salt must still be in the cup.'),
  ],
  final: [
    mc('4.6B', 'Which is the best example of a solution?', ['Sugar dissolved in tea', 'Marbles in a bag', 'Cereal in milk', 'Leaves in a pond'], 'The sugar spreads evenly through the tea. The parts of the others stay in separate pieces.'),
    mc('4.6C', 'A class mixes 80 g of gravel with 120 g of water. What should the mixture’s mass be?', ['200 g', '120 g', '80 g', '40 g'], 'Matter is conserved: 80 g + 120 g = 200 g.'),
    mc('4.6B', 'Why can’t a paper filter remove dissolved salt from water?', ['The salt pieces are too small', 'The salt is too heavy', 'The salt sticks to magnets', 'The salt floats on top'], 'Dissolved salt is in pieces so small that they pass through the holes in the filter with the water.'),
    mc('4.6B', 'What property lets you separate wood chips from gravel using water?', ['Relative density', 'Temperature', 'Magnetism', 'Color'], 'Wood chips are less dense than water and float. Gravel is more dense and sinks.'),
  ],
};
