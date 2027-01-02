// What somebody has at sea: shares in the cargo of others, and the coins that wait for them on a quay.
import { cleanShares, outcome } from '../life/cargo.js';
import { cleanMarque, tick } from './marque.js';
const num = (v, a, b, d) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
export const cleanSea = (q) => { q = q && typeof q === 'object' ? q : {}; return { shares: cleanShares(q.shares), owed: Math.round(num(q.owed, 0, 1e7, 0)), trips: Math.round(num(q.trips, 0, 1e6, 0)), black: Math.round(num(q.black, 0, 99, 0)), marque: cleanMarque(q.marque), seen: Array.isArray(q.seen) ? q.seen.filter((v) => typeof v === 'string').slice(-40) : [] }; };
export class Sailor {
  constructor(H) { this.H = H; this.t = 0; }
  get m() { return this.H.m; } get l() { return this.H.L.life; }
  update(dt) { if ((this.t -= dt) > 0) return; this.t = 1.5; if (this.m && !this.H.divine) { this.settle(); const q = tick(this.m, this.l); if (q) this.H.say(q, true); } }
  // Ships in whose cargo one has a share have come in, or will not.
  settle() {
    const S = this.m.sea, done = []; for (const q of S.shares) { const o = outcome(this.l, q); if (o) done.push([q, o]); } if (!done.length) return; S.shares = S.shares.filter((q) => !done.some((d) => d[0] === q)); for (const [q, o] of done) { if (o.gone) { this.H.say(`The ${q.name} will not come back. Your share went with it.`, true); continue; } S.owed += o.won; S.trips++; const d = o.won - q.paid; this.H.say(`The ${o.name} is in ${o.t.name}. Your share is worth ${o.won} coins, ${d >= 0 ? `${d} more` : `${-d} less`} than it cost. The coins wait at any harbour.`, true); } this.H.app.changed();
  }
}
