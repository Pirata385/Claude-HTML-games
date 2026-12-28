// Who lives in slot i of a town: the same person for a lifetime. Worked out from numbers alone, so that whoever keeps a shop
// (firms.js) is the one who is met in the street (crowd.js) and found at home (inside/folk.js).
import { hash2, Rng } from '../core/rng.js';
import { HUMANS, raceOf } from './races.js';
import { LIFE } from './memory.js';
import { personName } from './names.js';
import { STEAM, MODERN } from './eras.js';
import { STARWORK } from './starfolk.js';
import { hornWho } from './hornfolk.js';
const WORK = { farmer: 5, gatherer: 3, woodcutter: 2, builder: 2, fisher: 1.4, trader: 1.2, guard: 1.6, priest: 0.6, smith: 0.6 };
// Trades of the two last ages.
const STEAMWORK = { farmer: 3, gatherer: 1, woodcutter: 0.8, builder: 1.8, fisher: 1, trader: 1.4, guard: 1.3, priest: 0.4, smith: 0.4, worker: 4, clerk: 1.4, teacher: 0.4, doctor: 0.3 }, CITYWORK = { farmer: 1.4, gatherer: 0.8, woodcutter: 0.4, builder: 1.7, fisher: 0.7, trader: 2, guard: 1.2, priest: 0.3, smith: 0.4, worker: 2.6, clerk: 3.2, teacher: 0.6, doctor: 0.6 };
const ALIEN = HUMANS;
export function dweller(l, t, i) {
  if (raceOf(t.cul).id === 'azhuran') return hornWho({ life: l }, t, i); const off = hash2(t.seed, i, 41) * LIFE, turn = Math.floor((l.year + off) / LIFE), age = (l.year + off) - turn * LIFE, roll = hash2(t.seed, i, turn + 50), sex = hash2(t.seed + 1, i, turn) < 0.5 ? 0 : 1, k = l.realm(t.k), ruler = i === 0 && k && k.capital === t.id && !k.led; /* the player leads a realm of their own */ let job; if (ruler) job = 'ruler'; else if (age < 14) job = 'child'; else if (age > 58) job = 'elder'; else { let s = 0; const e = k ? k.era : 0, w = Object.entries(raceOf(t.cul).fly ? STARWORK : e >= MODERN ? CITYWORK : e >= STEAM ? STEAMWORK : WORK).filter(([j]) => (j !== 'smith' || e > 1) && (j !== 'trader' || e > 0) && (j !== 'fisher' || (t.plan && t.plan.dock)) && (j !== 'guard' || t.pop > (raceOf(t.cul).fly ? 14 : 24))); for (const q of w) s += q[1]; let h = hash2(t.seed + 2, i, turn) * s; job = 'gatherer'; for (const [j, v] of w) { h -= v; if (h <= 0) { job = j; break; } } }
  const cul = !ruler && t.mix > 0 && hash2(t.seed + 9, i, turn) < t.mix ? ALIEN[(t.cul + 1 + Math.floor(hash2(t.seed + 10, i, turn) * (ALIEN.length - 1))) % ALIEN.length] : t.cul;
  return { cul, name: ruler ? k.rule.name : personName(cul, new Rng((roll * 1e9) | 0)), sex: ruler ? k.rule.sex : sex, age: ruler ? Math.floor(l.year - k.rule.born) : Math.max(1, Math.floor(age)), job, roll: ruler && k.seen && k.seen.n === k.rule.name && k.seen.o !== undefined ? k.seen.o : roll };
}
