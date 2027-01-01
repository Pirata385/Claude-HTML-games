// What is different at the loom: thread is spun, cloth grows between the threads, garments are cut from folded cloth along
// chalk and sewn on both sides, and the spools of thread stand there to choose a colour from. Used by worktop.js.
import { ITEMS } from '../mortal/items.js';
import { linesOf } from '../craft/steps.js';
import { PATTERNS, patternOf, whole } from '../craft/patterns.js';
import { DYES, TAKES, colourOf, dyeOf, useDyes } from '../craft/dyes.js';
import { onFace } from '../craft/layout.js';
import { LOOKS, lookOf } from '../creatures/regalia.js';
import { PIECES } from '../mortal/regalia.js';
import { el } from './dom.js';
const LINEN = [232, 222, 198], k = (c, f) => c.map((v) => Math.min(255, v * f));
// The dress whose colours a piece has: its own, or that of the class it goes with.
const dressed = (I) => (LOOKS[I.piece] ? I.piece : I.cls && I.part ? Object.keys(PIECES).find((p) => PIECES[p].cls === I.cls && PIECES[p].k === 'body') : '');
export class LoomWork {
  constructor(W) { this.W = W; this.dye = -1; this.reset(); }
  get T() { return this.W.table; }
  reset() { this.sheet = this.halves = this.web = this.comb = this.weft = null; this.sewn = []; this.spools = []; this.grown = 0; }
  verb(q) { return q.out === 'cloth' ? 'Weave' : 'Sew'; }
  hello() { return 'Lay on the table what belongs together, or take a recipe from the book.'; }
  // The spools of thread, beside the tools.
  arrange() { this.reset(); const W = this.W; this.T.lean = this.T.leanTo = this.near(null); this.spools = W.L.dyes.map(([x, z], i) => { const q = this.T.spool(i, [x, 0, z], 1.4), n = W._node('toolat spool', `${DYES[i].n} thread`, () => this.pick(i), () => this.pick(i)); n.append(el('span', {}, DYES[i].n)); return { q, n, x, z }; }); this._shown(); }
  _shown() { this.spools.forEach((s, i) => { const on = i === this.dye; s.n.setAttribute('aria-pressed', on ? 'true' : 'false'); s.q.to[1] = on ? 0.03 : 0; s.q.lit = on ? 0.35 : 0; }); }
  // A colour for the next garment, and for those of its kind that one already has.
  pick(i) { const W = this.W, r = W.want, m = W.m; this.dye = this.dye === i ? -1 : i; this._shown(); W.snd('tap', 0.3); const name = this.dye < 0 ? 'No colour chosen.' : `${DYES[i].n} thread.`; if (!r) { W.say(this.dye < 0 ? name : `${name} Now choose what to sew.`); return; } if (!TAKES[r.out]) { W.say(r.out === 'cloth' ? 'Cloth is dyed when it is sewn.' : 'This keeps the colours of its order.'); return; } W.say(name); if (m.has(r.out) || W.act) this._colour(r.out); if (W.act) this._tint(r); }
  _colour(id) { const W = this.W, m = W.m; if (!TAKES[id]) return; if (this.dye < 0) delete m.dyes[id]; else m.dyes[id] = this.dye; useDyes(m.dyes); W.r.redress(); W.M.fresh(); W.app.changed(); }
  chosen(r) { if (TAKES[r.out]) { const d = dyeOf(r.out); if (d >= 0) this.dye = d; this._shown(); } }
  // Whatever way it was made, it has the colour of the thread. before: the recipe is about to be done
  made(r) { if (TAKES[r.out] && this.dye !== dyeOf(r.out)) this._colour(r.out); }
  colour(r) { const I = ITEMS[r.out]; return TAKES[r.out] ? colourOf(r.out, this.dye) : I.piece && LOOKS[dressed(I)] ? lookOf(LOOKS[dressed(I)].cloth, I.fine) : LINEN; }
  // How near one looks: 0 all of the loom, 1 the table, 2 the board.
  near(s) { return !s ? (window.innerHeight < 560 ? 0.85 : 0.45) : s.id === 'weave' ? 0 : s.id === 'spin' ? 1 : 1.5; }
  // ---- at work
  // How large a pattern is on this table: half its width and half its height for one.
  _size(r) { const b = this.W.L.board, P = PATTERNS[patternOf(r.out)], s = Math.min(b.d * 0.46, b.w * 0.42 / P.wide); return [P.wide * s, s]; }
  begin(A, r) {
    const W = this.W, T = this.T, b = W.L.board; if (W.ghost) W.ghost.show = false; W.made.show = false; if (r.out === 'cloth') { this._park(['wool', 'flax'], b.x - b.w * 0.3, b.z, 0.8); return; } this._park(Object.keys(r.need).filter((id) => id !== 'cloth'), b.x + b.w * 0.41, b.z, 0.42); const e = W.laid.get('cloth'); if (e) for (const q of e.l) { q.to = [b.x, T.top, b.z]; q.sto = 0.001; } this._fold(r);
  }
  // Parts that wait for their turn stand aside.
  _park(ids, x, z, s) { let i = 0; for (const id of ids) { const e = this.W.laid.get(id); if (!e) continue; e.l.forEach((q, j) => { q.to = [x + (j % 2) * 0.03, this.T.top, z - 0.09 + i * 0.085 + (j >> 1) * 0.03]; q.sto = q.full * s; }); i++; } }
  _fold(r) { const T = this.T, b = this.W.L.board, [w, s] = this._size(r), c = this.colour(r), x0 = b.x - w * 0.56; this.x0 = x0; if (this.sheet) this.sheet.drop(); this.sheet = T.cut([[0, -s * 1.08], [w * 1.12, -s * 1.08], [w * 1.12, s * 1.06], [0, s * 1.06]], 0, 0.007, c, { at: [x0, T.top, b.z], s: 0.4, dark: 0 }); this.sheet.sto = 1; }
  _tint(r) { if (this.sheet) { this._fold(r); this.sheet.s = 1; } else if (this.halves) { const [a, l] = this.halves; this._unfold(r); this.halves[0].at = a.at.slice(); this.halves[1].scale = l.scale.slice(); a.drop(); l.drop(); } }
  // The lines of the work, as the meter wants them: from the middle of the board.
  line(s, r) { const L = linesOf(r.out); if (!L || !L[s.id]) return null; const [w, h] = this._size(r), o = s.id === 'clip' ? this.x0 - this.W.L.board.x : 0; return L[s.id].map(([x, z]) => [o + x * w, z * h]); }
  step(A, s, r) {
    const W = this.W, T = this.T; if (s.id === 'spin') return; if (s.id === 'weave') { this.want = 0; for (const e of W.laid.values()) for (const q of e.l) q.sto = 0.001; const p = this.web = T.woven(LINEN); T.part(p, 0); this.grown = 0; const F = T.warp; this.comb = T.cut([[-F.w * 0.54, -0.014], [F.w * 0.54, -0.014], [F.w * 0.54, 0.014], [-F.w * 0.54, 0.014]], 0, 0.022, [150, 104, 64], { at: onFace(F, 0, -F.l * 0.3, 0.03), r: [F.a, 0, 0], quick: 16 }); this.weft = T.cut([[0, -0.0022], [1, -0.0022], [1, 0.0022], [0, 0.0022]], 0, 0.002, [236, 226, 200], { at: onFace(F, 0, F.l * 0.48, 0.03), r: [F.a, 0, 0], quick: 60, scale: [0.001, 1, 1] }); this.side = -1; this.far = 0; return; }
    if (s.id === 'seam') { W.snd('leaf', 0.5); if (this.sheet) this.sheet.drop(); this.sheet = null; this._unfold(r); }
  }
  // One half stays where it was cut, the other is turned over to its other side.
  _unfold(r) { const T = this.T, b = this.W.L.board, [w, s] = this._size(r), c = this.colour(r), H = PATTERNS[patternOf(r.out)].half.map(([x, z]) => [x * w, z * s]), R = [[0, H[0][1]], ...H], a = T.cut(R, 0, 0.006, c, { at: [this.x0, T.top, b.z], quick: 9 }), l = T.cut(R.map(([x, z]) => [-x, z]), 0, 0.006, k(c, 0.97), { at: [this.x0, T.top, b.z], quick: 9, scale: [0.02, 1, 1] }); a.to = [b.x, T.top, b.z]; l.to = [b.x, T.top, b.z]; this.halves = [a, l]; }
  // One motion is done: k how well, u how much of the whole.
  mark(A, r) {
    const T = this.T, s = A.step, u = A.n / s.n; if (s.id === 'weave') { this.want = u; this.beat = 1; this.side = -this.side; return; } if (s.id === 'spin') { for (const id of ['wool', 'flax']) { const e = this.W.laid.get(id); if (e) for (const q of e.l) q.sto = q.full * 0.8 * (1 - u * 0.9); } return; }
    if (s.id !== 'clip' && A.line) { const b = this.W.L.board, l = A.line.slice(0, Math.min(A.line.length, A.meter.at)); if (this.last) this.last.drop(); if (l.length > 1) this.last = T.sewn(l, 0.0075, this.dye === 0 || !TAKES[r.out] ? [240, 214, 140] : k(this.colour(r), 0.45), { at: [b.x, T.top, b.z] }); if (A.n >= s.n) { this.sewn.push(this.last); this.last = null; } } const M = this.W.made; if (!TAKES[r.out] && s.id !== 'clip' && ITEMS[r.out].piece) { M.show = true; M.to[1] = T.top + 0.008; T.part(M, Math.max(0.02, (A.done - A.steps[0].n) / (A.all - A.steps[0].n))); }
  }
  finish() { const W = this.W, T = this.T, b = W.L.board; const go = (q) => { q.gone = W.t + 0.34; (W.going = W.going || []).push(q); }; if (this.web) { /* cut off and rolled up */ T.part(this.web, 1); W.snd('snip', 0.6); this.web.to = [b.x, T.top + 0.03, b.z]; this.web.rto = [0, 0, 0]; this.web.sto = 0.12; this.web.quick = 11; go(this.web); for (const q of [this.comb, this.weft]) q.drop(); } if (this.sheet) this.sheet.drop(); for (const q of [...(this.halves || []), ...this.sewn, ...(this.last ? [this.last] : [])]) q.drop(); this.web = this.comb = this.weft = this.sheet = this.halves = this.last = null; this.sewn = []; }
  // ---- every frame
  tick(dt) { if (this.halves) { const l = this.halves[1]; l.scale[0] += (1 - l.scale[0]) * (1 - Math.exp(-dt * 6)); } if (this.web && this.want !== undefined && this.W.act) { this.grown += (this.want - this.grown) * (1 - Math.exp(-dt * 7)); this.T.part(this.web, this.grown); } this.beat = Math.max(0, (this.beat || 0) - dt * 2.6); }
  // How far down the threads the cloth has come: where the next line is laid. From the middle of the threads, towards the worker.
  get fell() { const F = this.T.warp; return F.l * (0.5 - this.grown) - 0.012; }
  // Leads tools and hands where the table itself does not know how. at: where the pointer is on the face. Returns true if it did.
  work(A, on, at) {
    const T = this.T, W = this.W, b = W.L.board, s = A.step, g = W.tool, q = g && g.l[0]; if (s.id === 'spin') { const a = A.meter.sum + (on ? 0 : W.t * 0.6), x = b.x + 0.05, z = b.z + 0.02; if (q) { q.to = [x, T.top + 0.004, z]; q.rto = [-1.5708, a * 1.5, 0]; q.r[1] = a * 1.5; q.quick = 26; q.under = T.top; T.right([x + 0.02 + Math.cos(a) * 0.012, T.top + 0.2, z + 0.055 + Math.sin(a) * 0.012], 0.66, [-0.55, 0.35, 0]); } else T.right([0.3, 0.07, 0.4], 0.35); T.left([b.x - b.w * 0.24, T.top + 0.07, b.z + 0.08], 0.55, [-0.5, -0.35, 0]); return true; }
    if (s.id !== 'weave') return false; const F = T.warp, v = this.fell, lim = F.w * 0.5, x = Math.max(-lim, Math.min(lim, at ? at[0] : this.side * lim * 0.9)), beat = this.beat || 0; if (q) { q.to = onFace(F, x, v - 0.022, 0.034); q.rto = [F.a, 0, 0]; q.quick = 26; q.under = -9; const p = onFace(F, x + 0.02, v + 0.035, 0.06); T.right(p, 0.72, [-0.1, 0.35, 0]); } else T.right([0.32, 0.07, 0.36], 0.35);
    { const p = onFace(F, -F.w * 0.5, beat > 0 ? v : -F.l * 0.1, 0.05); T.left([p[0] + 0.03, p[1], p[2] + 0.05], 0.6, [-0.15, -0.3, 0]); } if (this.comb) this.comb.to = onFace(F, 0, beat > 0.35 ? v - 0.012 : Math.min(-F.l * 0.3, v - 0.2), 0.03); /* the comb comes down and drives the line home */ if (this.weft) { const from = this.side * lim, d = x - from; this.weft.at = this.weft.to = onFace(F, Math.min(from, x), v - 0.006, 0.03); this.weft.scale[0] = Math.max(0.001, Math.abs(d)); this.weft.show = on; } return true;
  }
  dom(put) { for (const s of this.spools) put(s.n, s.x, 0.035, s.z, 0.15, 0.12); }
}
