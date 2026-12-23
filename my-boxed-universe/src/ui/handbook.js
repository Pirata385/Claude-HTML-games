// The handbook. A part is a heading and its paragraphs; a paragraph can differ between thumbs and keys.
const both = (touch, keys) => ({ touch, keys });
export const PAGES = [
  { name: 'The boxes', parts: [
    ['Three boxes', 'There is room for three boxes on the bench, and each holds a world of its own that nobody has seen before. The same seed always makes the same world.', 'A box only lives while it is open. It is saved every minute, and when you close it.'],
    ['Sizes', 'Small is a morning’s walk across, Colossal takes a god to oversee. Infinite is something else: a universe of galaxies, where every star is a bulb with worlds around it.'],
    ['Keeping them safe', 'Export writes a box to a file. Browsers clear out old data when space runs short, so keep a copy of the worlds you love.'],
  ] },
  { name: 'God', parts: [
    ['Looking', both('One finger moves, two fingers zoom, turn and tilt. The plus and minus on the right do the same.', 'Drag moves, the wheel zooms, the right button turns. W A S D, Q E and R F do the same.')],
    ['Shaping', 'Land raises, digs, floods and plants. Dig makes real holes and opens caves. Undo takes back a whole stroke.', 'The button that says Land opens the other groups. Sky, Life and Wrath hold the rest: weather, peoples and beasts, blessings, plagues, quakes, volcanoes, falling stars.'],
    ['Time', 'The arrows beside the clock run from standing still to centuries in minutes. The clock at the top holds the bulb: set the hour, stop it, dim it.'],
    ['History', 'The chronicle keeps everything that happened. Tap a line under the clock to be taken there. The map shows which realm owns what.'],
    ['Peoples', 'Towns grow where there is water and good soil. They trade, quarrel, marry their rulers off, invent and forget. Their walls keep to firm ground, and roads cross rivers on bridges you can use too. An empire without rivals grows tired of itself.'],
  ] },
  { name: 'In a body', parts: [
    ['Moving', both('Left thumb walks, right thumb looks. The wings fly, the double arrow is speed. The menu with three lines sets how fast you can get.', 'W A S D walks, Shift runs, Space jumps, twice to fly. Shift in flight breaks the sound barrier. The brackets set your top speed.'), 'Fly up until the air ends and, in an infinite box, you are in space.'],
    ['Powers', 'Strength gathers while you hold and lets go with you; a tap only knocks things over. Mind lifts whatever you look at. Sky and Earth obey where you look. Super speed goes through everything, and through everybody.', 'Mind where people stand: whoever is too near a gathered blow or a hard landing bursts.'],
    ['Hands', both('The open hand puts your powers aside. Then you talk, trade, make things, ride, drink from wells and cast spells like any mortal, only that nothing hurts you. The label above the belt says what is at hand.', '8 puts your powers aside. Then you talk, trade, make things, ride, drink from wells and cast spells like any mortal, only that nothing hurts you. E does what the label says, I opens the bag, the right button casts.')],
    ['Torches', both('The torch button sets one into the ground or onto the wall you look at. Mark your way in caves with them.', 'X sets a torch into the ground or onto the wall you look at. Mark your way in caves with them.')],
    ['Heat vision', 'Five strengths. Burn sets alight. Cut slices along the line you draw. Melt turns rock into lava. Vaporize goes thirty metres deep and leaves nothing of the living.', 'Split worlds cuts to the bottom of everything. Draw a line across a moon or a planet in the sky and it is sliced exactly there, bends and all. On a planet, hold it on the ground until the cut has gone all the way round, and you see the pieces part from outside. They stay, and can be landed on; after three cuts the next one leaves rubble.'],
    ['Thunderclap', 'Hold to spread your arms, let go to clap. Everybody falls as the ring passes them. A tap bursts the heads beside you. Gathered a little it scoops the ground and tears bodies in half, half gathered the hole opens like a cone, and at full strength the cone runs on for hundreds of metres.'],
    ['The rest', 'Super senses show life through walls. The hourglass stops time for all but you. Undo repairs what your powers did to the land.'],
  ] },
  { name: 'Mortal', parts: [
    ['Being born', 'Start as a wanderer, or tap somebody who already lives here and take over their life. One life each: when it ends, you are the god again, and the grave stays.', 'Gentle, Fair and Harsh change how hard blows are, how quickly you grow hungry and how far hunters see you.'],
    ['Staying alive', 'Eat, sleep, keep warm, and mind the night. Big animals warn before they charge. Hunters do not, but fire keeps them off.', both('The big button strikes, held for a hard blow. The shield blocks, the arrow dodges.', 'Left button strikes, held for a hard blow. Right button blocks, C dodges.')],
    ['Making a living', 'Wood, stone and ore become tools, tools become better ones. Mines and caves have the good ore. Sell what others need: every town pays differently.', 'People have work to give. Do it well and they remember; steal or strike and their realm remembers too.'],
    ['Others', 'Gifts, talk and time turn strangers into friends, companions or a family. Animals can be won over with food, and the large ones ridden, flown or sailed.'],
    ['Magic', 'Six kinds of wells lie hidden in every world. Drink, and a spell is yours. Under the ground wait mines, crypts and lost halls. Two sticks make three torches: set them on walls to find the way back.'],
  ] },
  { name: 'Space', parts: [
    ['Finding your way', both('Pinch goes from a world to its star, its galaxy and all the others. Tap a thing to see what it is.', 'The wheel goes from a world to its star, its galaxy and all the others. Click a thing to see what it is.'), 'Worlds are all different: gardens, oceans, deserts, ice, fire, strange ones, bare rocks. Some have peoples, some only ruins.'],
    ['Flying there', both('Take a body and look where you want to go. The big button is your gaze: hold it and draw a line across a world to slice it.', 'Take a body and look where you want to go; Shift gets you across. Hold the mouse button and draw a line across a world to slice it.')],
    ['A god out here', 'Pull the cord and a star goes out; its worlds freeze. Give life to a dead rock. Shatter what you do not want.'],
    ['Gates', 'Every world with air has an old gate. Crystals wake it, and a mortal walks through to a neighbour.'],
  ] },
  { name: 'Workshop', parts: [
    ['Building', 'Pull the handles on the body, add horns, wings, sails or shells, choose colours, food and habits. It walks while you work.'],
    ['Voice', 'A few sliders make a voice. It will use it out there.'],
    ['Setting free', 'Keep it on the shelf and set it free in any box. It eats and is eaten like all the others.'],
  ] },
];
