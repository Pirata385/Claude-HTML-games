// Fires at work: what melts how, coal that burns away, and the Calorisites, stones that grow hot beside each other and burst
// when there are too many. A furnace goes on without anybody watching; how far it has got follows from the time that has
// passed. Pure rules: no drawing, no input. The furnaces of a box lie in its book (works).
import { ITEMS, RECIPES } from './items.js';
import { clamp } from '../core/noise.js';
import { LEARN } from '../craft/steps.js';
import { HOURS_PER_YEAR } from '../life/eras.js';
export const COAL = 80, LOAD = 5, SECS = HOURS_PER_YEAR * 60; // seconds one coal burns; bars in one load, which is one use of the stones; seconds in a year
// need: how many of them melt what stands at this step (MELT), nothing where they never can. burst: about so many shatter.
// uses: loads before they fall to dust. From the weakest to the strongest.
export const STONES = {
  emberite: { need: [12], burst: 36, uses: 6 }, incendite: { need: [6, 8, 16], burst: 25, uses: 8 }, ignisite: { need: [2, 4, 6, 8, 12], burst: 16, uses: 12 },
  thermorite: { need: [2, 2, 2, 3, 4, 6, 8], burst: 10, uses: 20 }, ardorite: { need: [2, 2, 2, 2, 2, 2, 3, 5, 6], burst: 8, uses: 100 }, pyrodite: { need: [2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 4], burst: 5, uses: Infinity },
};
// What a furnace makes: [step: 0 copper and its like, 1 iron, 2 titanium ... 10 Vesperite and Dawndosite, seconds a bar takes on coal]
export const MELT = { bronze: [0, 20], silver: [0, 25], gold: [0, 25], iron: [1, 40], steel: [1, 80], titanium: [2, 120], lead: [3, 160], platinum: [4, 220], chromium: [5, 300], cobalt: [6, 380], tungsten: [7, 480], corblue: [8, 600], corred: [8, 600], nephrite: [9, 760], vesperite: [10, 960], dawndosite: [10, 960] };
export const COOK = { fish_cooked: 12, meat_cooked: 15, bread: 25, stew: 40, soup: 24, broth: 26, pie: 32, cake: 36, porridge: 22, rolls: 30, biscuits: 20, wanderpot: 38, flowertea: 14 };
export const recipeFor = (out) => RECIPES.find((r) => r.out === out && (r.at === 'furnace' || r.at === 'fire'));
// 1: just enough heat for this step. Colours add up, each by its own share.
export const heatOf = (hot, step) => Object.entries(hot).reduce((s, [k, n]) => s + (STONES[k].need[step] ? n / STONES[k].need[step] : 0), 0);
// 1: as many as may shatter.
export const strainOf = (hot) => Object.entries(hot).reduce((s, [k, n]) => s + n / STONES[k].burst, 0);
// How likely they shatter within ten seconds. None at all below the limit; every stone more makes it likelier.
export const riskOf = (strain) => (strain < 1 - 1e-9 ? 0 : clamp(0.18 + (strain - 1) * 1.6, 0, 1));
// What the next bar of this kind is made with: { k: 'stones' | 'coal' | 'fire' | '' (nothing hot enough), secs }
export function sourceOf(W, out) {
  if (W.k === 'fire') return { k: 'fire', secs: COOK[out] || 20 }; const [step, slow] = MELT[out], heat = heatOf(W.hot, step); if (heat >= 1 - 1e-9) return { k: 'stones', secs: (12 + 2.8 * step) / Math.min(3, heat) }; return W.coal > 0 || W.burn > 0 ? { k: 'coal', secs: slow } : { k: '', secs: 0 };
}
export const newWork = (k, t = 0, at = {}) => ({ k, jobs: [], coal: 0, burn: 0, hot: {}, worn: {}, out: {}, xp: 0, beat: 10, t, x: at.x || 0, y: at.y || 0, z: at.z || 0 });
export const idle = (W) => !W.jobs.length && !W.coal && !(W.burn > 0) && !Object.keys(W.hot).length && !Object.keys(W.out).length;
// Used stones among fresh ones: all of them are as worn as they are on average. Returns the new wear.
export const blend = (n, w, m, v) => (n + m > 0 ? (n * (w || 0) + m * (v || 0)) / (n + m) : 0);
export function putStones(W, id, n, wear = 0) { const had = W.hot[id] || 0; W.worn[id] = blend(had, W.worn[id], n, wear); W.hot[id] = had + n; }
// Returns how worn they are.
export function takeStones(W, id, n) { const w = W.worn[id] || 0; W.hot[id] -= n; if (W.hot[id] <= 0) { delete W.hot[id]; delete W.worn[id]; } return w; }
// Stones that have done all they could.
function crumble(W, ev) { for (const id of Object.keys(W.hot)) if (W.worn[id] >= STONES[id].uses - 1e-6) { ev.push({ k: 'dust', id, n: W.hot[id] }); delete W.hot[id]; delete W.worn[id]; } }
// Lets some seconds pass. Returns what happened: made (one bar), done (an order), dust (stones used up), burst, cold (nothing to burn).
export function run(W, secs, rnd = Math.random) {
  const ev = []; for (let i = 0; i < 6000 && secs > 1e-6; i++) {
    const J = W.jobs[0], strain = strainOf(W.hot), risky = strain >= 1 - 1e-9, how = J ? sourceOf(W, J.out) : null, works = !!(how && how.k); if (!works && !risky) { if (J && !W.cold) { W.cold = true; ev.push({ k: 'cold', out: J.out }); } break; } W.cold = false; let d = secs;
    if (works) { if (how.k === 'stones' && !(J.load > 0)) { J.load = LOAD; for (const id of Object.keys(W.hot)) W.worn[id] = (W.worn[id] || 0) + 1; } if (how.k === 'coal') { if (!(W.burn > 0)) { W.coal--; W.burn = COAL; } d = Math.min(d, W.burn); } d = Math.min(d, (1 - J.p) * how.secs); } if (risky) d = Math.min(d, W.beat); secs -= d;
    if (works) {
      if (how.k === 'coal') W.burn = W.burn - d > 1e-6 ? W.burn - d : 0; J.p += d / how.secs; if (J.p >= 1 - 1e-6) { J.p = 0; J.n--; W.out[J.out] = (W.out[J.out] || 0) + 1; const R = recipeFor(J.out); W.xp += (3 + R.lvl * 0.8 + Object.keys(R.need).length) * (1 + LEARN * (J.care || 0)); delete J.care; ev.push({ k: 'made', out: J.out }); if (J.load > 0) J.load--; if (J.n <= 0) { W.jobs.shift(); ev.push({ k: 'done', out: J.out, n: J.all }); } if (how.k === 'stones' && (J.n <= 0 || !J.load)) crumble(W, ev); }
    }
    if (risky && (W.beat -= d) <= 1e-6) { W.beat = 10; if (rnd() < riskOf(strainOf(W.hot))) { ev.push({ k: 'burst', hot: { ...W.hot } }); W.hot = {}; W.worn = {}; if (W.jobs[0]) { W.jobs[0].p = 0; W.jobs[0].load = 0; } } }
  } return ev;
}
// ---- an order
export const MANY = 6; // orders that wait in one furnace
// m: who gives it. Takes what it needs out of the bag. Returns false when that cannot be.
export function order(W, m, r, n) { if (!r || n < 1 || W.jobs.length >= MANY || (m.craftFor ? m.craftFor(r.out) : m.skill('craft')) < r.lvl || !Object.entries(r.need).every(([k, c]) => m.has(k, c * n))) return false; for (const [k, c] of Object.entries(r.need)) m.take(k, c * n); const last = W.jobs[W.jobs.length - 1]; if (last && last.out === r.out) { last.n += n; last.all += n; } else W.jobs.push({ out: r.out, n, all: n, p: 0, load: 0 }); W.cold = false; return true; }
// Somebody turns the roast, stirs the pot or works the bellows for the piece that is at work. k: 0..1, how well. Only for the good.
export function tend(W, k) { const J = W.jobs[0]; if (!J || !(k > 0)) return false; J.care = Math.max(J.care || 0, clamp(k, 0.01, 1)); return true; }
// The best moment to turn or stir is a little after the middle. How well this one was met, or 0 when it is too early or too late.
export const turnAt = (p) => { const d = Math.abs(p - 0.55); return d > 0.25 ? 0 : clamp(1.1 - d / 0.25, 0.1, 1); };
// One kind of what is finished goes into the bag. Returns how many.
export function fetch(W, m, id) { const n = W.out[id] || 0, c = n ? m.add(id, n) : 0; if (c >= n) delete W.out[id]; else W.out[id] = n - c; return c; }
// Gives back what has not been melted. Returns false when the bag is too full for it.
export function cancel(W, m, i) { const J = W.jobs[i], r = J && recipeFor(J.out); if (!r) return false; const l = Object.entries(r.need).map(([k, c]) => [k, c * J.n]); if (l.filter(([k]) => !m.has(k)).length > m.room - m.bag.length) return false; for (const [k, c] of l) m.add(k, c); W.jobs.splice(i, 1); return true; }
// Everything that is finished goes into the bag, as far as there is room. Returns [[id, n]].
export function collect(W, m) { const got = []; for (const [k, n] of Object.entries(W.out)) { const c = m.add(k, n); if (c) got.push([k, c]); if (c >= n) delete W.out[k]; else W.out[k] = n - c; } return got; }
// How long all of it still takes, in seconds; Infinity when it stands still.
export function remains(W) { let s = 0; for (const J of W.jobs) { const how = sourceOf(W, J.out); if (!how.k) return Infinity; s += (J.n - J.p) * how.secs; } return s; }
// ---- all the fires of a box
const fin = Number.isFinite, obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
export function cleanWorn(w, hot) { const o = {}; for (const [k, v] of Object.entries(obj(w))) if (STONES[k] && fin(v) && v > 0 && (!hot || hot[k])) o[k] = Math.min(v, 1000); return o; }
export function cleanWorks(w) {
  const o = {}; for (const [key, q] of Object.entries(obj(w)).slice(0, 80)) {
    if (!/^[pth][-\d.:]{1,40}(furnace|fire)$/.test(key) || !q || typeof q !== 'object' || (q.k !== 'furnace' && q.k !== 'fire') || !fin(q.t)) continue; const W = newWork(q.k, q.t, { x: fin(q.x) ? q.x : 0, y: fin(q.y) ? q.y : 0, z: fin(q.z) ? q.z : 0 }), whole = (v, m) => (fin(v) ? clamp(Math.floor(v), 0, m) : 0); W.coal = whole(q.coal, 999); W.burn = fin(q.burn) ? clamp(q.burn, 0, COAL) : 0; W.xp = fin(q.xp) ? clamp(q.xp, 0, 1e5) : 0; W.beat = fin(q.beat) ? clamp(q.beat, 0.1, 10) : 10; for (const [k, n] of Object.entries(obj(q.hot))) if (STONES[k] && whole(n, 99)) W.hot[k] = whole(n, 99); W.worn = cleanWorn(q.worn, W.hot); for (const [k, n] of Object.entries(obj(q.out))) if (ITEMS[k] && whole(n, 999)) W.out[k] = whole(n, 999);
    for (const J of Array.isArray(q.jobs) ? q.jobs.slice(0, MANY) : []) if (J && (W.k === 'fire' ? COOK : MELT)[J.out] && whole(J.n, 999)) W.jobs.push({ out: J.out, n: whole(J.n, 999), all: Math.max(whole(J.n, 999), whole(J.all, 999)), p: fin(J.p) ? clamp(J.p, 0, 1) : 0, load: whole(J.load, LOAD), ...(J.care > 0 ? { care: clamp(J.care, 0, 1) } : {}) }); if (!idle(W)) o[key] = W;
  } return o;
}
export class Works {
  constructor() { this.set({}); }
  set(map) { this.map = map; this.open = null; }
  // The fire of this place, made when somebody comes to use it. year: now.
  at(key, k, year, pos) { let W = this.map[key]; if (!W) W = this.map[key] = newWork(k, year, pos); return W; }
  of(key) { return this.map[key] || null; }
  // All of them go on until this moment. open: the one somebody is looking at stays even when it is empty.
  tick(year, rnd) { const all = []; for (const [key, W] of Object.entries(this.map)) { const s = (year - W.t) * SECS; W.t = year; if (s > 0) for (const e of run(W, s, rnd)) all.push([key, W, e]); if (key !== this.open && idle(W)) delete this.map[key]; } return all; }
}
