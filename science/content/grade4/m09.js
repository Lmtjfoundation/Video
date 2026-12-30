import { mc, multi, order } from '../q.js';
export default {
  id: 'm09', title: 'Natural Resources', strand: 'earth', teks: ['4.11A', '4.11B', '4.11C'],
  question: 'How do we use Earth’s resources, and how can we make them last?',
  hook: 'Lights, cars, and warm showers all need energy. Where does it come from, and can it run out?',
  video: [
    'Natural resources are things from nature that people use. Renewable resources can be replaced in a short time. Sunlight, wind, moving water, plants, and animals are renewable.',
    'Coal, oil, and natural gas are nonrenewable. They formed from the remains of living things over millions of years. We use them much faster than they can form.',
    'Every resource has advantages and disadvantages. Oil and gas give a lot of energy, but burning them pollutes the air. Wind makes no smoke while it runs, but it only works when the wind blows.',
    'Some rocks can store resources. Sandstone has tiny spaces called pores, and water, oil, or gas can fill them. The pores must connect so the liquid can flow. A layer of rock without connected pores can trap it.',
    'We can make resources last. Conservation means using less. Recycling turns old materials into new ones. Safe disposal keeps trash and chemicals out of our soil and water.',
  ],
  recap: 'Know where your energy comes from, weigh the good and the bad, and use less. That is how people care for natural resources.',
  vocab: [
    ['natural resource', 'Something from nature that people use'],
    ['renewable', 'Able to be replaced in a short time'],
    ['nonrenewable', 'Not able to be replaced in a short time'],
    ['conservation', 'Using resources wisely so they last'],
    ['pores', 'Tiny spaces inside a rock'],
    ['permeable', 'Having connected spaces that let liquid or gas pass through'],
  ],
  reading: [
    { h: 'Renewable resources', fig: 1, cap: 'Sun, wind, water, plants and animals are renewable.', p: [
      '**Natural resources** are things from nature that people use. **Renewable** resources can be replaced in a short time. The Sun shines every day and the wind keeps blowing. People can plant new trees and raise more animals.',
      'Renewable does not mean endless. If people cut trees faster than new ones grow, or use water faster than rain replaces it, there will not be enough.' ] },
    { h: 'Nonrenewable resources', fig: 2, cap: 'Coal, oil and natural gas took millions of years to form.', p: [
      'Coal, oil and natural gas are **nonrenewable**. They are called fossil fuels because they formed from the remains of plants and tiny sea life that were buried long ago. Heat and pressure changed the remains over millions of years.',
      'Texas produces more crude oil than any other state. It also makes more electricity from wind than any other state.' ] },
    { h: 'Good points and bad points', fig: 3, cap: 'Every energy source has advantages and disadvantages.', p: [
      'People need energy for lights, heat, cars, hospitals and phones. No energy source is perfect. Oil, coal and gas give a lot of energy and can be used at any time. But they will run low, and burning them releases gases that pollute the air and warm the planet.',
      'Sunlight and wind do not run out, and they make no smoke while they run. But solar panels make no power at night, and wind turbines stop when the air is still. Dams make power from moving water, but they change rivers and can block fish.' ] },
    { h: 'Rocks that store resources', fig: 4, cap: 'Liquid fills connected pores. Solid rock above holds it in.', p: [
      'Oil does not sit underground in a big lake. It fills tiny spaces, called **pores**, inside rock. Sandstone has many pores, so it can hold water, oil or natural gas.',
      'The pores also need to connect. A rock with connected pores is **permeable**, so liquid can flow through it to a well. Shale usually lets very little through. A layer of shale on top can trap oil and gas in the sandstone below.' ] },
    { h: 'Conserve, recycle, throw away safely', fig: 5, cap: 'What we do with resources affects land, water and air.', p: [
      '**Conservation** means using resources wisely so they last. Turn off lights, fix leaks and walk when you can. Recycling an aluminum can takes far less energy than making a new can from rock.',
      'Trash that cannot be recycled goes to a landfill. Safe disposal matters. Batteries, paint and motor oil can poison soil and water, so they need to go to special collection sites.' ] },
  ],
  lab: {
    title: 'Which Rock Layer Stores the Most?', minutes: 45, practices: ['4.1D', '4.1E', '4.1G', '4.2A', '4.2C'],
    question: 'Which properties let a rock layer store and release water?',
    materials: ['3 clear cups, each with a small hole in the bottom covered by a coffee filter piece', '3 catch cups', 'Clean gravel', 'Dry sand', 'Modeling clay', 'Graduated cylinder or measuring cup', 'Water', 'Timer', 'Optional: real sandstone and shale, a dropper and a hand lens'],
    safety: ['Wear safety goggles.', 'Do not breathe in sand dust. Pour it slowly.', 'Wipe up spills.', 'Do not pour sand or clay down the sink.'],
    steps: ['Fill one cup halfway with gravel and one with sand. Press a flat layer of clay into the third so it seals the sides.', 'Look at each material with a hand lens. Describe the spaces between the pieces.', 'Set each cup over a catch cup. Pour 100 mL of water into each one.', 'After 3 minutes, measure the water in each catch cup.', 'Subtract to find how much water did not come out: 100 mL minus the water caught.', 'If you have real rocks, put 3 drops of water on each and time how long they take to soak in.'],
    table: { cols: ['Material', 'Spaces I see', 'Water caught (mL)', 'Water that stayed (mL)', 'Did water pass through?'], rows: ['Gravel', 'Sand', 'Clay'] },
    claimPrompt: 'Which layer would be best for storing oil? Which would trap it? Explain with pores.',
    teacherNote: 'With clay, the water sits on top. It “stayed” but it was not stored in the clay. Have students explain the difference, since this is a common error.',
  },
  quiz: [
    multi('4.11A', 'Which TWO are renewable resources?', ['Wind', 'Sunlight'], ['Coal', 'Oil', 'Natural gas'], 'Wind and sunlight are replaced all the time. The others take millions of years to form.'),
    mc('4.11A', 'Why is coal nonrenewable?', ['It takes millions of years to form', 'It can be grown on farms', 'It falls from the sky', 'It is found only in the ocean'], 'We use coal far faster than nature can replace it.'),
    mc('4.11A', 'What is a disadvantage of solar energy?', ['It does not make power at night', 'It makes smoke all day', 'It will run out next year', 'It must be burned'], 'Solar panels need sunlight, so they make no power at night.'),
    mc('4.11B', 'Which action conserves electrical energy?', ['Turning off lights when you leave', 'Leaving the TV on all night', 'Opening windows with the heater on', 'Using more lamps'], 'Using less electricity saves the resources used to make it.'),
    mc('4.11B', 'How does recycling aluminum cans help the environment?', ['It takes less energy than making new cans from rock', 'It makes the cans heavier', 'It turns cans into oil', 'It fills up landfills faster'], 'Recycling saves energy, saves rock and keeps cans out of landfills.'),
    mc('4.11C', 'Which property helps sandstone store oil?', ['It has many connected pores', 'It is completely solid', 'It is magnetic', 'It floats on water'], 'Oil fills the pores, and the connected spaces let it flow.'),
    mc('4.11C', 'Shale usually lets very little liquid through. What can a layer of shale above sandstone do?', ['Trap oil and gas below it', 'Make oil disappear', 'Turn oil into water', 'Let all the oil escape'], 'Shale acts like a lid that keeps the oil and gas in the sandstone.'),
    mc('4.11B', 'Why should old paint and motor oil go to a special collection site?', ['They can poison soil and water', 'They are renewable', 'They are too heavy for trucks', 'They can be used as plant food'], 'Safe disposal keeps harmful materials out of the ground and water.'),
  ],
  test: [
    mc('4.11A', 'What makes a resource renewable?', ['It can be replaced in a short time', 'It can never be used up', 'It is found underground', 'It is made in a factory'], 'Renewable resources are replaced quickly, but they can still run low if people use them too fast.'),
    mc('4.11A', 'What is one advantage of using oil and natural gas?', ['They can give a lot of energy at any time', 'They never pollute the air', 'They form again each year', 'They cost nothing to find'], 'Fossil fuels hold a lot of energy and can be used day or night, but they pollute and are nonrenewable.'),
    mc('4.11C', 'Use the data. Which rock would store and release the most water?', ['Rock X', 'Rock Y', 'Rock Z', 'All three are equal'], 'Rock X has many pores and they connect, so it can hold water and let it flow.', { table: { cols: ['Rock', 'Amount of pore space', 'Are the pores connected?'], rows: [['X', 'A lot', 'Yes'], ['Y', 'A lot', 'No'], ['Z', 'Very little', 'No']] } }),
    multi('4.11B', 'Which TWO actions help natural resources last longer?', ['Fixing a leaking faucet', 'Reusing glass jars'], ['Throwing away clean paper', 'Leaving a car running while parked', 'Pouring paint down a drain'], 'Fixing leaks saves water, and reusing jars saves the materials and energy needed for new ones.'),
    mc('4.11B', 'Why is energy important to modern life?', ['It runs lights, cars, hospitals and phones', 'It keeps the Moon in the sky', 'It is needed only in summer', 'It is only used by factories'], 'People depend on energy for nearly everything they do each day.'),
    mc('4.11A', 'A town wants power but has very little wind. Which resource would be a poor choice?', ['Wind', 'Sunlight', 'Natural gas', 'Moving water'], 'Wind turbines need steady wind to make electricity.'),
    order('4.11A', 'Put the steps in order to show how oil forms.', ['Tiny sea life dies and sinks', 'Mud and sand bury the remains', 'Heat and pressure act for millions of years', 'Oil fills the pores of rock'], 'Oil forms from buried remains that change slowly under heat and pressure, and it collects in rock pores.'),
    mc('4.11C', 'Water poured on gravel runs right through. Water poured on clay sits on top. What is the reason?', ['Gravel has large connected spaces', 'Clay has large connected spaces', 'Gravel is magnetic', 'Clay pushes water up'], 'Water moves through connected spaces. The spaces in clay are too tiny to let much through.'),
    mc('4.11B', 'What usually happens to a plastic bottle that is not recycled or reused?', ['It takes up space in a landfill for a long time', 'It turns into soil in one week', 'It becomes a renewable fuel', 'It evaporates'], 'Plastic breaks down very slowly, so it stays in a landfill for a long time.'),
    mc('4.11A', 'What is a disadvantage of building a dam for electricity?', ['It can block fish and change the river', 'It uses up all the sunlight', 'It burns a lot of coal', 'It works only at night'], 'Moving water is renewable, but dams change the habitat of a river.'),
  ],
  final: [
    mc('4.11A', 'Which list has only nonrenewable resources?', ['Coal, oil, natural gas', 'Wind, oil, plants', 'Sunlight, water, coal', 'Animals, plants, wind'], 'Coal, oil and natural gas all take millions of years to form.'),
    mc('4.11B', 'Which choice is the best example of conservation?', ['Taking shorter showers', 'Buying a new bottle each day', 'Leaving lights on', 'Burning trash'], 'Shorter showers use less water and less energy to heat it.'),
    mc('4.11C', 'Why can oil flow from sandstone into a well?', ['The pores in the rock are connected', 'The sandstone melts', 'The rock is magnetic', 'The rock has no spaces'], 'Connected pores let the oil move through the rock.'),
    mc('4.11A', 'What is one advantage of wind energy over coal?', ['It makes no smoke while it runs', 'It works even with no wind', 'It is found underground', 'It took millions of years to form'], 'Wind turbines do not burn fuel, so they make no smoke while they run.'),
  ],
};
