// The worker that bakes sound. It has a thread of its own, because the others are busy with land for seconds at a time.
// in:  { t: 'sfx', key, name, k, v } | { t: 'call', key, voice, v } | { t: 'loop', key, name } | { t: 'piece', id, mood, seed, n, kind }
//      | { t: 'more', id } | { t: 'stop', id }
// out: { t: 'buf', key, d } | { t: 'bar', id, i, L, R, last, rest }
import { bakeSfx, bakeCall } from '../audio/recipes.js';
import { bakeLoop } from '../audio/loops.js';
import { Band } from '../audio/band.js';
import { compose } from '../audio/score.js';
const bands = new Map();
export function serve(m, post) {
  const bar = (id) => { const b = bands.get(id); if (!b) return; const c = b.band.next(); post({ t: 'bar', id, i: b.i++, L: c.L, R: c.R, last: c.last, rest: b.rest }, [c.L.buffer, c.R.buffer]); if (c.last) bands.delete(id); };
  if (m.t === 'sfx' || m.t === 'call' || m.t === 'loop') { const d = m.t === 'sfx' ? bakeSfx(m.name, m.k, m.v) : m.t === 'call' ? bakeCall(m.voice, m.v) : bakeLoop(m.name); post({ t: 'buf', key: m.key, d }, [d.buffer]); } else if (m.t === 'piece') { const p = compose(m.mood, m.seed, m.n, m.kind); bands.set(m.id, { band: new Band(p), i: 0, rest: p.rest }); bar(m.id); } else if (m.t === 'more') bar(m.id); else if (m.t === 'stop') bands.delete(m.id);
}
if (typeof self !== 'undefined' && typeof window === 'undefined' && typeof self.postMessage === 'function') self.onmessage = (e) => serve(e.data, (m, list) => self.postMessage(m, list));
