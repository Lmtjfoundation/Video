import { mc, multi, order } from '../q.js';
export default {
  id: 'm04', title: 'Energy on the Move', strand: 'force', teks: ['4.8A'],
  question: 'How does energy get from one place to another?',
  hook: 'A drum across the room can make a grain of rice jump. How did the energy get there?',
  video: [
    'Energy can make things move or change. Every moving object has energy of motion. The faster it goes, the more of that energy it has.',
    'When a moving object hits another object, energy is transferred. A bowling ball passes energy to the pins, and the pins fly. Some of the energy also becomes sound and heat.',
    'Waves in water carry energy too. Drop a stone in a pond and ripples spread out. A floating leaf bobs up and down as the energy passes. The water does not travel along with the wave.',
    'Sound is energy made by vibrations. A vibration is a fast back and forth movement. Pluck a guitar string and it vibrates. The vibrations travel through the air to your ear.',
    'Sound needs matter to travel through. It moves through air, water, and solids like a wall. Tap a drum near a bowl covered with plastic wrap, and the sound energy makes rice on top jump.',
  ],
  recap: 'Moving objects, water waves, and sound all transfer energy from one place to another. Look for what moves or changes.',
  vocab: [
    ['energy', 'What it takes to make things move or change'],
    ['transfer', 'To pass from one object or place to another'],
    ['collision', 'When objects hit each other'],
    ['wave', 'A movement that carries energy from place to place'],
    ['vibration', 'A fast back-and-forth movement'],
    ['sound', 'Energy that travels as vibrations through matter'],
  ],
  reading: [
    { h: 'Energy of motion', fig: 1, cap: 'The faster cyclist has more energy of motion.', p: [
      '**Energy** can make things move or change. A moving object has energy because it is moving. A bike rolling fast has more energy than the same bike rolling slowly.',
      'You cannot see energy itself, but you can see what it does. Look for something that moves, makes a sound, lights up or gets warmer.' ] },
    { h: 'Energy in a collision', fig: 2, cap: 'The ball transfers energy to the pins.', p: [
      'A **collision** happens when objects hit each other. In a collision, energy is **transferred**, or passed along. When a rolling marble hits a still marble, the still one starts to move and the first one slows down.',
      'Not all of the energy goes into motion. You hear a click when marbles hit. That sound is energy too. The marbles also get a tiny bit warmer, too little for you to feel.' ] },
    { h: 'Waves in water', fig: 3, cap: 'The leaf bobs up and down while the wave passes by.', p: [
      'Drop a pebble in a pond. Rings of small **waves** spread out from the splash. The pebble transferred energy to the water, and the waves carry that energy across the pond.',
      'Watch a leaf floating on the water. It bobs up and down, but it mostly stays in the same place. The wave carries energy forward, while the water moves up and down and in small circles.' ] },
    { h: 'Sound is a vibration', fig: 4, cap: 'A plucked string vibrates and makes sound.', p: [
      'Every sound starts with a **vibration**. A guitar string, a drum skin and your vocal cords all vibrate. Put your fingers gently on your throat and hum. You can feel it.',
      'The vibrating object pushes on the air around it. The vibrations travel outward and reach your ear. A harder hit on a drum puts in more energy, so the sound is louder.' ] },
    { h: 'Sound travels through matter', fig: 5, cap: 'Sound energy makes the rice jump.', p: [
      'Sound can travel through solids, liquids and gases. You can hear someone knock on a door because the sound travels through wood and air. Whales hear each other through water.',
      'Sound cannot travel through empty space, because there is no matter there to vibrate. In a lab, you can see sound transfer energy. Stretch plastic wrap over a bowl, put rice on it and hit a pan nearby. The rice jumps!' ] },
  ],
  lab: {
    title: 'See Sound, See Waves', minutes: 45, practices: ['4.1D', '4.1E', '4.2B', '4.3A'],
    question: 'What evidence shows that energy moves from one place to another?',
    materials: ['Large bowl', 'Plastic wrap and a rubber band', '20 grains of dry rice', 'Metal pan and spoon', 'Shallow tray of water', 'Small piece of cork or foam', 'Pebble or marble', '2 marbles and a ruler with a groove'],
    safety: ['Wear safety goggles.', 'Do not put rice or marbles in your mouth, nose or ears.', 'Do not hit the pan close to anyone’s ears.', 'Wipe up spilled water.'],
    steps: ['Stretch the plastic wrap tightly over the bowl and hold it with the rubber band. Put the rice on top.', 'Hold the pan near the bowl without touching it. Tap it softly, then hit it harder. Record what the rice does.', 'Float the cork in the tray. Drop the pebble at the other end. Record how the cork moves.', 'Set one marble in the ruler groove. Roll the other into it slowly, then faster. Record what happens.'],
    table: { cols: ['Test', 'Where the energy started', 'Where the energy went', 'What I saw or heard'], rows: ['Soft tap on pan', 'Hard hit on pan', 'Pebble in water', 'Slow marble', 'Fast marble'] },
    claimPrompt: 'Choose one test. How do you know that energy was transferred?',
    teacherNote: 'Students may say the wave carried the cork across the tray. Have them mark the cork’s starting spot to see that it mostly moves up and down.',
  },
  quiz: [
    mc('4.8A', 'Which object has energy of motion?', ['A rolling ball', 'A parked car', 'A book on a shelf', 'A sleeping cat’s bed'], 'Only the rolling ball is moving, so it has energy of motion.'),
    mc('4.8A', 'A moving marble hits a still marble. The still marble rolls away. What happened?', ['Energy was transferred to the still marble', 'The still marble made its own energy', 'All the energy disappeared', 'Gravity pulled the marble sideways'], 'In the collision the moving marble passed energy to the still one.'),
    mc('4.8A', 'What causes every sound?', ['Vibrations', 'Light', 'Magnets', 'Friction'], 'Sound is made when something vibrates, or moves back and forth quickly.'),
    mc('4.8A', 'A leaf floats on a pond. A wave passes. How does the leaf mostly move?', ['Up and down', 'Straight to the shore', 'To the bottom', 'Around the whole pond'], 'The wave carries energy forward while the leaf bobs up and down in nearly the same place.'),
    mc('4.8A', 'How can you make a drum sound louder?', ['Hit it with more force', 'Hit it more gently', 'Move it far away', 'Stop it from vibrating'], 'A harder hit transfers more energy, so the vibrations are bigger and the sound is louder.'),
    mc('4.8A', 'Why can’t sound travel through empty space?', ['There is no matter to vibrate', 'It is too dark', 'It is too cold', 'There is too much gravity'], 'Sound travels as vibrations in matter. Empty space has no matter to vibrate.'),
    multi('4.8A', 'Which TWO are evidence that a ball transferred energy when it hit a wall?', ['You hear a thud', 'The ball bounces back more slowly'], ['The wall is painted blue', 'The ball is round', 'The room has a door'], 'The thud is sound energy. The slower ball has less energy of motion than before, so some of its energy went somewhere else.'),
    mc('4.8A', 'What do waves carry across a pond?', ['Energy', 'The whole pond', 'Sand from the shore', 'Air bubbles only'], 'Waves carry energy from place to place.'),
  ],
  test: [
    mc('4.8A', 'Which bike has the most energy of motion? All four bikes and riders have the same mass.', ['One going 20 km per hour', 'One going 10 km per hour', 'One going 5 km per hour', 'One that is stopped'], 'For the same mass, the faster object has more energy of motion.'),
    mc('4.8A', 'A hammer hits a nail. The nail moves and there is a loud bang. Where did the hammer’s energy go?', ['Into motion, sound and heat', 'Only into the sound', 'It was destroyed', 'It stayed in the hammer'], 'The energy moved the nail and also became sound and a little heat.'),
    mc('4.8A', 'Tia hums and feels her throat. What does she feel?', ['Vibrations', 'Magnetism', 'Gravity', 'Electricity'], 'Her vocal cords vibrate to make the humming sound.'),
    mc('4.8A', 'A stone drops into a lake. What transfers energy to the water?', ['The moving stone', 'The color of the lake', 'The shore', 'The cold air'], 'The falling stone has energy of motion and passes it to the water when it hits.'),
    order('4.8A', 'Put the events in order to show how you hear a drum.', ['A stick hits the drum', 'The drum skin vibrates', 'Vibrations travel through the air', 'The vibrations reach your ear'], 'The stick transfers energy to the drum skin, the skin vibrates the air, and the vibrations reach your ear.'),
    mc('4.8A', 'Rice on plastic wrap jumps when a pan is hit nearby. The pan does not touch it. What moved the rice?', ['Energy carried by sound', 'Magnetism from the pan', 'Heat from the spoon', 'Light from the room'], 'Sound energy traveled through the air and vibrated the plastic wrap, which moved the rice.'),
    mc('4.8A', 'Use the data. How does the marble’s speed change what happens to the cup?', ['Faster marbles push the cup farther', 'Slower marbles push the cup farther', 'Speed makes no difference', 'Fast marbles do not move the cup'], 'As speed goes up, the distance goes up. Faster marbles have more energy to transfer.', { table: { cols: ['Marble speed', 'Distance the cup moved (cm)'], rows: [['Slow', '4'], ['Medium', '9'], ['Fast', '17']] } }),
    multi('4.8A', 'Through which TWO can sound travel?', ['A wooden door', 'Water in a pool'], ['Empty space', 'A place with no matter', 'A container with all the air removed'], 'Sound needs matter. Wood and water are matter; the other choices have no matter to vibrate.'),
    mc('4.8A', 'A toy boat bobs up and down as small waves pass. What does this show?', ['The waves transferred energy to the boat', 'The boat made the waves stop', 'The water all moved to one side', 'The boat has no mass'], 'The boat moved because the waves passed energy to it.'),
    mc('4.8A', 'A player hits a baseball with a bat. What is transferred from the bat to the ball?', ['Energy', 'Mass', 'Color', 'Magnetism'], 'The moving bat transfers energy to the ball, which changes the ball’s speed and direction.'),
  ],
  final: [
    mc('4.8A', 'Which is an example of energy being transferred by a collision?', ['A pool ball knocks another ball away', 'A lamp sits on a table', 'A rock lies on the ground', 'A picture hangs on a wall'], 'The first ball hits the second and passes energy to it.'),
    mc('4.8A', 'A guitar string stops vibrating. What happens to the sound?', ['It stops', 'It gets louder', 'It turns into light', 'It gets higher'], 'Sound comes from vibrations. With no vibration, no new sound is made.'),
    mc('4.8A', 'A beach ball floats on a lake. Small waves go by. Where is the ball after the waves pass?', ['Close to where it started', 'On the far shore', 'On the lake bottom', 'High in the air'], 'Waves carry energy forward, but floating objects mostly bob in place.'),
    mc('4.8A', 'You feel a floor shake when a loud speaker plays. Why?', ['Sound energy makes the floor vibrate', 'The speaker makes the floor magnetic', 'The floor makes its own sound', 'Gravity gets stronger'], 'Sound travels through solids. Its energy makes the floor vibrate.'),
  ],
};
