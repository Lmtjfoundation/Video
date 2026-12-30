// Stop-and-think questions. They are never graded. For each module: one to answer after scene 2 of the video,
// one after scene 4, and one to talk about as a class. The right answer is written first; `place` moves it.
const c = (stem, choices, why) => ({ stem, choices, why });
const raw = {
  m01: [
    c('A big foam ball sits on a scale next to a small steel ball. What can you say about their mass?', ['The small steel ball can have more mass', 'The big ball always has more mass', 'They have the same mass because both are balls'], 'Mass is the amount of matter, not the size. Steel packs much more matter into a small space than foam does.'),
    c('A grape sinks in a glass of water. What does that tell you?', ['The grape is more dense than water', 'The grape is less dense than water', 'The grape has no mass'], 'An object that is more dense than water sinks. An object that is less dense floats.'),
    c('You have a steel paper clip, an aluminum foil ball, and a copper penny. Which will a magnet pick up?', ['Only the steel paper clip', 'All three, because they are metal', 'None of them'], 'Magnets pull on iron and steel. Aluminum and copper are metals, but a magnet does not pick them up.'),
  ],
  m02: [
    c('You have sand and iron filings mixed together. What is the easiest way to get the iron out?', ['Use a magnet', 'Pour the mixture through a filter', 'Wait for the iron to float'], 'Iron is magnetic and sand is not, so a magnet pulls out only the iron.'),
    c('Which of these is a solution?', ['Salt water', 'Oil and water', 'Trail mix'], 'In a solution the material spreads out evenly in pieces too small to see. Oil floats in a layer, and trail mix keeps its separate pieces.'),
    c('You stir 5 grams of sugar into 100 grams of water until you cannot see it. What is the mass now?', ['105 grams', '100 grams, because the sugar is gone', 'Less than 100 grams'], 'Matter is conserved. The sugar is still there in tiny pieces, so its mass is still there too.'),
  ],
  m03: [
    c('You let go of a ball. No one is touching it. What force pulls it down?', ['Gravity', 'Friction', 'No force at all'], 'Gravity pulls objects toward the center of Earth without touching them.'),
    c('You push the north pole of one magnet toward the north pole of another. What happens?', ['They push apart', 'They snap together', 'Nothing happens until they touch'], 'Poles that are the same repel. Magnets push and pull at a distance.'),
    c('A book sits still on a table. Which sentence is true?', ['Forces act on it, and they are balanced', 'No forces act on it', 'Only gravity acts on it'], 'Gravity pulls the book down and the table pushes it up. The forces are balanced, so the motion of the book does not change.'),
  ],
  m04: [
    c('A bowling ball hits the pins, and the pins fly. Where did the energy of the pins come from?', ['The moving ball passed energy to them', 'The pins made new energy', 'The floor gave it to them'], 'Energy was transferred from the moving ball to the pins when they collided.'),
    c('A duck floats on a pond. A small wave passes under it. What does the duck do?', ['Bobs up and down in about the same place', 'Rides the wave to the shore', 'Stays perfectly still'], 'A wave carries energy across the pond. The water, and the duck on it, mostly moves up and down.'),
    c('How could you make the ripples in a pond taller?', ['Drop the same stone from higher up', 'Drop the stone more gently', 'Use warmer water'], 'A stone dropped from higher is moving faster when it lands, so it transfers more energy to the water.'),
  ],
  m05: [
    c('Which spoon would you pick to stir hot soup without warming your hand?', ['Wood', 'Steel', 'Aluminum'], 'Wood is a thermal insulator, so heat moves through it slowly. The metals are conductors.'),
    c('A bulb is joined to a battery by only one wire. Will it light?', ['No, because the path is not a closed loop', 'Yes, because it touches the battery', 'Yes, but it will be dim'], 'Electrical energy needs a complete path from the battery, through the bulb, and back to the battery.'),
    c('You put a steel key in the gap of a circuit and the bulb lights. What have you shown?', ['The key is an electrical conductor', 'The key is a battery', 'The key is an insulator'], 'The key closed the path and let electrical energy through, so it is a conductor.'),
  ],
  m06: [
    c('It is the longest day of the year in Dallas. Which month is it?', ['June', 'August', 'December'], 'Daylight is longest in June. Temperatures usually peak later, in July or August.'),
    c('How much of the Moon does the Sun light at any one time, leaving out eclipses?', ['Always half', 'Only the part we can see', 'All of it at full moon'], 'The Sun lights half of the Moon. The phase depends on how much of that lit half faces us.'),
    c('There is a full moon tonight. About when is the next one?', ['In about a month', 'In about a week', 'In about a year'], 'The cycle of phases takes about 29 and a half days.'),
  ],
  m07: [
    c('Drops of water form on the outside of a cold glass. Where did the water come from?', ['Water vapor in the air', 'It leaked through the glass', 'The ice melted through'], 'Water vapor in the air touched the cold glass, cooled, and condensed into drops of liquid.'),
    c('Rain falls on a parking lot and flows into a creek. What is that flow called?', ['Runoff', 'Evaporation', 'Condensation'], 'Water that flows over the ground into streams, rivers and lakes is runoff.'),
    c('Which sentence is about climate?', ['Summers in Texas are usually hot', 'It is windy this morning', 'It will rain on Friday'], 'Climate is the usual weather over many years. The other two are weather.'),
  ],
  m08: [
    c('Water freezes in a crack and splits a rock. Which process is that?', ['Weathering', 'Erosion', 'Deposition'], 'The rock was broken where it stood. Nothing has been carried away yet, so it is weathering.'),
    c('A river reaches a wide, calm bay and slows down. What happens to the sand it carries?', ['It settles and builds up', 'It moves faster', 'It turns into water'], 'Slow water cannot carry as much sediment, so the sand is deposited.'),
    c('You want to keep the soil on a hill from washing away. What helps most?', ['Plant grass on it', 'Take off all of the plants', 'Make the hill steeper'], 'Roots hold soil and leaves slow the rain. Bare, steep slopes erode faster.'),
  ],
  m09: [
    c('Why is oil called nonrenewable?', ['It takes millions of years to form', 'It can only be found in Texas', 'It cannot be used more than one time'], 'We use oil far faster than nature can make it.'),
    c('Which rock layer could store the most water?', ['One with many connected pores', 'One with no pores', 'One with pores that do not connect'], 'Water needs spaces to fill, and those spaces must connect so that it can flow in and out.'),
    c('A town wants power at night when there is no wind. Which would work?', ['Natural gas', 'Solar panels alone', 'Wind turbines alone'], 'Natural gas can be burned at any time. It also pollutes the air and will run low, so every choice has a trade-off.'),
  ],
  m10: [
    c('Where does a plant get its food?', ['It makes its own food using sunlight', 'It eats food from the soil', 'It drinks sugar through its roots'], 'Plants use energy from sunlight, with water and carbon dioxide, to make sugar. Soil gives them water and nutrients, which are not food.'),
    c('In a food web, an arrow goes from the grass to the grasshopper. What does it show?', ['Energy flows from grass to grasshopper', 'Grass eats the grasshopper', 'The grasshopper moves toward grass'], 'Arrows point the way energy flows: from the food to the animal that eats it.'),
    c('A disease kills most of the grass in a field. What is most likely to happen to the hawks?', ['There will be less food for them', 'Nothing, because hawks do not eat grass', 'There will be more food for them'], 'Mice, rabbits and grasshoppers need plants. With fewer of them, the hawks have less to eat.'),
  ],
  m11: [
    c('Which of these could become a fossil?', ['A footprint in mud', 'A rock that rolled downhill', 'A raindrop in a river'], 'A fossil is the remains or a trace of a living thing. A footprint is a trace.'),
    c('You find an ammonite in a rock on a Texas hill. What does it tell you about that place?', ['It was once covered by a sea', 'It was once a desert', 'Someone carried it there from a beach'], 'Ammonites lived in the sea, so the rock formed from mud at the bottom of a sea.'),
    c('Rock layers have not been disturbed. Sea shells are in the bottom layer and palm wood is in the top layer. What happened?', ['A sea was there first, then warm land', 'Warm land was there first, then a sea', 'Both were there at the same time'], 'In undisturbed rock, the deeper layer is older. The sea came before the land where palms grew.'),
  ],
  m12: [
    c('Which part of a prickly pear stores water?', ['The thick, flat pads', 'The spines', 'The flowers'], 'The pads are thick stems that hold water, and a waxy coat keeps the water in.'),
    c('Which of these did a puppy get from its parents?', ['The shape of its ears', 'A scar on its leg', 'Knowing how to sit'], 'Ear shape is inherited. A scar and a learned trick come during life, so they are acquired.'),
    c('Wind bends a young tree so that it grows crooked. How will trees from its seeds grow?', ['They can grow straight', 'They will all be crooked', 'They will not grow'], 'The bend is an acquired trait. Acquired traits are not passed on to the young.'),
  ],
};
export const checks = Object.fromEntries(Object.entries(raw).map(([id, list], m) => [id, list.map((q, n) => {
  const place = (m + n * 2) % 3, choices = q.choices.slice(1); choices.splice(place, 0, q.choices[0]); return { ...q, choices, correct: place };
})]));
