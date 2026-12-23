// What an infinite box remembers about space: where the player is, which worlds were seen, what was changed out there.
import { HOME } from './universe.js';
import { MOST, pack, unpack } from './seam.js';
import { cleanKin } from './kin.js';
const ID = /^-?\d{1,9}(\.-?\d{1,9}){1,4}$/, num = (v, a, b, d) => (Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : d), ids = (l, n, most) => [...new Set((Array.isArray(l) ? l : []).filter((q) => typeof q === 'string' && ID.test(q) && q.split('.').length >= n))].slice(-most);
// Worlds that were cut: up to three cuts each.
function cutsOf(c) { const o = {}; if (c && typeof c === 'object' && !Array.isArray(c)) for (const k of Object.keys(c).slice(-200)) { if (!ID.test(k) || k.split('.').length < 4 || !Array.isArray(c[k])) continue; const l = c[k].map(unpack).filter(Boolean).slice(0, MOST).map(pack); if (l.length) o[k] = l; } return o; }
export const LEVELS = ['system', 'galaxy', 'universe'];
// on: the world the player stands on, or null in space. at: planet or moon in view. star: the system in view.
export function cleanCosmos(c) {
  c = c && typeof c === 'object' ? c : {}; const id = (v, n, d) => (typeof v === 'string' && ID.test(v) && v.split('.').length === n ? v : d), world = (v, d) => id(v, 4, null) || id(v, 5, d), seen = {}; if (c.seen && typeof c.seen === 'object') for (const k of Object.keys(c.seen).slice(-400)) { const s = c.seen[k]; if (world(k, null) && s && typeof s === 'object') seen[k] = { n: String(s.n || '').slice(0, 40), t: num(s.t, 0, 1e15, 0) }; }
  const star = id(c.star, 3, HOME.split('.').slice(0, 3).join('.')), cam = c.cam && typeof c.cam === 'object' ? c.cam : {};
  return { t: num(c.t, 0, 1e9, 0), level: LEVELS.includes(c.level) ? c.level : 'system', on: world(c.on, null), at: c.at === null ? null : world(c.at, HOME), star, gal: id(c.gal, 2, star.split('.').slice(0, 2).join('.')), cam: { yaw: num(cam.yaw, -1e4, 1e4, 0.6), pitch: num(cam.pitch, -1.5, 1.5, 0.35), D: num(cam.D, 0, 1e7, 0) }, seen, off: ids(c.off, 3, 500), gone: ids(c.gone, 4, 500), given: ids(c.given, 4, 500), cuts: cutsOf(c.cuts), kin: cleanKin(c.kin, (k) => !!world(k, null)) };
}
