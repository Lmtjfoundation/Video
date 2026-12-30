import { mc, multi, order } from '../q.js';
export default {
  id: 'm05', title: 'Conductors, Insulators and Circuits', strand: 'force', teks: ['4.8B', '4.8C'],
  question: 'How does electrical energy get to a light bulb?',
  hook: 'Flip a switch and a bulb glows. What path does the electrical energy take?',
  video: [
    'Some materials let thermal energy, or heat, move through them easily. They are called thermal conductors. A metal spoon in hot soup soon feels hot. A wooden spoon does not. Wood is a thermal insulator.',
    'Electrical conductors let electrical energy move through them easily. Copper, aluminum, and steel are good conductors. Plastic, rubber, glass, and dry wood are insulators.',
    'That is why wires are made of metal on the inside and plastic on the outside. The metal carries the electrical energy. The plastic keeps you safe.',
    'A circuit is a path for electrical energy. The path must be closed, like a complete loop. Energy travels from the battery, through the wire and the bulb, and back to the battery.',
    'If there is a gap anywhere in the loop, the circuit is open, and the bulb goes out. A switch opens and closes the path. In a closed circuit, the bulb gives off light and thermal energy, so it feels warm.',
  ],
  recap: 'Conductors let energy through. Insulators slow it down. And a circuit works only when its path is closed.',
  vocab: [
    ['conductor', 'A material that energy moves through easily'],
    ['insulator', 'A material that energy does not move through easily'],
    ['thermal energy', 'Energy that makes matter warm; we feel it as heat'],
    ['electrical energy', 'Energy carried by moving electric charges'],
    ['circuit', 'A path that electrical energy can follow'],
    ['closed circuit', 'A complete path with no gaps'],
  ],
  reading: [
    { h: 'Hot spoon, cool spoon', fig: 1, cap: 'Metal conducts heat. Wood insulates.', p: [
      'Put a metal spoon and a wooden spoon in a pot of warm soup. After a few minutes the metal handle feels hot, but the wooden handle does not. Metal is a thermal **conductor**, a material that **thermal energy** moves through easily.',
      'Wood is a thermal **insulator**. Thermal energy moves through it slowly. Plastic, cloth, foam and air are insulators too. A jacket keeps you warm because it slows the heat leaving your body.' ] },
    { h: 'Conductors of electricity', fig: 2, cap: 'Sort materials by whether electrical energy passes through.', p: [
      'Some materials let **electrical energy** move through them easily. Copper, aluminum, gold and steel are good electrical conductors. Most metals are.',
      'Plastic, rubber, glass and dry wood are electrical insulators. Did you see the pattern? Metals usually conduct both heat and electricity well.' ] },
    { h: 'Why wires have a coat', fig: 3, cap: 'Copper carries the energy. Plastic keeps people safe.', p: [
      'Look at a lamp cord. The outside is plastic or rubber. Inside, there is copper wire. The copper carries electrical energy, and the plastic coat keeps the energy from reaching your hand.',
      'Tap water and your body can conduct electricity. That is why you must never touch a plug, switch or cord with wet hands, and never put anything but a plug into an outlet.' ] },
    { h: 'A closed path', fig: 4, cap: 'A closed circuit: battery, wires and bulb in a complete loop.', p: [
      'A **circuit** is a path for electrical energy. For a bulb to light, the path must be a **closed circuit**. That means a complete loop with no gaps: from one end of the battery, through a wire, through the bulb, through another wire and back to the other end of the battery.',
      'The battery stores energy. Tiny moving charges carry electrical energy around the loop. The charges are not used up. The bulb changes the electrical energy into light and thermal energy.' ] },
    { h: 'Open and closed', fig: 5, cap: 'Opening the switch makes a gap, so the bulb goes out.', p: [
      'If a wire comes loose, there is a gap. The circuit is open and the bulb goes out right away. A switch does the same thing on purpose. Turning it off opens the circuit. Turning it on closes the circuit.',
      'An old-style bulb gets warm because some of the electrical energy becomes thermal energy. LED bulbs give off less heat, so more of the energy becomes light.' ] },
  ],
  lab: {
    title: 'Conductor Detective', minutes: 50, practices: ['4.1C', '4.1D', '4.1E', '4.1F', '4.3A'],
    question: 'Which materials can complete a circuit and light a bulb?',
    materials: ['1 AA or D battery in a holder (1.5 V)', 'Small flashlight bulb in a holder (1.5–3 V)', '3 insulated wires with bare or clip ends', 'Test items: steel paper clip, copper penny, aluminum foil, plastic straw, rubber eraser, craft stick, cloth'],
    safety: ['Use only 1.5-volt batteries. Never use a wall outlet.', 'Do not connect a wire straight from one end of the battery to the other. It can get hot.', 'If a wire or battery feels hot, unhook it and tell your teacher.', 'Keep water away from your circuit.'],
    steps: ['Build a closed circuit with the battery, two wires and the bulb. Check that the bulb lights.', 'Open the circuit and add the third wire so there is a gap between two wire ends. This gap is your tester.', 'Predict which items will light the bulb.', 'Touch both wire ends to a test item. Record whether the bulb lights.', 'Test all the items. Sort them into conductors and insulators.', 'Draw your closed circuit. Add arrows to show the path.'],
    table: { cols: ['Item', 'Material', 'Prediction', 'Did the bulb light?', 'Conductor or insulator?'], rows: ['Paper clip', 'Penny', 'Foil', 'Straw', 'Eraser', 'Craft stick', 'Cloth'] },
    claimPrompt: 'What kind of material can close the circuit? Explain the path of the energy.',
    teacherNote: 'Some paper clips have a clear or colored coating that insulates. If one fails, have students touch the bare cut ends. Test the bulb first to rule out a dead battery.',
  },
  quiz: [
    mc('4.8B', 'Which material is a good electrical conductor?', ['Copper', 'Rubber', 'Glass', 'Plastic'], 'Copper is a metal, and electrical energy moves through it easily.'),
    mc('4.8B', 'Why are many pan handles made of plastic or wood?', ['They are thermal insulators', 'They are thermal conductors', 'They are magnetic', 'They make the pan hotter'], 'Insulators slow thermal energy, so the handle stays cool enough to hold.'),
    mc('4.8C', 'What must a circuit have for a bulb to light?', ['A closed path', 'An open gap', 'Two switches', 'A plastic wire'], 'Electrical energy needs a complete, closed path.'),
    mc('4.8C', 'A wire falls off the battery. What happens to the bulb?', ['It goes out', 'It gets brighter', 'It changes color', 'It stays the same'], 'The gap opens the circuit, so electrical energy stops flowing.'),
    mc('4.8C', 'What does a switch do when you turn a light off?', ['It opens the circuit', 'It closes the circuit', 'It adds a battery', 'It uses up the energy'], 'Turning a switch off makes a gap in the path, which opens the circuit.'),
    multi('4.8B', 'Which TWO are insulators?', ['A rubber glove', 'A plastic cup'], ['A steel fork', 'Aluminum foil', 'A copper pipe'], 'Rubber and plastic slow the flow of heat and electricity. The others are metals, which conduct.'),
    mc('4.8C', 'In a glowing flashlight bulb, electrical energy changes into which forms?', ['Light and thermal energy', 'Sound and motion', 'Only magnetism', 'Only sound'], 'The bulb gives off light, and it also gets warm.'),
    mc('4.8B', 'Why is a copper wire covered in plastic?', ['To keep the electrical energy from reaching people', 'To help the wire carry more energy', 'To make the wire magnetic', 'To make the copper colder'], 'Plastic is an insulator, so it keeps people safe from the electrical energy in the copper.'),
  ],
  test: [
    mc('4.8B', 'Four spoons sit in hot water for five minutes. Which handle will feel the hottest?', ['Metal', 'Wood', 'Plastic', 'Rubber'], 'Metal is the best thermal conductor, so heat moves up the handle fastest.'),
    order('4.8C', 'Put the path of electrical energy in order for a closed circuit.', ['It leaves one end of the battery', 'It moves through the first wire', 'It passes through the bulb', 'It returns through the second wire to the battery'], 'The path is a loop: battery, wire, bulb, wire, and back to the battery.'),
    mc('4.8B', 'Use the data. Which item is an insulator?', ['Item 3', 'Item 1', 'Item 2', 'Item 4'], 'The bulb did not light with Item 3, so electrical energy did not pass through it.', { table: { cols: ['Item in the gap', 'Did the bulb light?'], rows: [['Item 1', 'Yes'], ['Item 2', 'Yes'], ['Item 3', 'No'], ['Item 4', 'Yes']] } }),
    mc('4.8C', 'Kim built a circuit, but the bulb does not light. The battery and bulb both work. What should she check first?', ['Whether there is a gap in the path', 'Whether the room is dark', 'Whether the wires are the same color', 'Whether the bulb is round'], 'A gap makes an open circuit, and the bulb cannot light.'),
    mc('4.8B', 'Which item would complete a circuit if it were placed in a gap?', ['A steel key', 'A rubber band', 'A glass bead', 'A dry stick'], 'Steel is a metal and conducts electrical energy, so it can close the path.'),
    mc('4.8C', 'What is the job of the battery in a circuit?', ['It supplies the energy', 'It opens the path', 'It changes light into sound', 'It keeps people from being shocked'], 'The battery stores energy and supplies it to the circuit.'),
    multi('4.8C', 'Which TWO changes will make a glowing bulb go out?', ['Opening the switch', 'Cutting one wire'], ['Moving the circuit to a new table', 'Turning off the lights in the room', 'Closing the classroom door'], 'Both changes put a gap in the path and open the circuit.'),
    mc('4.8B', 'An ice chest is made of thick foam. How does the foam help?', ['It slows heat moving into the chest', 'It moves cold out of the chest', 'It makes new ice', 'It conducts electrical energy'], 'Foam is a thermal insulator, so heat from outside moves in slowly and the ice lasts longer.'),
    mc('4.8C', 'A flashlight bulb feels warm after a few minutes. Why?', ['Some electrical energy became thermal energy', 'The bulb pulled heat from the battery’s color', 'The circuit is open', 'The bulb is a magnet'], 'The bulb changes electrical energy into light and thermal energy.'),
    mc('4.8B', 'Which statement about most metals is true?', ['They conduct both heat and electricity', 'They conduct heat but never electricity', 'They insulate both heat and electricity', 'They conduct electricity but never heat'], 'Most metals are good conductors of both thermal and electrical energy.'),
  ],
  final: [
    mc('4.8C', 'Which drawing would show a bulb that lights?', ['A complete loop from battery to bulb and back', 'One wire from the battery to the bulb', 'A loop with a gap next to the bulb', 'A bulb and a battery that do not touch'], 'Only a complete loop is a closed circuit.'),
    mc('4.8B', 'You want to keep soup hot for lunch. Which container is best?', ['A thick foam cup with a lid', 'A thin steel cup', 'An aluminum can', 'A copper bowl'], 'Foam is a thermal insulator, so it slows the heat leaving the soup.'),
    mc('4.8B', 'Which pair has a conductor first and an insulator second?', ['Aluminum, rubber', 'Rubber, aluminum', 'Glass, plastic', 'Copper, steel'], 'Aluminum is a metal that conducts. Rubber is an insulator.'),
    mc('4.8C', 'What does closing a switch do?', ['Completes the path so energy can flow', 'Makes a gap so energy stops', 'Turns the wire into an insulator', 'Empties the battery at once'], 'A closed switch completes the loop, and electrical energy can flow.'),
  ],
};
