// No beast is born afraid of the player. Whoever strikes one teaches its kind, in that part of the land, to run. The lesson
// fades over two days, and every blow begins it anew. The list belongs to the person played (m.wary) and is kept with them.
import { clamp } from '../core/noise.js';
import { DAY } from './calendar.js';
export const REGION = 170, LASTS = 2, MOST = 24; // metres, days, lessons that are kept
const fin = Number.isFinite;
export class Wary {
  // list: [{ s: species, x, z, t: year of the last blow }], changed in place
  constructor(list, life) { this.l = list; this.life = life; }
  _far(q, x, z) { const w = this.life.w; return w && w.wrap ? Math.hypot(w.way(x, q.x), w.way(z, q.z)) : Math.hypot(q.x - x, q.z - z); }
  // How much a beast of this kind, standing here, fears the player: from 0, not at all, to 1.
  of(s, x, z) { let m = 0; for (const q of this.l) if (q.s === s && this._far(q, x, z) < REGION) m = Math.max(m, clamp(1 - (this.life.year - q.t) / (LASTS * DAY), 0, 1)); return m; }
  // One of them was struck.
  hurt(s, x, z) {
    const y = this.life.year, l = this.l; for (let i = l.length - 1; i >= 0; i--) if (y - l[i].t > LASTS * DAY || l[i].t > y + 1e-6) l.splice(i, 1);
    const q = l.filter((e) => e.s === s).sort((a, b) => this._far(a, x, z) - this._far(b, x, z))[0]; if (q && this._far(q, x, z) < REGION * 0.6) { q.x = Math.round(x); q.z = Math.round(z); q.t = y; return; }
    l.push({ s, x: Math.round(x), z: Math.round(z), t: y }); if (l.length > MOST) l.splice(0, l.length - MOST);
  }
}
export const cleanWary = (l) => (Array.isArray(l) ? l : []).filter((q) => q && typeof q.s === 'string' && fin(q.x) && fin(q.z) && fin(q.t)).slice(-MOST).map((q) => ({ s: q.s.slice(0, 40), x: q.x, z: q.z, t: q.t }));
