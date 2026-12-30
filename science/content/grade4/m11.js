import { mc, multi, order } from '../q.js';
export default {
  id: 'm11', title: 'Fossils and Past Environments', strand: 'life', teks: ['4.12C'],
  question: 'How do fossils tell us what Texas was like long ago?',
  hook: 'People find sea creatures in the rocks of Central Texas, far from any ocean. How did they get there?',
  video: [
    'A fossil is what is left of a living thing from long ago, or a trace it made, like a footprint. Shells, bones, teeth, leaves, and tracks can all become fossils.',
    'Many fossils form when a living thing is buried quickly by mud or sand. Layers pile up on top. Over a very long time, the sediment hardens into rock, and minerals replace the shell or bone.',
    'Ammonites were sea animals with coiled shells. They are common fossils in Texas. If you find one in the rock, that place was once covered by a sea.',
    'In Glen Rose, Texas, dinosaurs left tracks in soft mud along an ancient shoreline. The tracks tell us that large animals walked there, and that the ground was wet.',
    'Petrified palm wood, the state stone of Texas, tells a different story. Palms grow in warm places. So where we find it, the climate was once warm. In undisturbed rock, deeper layers are older.',
  ],
  recap: 'Every fossil is a clue. Compare it with living things today, and you can describe an environment that is long gone.',
  vocab: [
    ['fossil', 'What is left of a living thing from long ago, or a trace it made'],
    ['trace fossil', 'A mark left by a living thing, such as a footprint or burrow'],
    ['ammonite', 'An extinct sea animal with a coiled shell'],
    ['extinct', 'No longer living anywhere on Earth'],
    ['petrified', 'Turned to stone as minerals replaced the living material'],
    ['environment', 'All of the living and nonliving things around a living thing'],
  ],
  reading: [
    { h: 'What is a fossil?', fig: 1, cap: 'Shells, bones, leaves and footprints can become fossils.', p: [
      'A **fossil** is what is left of a living thing from long ago. It can be a shell, a bone, a tooth or a leaf print. A footprint or a burrow is called a **trace fossil**, because it shows what an animal did.',
      'Most living things never become fossils. They rot or are eaten first. Hard parts like shells and teeth last longest, so they are the most common fossils.' ] },
    { h: 'How fossils form', fig: 2, cap: 'Burial, hardening and time turn a shell into a fossil.', p: [
      'Many fossils start when a living thing is buried quickly by mud or sand. More layers pile up on top. The layers are pressed together and slowly become rock. Minerals in the water can replace the shell or bone and turn it to stone.',
      'Much later, erosion can uncover the rock, and someone may spot the fossil.' ] },
    { h: 'A sea over Texas', fig: 3, cap: 'Ammonites lived in the sea that once covered much of Texas.', p: [
      '**Ammonites** were sea animals with coiled shells. They are now **extinct**. Their fossils are common in the limestone of Central and North Texas, along with sea urchins, clams and oysters.',
      'Animals like these live in salt water. So scientists infer that a shallow sea covered much of Texas during the time of the dinosaurs.' ] },
    { h: 'Footprints in the mud', fig: 4, cap: 'Dinosaur tracks near Glen Rose were made in wet mud.', p: [
      'At Dinosaur Valley State Park in Glen Rose, you can see dinosaur tracks in the bed of the Paluxy River. Long ago, dinosaurs walked across soft, wet mud near the edge of a sea. The mud hardened and kept their shape.',
      'Tracks show how an animal moved. Long steps and deep prints are clues about its size and speed.' ] },
    { h: 'Clues in wood and layers', fig: 5, cap: 'Fossils in different layers show how one place changed.', p: [
      '**Petrified** palm wood is the state stone of Texas. Palms grow in warm places, so this fossil is evidence of a warm **environment** in the past.',
      'Rock layers help too. If nothing has flipped or moved them, the bottom layer is the oldest. A place with sea shells in a deep layer and tree leaves in a higher layer changed from sea to land.' ] },
  ],
  lab: {
    title: 'Fossil Detective', minutes: 50, practices: ['4.1D', '4.1E', '4.1G', '4.2A', '4.3A'],
    question: 'What can fossils in rock layers tell us about how a place changed?',
    materials: ['Modeling clay in 3 colors', 'Sea shell', 'Leaf with thick veins', 'Toy dinosaur with feet', 'White glue or plaster of Paris', 'Paper cup', 'Hand lens', 'Real Texas fossils if you have them'],
    safety: ['Wear safety goggles. Plaster dust can hurt your eyes and lungs, so an adult should mix it.', 'Do not put your hands in wet plaster. It gets hot as it hardens.', 'Wash your hands when you finish.'],
    steps: ['Flatten one color of clay for the bottom layer. Press the shell into it and lift it out.', 'Flatten the second color. Press the toy’s feet into it to make tracks.', 'Flatten the third color. Press the leaf into it.', 'Look at each print with a hand lens. Record the clues you see.', 'Fill the shell print with glue or plaster to make a cast. Let it dry overnight.', 'Stack the three layers with the shell layer on the bottom. Trade with another group and work out the history of their place.'],
    table: { cols: ['Layer', 'Fossil I found', 'What lived there', 'What the environment was like'], rows: ['Top (youngest)', 'Middle', 'Bottom (oldest)'] },
    claimPrompt: 'How did this place change over time? Use the fossils and layers as evidence.',
    teacherNote: 'Ask how a clay print differs from a real fossil: no rock formed, and no minerals replaced the shell. Never let students pour plaster down a sink.',
  },
  quiz: [
    mc('4.12C', 'What is a fossil?', ['What is left of a living thing from long ago', 'Any rock that looks old', 'A plant that is growing today', 'A new kind of animal'], 'A fossil is the remains or trace of a living thing from long ago.'),
    mc('4.12C', 'A fossil fish is found in rock in a dry desert. What does it tell you?', ['The place was once under water', 'Fish once lived in dry sand', 'The rock came from space', 'The desert has always been dry'], 'Fish live in water, so water must have covered that place.'),
    mc('4.12C', 'Which is a trace fossil?', ['A dinosaur footprint', 'A shark tooth', 'A clam shell', 'A leg bone'], 'A footprint shows what the animal did. It is not a part of the animal.'),
    mc('4.12C', 'Ammonite fossils are common in Central Texas. What was the environment like when ammonites lived there?', ['A sea', 'A desert', 'A snowy mountain', 'A grassy plain'], 'Ammonites lived in the sea.'),
    mc('4.12C', 'Which part of an animal is most likely to become a fossil?', ['A shell', 'Skin', 'An eye', 'A stomach'], 'Hard parts last longer than soft parts, so they have more time to be buried and preserved.'),
    mc('4.12C', 'Rock layers have not been moved. Which layer is the oldest?', ['The bottom layer', 'The top layer', 'The middle layer', 'They are all the same age'], 'Layers pile up over time, so the bottom one formed first.'),
    mc('4.12C', 'Petrified palm wood is found in part of Texas. What does it suggest about the past climate there?', ['It was warm', 'It was freezing all year', 'It was covered by glaciers', 'No plants could grow'], 'Palms grow in warm places today, so the past climate was probably warm.'),
    multi('4.12C', 'Which TWO fossils are evidence of a past sea?', ['A sea urchin', 'A coral'], ['A palm leaf', 'A horse tooth', 'A pine cone'], 'Sea urchins and corals live in the sea.'),
  ],
  test: [
    order('4.12C', 'Put the steps in order to show how a shell can become a fossil.', ['A sea animal dies and sinks', 'Mud quickly covers the shell', 'Layers press down and harden into rock', 'Erosion uncovers the fossil'], 'Burial comes first, then hardening over a long time, and at last erosion exposes it.'),
    mc('4.12C', 'Use the data. How did this place change over time?', ['From sea to forest', 'From forest to sea', 'It was always a forest', 'It was always a sea'], 'The bottom layer is the oldest and has sea fossils. The top layer is the youngest and has tree fossils.', { table: { cols: ['Layer', 'Fossils found'], rows: [['Top', 'Tree leaves and acorns'], ['Middle', 'Reeds and frogs'], ['Bottom', 'Clams and ammonites']] } }),
    mc('4.12C', 'What can the dinosaur tracks near Glen Rose tell scientists?', ['Dinosaurs walked on wet mud there', 'Dinosaurs lived only in deep water', 'What color the dinosaurs were', 'What sounds the dinosaurs made'], 'Tracks form in soft, wet ground. They do not show color or sound.'),
    mc('4.12C', 'Scientists compare a fossil with living animals. Why is this helpful?', ['It helps them infer where the fossil animal lived', 'It brings the animal back to life', 'It makes the fossil older', 'It changes the rock into bone'], 'If a similar animal lives in the sea today, the fossil animal likely did too.'),
    mc('4.12C', 'Why are most living things never found as fossils?', ['They rot or are eaten before they are buried', 'They all lived in the ocean', 'They had too many bones', 'Rocks cannot hold fossils'], 'A living thing must be buried quickly to have a chance to become a fossil.'),
    mc('4.12C', 'What does “extinct” mean?', ['No longer living anywhere on Earth', 'Very hard to find', 'Living only in zoos', 'Turned to stone'], 'An extinct kind of living thing has no living members.'),
    multi('4.12C', 'A scientist finds fossils of ferns and palms. Which TWO statements about the past environment are best supported?', ['It was warm', 'Plants grew there'], ['It was covered in ice', 'It was at the bottom of a deep sea', 'Nothing could live there'], 'Palms need warmth, and the fossils show that land plants grew there.'),
    mc('4.12C', 'Which fossil would be the best evidence that a place was once a sea?', ['An ammonite', 'A mammoth tooth', 'A petrified log', 'A lizard bone'], 'Ammonites lived only in the sea.'),
    mc('4.12C', 'A shell fossil is found near the top of a hill in Texas. Which explanation is best?', ['A sea once covered the area', 'A clam climbed the hill', 'The hill has always been dry land', 'The shell fell from a cloud'], 'The rock formed under a sea long ago. The land later rose and the sea went away.'),
    mc('4.12C', 'What can deep footprints far apart tell scientists about a dinosaur?', ['It was large and took long steps', 'It could fly', 'It was a plant eater', 'It lived in the ocean'], 'Depth is a clue about size and spacing is a clue about step length. Tracks do not prove what it ate.'),
  ],
  final: [
    mc('4.12C', 'Which statement is an inference from a fossil?', ['This area was once a shallow sea', 'The fossil is 5 cm wide', 'The fossil is gray', 'The fossil is in limestone'], 'An inference uses evidence to explain. The others are observations.'),
    mc('4.12C', 'Sea shells are in a lower rock layer, and dinosaur tracks are in the layer above. What happened first?', ['The area was covered by a sea', 'Dinosaurs walked there', 'Both happened at the same time', 'There is no way to tell'], 'The lower layer is older, so the sea came first.'),
    mc('4.12C', 'What most helps a dead animal become a fossil?', ['Being buried quickly', 'Lying in the open air', 'Being eaten by other animals', 'Drying in the wind'], 'Quick burial protects the remains from rotting and from animals.'),
    mc('4.12C', 'Which is a common fossil in Central Texas limestone?', ['Ammonite', 'Penguin', 'Kangaroo', 'Polar bear'], 'Ammonites are common in Texas rock that formed under an ancient sea.'),
  ],
};
