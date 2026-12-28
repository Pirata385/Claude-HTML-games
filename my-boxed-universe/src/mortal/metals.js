// What arms, armour and bands are made of, and what each material does for whoever carries it. Plain data and sums.
//   n: name, c: its colour, lvl: craft it asks for, edge: damage of a sword, bow: of a bow, guard: share of a blow the armour stops
//   rank: how good it is, from bronze to the two that lie deepest
//   arm, coat, band: what a weapon, an armour and a band of it do (PERKS). All that is worn adds up.
//   hours: 'night' or 'day'. Then the crystal is awake: arm2, coat2 and band2 come on top, and its weapons have a power (feats.js).
export const METALS = {
  bronze: { n: 'Bronze', rank: 1, c: [206, 140, 76], lvl: 2, edge: 20, bow: 30, guard: 0.32, arm: { tire: 0.3 }, coat: { tire: 0.2 }, band: { tire: 0.15 } },
  iron: { n: 'Iron', rank: 2, c: [140, 146, 160], lvl: 9, edge: 28, bow: 34, guard: 0.44, arm: { block: 0.22 }, coat: { save: 0.45 }, band: { block: 0.08, save: 0.2 } },
  steel: { n: 'Steel', rank: 3, c: [186, 198, 214], lvl: 18, edge: 36, bow: 42, guard: 0.56, arm: { heavy: 0.25 }, coat: { heavy: 0.12 }, band: { heavy: 0.12 } },
  silver: { n: 'Silver', rank: 2, c: [228, 234, 246], lvl: 6, edge: 25, bow: 32, guard: 0.36, arm: { dead: 1 }, coat: { grave: 0.45 }, band: { dead: 0.35, grave: 0.15 } },
  gold: { n: 'Gold', rank: 2, c: [250, 200, 70], lvl: 8, edge: 23, bow: 31, guard: 0.34, arm: { coin: 0.5 }, coat: { price: 0.1 }, band: { coin: 0.3, price: 0.06 } },
  lead: { n: 'Lead', rank: 3, c: [98, 104, 130], lvl: 11, edge: 35, bow: 40, guard: 0.52, arm: { knock: 0.35, rate: -0.15 }, coat: { ward: 0.5, fast: -0.08 }, band: { ward: 0.2 } },
  titanium: { n: 'Titanium', rank: 4, c: [180, 184, 212], lvl: 17, edge: 37, bow: 44, guard: 0.54, arm: { rate: 0.22 }, coat: { sprint: 0.35, fast: 0.06 }, band: { rate: 0.08, sprint: 0.15 } },
  platinum: { n: 'Platinum', rank: 5, c: [234, 226, 204], lvl: 19, edge: 40, bow: 49, guard: 0.56, arm: { crit: 0.18 }, coat: { crit: 0.08 }, band: { crit: 0.08 } },
  chromium: { n: 'Chromium', rank: 5, c: [208, 240, 244], lvl: 20, edge: 41, bow: 49, guard: 0.57, arm: { pierce: 0.5 }, coat: { mirror: 0.3, deflect: 0.4 }, band: { mirror: 0.1, deflect: 0.15 } },
  cobalt: { n: 'Cobalt', rank: 5, c: [44, 72, 196], lvl: 20, edge: 42, bow: 51, guard: 0.58, arm: { spark: 0.55 }, coat: { shock: 14 }, band: { spark: 0.25 } },
  tungsten: { n: 'Tungsten', rank: 6, c: [88, 86, 106], lvl: 22, edge: 50, bow: 58, guard: 0.64, arm: { heat: 1 }, coat: { fire: 1 }, band: { heat: 0.4, fire: 0.3 } },
  corblue: { n: 'Blue corundum', rank: 7, c: [92, 152, 255], lvl: 24, edge: 45, bow: 52, guard: 0.58, arm: { mana: 25, art: 0.2 }, coat: { mana: 50, art: 0.2 }, band: { mana: 30, art: 0.12, regen: 0.4 } },
  corred: { n: 'Red corundum', rank: 7, c: [240, 48, 74], lvl: 24, edge: 52, bow: 60, guard: 0.62, arm: { dmg: 0.1, breath: 0.1 }, coat: { dmg: 0.12, breath: 0.25 }, band: { dmg: 0.1, breath: 0.15 } },
  nephrite: { n: 'Nephrite', rank: 7, c: [92, 188, 128], lvl: 25, edge: 47, bow: 54, guard: 0.6, arm: { leech: 0.12 }, coat: { mend: 0.7, pure: 1 }, band: { mend: 0.3, pure: 0.5 } },
  vesperite: { n: 'Vesperite', rank: 8, c: [78, 74, 190], lvl: 27, edge: 47, bow: 54, guard: 0.58, hours: 'night', arm: {}, coat: {}, band: {}, arm2: { dmg: 0.35 }, coat2: { guard: 0.12, dmg: 0.15, fast: 0.15, sight: 0.6, see: 1 }, band2: { regen: 1.5, airs: 0.7, fall: 1 } },
  dawndosite: { n: 'Dawndosite', rank: 8, c: [246, 172, 84], lvl: 27, edge: 47, bow: 54, guard: 0.58, hours: 'day', arm: {}, coat: {}, band: {}, arm2: { dmg: 0.35 }, coat2: { guard: 0.16, hp: 45, mend: 1.1, dazzle: 1 }, band2: { mend: 0.8, warm: 1, hp: 15 } },
};
// By day and by night, also under the ground: the crystals know.
export const lightAt = (hour) => (hour >= 6 && hour < 18.5 ? 'day' : 'night'), FIRST_CRYSTAL = Object.keys(METALS).indexOf('vesperite') + 1;
export const NAMES = Object.keys(METALS), numberOf = (t) => NAMES.indexOf(t) + 1; // 0: what is left as it is drawn
const pc = (v) => `${Math.round(Math.abs(v) * 100)}%`;
// What each of them means, in words.
export const PERKS = {
  tire: (v) => `Blows cost ${pc(v)} less breath.`, block: (v) => `Blocking stops ${pc(v)} more of a blow.`, save: (v) => `Blocking costs ${pc(v)} less breath.`, dmg: (v) => `${pc(v)} more damage.`, heavy: (v) => `Heavy blows and fully drawn arrows hit ${pc(v)} harder.`, dead: (v) => (v === 1 ? 'Twice the damage to the dead of the crypts.' : `${pc(v)} more damage to the dead of the crypts.`), grave: (v) => `The dead of the crypts hurt you ${pc(v)} less.`, coin: (v) => `${pc(v)} more coins from the fallen and from chests.`, price: (v) => `Prices are ${pc(v)} better.`,
  rate: (v) => (v < 0 ? `Heavy: blows take ${pc(v)} longer.` : `Light: blows come ${pc(v)} faster.`), sprint: (v) => `Running costs ${pc(v)} less breath.`, fast: (v) => (v < 0 ? `Heavy: you are ${pc(v)} slower.` : `You are ${pc(v)} faster on foot.`), knock: (v) => `${pc(v)} of the blows knock somebody down, a heavy blow always.`, ward: (v) => `Magic, lightning and the breath of dragons hurt ${pc(v)} less.`, crit: (v) => `${pc(v)} of the blows strike true, for more than double.`, pierce: (v) => `Goes through ${pc(v)} of shell and armour.`,
  mirror: (v) => `Throws ${pc(v)} of a blow back.`, deflect: (v) => `Turns ${pc(v)} of all arrows and bullets back.`, spark: (v) => `Gathers a charge: every fourth blow, lightning leaps to three more enemies for ${pc(v)} of it.`, shock: (v) => `Whoever strikes you takes a shock of ${v}.`, heat: (v) => `Blow after blow it grows hot${v < 1 ? ' a little' : ''}, strikes harder and sets on fire.`, fire: (v) => (v >= 1 ? 'Fire does nothing to you.' : `Fire hurts ${pc(v)} less.`),
  mana: (v) => `${v} more magic.`, art: (v) => `Spells and arts hit ${pc(v)} harder.`, regen: (v) => `Magic comes back ${pc(v)} faster.`, breath: (v) => `${pc(v)} more breath.`, leech: (v) => `${pc(v)} of the damage heals you.`, mend: () => 'Wounds close by themselves, even hungry.', pure: (v) => (v >= 1 ? 'Poison does nothing to you.' : 'Poison passes twice as fast.'),
  window: (v) => `A perfect block forgives ${v.toFixed(2)} seconds more.`, draw: (v) => `Bows are drawn ${pc(v)} faster.`, quiver: (v) => `${pc(v)} of your arrows come back.`, souls: (v) => `Room for ${v} more souls.`, soul: (v) => `Every soul heals ${pc(v)} more of you.`, glint: (v) => `Every swing sends out a light that hits for ${v}.`, hasty: (v) => `Spells are ready again ${pc(v)} sooner.`, poise: () => 'Nothing holds you, and nothing throws you off your feet.', wing: (v) => (v < 0 ? `You fly ${pc(v)} slower.` : `You fly ${pc(v)} faster.`), command: (v) => `Whoever kneels does so for ${v} seconds longer.`, wyrm: (v) => `As a dragon you have ${pc(v)} more life and harder teeth.`,
  guard: (v) => `Stops ${pc(v)} more of every blow.`, sight: (v) => `Foes and beasts notice you from ${pc(v)} less far.`, see: () => 'You see in the dark.', airs: (v) => `Breath comes back ${pc(v)} faster.`, fall: () => 'Falls do not hurt.', hp: (v) => `${v} more points of health.`, dazzle: () => 'Whoever strikes you is blinded for a moment.', warm: () => 'Keeps the cold away.', gills: () => 'You breathe in the water.', thrift: (v) => `Spells cost ${pc(v)} less.`, inner: () => 'You see ore and living things through walls and rock.',
};
export const wordsOf = (p) => Object.entries(p || {}).map(([k, v]) => PERKS[k](v));
const CAP = { thrift: 0.4, tire: 0.6, save: 0.8, block: 0.35, ward: 0.7, grave: 0.6, price: 0.16, rate: 0.35, sprint: 0.6, crit: 0.45, mirror: 0.5, deflect: 0.6, heat: 1, fire: 1, pure: 1, pierce: 0.8, guard: 0.2, sight: 0.8, window: 0.3, draw: 0.4, quiver: 0.6 };
// gear: item records in use, light: 'day' or 'night'. All they do together.
export function sumOf(gear, light) { const o = {}; for (const I of gear) if (I && I.perk) for (const [k, v] of [...Object.entries(I.perk), ...(I.hours && I.hours === light ? Object.entries(I.wake) : [])]) o[k] = Math.min(CAP[k] === undefined ? 1e9 : CAP[k], (o[k] || 0) + v); return o; }
