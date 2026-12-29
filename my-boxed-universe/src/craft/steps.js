// What hands do with the parts of a recipe: which motions, with which tool, how often. And what those parts could become
// while they are still being laid together. Pure rules: no drawing, no input.
import { ITEMS } from '../mortal/items.js';
// way: how the hand moves. strike: blows in time, swing: to and fro, turn: round and round, trace: along a line.
// tool: what lies on the table for it; none: bare hands. n: how often, at least.
export const ACTS = {
  saw: { way: 'swing', tool: 'saw', n: 4, snd: 'saw', t: 'Saw it: pull the blade to and fro.' }, nail: { way: 'strike', tool: 'hammer', n: 3, snd: 'knock', t: 'Hammer it together. Strike when the ring closes.' },
  cut: { way: 'trace', tool: 'knife', n: 5, snd: 'snip', t: 'Cut along the line.' }, sew: { way: 'trace', tool: 'needle', n: 6, snd: 'thread', t: 'Sew along the line.' },
  grind: { way: 'turn', tool: 'pestle', n: 4, snd: 'grind', t: 'Grind it: round and round.' }, stir: { way: 'turn', tool: 'spoon', n: 3, snd: 'stir', t: 'Stir: round and round.' },
  chip: { way: 'strike', tool: 'cobble', n: 3, snd: 'knap', t: 'Strike with the stone when the ring closes.' }, twist: { way: 'turn', tool: '', n: 4, snd: 'thread', t: 'Twist it: round and round.' }, tie: { way: 'turn', tool: '', n: 3, snd: 'thread', t: 'Wind it round and pull it tight: round and round.' },
};
// What lies ready where one works.
export const TOOLS = { bench: ['saw', 'hammer', 'knife', 'needle', 'pestle', 'spoon'], hand: ['cobble', 'needle'] };
export const NAMES = { saw: 'Saw', hammer: 'Hammer', knife: 'Knife', needle: 'Needle and thread', pestle: 'Mortar', spoon: 'Bowl and spoon', cobble: 'Stone to strike with' };
// By hand everything has its own way; at the bench it follows from what a thing is made of.
const HAND = { stick: ['chip'], club: ['chip'], torch: ['tie'], axe_stone: ['chip', 'tie'], pick_stone: ['chip', 'tie'], spear_stone: ['chip', 'tie'], knife_stone: ['chip', 'tie'], knife_bone: ['chip'], bow: ['tie'], rod: ['tie'], arrow: ['tie'], bonemeal: ['chip'], campfire: ['chip'], claim: ['sew', 'tie'], tent: ['sew', 'tie'], workbench: ['chip', 'tie'], rope: ['twist'], furnace: ['chip'], armour_fur: ['sew'] };
const OWN = { soap: ['stir'], powder: ['grind'], paper: ['stir', 'cut'], book_empty: ['cut', 'sew'], ledger: ['cut', 'sew'], almanac: ['cut'], hat: ['cut', 'sew'], comb: ['saw'], cup: ['saw', 'sew'], bugle: ['saw', 'sew'], saddle: ['cut', 'sew'], raft: ['saw', 'nail'], anvil: ['saw', 'nail'] };
const METAL = new Set(['bronze', 'iron', 'steel', 'silver', 'gold', 'titanium', 'platinum', 'cobalt', 'chromium', 'tungsten', 'lead', 'crystal', 'gem']);
export const pieces = (r) => Object.values(r.need).reduce((a, b) => a + b, 0);
// [{ id, n, ...ACTS[id] }]: at most two, for nobody wants to stand there all day.
export function stepsOf(r) {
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
