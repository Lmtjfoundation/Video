import { mc, multi, order } from '../q.js';
export default {
  id: 'm01', title: 'Properties of Matter', strand: 'matter', teks: ['4.6A'],
  question: 'How can we describe and sort everything around us?',
  hook: 'Everything you can touch is made of matter. But how do scientists describe it and sort it?',
  video: [
    'Matter is anything that has mass and takes up space. A rock is matter. So is the water in your bottle, and so is the air in a balloon.',
    'Mass is the amount of matter in an object. We measure it with a balance or a digital scale, in grams. A small steel ball can have more mass than a big foam ball.',
    'Matter can be a solid, a liquid, or a gas. A solid keeps its shape. A liquid takes the shape of the bottom of its container. A gas spreads out to fill its whole container.',
    'Relative density tells whether something sinks or floats in water. A cork is less dense than water, so it floats. A steel nut is more dense than water, so it sinks.',
    'Magnetism is another property. A magnet pulls on iron and steel, but not on wood, plastic, or aluminum. We can also measure temperature with a thermometer, in degrees Celsius.',
  ],
  recap: 'Mass, state, relative density, magnetism, and temperature. Use these properties and you can describe and sort any kind of matter.',
  vocab: [
    ['matter', 'Anything that has mass and takes up space'],
    ['physical property', 'Something you can observe or measure about matter without changing it into a new kind of matter'],
    ['mass', 'The amount of matter in an object'],
    ['relative density', 'Whether an object sinks or floats when compared with water'],
    ['magnetism', 'The property of being pulled by a magnet'],
    ['state of matter', 'Whether matter is a solid, a liquid or a gas'],
  ],
  reading: [
    { h: 'What is matter?', fig: 1, cap: 'A rock, water and air are all matter.', p: [
      'Look around the room. Your desk, your shoes and the air you are breathing have something in common. They are all **matter**. Matter is anything that has mass and takes up space.',
      'You cannot see air, but you can show that it is matter. Blow up a balloon. The balloon gets bigger because the air inside it takes up space.' ] },
    { h: 'Measuring mass', fig: 2, cap: 'The small steel ball has more mass than the larger foam ball.', p: [
      '**Mass** is the amount of matter in an object. We measure mass in grams (g) or kilograms (kg) with a balance or a digital scale. One large paper clip has a mass of about 1 gram.',
      'Size does not tell you mass. A balloon full of air is much bigger than a baseball, but the baseball has more mass. Mass is a **physical property**. You can measure it without changing the ball into something new.' ] },
    { h: 'Three states of matter', fig: 3, cap: 'How a solid, a liquid and a gas fill a container.', p: [
      'Solid is one **state of matter**. Liquid and gas are the others. A **solid** has its own shape. A pencil keeps its shape when you put it in a cup. A **liquid** flows and takes the shape of the part of the container it fills. A **gas** has no shape of its own and spreads out to fill its whole container.',
      'Water can be all three. Ice is a solid, the water you drink is a liquid, and water vapor in the air is a gas you cannot see. Pure water freezes at 0°C. At sea level it boils at 100°C.' ] },
    { h: 'Sink or float?', fig: 4, cap: 'Cork is less dense than water. Steel is more dense.', p: [
      '**Relative density** compares an object with water. If an object is less dense than water, it floats. If it is more dense than water, it sinks.',
      'Heavy things do not always sink. A log can have a mass of hundreds of kilograms and still float, because wood like pine is less dense than water. A tiny pebble sinks because rock is more dense than water.' ] },
    { h: 'Magnetism and temperature', fig: 5, cap: 'A magnet pulls on steel paper clips but not on an aluminum can.', p: [
      'A magnet pulls on objects made of iron, nickel, cobalt, and most kinds of steel. This property is called **magnetism**. A magnet does not pull on wood, plastic, glass, aluminum or copper. Many metals are not magnetic, so “metal” and “magnetic” do not mean the same thing.',
      'Temperature tells how hot or cold matter is. Scientists measure it with a thermometer in degrees Celsius (°C). Room temperature is about 20°C to 25°C.' ] },
  ],
  lab: {
    title: 'Mystery Object Sort', minutes: 45, practices: ['4.1C', '4.1D', '4.1E', '4.1F'],
    question: 'Which physical properties can we use to sort six everyday objects?',
    materials: ['Steel paper clip', 'Plastic bottle cap', 'Wooden craft stick', 'Aluminum foil, pressed flat and folded into a tight square', 'Rubber eraser', 'Steel nut or bolt', 'Digital scale or balance', 'Bar magnet', 'Clear container of water', 'Paper towels'],
    safety: ['Wear safety goggles.', 'Wipe up spilled water right away so no one slips.', 'Keep magnets away from phones, computers and medical devices.'],
    steps: ['Look at each object. Predict which ones will float and which ones a magnet will pull.', 'Measure the mass of each object in grams. Write it in the table.', 'Touch each object with the magnet. Write yes or no.', 'Place each object gently on the water. Push it under, let go, and watch. Write sinks or floats.', 'Dry the objects. Choose one property and sort the objects into two groups.'],
    table: { cols: ['Object', 'State', 'Mass (g)', 'Magnetic?', 'Sinks or floats?'], rows: ['Paper clip', 'Bottle cap', 'Craft stick', 'Folded foil', 'Eraser', 'Steel nut'] },
    claimPrompt: 'Which property sorted the objects best? Explain how you grouped them.',
    teacherNote: 'Trapped air can make folded foil or a cup-shaped bottle cap float. Press the foil flat and push the cap under to let air escape. Results for caps and erasers depend on the material, so accept what students observe.',
  },
  quiz: [
    mc('4.6A', 'Which of these is matter?', ['Air', 'Sound', 'Light', 'Heat'], 'Air has mass and takes up space, so it is matter. Sound, light and heat are forms of energy.'),
    mc('4.6A', 'Which tool measures the mass of a rock?', ['A balance', 'A thermometer', 'A metric ruler', 'A graduated cylinder'], 'A balance compares or measures mass. A thermometer measures temperature, a ruler measures length and a graduated cylinder measures volume.'),
    mc('4.6A', 'A student moves some matter from a small jar into a large jar. It spreads out and fills the whole large jar. What state is it?', ['Gas', 'Liquid', 'Solid', 'Ice'], 'Only a gas spreads out to fill its whole container.'),
    mc('4.6A', 'A pine log floats on a lake. What does this tell you about the log?', ['It is less dense than water', 'It is more dense than water', 'It has very little mass', 'It is made of a gas'], 'Objects that float in water are less dense than water, even if they have a lot of mass.'),
    multi('4.6A', 'Which TWO objects will a magnet pull?', ['A steel nail', 'An iron bolt'], ['An aluminum can', 'A glass marble', 'A copper wire'], 'Iron and most steel are magnetic. Aluminum, glass and copper are not.'),
    mc('4.6A', 'Which sentence describes a liquid?', ['It takes the shape of the part of the container it fills', 'It keeps the same shape in any container', 'It spreads out to fill every part of a container', 'It has no mass and takes up no space'], 'A liquid flows and takes the shape of the part of the container it fills.'),
    mc('4.6A', 'At what temperature does pure water freeze?', ['0°C', '10°C', '32°C', '100°C'], 'Pure water freezes at 0°C, which is the same as 32°F.'),
    mc('4.6A', 'Look at the data. Which object has the most mass?', ['Object C', 'Object A', 'Object B', 'Object D'], 'Object C has a mass of 48 g, the largest number in the mass column.', { table: { cols: ['Object', 'Mass (g)', 'Sinks or floats?'], rows: [['A', '12', 'Floats'], ['B', '31', 'Sinks'], ['C', '48', 'Floats'], ['D', '9', 'Sinks']] } }),
  ],
  test: [
    mc('4.6A', 'What makes something matter?', ['It has mass and takes up space', 'It can be seen with your eyes', 'It is hard and has a shape', 'It can move from place to place'], 'All matter has mass and takes up space. Some matter, like air, cannot be seen.'),
    mc('4.6A', 'A bowling ball and a balloon are the same size. Which statement is true?', ['The bowling ball has more mass', 'The balloon has more mass', 'They have the same mass', 'Neither one has any mass'], 'The bowling ball contains much more matter, so it has more mass even though the sizes match.'),
    mc('4.6A', 'A student drops a grape into water and it sinks. What can the student conclude?', ['The grape is more dense than water', 'The grape is less dense than water', 'The grape is the same as water', 'The grape is a liquid inside'], 'Objects that sink in water are more dense than water.'),
    mc('4.6A', 'Which property could you use to pull steel pins out of a pile of plastic beads?', ['Magnetism', 'Temperature', 'Color', 'State of matter'], 'A magnet pulls the steel pins and leaves the plastic beads behind.'),
    mc('4.6A', 'Which list shows a solid, then a liquid, then a gas?', ['Ice, juice, air', 'Juice, ice, air', 'Air, ice, juice', 'Ice, air, juice'], 'Ice is a solid, juice is a liquid and air is a gas.'),
    multi('4.6A', 'Which TWO observations describe physical properties of a metal spoon?', ['It has a mass of 40 grams', 'It sinks in water'], ['It belongs to my sister', 'It was bought in Dallas', 'It is used for cereal'], 'Mass and sinking are properties of the matter itself. The other sentences are about people, places or uses.'),
    mc('4.6A', 'Use the data. Which object is most likely a piece of steel?', ['Object 2', 'Object 1', 'Object 3', 'Object 4'], 'Most steel is magnetic, and solid steel sinks in water. Only Object 2 shows both properties.', { table: { cols: ['Object', 'Magnetic?', 'In water'], rows: [['1', 'No', 'Sinks'], ['2', 'Yes', 'Sinks'], ['3', 'No', 'Floats'], ['4', 'No', 'Sinks']] } }),
    mc('4.6A', 'Which tool and unit should you use to find how warm a cup of water is?', ['Thermometer, degrees Celsius', 'Balance, grams', 'Meter stick, centimeters', 'Beaker, milliliters'], 'Temperature is measured with a thermometer in degrees Celsius.'),
    order('4.6A', 'Put these objects in order from the LEAST mass to the MOST mass.', ['Paper clip: 1 g', 'Pencil: 6 g', 'Eraser: 25 g', 'Full water bottle: 520 g'], 'Compare the numbers: 1, 6, 25, then 520 grams.'),
    mc('4.6A', 'Sam says, “All metals are magnetic.” Which test result shows that Sam is wrong?', ['A magnet does not pull on aluminum foil', 'A magnet does not pull on a plastic cup', 'A magnet pulls on a steel paper clip', 'A magnet pulls on an iron nail'], 'Aluminum is a metal, and a magnet does not pull on it. That result does not fit Sam’s claim.'),
  ],
  final: [
    mc('4.6A', 'Cooking oil floats on top of water. What does this show about the oil?', ['It is less dense than water', 'It has no mass', 'It is a gas', 'It is colder than water'], 'A material that floats on water is less dense than water.'),
    mc('4.6A', 'Which object keeps its shape no matter what container it is in?', ['A marble', 'Orange juice', 'Air', 'Rainwater'], 'A marble is a solid. Solids keep their own shape.'),
    multi('4.6A', 'Which TWO properties could help you tell an iron nail from an aluminum nail of the same size?', ['Magnetism', 'Mass'], ['State of matter', 'Sinking in water', 'Room temperature'], 'Iron is magnetic and, for the same size nail, has more mass. Both nails are solids that sink, and both would be at room temperature.', { }),
    mc('4.6A', 'What is the best way to find out which of two rocks has more mass?', ['Put them on a balance', 'See which one is larger', 'Hold them near a magnet', 'Measure how long they are'], 'A balance measures mass directly. Size, length and magnetism do not tell you the mass.'),
  ],
};
