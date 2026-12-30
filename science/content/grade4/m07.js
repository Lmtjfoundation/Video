import { mc, multi, order } from '../q.js';
export default {
  id: 'm07', title: 'Water Cycle, Weather and Climate', strand: 'earth', teks: ['4.10A', '4.10C'],
  question: 'Where does rain come from, and where does it go?',
  hook: 'The water in your glass has been rain, rivers, and clouds many times before. How does it keep moving?',
  video: [
    'The Sun is a major source of energy for the water cycle. It warms water in oceans, lakes, and rivers. Some of the liquid water evaporates. It becomes water vapor, a gas you cannot see.',
    'Water vapor rises into the air and cools. As it cools, it condenses. That means it changes back into tiny drops of liquid water. Billions of these drops make a cloud.',
    'When the drops join together and get heavy enough, they fall. Water that falls from clouds is called precipitation. It can be rain, snow, sleet, or hail.',
    'On the ground, some water flows downhill into streams, rivers, and lakes. This is called runoff. Some water soaks into the soil. Then the Sun warms the water again, and the cycle continues.',
    'Weather is what the air is like at a certain place and time. Climate is the usual weather in a place over many years. A rainy Tuesday is weather. Hot summers in Texas are part of our climate.',
  ],
  recap: 'The Sun powers the cycle. Water evaporates, condenses, falls, and flows, over and over. Weather is today. Climate is the pattern over many years.',
  vocab: [
    ['evaporation', 'When liquid water changes to water vapor, a gas'],
    ['condensation', 'When water vapor cools and changes to liquid water'],
    ['precipitation', 'Water that falls from clouds as rain, snow, sleet or hail'],
    ['runoff', 'Water that flows over the land into streams, rivers and lakes'],
    ['weather', 'What the air is like at a certain place and time'],
    ['climate', 'The usual weather in a place over many years'],
  ],
  reading: [
    { h: 'The Sun starts things moving', fig: 1, cap: 'Energy from the Sun evaporates water.', p: [
      'Water on Earth is always moving. It moves through the air, over the land and into the ground. This movement is the water cycle, and the Sun is a major source of its energy.',
      'The Sun warms water in oceans, lakes and puddles. Some of the water **evaporates**, or changes to a gas called water vapor. That is why a puddle shrinks on a sunny day. The water did not vanish. It went into the air. This change is called **evaporation**.' ] },
    { h: 'Clouds form', fig: 2, cap: 'Water vapor cools and condenses to form clouds.', p: [
      'Air is cooler high above the ground. When water vapor rises and cools, it **condenses**. It changes back to tiny drops of liquid water on bits of dust in the air. Many tiny drops together make a cloud. Very high clouds are made of ice.',
      'You can see condensation at home. Water drops form on the outside of a cold glass. They came from water vapor in the air, not from inside the glass. This change is called **condensation**.' ] },
    { h: 'Water falls', fig: 3, cap: 'Precipitation falls when drops get heavy enough.', p: [
      'Drops in a cloud bump together and grow. When they are heavy enough, they fall as **precipitation**. Rain is liquid. Snow, sleet and hail are solid.' ] },
    { h: 'Back to the start', fig: 4, cap: 'Water runs off the land or soaks into the ground.', p: [
      'Gravity pulls water downhill. **Runoff** flows over the land into streams, rivers and lakes, and many rivers flow to the ocean. Some water soaks into the ground and is stored in soil and rock. Plants take in some of it and release water vapor from their leaves.',
      'The cycle has no beginning and no end. The same water is used again and again.' ] },
    { h: 'Weather or climate?', fig: 5, cap: 'Weather is one day. Climate is the pattern over many years.', p: [
      '**Weather** is what the air is like at a certain place and time. It includes temperature, wind, clouds and rain. Weather can change in minutes.',
      '**Climate** is the usual weather of a place over many years, often 30 years or more. El Paso has a dry climate. Houston has a much wetter one. It can rain in El Paso today, and its climate is still dry.' ] },
  ],
  lab: {
    title: 'Water Cycle in a Bag', minutes: 40, practices: ['4.1B', '4.1E', '4.1G', '4.2A', '4.3A'],
    question: 'How does the Sun’s energy move water in a closed model?',
    materials: ['2 clear zip-top bags', 'Permanent marker', 'Water', 'Blue food coloring', 'Measuring cup', 'Strong tape', 'Sunny window and a shady wall', 'Thermometer'],
    safety: ['Wear safety goggles when using food coloring.', 'Wipe up leaks right away.', 'Do not look straight at the Sun.'],
    steps: ['Draw clouds, a sun and a lake on each bag.', 'Pour 60 mL of water and 3 drops of food coloring into each bag. Seal them tightly.', 'Tape one bag in a sunny window and one on a shady wall.', 'Record the temperature at each place.', 'Look at both bags at each time in the table. Record what you see. Keep checking tomorrow if you can.', 'Label evaporation, condensation and precipitation on the bags where you see them.'],
    table: { cols: ['Time', 'Sunny bag: temperature (°C)', 'Sunny bag: what I see', 'Shady bag: temperature (°C)', 'Shady bag: what I see'], rows: ['Start', 'After 30 minutes', 'After 2 hours', 'Next day'] },
    claimPrompt: 'What is the Sun’s job in the water cycle? Use both bags as evidence.',
    teacherNote: 'The drops on the bag are clear, because the food coloring stays behind when water evaporates. Ask students to explain why. Limits of the model: no runoff over land, no wind.',
  },
  quiz: [
    mc('4.10A', 'What is a major source of energy for the water cycle?', ['The Sun', 'The Moon', 'The wind', 'The clouds'], 'Energy from the Sun warms water and makes it evaporate.'),
    mc('4.10A', 'A puddle gets smaller on a sunny day. What happened to most of the water?', ['It evaporated into the air', 'It changed into dirt', 'It disappeared forever', 'It turned into heat'], 'The Sun’s energy changed the liquid water into water vapor, a gas.'),
    mc('4.10A', 'Water drops form on the outside of a cold glass. What is this called?', ['Condensation', 'Evaporation', 'Precipitation', 'Runoff'], 'Water vapor in the air cools on the glass and changes to liquid.'),
    multi('4.10A', 'Which TWO are kinds of precipitation?', ['Snow', 'Hail'], ['Fog on a mirror', 'A river', 'Water vapor'], 'Precipitation is water that falls from clouds: rain, snow, sleet and hail.'),
    mc('4.10C', 'Which sentence describes weather?', ['It is raining in Waco this morning', 'West Texas is usually dry', 'Winters in Alaska are cold', 'Houston gets a lot of rain most years'], 'Weather is about one place at one time. The others describe usual patterns.'),
    mc('4.10C', 'What is climate?', ['The usual weather in a place over many years', 'The weather today', 'The temperature right now', 'A storm that lasts all day'], 'Climate is the pattern of weather over a long time.'),
    mc('4.10A', 'Rain flows down a hill into a creek. What is this water called?', ['Runoff', 'Vapor', 'Condensation', 'Sleet'], 'Runoff is water that flows over the land into streams, rivers and lakes.'),
    mc('4.10A', 'What are most low, puffy clouds made of?', ['Tiny drops of liquid water', 'Smoke', 'Cotton', 'Only empty air'], 'Clouds form when water vapor condenses into tiny drops. Very high clouds are made of ice crystals.'),
  ],
  test: [
    order('4.10A', 'Put the water cycle steps in order, starting with a lake on a sunny day.', ['Water evaporates from the lake', 'Water vapor rises and cools', 'Vapor condenses into a cloud', 'Rain falls to the ground'], 'The Sun evaporates water, the vapor rises and cools, clouds form, and then precipitation falls.'),
    mc('4.10A', 'What would most likely happen to the water cycle if the Sun gave Earth much less energy?', ['Less water would evaporate', 'More water would evaporate', 'Rain would fall upward', 'Nothing would change'], 'The Sun’s energy causes evaporation. Less energy means less evaporation.'),
    mc('4.10A', 'Which change happens when water vapor condenses?', ['A gas changes to a liquid', 'A liquid changes to a gas', 'A solid changes to a liquid', 'A liquid changes to a solid'], 'Water vapor is a gas. When it condenses, it becomes liquid water.'),
    mc('4.10C', 'Use the data. Which statement about City B is best supported?', ['It has a dry climate', 'It never rains there', 'It will rain there today', 'It has a wetter climate than City A'], 'City B gets little rain on average over 30 years. That describes a dry climate, but it does not mean it never rains.', { table: { cols: ['City (practice data)', 'Average rain each year, over 30 years'], rows: [['A', '125 cm'], ['B', '23 cm']] } }),
    mc('4.10C', 'Which question is about climate?', ['How hot are summers in Texas, usually?', 'Do I need a coat today?', 'Will it storm tonight?', 'How windy is it right now?'], 'Climate is about the usual pattern over many years.'),
    mc('4.10A', 'After a rain, some water does not run off into a creek or evaporate. Where else can it go?', ['It can soak into the ground', 'It can leave Earth', 'It can turn into rock', 'It can become sunlight'], 'Some water soaks into the soil and is stored in the ground.'),
    multi('4.10C', 'Which TWO describe weather?', ['A thunderstorm hit Lubbock at noon', 'It is 31°C and sunny in Tyler now'], ['Deserts are dry year after year', 'Winters in Canada are usually snowy', 'The Gulf Coast is usually humid'], 'Weather is the condition of the air at one place and time.'),
    mc('4.10A', 'In a sealed bag model, drops form at the top of the bag and slide down. Which part of the water cycle do the sliding drops show?', ['Precipitation', 'Evaporation', 'Sunlight', 'Climate'], 'Drops falling down in the model stand for precipitation.'),
    mc('4.10A', 'What force pulls rain to the ground and makes rivers flow downhill?', ['Gravity', 'Magnetism', 'Friction', 'Sound'], 'Gravity pulls water toward the center of Earth.'),
    mc('4.10C', 'Suppose it snows in Houston on one winter day. What is true about Houston’s climate?', ['One snowy day does not change its climate', 'Houston now has a snowy climate', 'Houston has no climate', 'Houston will have snow every day'], 'Climate is the usual pattern over many years. One day is weather.'),
  ],
  final: [
    mc('4.10A', 'Which part of the water cycle changes liquid water to a gas?', ['Evaporation', 'Condensation', 'Precipitation', 'Runoff'], 'In evaporation, liquid water becomes water vapor.'),
    mc('4.10A', 'How does the Sun help make rain?', ['It gives energy that evaporates water', 'It pulls clouds to the ground', 'It freezes the water vapor', 'It pushes rivers uphill'], 'Water must evaporate before clouds and rain can form, and the Sun supplies the energy.'),
    mc('4.10C', 'What is the main difference between weather and climate?', ['The length of time', 'The kind of clouds', 'The size of the city', 'The color of the sky'], 'Weather is now or over a few days. Climate is the pattern over many years.'),
    mc('4.10A', 'Why do clouds form high in the air?', ['Water vapor cools there and condenses', 'Water vapor gets hotter there and burns', 'The Moon pulls the water up', 'Dust turns into water there'], 'The air is cooler up high, so water vapor condenses into tiny drops.'),
  ],
};
