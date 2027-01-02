// What hands do with the parts of a recipe: which motions, with which tool, how often. And what those parts could become
// while they are still being laid together. Pure rules: no drawing, no input.
import { ITEMS } from '../mortal/items.js';
import { PATTERNS, patternOf, finer } from './patterns.js';
import { METALS } from '../mortal/metals.js';
// way: how the hand moves. strike: blows in time, swing: to and fro, turn: round and round, trace: along a line, hold: held until it is ready.
// tool: what lies on the table for it; none: bare hands. n: how often, at least.
export const ACTS = {
  saw: { way: 'swing', tool: 'saw', n: 4, snd: 'saw', t: 'Saw it: pull the blade to and fro.' }, nail: { way: 'strike', tool: 'hammer', n: 3, snd: 'knock', t: 'Hammer it together. Strike when the ring closes.' },
  cut: { way: 'trace', tool: 'knife', n: 5, snd: 'snip', t: 'Cut along the line.' }, sew: { way: 'trace', tool: 'needle', n: 6, snd: 'thread', t: 'Sew along the line.' },
  grind: { way: 'turn', tool: 'pestle', n: 4, snd: 'grind', t: 'Grind it: round and round.' }, stir: { way: 'turn', tool: 'spoon', n: 3, snd: 'stir', t: 'Stir: round and round.' },
  chip: { way: 'strike', tool: 'cobble', n: 3, snd: 'knap', t: 'Strike with the stone when the ring closes.' }, twist: { way: 'turn', tool: '', n: 4, snd: 'thread', t: 'Twist it: round and round.' }, tie: { way: 'turn', tool: '', n: 3, snd: 'thread', t: 'Wind it round and pull it tight: round and round.' },
  toss: { way: 'turn', tool: '', n: 3, snd: 'leaf', t: 'Toss the leaves with both hands: round and round.' },
  // at the loom. face: not on the table, but on the threads
  spin: { way: 'turn', tool: 'spindle', n: 3, snd: 'spin', t: 'Spin it into thread: round and round.' }, weave: { way: 'swing', tool: 'shuttle', n: 7, snd: 'shuttle', face: 'warp', t: 'Weave: lead the shuttle to and fro through the threads.' },
  clip: { way: 'trace', tool: 'shears', n: 6, snd: 'snip', t: 'The cloth is folded. Cut along the chalk, from the hem to the neck.' }, seam: { way: 'trace', tool: 'needle', n: 4, snd: 'thread', t: 'Sew one side together.' }, seam2: { way: 'trace', tool: 'needle', n: 4, snd: 'thread', t: 'And the other side.' },
  // at a fire and before a furnace
  spit: { way: 'trace', tool: 'skewer', n: 2, snd: 'thread', t: 'Push the skewer through.' }, knead: { way: 'swing', tool: '', n: 4, snd: 'knead', t: 'Knead the dough: to and fro.' }, ladle: { way: 'turn', tool: 'ladle', n: 3, snd: 'stir', face: 'pot', t: 'Everything is in the pot. Stir it round and round.' },
  pump: { way: 'swing', tool: 'bellows', n: 4, snd: 'bellows', t: 'Work the bellows: to and fro, evenly.' },
  // at an anvil
  heat: { way: 'hold', tool: 'tongs', n: 1, snd: 'fire', face: 'coals', t: 'Hold it in the embers, and let go when it glows orange.' }, beat: { way: 'strike', tool: 'sledge', n: 4, snd: 'clang', t: 'Strike where it glows, when the ring closes.' }, bend: { way: 'turn', tool: '', n: 2, snd: 'tap', face: 'horn', t: 'Bend it round the horn: round and round.' }, quench: { way: 'trace', tool: 'tongs', n: 2, snd: 'steam', face: 'bath', t: 'Into the water with it.' },
  grip: { way: 'turn', tool: '', n: 3, snd: 'thread', face: 'grip', t: 'Wind the leather round the grip: round and round.' }, haft: { way: 'strike', tool: 'sledge', n: 2, snd: 'knock', t: 'Drive the handle home.' }, strap: { way: 'trace', tool: 'needle', n: 4, snd: 'thread', t: 'Sew the straps to it.' }, set: { way: 'strike', tool: 'sledge', n: 2, snd: 'tap', t: 'Tap the stone into its place, gently.' }, rivet: { way: 'strike', tool: 'sledge', n: 4, snd: 'clang', t: 'Rivet the parts together.' },
  fill: { way: 'trace', tool: '', n: 5, snd: 'dig', t: 'Pour the powder along the row of cases.' }, press: { way: 'strike', tool: 'sledge', n: 3, snd: 'knock', t: 'Close them, one after the other. Not too hard.' },
};
// What lies ready where one works.
export const TOOLS = { bench: ['saw', 'hammer', 'knife', 'needle', 'pestle', 'spoon'], hand: ['cobble', 'needle'], loom: ['spindle', 'shuttle', 'shears', 'needle'], fire: ['skewer', 'ladle'], furnace: ['bellows', 'tongs'], anvil: ['tongs', 'sledge', 'needle'] };
// Where a dish is cooked: over the grill, in the pot, on the hot stone.
export const PLACE = { meat_cooked: 'grill', fish_cooked: 'grill', stew: 'pot', soup: 'pot', broth: 'pot', bread: 'stone', pie: 'stone', cake: 'stone', porridge: 'pot', rolls: 'pot', biscuits: 'stone', wanderpot: 'pot', chowder: 'pot', flowertea: 'pot' };
export const NAMES = { saw: 'Saw', hammer: 'Hammer', knife: 'Knife', needle: 'Needle and thread', pestle: 'Mortar', spoon: 'Bowl and spoon', cobble: 'Stone to strike with', skewer: 'Skewer', ladle: 'Ladle', bellows: 'Bellows', tongs: 'Tongs', sledge: 'Hammer', spindle: 'Spindle', shuttle: 'Shuttle', shears: 'Shears' };
// By hand everything has its own way; at the bench it follows from what a thing is made of.
const HAND = { stick: ['chip'], club: ['chip'], torch: ['tie'], axe_stone: ['chip', 'tie'], pick_stone: ['chip', 'tie'], spear_stone: ['chip', 'tie'], knife_stone: ['chip', 'tie'], knife_bone: ['chip'], bow: ['tie'], rod: ['tie'], net: ['twist', 'tie'], creel: ['chip', 'tie'], searolls: ['toss'], arrow: ['tie'], bonemeal: ['chip'], campfire: ['chip'], salad: ['toss'], claim: ['sew', 'tie'], tent: ['sew', 'tie'], workbench: ['chip', 'tie'], rope: ['twist'], furnace: ['chip'], armour_fur: ['sew'], helm_fur: ['sew'], greaves_fur: ['sew'], boots_fur: ['sew'] };
const OWN = { soap: ['stir'], powder: ['grind'], paper: ['stir', 'cut'], book_empty: ['cut', 'sew'], ledger: ['cut', 'sew'], almanac: ['cut'], hat: ['cut', 'sew'], straw_hat: ['tie'], garland: ['tie'], beret: ['cut', 'sew'], boots: ['cut', 'sew'], sandals: ['cut', 'tie'], comb: ['saw'], cup: ['saw', 'sew'], bugle: ['saw', 'sew'], saddle: ['cut', 'sew'], saddlebag: ['cut', 'sew'], raft: ['saw', 'nail'], anvil: ['saw', 'nail'] };
const METAL = new Set(['bronze', 'iron', 'steel', 'silver', 'gold', 'titanium', 'platinum', 'cobalt', 'chromium', 'tungsten', 'lead', 'crystal', 'gem']);
// What is forged is mostly of one metal: that which it takes most of. '' for what has none.
export const metalIn = (r) => Object.keys(r.need).filter((k) => METALS[k]).sort((a, b) => r.need[b] - r.need[a])[0] || '';
// What is put to it when it has cooled.
const fitOf = (N, I) => (I.model || I.gun || I.id === 'lantern' ? 'rivet' : N.hide || N.cloth ? (I.k === 'hand' || I.bow ? 'grip' : 'strap') : N.stick || N.wood || N.horn || N.bone ? 'haft' : N.gem || N.crystal || N.pearl ? 'set' : '');
function forged(r) {
  const N = r.need, I = ITEMS[r.out]; if (N.powder) return ['fill', 'press'].map((id) => ({ id, ...ACTS[id] })); const m = Object.keys(N).reduce((n, k) => n + (METALS[k] ? N[k] : 0), 0), fit = fitOf(N, I), round = I.k === 'band' || /^(ring|k_hornrings|k_collar|necklace|pearls|helm_)/.test(r.out), l = ['heat', 'beat', ...(round ? ['bend'] : []), ...(I.model || (round && fit) ? [] : ['quench']), ...(fit ? [fit] : [])];
  return l.map((id) => ({ id, ...ACTS[id], ...(id === 'beat' ? { n: Math.max(3, Math.min(6, 2 + Math.ceil(m / 2))) } : {}) }));
}
export const pieces = (r) => Object.values(r.need).reduce((a, b) => a + b, 0);
// The lines of a garment, in the measure of its pattern: { clip, seam, seam2 }
export const linesOf = (id) => { const P = PATTERNS[patternOf(id)]; if (!P) return null; const s = finer(P.seam, 0.45); return { clip: P.half, seam: s, seam2: s.map(([x, z]) => [-x, z]) }; };
// [{ id, n, ...ACTS[id] }]: two, or three at the loom, for nobody wants to stand there all day.
export function stepsOf(r) {
  if (r.at === 'fire') return [{ grill: 'spit', pot: 'ladle', stone: 'knead' }[PLACE[r.out]]].map((id) => ({ id, ...ACTS[id] })); if (r.at === 'furnace') return [{ id: 'pump', ...ACTS.pump }]; if (r.at === 'anvil') return forged(r);
  if (r.at === 'loom') { if (r.out === 'cloth') return ['spin', 'weave'].map((id) => ({ id, ...ACTS[id] })); const L = linesOf(r.out); return Object.keys(L).map((id) => ({ id, ...ACTS[id], n: L[id].length - 1 })); }
  const N = r.need, I = ITEMS[r.out], more = pieces(r) > 30 ? 2 : pieces(r) > 11 ? 1 : 0; let l = r.at === 'hand' ? HAND[r.out] : OWN[r.out]; if (!l && I.k === 'potion') l = ['grind', 'stir'];
  if (!l) { l = []; if (N.wood || N.horn) l.push('saw'); if (N.hide || N.cloth) l.push(l.length ? 'sew' : 'cut'); if (l[0] === 'cut') l.push('sew'); if (l.length < 2 && (N.wood || Object.keys(N).some((k) => METAL.has(k)))) l.push('nail'); if (!l.length) l.push(r.at === 'hand' ? 'chip' : 'nail'); }
  return l.map((id) => ({ id, ...ACTS[id], n: ACTS[id].n + more }));
}
// What lies on the board, and what it could become. ids: kinds, not numbers: how much it takes, one sees afterwards.
// whole: needs just these; more: needs something besides.
export function couldBe(ids, list) { const on = new Set(ids), o = { whole: [], more: [] }; if (!on.size) return o; for (const r of list) { const k = Object.keys(r.need); if (![...on].every((q) => r.need[q])) continue; (k.length === on.size ? o.whole : o.more).push(r); } return o; }
// How many times the bag has all of it.
export const timesOf = (r, count) => Math.min(...Object.entries(r.need).map(([k, n]) => Math.floor(count(k) / n)));
// ---- care. Work done well never costs more, and never less than the recipe: now and then a part is left over, and one learns more.
export const SPARE = 0.15, LEARN = 0.25;
export const careOf = (marks) => (marks.length ? Math.max(0, Math.min(1, marks.reduce((a, b) => a + b, 0) / marks.length)) : 0);
// The part that is left over, or ''. luck: 0..1. What is made of a single piece leaves nothing.
export function spared(r, care, luck) { if (!(luck < SPARE * care) || pieces(r) < 2) return ''; return Object.entries(r.need).sort((a, b) => b[1] - a[1])[0][0]; }
export const wordOf = (care) => (care >= 0.85 ? 'Beautiful work.' : care >= 0.6 ? 'Good work.' : care >= 0.3 ? 'It holds.' : 'It will do.');
