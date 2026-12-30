import { mc, multi, order } from '../q.js';
export default {
  id: 'm06', title: 'Seasons and the Moon', strand: 'earth', teks: ['4.9A', '4.9B'],
  question: 'What patterns can we predict in the sky and in the seasons?',
  hook: 'You can predict what the Moon will look like next week. You just need to know the pattern.',
  video: [
    'The seasons repeat in the same order every year. Winter, spring, summer, fall, and then winter again. Each full cycle takes one year.',
    'The amount of daylight follows a pattern. In Dallas, the longest day comes in June, with more than fourteen hours of daylight. The shortest comes in December, with about ten hours.',
    'Temperature follows a pattern too. In Texas, the warmest months are usually July and August, and the coldest is usually January. When we graph the data, we can predict next year.',
    'The Moon seems to change shape, but it does not. The Sun always lights half of the Moon. As the Moon travels around Earth, we see different amounts of the lit half.',
    'The pattern goes from new moon, to first quarter, to full moon, to third quarter, and back to new moon. The whole cycle takes about twenty nine and a half days.',
  ],
  recap: 'Collect data, find the pattern, and make a prediction. Seasons repeat every year, and the phases of the Moon repeat about every month.',
  vocab: [
    ['pattern', 'Something that repeats in a way you can predict'],
    ['season', 'One of the four parts of the year: winter, spring, summer or fall'],
    ['daylight', 'The time between sunrise and sunset'],
    ['Moon phase', 'The shape of the lit part of the Moon that we see from Earth'],
    ['new moon', 'The phase when the side of the Moon facing Earth is dark'],
    ['full moon', 'The phase when we see the whole lit side of the Moon'],
  ],
  reading: [
    { h: 'The pattern of the seasons', fig: 1, cap: 'The seasons repeat in the same order each year.', p: [
      'The **seasons** always come in the same order: winter, spring, summer, fall. Then the **pattern** starts over. One full cycle takes a year.',
      'Each season brings changes. Plants grow leaves in spring. Some trees lose their leaves in fall. Seasons happen because Earth is tilted as it travels around the Sun. They do not happen because Earth gets closer to the Sun.' ] },
    { h: 'Hours of daylight', fig: 2, cap: 'Hours of daylight in Dallas, rounded to the nearest hour.', p: [
      '**Daylight** is the time from sunrise to sunset. In Dallas, a day in late June has more than 14 hours of daylight. A day in late December has only about 10 hours. In late March and late September, day and night are each about 12 hours.',
      'The pattern is smooth. Days get a little longer from late December to late June. Then they get a little shorter until late December comes again.' ] },
    { h: 'Temperature patterns', fig: 3, cap: 'A graph of practice data shows temperature rising and falling over a year.', p: [
      'Temperature also follows a yearly pattern. In Texas, summer months are the warmest and winter months are the coldest. The hottest weather usually comes in July or August, a little after the longest day, because land and water take time to warm up.',
      'One warm day in January does not break the pattern. Scientists look at data from many days and many years to see the pattern clearly.' ] },
    { h: 'Why the Moon seems to change', fig: 4, cap: 'The Sun lights half of the Moon. We see different amounts of that half.', p: [
      'The Moon does not make its own light. It reflects light from the Sun. The Sun always lights half of the Moon, but as the Moon moves around Earth we see different amounts of that lit half. The shapes we see are called **Moon phases**.',
      'Earth’s shadow does not cause the phases. Earth’s shadow falls on the Moon only during a lunar eclipse, which happens a few times a year at most.' ] },
    { h: 'The Moon’s cycle', fig: 5, cap: 'Eight phases in order, as seen from Texas.', p: [
      'The cycle starts with a **new moon**, when we cannot see the lit side. A thin crescent appears and grows. About a week later we see the first quarter, which looks like a half circle. About two weeks after the new moon comes the **full moon**.',
      'Then the lit part shrinks through the third quarter and a thin crescent until the next new moon. The whole pattern takes about 29.5 days. From Texas, the lit part grows from right to left.' ] },
  ],
  lab: {
    title: 'Moon Watch and Moon Model', minutes: 45, practices: ['4.1E', '4.1F', '4.1G', '4.2A', '4.2B'],
    question: 'What pattern does the Moon follow, and how can a model show it?',
    materials: ['Foam ball on a pencil (the Moon)', 'Lamp with the shade removed, or a bright flashlight (the Sun)', 'Dark room', 'Moon journal or this table', 'Pencil and crayons'],
    safety: ['Do not touch the bulb. It gets hot.', 'Do not look straight at the bulb, and never look straight at the Sun.', 'Watch the Moon with an adult, and keep the floor clear in the dark room.'],
    steps: ['Face the lamp. Hold the ball at arm’s length, a little above your head. You are Earth. Find the new moon.', 'Turn slowly to your left. Keep the ball in front of you and watch the lit part grow.', 'Stop at each quarter turn. Draw what you see and name the phase.', 'At home, look for the Moon on 5 different days over two weeks. Draw the shape each time. If it is cloudy, write “cloudy.”', 'Use your data to predict what the Moon will look like 3 days after your last drawing. Check it.'],
    table: { cols: ['Observation', 'Date', 'Shape I saw (describe it)', 'Growing or shrinking?'], rows: ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5'] },
    claimPrompt: 'What pattern did you find? How well did your model show the real Moon?',
    teacherNote: 'Some nights the Moon rises after bedtime, and near new moon it cannot be seen. Morning observations are fine. The model’s limits (size, distance, a hand-held Moon) address 4.2A.',
  },
  quiz: [
    mc('4.9A', 'Which season comes right after summer?', ['Fall', 'Spring', 'Winter', 'Summer again'], 'The order is winter, spring, summer, fall.'),
    mc('4.9A', 'In Texas, which month has the most daylight?', ['June', 'December', 'March', 'October'], 'The longest day of the year in Texas is in late June.'),
    mc('4.9A', 'What happens to the hours of daylight from late December to late June?', ['They increase', 'They decrease', 'They stay the same', 'They change with no pattern'], 'Days get a little longer from late December until late June.'),
    mc('4.9B', 'About how long does the whole cycle of Moon phases take?', ['29.5 days', '7 days', '24 hours', '365 days'], 'The Moon goes from one new moon to the next in about 29.5 days.'),
    mc('4.9B', 'Which phase comes about two weeks after a new moon?', ['Full moon', 'New moon', 'First quarter', 'Third quarter'], 'Half of the 29.5-day cycle is about two weeks, and that is the full moon.'),
    mc('4.9B', 'Why does the Moon seem to change shape?', ['We see different amounts of its lit half', 'Clouds cover part of it', 'Pieces of it break off and grow back', 'Earth’s shadow covers it each night'], 'The Sun always lights half of the Moon. We see different amounts of that half as the Moon orbits Earth.'),
    mc('4.9A', 'Use the pattern in the data. What is the best prediction for next January?', ['About 16°C', 'About 35°C', 'About 28°C', 'About 0°C'], 'January was about 16°C in both years, so 16°C is the best prediction.', { table: { cols: ['Month (practice data)', 'Year 1 high', 'Year 2 high'], rows: [['January', '16°C', '16°C'], ['April', '27°C', '26°C'], ['July', '35°C', '36°C'], ['October', '28°C', '27°C']] } }),
    multi('4.9B', 'Which TWO statements about the Moon are true?', ['It reflects light from the Sun', 'Its phases repeat in a pattern'], ['It makes its own light', 'It really changes its shape', 'It shows a full moon every night'], 'The Moon reflects sunlight, and its phases repeat about every 29.5 days.'),
  ],
  test: [
    order('4.9B', 'Put the Moon phases in order, starting with the new moon.', ['New moon', 'First quarter', 'Full moon', 'Third quarter'], 'The lit part grows from new moon to full moon, and then shrinks.'),
    mc('4.9A', 'Use the data. Between which two months do the days get shorter?', ['June to September', 'December to March', 'March to June', 'December to June'], 'Daylight drops from 14 hours in June to 12 hours in September.', { table: { cols: ['Month in Dallas', 'Daylight (hours, rounded)'], rows: [['December', '10'], ['March', '12'], ['June', '14'], ['September', '12']] } }),
    mc('4.9B', 'Tonight there is a full moon. About when will the next full moon be?', ['In about one month', 'In about one week', 'Tomorrow night', 'In about one year'], 'The cycle repeats about every 29.5 days, which is about one month.'),
    mc('4.9B', 'Tonight the Moon looks like a thin crescent, one day after the new moon. What will it look like in the next few days?', ['The lit part will grow', 'The lit part will shrink', 'It will be full tomorrow', 'It will stay the same'], 'After a new moon, the lit part we see grows each night until the full moon.'),
    mc('4.9A', 'What is the pattern of temperature in Texas over one year?', ['It rises toward summer and falls toward winter', 'It rises all year long', 'It stays about the same every month', 'It is warmest in January'], 'Temperatures rise to a high in summer and drop to a low in winter, then the pattern repeats.'),
    mc('4.9A', 'One day in January was 27°C in Austin. What does this tell you about the seasons?', ['One warm day does not change the yearly pattern', 'Winter has changed into summer', 'January is the hottest month', 'There is no pattern in temperature'], 'A pattern comes from many days and years of data. One day can be different.'),
    mc('4.9B', 'What fraction of the Moon does the Sun light at any time, except during an eclipse?', ['Half', 'All', 'One fourth', 'None'], 'The Sun always lights the half of the Moon that faces it.'),
    multi('4.9A', 'Which TWO things happen in Texas as summer turns into fall and winter?', ['The hours of daylight decrease', 'The temperatures usually drop'], ['The hours of daylight increase', 'The Moon stops changing', 'The Sun stops rising'], 'From summer to winter there is less daylight and temperatures usually drop.'),
    mc('4.9B', 'Ray drew the Moon every night for two weeks. Why is it helpful to draw it on many nights?', ['To find a pattern and make a prediction', 'To make the Moon brighter', 'To see the Moon change its real shape', 'To make the cycle go faster'], 'Data from many nights shows a pattern, and a pattern lets you predict.'),
    mc('4.9B', 'The Moon is at first quarter tonight. What phase will it be in about one week?', ['Full moon', 'New moon', 'Third quarter', 'First quarter'], 'The main phases are about a week apart. The full moon follows the first quarter.'),
  ],
  final: [
    mc('4.9A', 'Which list shows the seasons in the order they happen?', ['Spring, summer, fall, winter', 'Spring, fall, summer, winter', 'Winter, summer, spring, fall', 'Fall, spring, winter, summer'], 'The seasons always follow the order spring, summer, fall, winter.'),
    mc('4.9B', 'During which phase can we NOT see the lit side of the Moon?', ['New moon', 'Full moon', 'First quarter', 'Third quarter'], 'At new moon, the lit half faces away from Earth.'),
    mc('4.9A', 'A town had about 10 hours of daylight last December 21. About how much will it have next December 21?', ['10 hours', '14 hours', '12 hours', '24 hours'], 'The pattern of daylight repeats each year.'),
    mc('4.9B', 'A full moon was on March 3. Which date is the best prediction for the next full moon?', ['April 1 or 2', 'March 10', 'March 17', 'June 3'], 'Add about 29.5 days to March 3 and you reach April 1 or 2.'),
  ],
};
