import { mc, multi, order } from '../q.js';
export default {
  id: 'm03', title: 'Forces: Gravity, Friction, Magnetism', strand: 'force', teks: ['4.7'],
  question: 'What patterns do forces follow when they push or pull?',
  hook: 'Kick a ball, and it rolls, slows down, and stops. Which forces changed its motion?',
  video: [
    'A force is a push or a pull. A force can start an object moving, stop it, speed it up, slow it down, or change its direction.',
    'Gravity pulls objects toward the center of Earth. It works at a distance. A ball you drop falls down, even though nothing is touching it but air.',
    'Friction happens when two surfaces rub together. It pushes against motion. A toy car rolls a long way on smooth tile, but a rough carpet slows it down quickly.',
    'Magnetism can push or pull without touching. Opposite poles attract. Poles that are the same repel, which means they push apart. The force gets weaker as the magnets move farther apart.',
    'When forces on an object are balanced, its motion does not change. In a tug of war, equal pulls keep the rope still. When one side pulls harder, the forces are unbalanced, and the rope moves.',
  ],
  recap: 'Friction acts by contact. Gravity and magnetism act at a distance. Watch how an object moves, and you can find the forces at work.',
  vocab: [
    ['force', 'A push or a pull'],
    ['gravity', 'A force that pulls objects toward the center of Earth'],
    ['friction', 'A force that pushes against motion when surfaces touch'],
    ['magnetism', 'A push or pull between magnets, or a pull between a magnet and iron or steel'],
    ['attract', 'To pull together'],
    ['repel', 'To push apart'],
  ],
  reading: [
    { h: 'Pushes and pulls', fig: 1, cap: 'A kick is a push that starts a ball moving.', p: [
      'A **force** is a push or a pull. You use forces all day: you pull a door open and push a chair under a desk. A force can start or stop motion. It can also change how fast an object moves, or which way it goes.',
      'Some forces need objects to touch. They are called contact forces. Other forces work even when objects are apart. We say they act at a distance.' ] },
    { h: 'Gravity', fig: 2, cap: 'Gravity pulls everything toward the center of Earth.', p: [
      '**Gravity** pulls objects toward the center of Earth. That is why a dropped pencil falls down and never up. Gravity acts at a distance, so it pulls on a ball in the air as well as a ball on the ground.',
      'Gravity can make objects speed up. A ball rolling down a ramp goes faster and faster. A steeper ramp makes it speed up more.' ] },
    { h: 'Friction', fig: 3, cap: 'The car goes farther on tile than on carpet.', p: [
      '**Friction** is a force between surfaces that touch. It pushes against motion. Rough surfaces, like carpet and sandpaper, usually make more friction than smooth surfaces, like tile and ice.',
      'Friction is often helpful. Without it, your shoes would slip when you walk, and bike brakes would not work. Friction also warms things up. Rub your hands together quickly and feel it.' ] },
    { h: 'Magnetism', fig: 4, cap: 'Opposite poles attract. Like poles repel.', p: [
      'Every magnet has a north pole and a south pole. Opposite poles **attract**, or pull together. Poles that are the same **repel**, or push apart.',
      'Magnetism acts at a distance. A magnet can pull a paper clip through the air, or even through a sheet of paper. As the distance grows, the force gets weaker, until the clip does not move at all.' ] },
    { h: 'Balanced and unbalanced', fig: 5, cap: 'Equal pulls are balanced, so the rope stays still.', p: [
      'More than one force can act on an object at the same time. A book on a table is pulled down by gravity while the table pushes up. The forces are balanced, so the book stays still.',
      'If the forces are unbalanced, the motion changes. In tug-of-war, the rope moves toward the team that pulls harder.' ] },
  ],
  lab: {
    title: 'Ramp and Roll', minutes: 50, practices: ['4.1B', '4.1D', '4.1E', '4.1F', '4.2B'],
    question: 'How does the surface change how far a toy car rolls?',
    materials: ['Toy car', 'Stiff board or binder for a ramp', '3 books to hold up the ramp', 'Meter stick', 'Masking tape', 'Smooth floor or table', 'Felt or carpet piece, at least 1 m long', 'Sandpaper sheets or a towel, taped flat'],
    safety: ['Keep the path clear so no one steps on the car.', 'Keep fingers away from the bottom of the ramp.'],
    steps: ['Predict which surface will let the car roll the farthest.', 'Set the ramp on 3 books. Mark a start line at the top with tape.', 'Let go of the car at the start line. Do not push it. Let gravity do the work.', 'Measure from the bottom of the ramp to the back of the car, in centimeters.', 'Do 3 trials on the smooth surface, then 3 on each of the other surfaces. Keep the ramp the same.', 'Find the middle number of your 3 trials for each surface.'],
    table: { cols: ['Surface', 'Trial 1 (cm)', 'Trial 2 (cm)', 'Trial 3 (cm)', 'Middle number (cm)'], rows: ['Smooth floor', 'Felt or carpet', 'Sandpaper or towel'] },
    claimPrompt: 'How does the surface change how far the car rolls? Name the forces.',
    teacherNote: 'Only the surface should change. Ask students why the ramp height and the start line must stay the same.',
  },
  quiz: [
    mc('4.7', 'What is a force?', ['A push or a pull', 'The amount of matter in an object', 'How fast something moves', 'A kind of energy from the Sun'], 'A force is a push or a pull that can change how an object moves.'),
    mc('4.7', 'Why does a pencil fall when you let go of it?', ['Gravity pulls it down', 'Friction pushes it down', 'Magnetism pulls it down', 'Air pushes it up'], 'Gravity pulls objects toward the center of Earth.'),
    mc('4.7', 'On which surface will a sliding wooden block stop soonest?', ['Sandpaper', 'Ice', 'Smooth tile', 'Polished wood'], 'Sandpaper is the roughest, so it makes the most friction.'),
    mc('4.7', 'The north pole of one magnet faces the north pole of another. What happens?', ['They push apart', 'They pull together', 'Nothing happens', 'They lose their magnetism'], 'Poles that are the same repel each other.'),
    multi('4.7', 'Which TWO forces can act without touching an object?', ['Gravity', 'Magnetism'], ['Friction', 'A kick', 'A push with your hand'], 'Gravity and magnetism act at a distance. The others need contact.'),
    mc('4.7', 'A magnet moves farther away from a paper clip. What happens to the magnetic force?', ['It gets weaker', 'It gets stronger', 'It stays the same', 'It turns into friction'], 'Magnetic force gets weaker as distance grows.'),
    mc('4.7', 'A book sits still on a table. Which statement is true?', ['The forces on it are balanced', 'No forces act on it', 'Only gravity acts on it', 'Only friction acts on it'], 'Gravity pulls the book down and the table pushes it up equally, so the forces are balanced.'),
    mc('4.7', 'Look at the data. Which surface has the MOST friction?', ['Carpet', 'Tile', 'Wood', 'They are all equal'], 'The car rolled the shortest distance on carpet, so friction was greatest there.', { table: { cols: ['Surface', 'Distance rolled (cm)'], rows: [['Tile', '210'], ['Wood', '165'], ['Carpet', '60']] } }),
  ],
  test: [
    mc('4.7', 'A soccer ball rolling on grass slows down and stops. Which force slows it the most?', ['Friction', 'Magnetism', 'A kick', 'Sound'], 'Friction between the ball and the grass pushes against its motion.'),
    mc('4.7', 'A ball is thrown straight up. Why does it come back down?', ['Gravity pulls it toward Earth', 'It runs out of mass', 'Friction pulls it to the ground', 'It becomes magnetic'], 'Gravity pulls the ball the whole time, slowing it on the way up and speeding it up on the way down.'),
    mc('4.7', 'Two magnets snap together. Which poles are facing each other?', ['North and south', 'North and north', 'South and south', 'Magnets do not have poles'], 'Opposite poles attract each other.'),
    mc('4.7', 'Ben wants to test how ramp height changes how far a car rolls. What should he change?', ['Only the height of the ramp', 'The height and the car', 'The floor and the car', 'The height, car and floor'], 'In a fair test only one thing changes. Everything else stays the same.'),
    mc('4.7', 'Use the data. What is the best prediction for 4 sheets of paper?', ['About 3 clips', 'About 14 clips', 'About 9 clips', 'About 20 clips'], 'The number drops as the magnet gets farther from the clips. The next number should be smaller than 5.', { table: { cols: ['Sheets of paper between magnet and clips', 'Clips picked up'], rows: [['1', '12'], ['2', '8'], ['3', '5'], ['4', '?']] } }),
    multi('4.7', 'Which TWO are examples of friction being helpful?', ['Bike brakes slowing a wheel', 'Shoes gripping the sidewalk'], ['A magnet holding a note', 'An apple falling from a tree', 'A leaf floating on a pond'], 'Brakes and shoe soles work because surfaces rub or grip each other.'),
    mc('4.7', 'Two teams pull a rope with equal force in opposite directions. What happens to the rope?', ['It stays in place', 'It moves left', 'It moves right', 'It falls apart from gravity'], 'Equal forces in opposite directions are balanced, so the motion does not change.'),
    mc('4.7', 'What is the difference between friction and gravity?', ['Friction needs surfaces to touch', 'Gravity needs surfaces to touch', 'Friction only acts on magnets', 'Gravity only acts on moving things'], 'Friction is a contact force. Gravity acts at a distance.'),
    order('4.7', 'A toy car is let go at the top of a ramp. Put the events in order.', ['Gravity pulls the car down the ramp', 'The car speeds up', 'The car reaches the flat floor', 'Friction slows the car to a stop'], 'Gravity starts the car and speeds it up on the ramp. On the floor, friction slows it until it stops.'),
    mc('4.7', 'A paper clip on a desk slides toward a magnet before the magnet touches it. What does this show?', ['Magnetism acts at a distance', 'Friction pulls the clip', 'Gravity pulls sideways', 'The clip is made of plastic'], 'The clip moved without being touched, so the magnetic force acted at a distance.'),
  ],
  final: [
    mc('4.7', 'Which change would help a heavy box slide across the floor more easily?', ['Put it on a smooth plastic sheet', 'Put it on a rough rug', 'Add books to the box', 'Put sandpaper under it'], 'A smoother surface makes less friction.'),
    mc('4.7', 'What do gravity and magnetism have in common?', ['Both can act without touching', 'Both only push', 'Both only work on metal', 'Both need rough surfaces'], 'Both forces act at a distance.'),
    mc('4.7', 'A wagon is not moving. One child pushes it right with a big force. Another pushes it left with a small force. What happens?', ['It moves to the right', 'It moves to the left', 'It does not move', 'It moves up'], 'The forces are unbalanced, so the wagon moves in the direction of the bigger push.'),
    mc('4.7', 'Ana tests one car on tile, wood and carpet using the same ramp. What question is she answering?', ['How does the surface change the distance?', 'How does the ramp height change the speed?', 'Which car has the most mass?', 'How strong is the magnet?'], 'The surface is the only thing she changes, so her question is about the surface.'),
  ],
};
