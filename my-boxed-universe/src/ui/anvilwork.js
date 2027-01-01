// Forging with one's own hands, used by worktop.js: a bar is held in the embers until it glows, struck on the anvil until it is
// what it shall be, bent round the horn or cooled in the barrel, and then it gets its handle, its leather, its stone.
import { ITEMS } from '../mortal/items.js';
import { METALS } from '../mortal/metals.js';
import { metalIn } from '../craft/steps.js';
import { outOf } from '../craft/layout.js';
import { THINGS } from '../render/things.js';
import { goodsOf } from '../render/goods.js';
import { glyph } from './glyphs.js';
import { el } from './dom.js';
import { SORTS, sortOf, together } from '../craft/wares.js';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (u) => u * u * (3 - 2 * u), RAW = [168, 164, 160];
// Where it glows most and wants the next blow: along the piece, from its middle.
const SPOTS = [[0.02, 0], [-0.085, 0.012], [0.095, -0.01], [-0.03, -0.014], [0.055, 0.014], [-0.1, -0.006], [0.01, 0.01]];
export class AnvilWork {
  constructor(W) { this.W = W; this.reset(); this.most = 26; }
  get T() { return this.W.table; } get L() { return this.W.L; }
  reset() { this.bar = this.hot = this.soft = this.dot = this.row = null; this.red = 0; this.dip = 0; this.wait = 0; this.u = 0; this.jolt = 0; this.at = null; }
  verb() { return 'Forge'; }
  hello() { return 'Lay a bar on the anvil, or take a recipe from the book.'; }
  chosen() {} made() {}
  // ---- the book: all of it, or only what is made of one metal
  get metal() { const M = this.W.M; return METALS[M.stuff] ? M.stuff : ''; }
  sift(q) { return !this.metal || !!q.need[this.metal]; }
  tags() { const M = this.W.M, m = M.m, of = this.metal, set = (k) => { M.stuff = k; this.W.draw(); }, old = this.row0, row = this.row0 = el('div', { class: 'metals', role: 'radiogroup', 'aria-label': 'Metal' }, el('button', { role: 'radio', 'aria-checked': of ? 'false' : 'true', onclick: () => set('') }, 'All'), ...Object.entries(METALS).map(([k, q]) => el('button', { role: 'radio', 'aria-checked': of === k ? 'true' : 'false', 'aria-label': q.n, title: q.n, class: m.has(k) ? '' : 'none', html: glyph(k), onclick: () => set(of === k ? '' : k) }))); /* the row stays where it was moved to, but what is chosen is seen */ const x = old ? old.scrollLeft : 0; setTimeout(() => { row.scrollLeft = x; const b = row.querySelector('[aria-checked=true]'); if (b && (b.offsetLeft < row.scrollLeft || b.offsetLeft + b.offsetWidth > row.scrollLeft + row.clientWidth)) row.scrollLeft = b.offsetLeft - row.clientWidth / 2; }, 0); return [row]; }
  // The page of the book: at the side what kind of thing it shall be, all of them as small pictures, and below the one that was
  // chosen, with everything it takes. all: what can be shown, best first, acts(q): the buttons for one of them
  shelf(all, can, acts) {
    const W = this.W, M = W.M, sorts = SORTS.filter(([k]) => all.some((q) => sortOf(q.out) === k)); if (!sorts.some(([k]) => k === M.sort)) M.sort = ''; const list = M.sort === 'class' ? together(all.filter((q) => sortOf(q.out) === 'class')) : all.filter((q) => !M.sort || sortOf(q.out) === M.sort), y = this.grid ? this.grid.scrollTop : 0, pick = W.want && list.includes(W.want) ? W.want : list.find((q) => q === this.look) || list[0] || null; this.look = pick;
    const side = el('div', { class: 'sorts', role: 'radiogroup', 'aria-label': 'Kind of thing' }, ...[['', 'All'], ...sorts].map(([k, n, id]) => el('button', { role: 'radio', 'aria-checked': k === (M.sort || '') ? 'true' : 'false', onclick: () => { M.sort = k; this.grid = null; W.draw(); }, html: `${id ? glyph(id) : ''}<span>${n}</span>` })));
    const grid = el('div', { class: 'wrights' }, ...list.map((q) => el('button', { class: `wrought${can(q) ? '' : ' cannot'}`, 'aria-pressed': q === pick ? 'true' : 'false', 'data-out': q.out, onclick: () => { this.look = q; if (W.want && W.want !== q) W.want = null; W.draw(); }, html: `${glyph(q.out)}<b>${ITEMS[q.out].n}</b>` }))); if (!list.length) grid.append(el('p', { class: 'none' }, 'Nothing can be made here with what you carry.'));
    this.grid = grid; setTimeout(() => { if (this.grid === grid) grid.scrollTop = y; }, 0); return [el('div', { class: 'smithy' }, side, grid), pick ? el('div', { class: 'pickup' }, M.recipe(pick, can(pick), acts(pick))) : ''];
  }
  // Whoever lays a bar on the anvil wants to know what comes of it: the book opens there.
  thinks() { const W = this.W, k = [...W.laid.keys()].find((id) => METALS[id]) || ''; if (k === this.was || W.want) return; const now = k || (W.M.stuff === this.was ? '' : W.M.stuff); this.was = k; if (W.M.stuff !== now) { W.M.stuff = now; W.draw(); } }
  // ---- what stands there
  arrange() {
    this.reset(); this.was = ''; const T = this.T, L = this.L, G = L.gear, still = (id, at, o = {}) => T.tool(id, { at, dark: 0, ...o }), [cx, cy, cz] = G.coals, [wx, wy, wz] = G.water; T.lean = T.leanTo = this.near(null); if (this.W.f.bring || L.out) T._still(THINGS.ANVIL(), [-L.side, -L.up, 0]).own = true;
    still('brazier', G.coals); this.embers = still('embers', [cx, cy - 0.012, cz], { scale: [0.46, 1.1, 0.27] }); still('barrel', G.water); T.coals = { o: [cx, cy + 0.04, cz], a: 0, w: 0.46, d: 0.3 }; T.horn = { o: G.horn.slice(), a: 0, w: 0.34, d: 0.3 }; T.bath = { o: [(L.board.x + wx) / 2, L.board.y + 0.02, (L.board.z + wz) / 2], a: 0, w: 0.9, d: 0.86 }; T.glow = [cx * 0.4, 0.75, -0.1, 4];
    const lie = (id, at, r) => { const g = this.W.tools.get(id), q = g && g.l[0]; if (!q) return; q.home = at.slice(); q.rest = r.slice(); q.at = at.slice(); q.to = at.slice(); q.r = r.slice(); q.rto = r.slice(); }; lie('tongs', [-0.95, 0, -0.32], [0, 1.45, 0]); lie('sledge', [-0.62, 0, -0.33], [0, 0.55, 0]); void wy;
  }
  // How near one looks: 0 with the fire and the barrel behind, 1 the tables, 2 the anvil.
  near(s) { return !s ? (window.innerHeight < 560 ? 0.6 : 0.3) : s.id === 'heat' || s.id === 'quench' ? 0 : s.id === 'bend' ? 1.35 : 1.8; }
  // How large it lies on the anvil: long things take all of it.
  size(r) { return goodsOf(r.out).way === 'held' ? 0.42 : /^(ring|brooch|earrings|necklace)/.test(r.out) ? 0.17 : 0.25; }
  line(s) { if (s.id !== 'quench') return null; const F = this.T.bath, b = this.L.board, [x, , z] = this.L.gear.water; return [[b.x - F.o[0], b.z - F.o[2]], [(x - b.x) * 0.1, (z - b.z) * 0.1], [x - F.o[0], z - F.o[2]]]; }
  // ---- at work
  begin(A, r) {
    const W = this.W, T = this.T, b = this.L.board, G = this.L.gear, k = this.of = metalIn(r), c = METALS[k] ? METALS[k].c : RAW; this.r = r; T.grip = { o: [b.x - (ITEMS[r.out].bow ? 0 : this.size(r) * 0.36), T.top, b.z], a: 0, w: 0.34, d: 0.26 }; if (W.ghost) W.ghost.show = false; W.made.show = false; const cold = A.steps[0].id === 'fill'; let i = 0;
    for (const [id, e] of W.laid) { if (METALS[id] && !cold) e.l.forEach((q, j) => { q.to = [G.coals[0] + (j - (e.l.length - 1) / 2) * 0.05, G.coals[1] + 0.03, G.coals[2]]; q.sto = 0.001; q.quick = 7; }); else { e.l.forEach((q, j) => { q.to = [b.x + (cold ? -0.235 : 0.235), T.top, b.z - 0.07 + i * 0.07 + j * 0.012]; q.sto = q.full * 0.5; }); i++; } }
    [this.hot, this.soft] = T.halves(r.out, c, { most: this.size(r), at: [b.x, T.top + 0.003, b.z] }); for (const p of [this.hot, this.soft]) if (p) { p.show = false; p.under = T.top; } if (cold) { this.row = T.tool('cases', { at: [b.x + 0.03, T.top, b.z], dark: 0.3, w: 0.42, d: 0.06, s: 0.2 }); this.row.sto = 1; return; } this.bar = T.ingot(c, [b.x, T.top + 0.02, b.z]); this.bar.scale = [1.5, 1.35, 0.72]; this.bar.to = [G.coals[0] + 0.03, G.coals[1] + 0.035, G.coals[2]]; this.bar.quick = 8; this.bar.dark = 0.3;
  }
  step(A, s) {
    if (s.tool === 'tongs' && !(this.W.tool && this.W.tool.id === 'tongs')) { this.W._rest(); this.W.tool = this.W.tools.get('tongs'); } /* they are in the hand already */
    const T = this.T, b = this.L.board, n = [b.x, T.top + 0.002, b.z]; this.at = null; if (s.id === 'beat') { this.red = Math.max(this.red, 0.9); this.i = 0; if (this.bar) this.bar.to = n.slice(); this.dot = T.mash([255, 236, 170], [b.x, T.top + 0.03, b.z], 0.014); this.dot.mood[2] = 1; this._spot(A); }
    if (s.id !== 'beat' && this.dot) { this.dot.drop(); this.dot = null; } if (s.id === 'bend') this.red = Math.max(this.red, 0.75); if (A.i > 1 && s.id !== 'bend' && s.id !== 'quench' && !A.steps.some((q) => q.id === 'quench')) this.cool = true; /* what never sees the water cools by itself */
  }
  _spot(A) { const [x, z] = SPOTS[this.i % SPOTS.length], l = 0.55 + 0.45 * this.u, b = this.L.board; this.at = [x * l, z]; A.at = this.at; this.dot.at = this.dot.to = [b.x + x * l, this.T.top + 0.024, b.z + z]; this.dot.s = 0.3; this.dot.sto = 1; }
  // How well a blow is aimed: a hammer that falls beside the bright place moves less. x, z: where, from the middle of the work
  aim(x, z) { return this.at ? clamp(1.15 - Math.hypot(x - this.at[0], (z - this.at[1]) * 0.7) * 4, 0.55, 1) : 1; }
  mark(A) {
    const s = A.step, T = this.T, u = A.n / s.n, b = this.L.board, fx = this.W.app.living.fx, spark = (k, x, y, z, n, o) => { const p = outOf(this.W.f, x, y, z); fx.emit(k, p[0], p[1], p[2], n, o); };
    if (s.id === 'heat') { this.red = 1; spark('ember', this.L.gear.coals[0], 0.03, this.L.gear.coals[2], 7, { spread: 0.1, up: 1.1, scale: 0.24 }); return; }
    if (s.id === 'beat') { this.u = u; this.red *= 0.955; this.jolt = 1; spark('spark', b.x + (this.at ? this.at[0] : 0), T.top + 0.03, b.z, 12, { spread: 0.03, speed: 1.9, up: 1.3, scale: 0.24, life: 0.5 }); this.i++; if (A.n < s.n) this._spot(A); return; }
    if (s.id === 'quench') { if (A.n >= s.n) { this.dip = 0.95; this.wait = this.W.t + 0.95; const [x, y, z] = this.L.gear.water; this.W.snd('sizzle', 0.7); spark('smoke', x, y + 0.05, z, 16, { spread: 0.11, up: 1.2, scale: 0.34, life: 1.1 }); spark('splash', x, y, z, 9, { spread: 0.08, speed: 1, up: 1.6, scale: 0.35 }); } return; }
    if (s.id === 'fill') { spark('dust', b.x - 0.145 + 0.07 * (A.n - 1) + 0.03, T.top + 0.06, b.z, 3, { spread: 0.012, up: 0.05, scale: 0.06, life: 0.3 }); return; } if (s.id === 'press') { this.jolt = 0.5; if (this.row) this.row.fade = clamp(u, 0.001, 1); for (const p of [this.hot, this.soft]) if (p) { p.show = true; p.fade = -clamp(u, 0.001, 1); } return; }
    if (s.way === 'strike') { this.jolt = 0.55; if (s.id === 'rivet') spark('spark', b.x + 0.05 * (A.n % 3 - 1), T.top + 0.04, b.z, 4, { spread: 0.03, speed: 1.2, up: 0.9, scale: 0.18, life: 0.35 }); } if (s.id !== 'bend' && this.soft) { this.soft.show = true; T.part(this.soft, Math.max(0.08, u)); }
  }
  finish() { for (const p of [this.bar, this.hot, this.soft, this.dot, this.row]) if (p) p.drop(); this.reset(); if (this.T.frame) this.T.shake = 0; this.cool = false; }
  // ---- every frame
  tick(dt) {
    const W = this.W, T = this.T, A = W.act, s = A && A.step, b = this.L.board, G = this.L.gear, fx = W.app.living.fx; if (s && s.way === 'hold') { if (A.on) { const k = A.meter.pass(dt); this.red = clamp(A.meter.warm, 0, 1.3); if (k !== null) { A.on = false; W.say('White-hot! It will do.'); W._mark(k); return; } } else { A.meter.pass(dt); this.red = clamp(A.meter.warm, 0, 1.3); } } else if (this.dip > 0) { this.dip -= dt; if (this.dip < 0.7) this.red *= Math.exp(-dt * 9); } else if (s) this.red = Math.max(s.id === 'beat' ? 0.62 : s.id === 'bend' ? 0.5 : 0, this.red - dt * (this.cool ? 0.6 : 0.03));
    if (this.embers) { this.embers.lit = 0.1 + 0.07 * Math.sin(W.t * 3.1) + (s && s.way === 'hold' && A.on ? 0.3 : 0); if (Math.random() < dt * (s && s.way === 'hold' && A.on ? 22 : 3)) { const p = outOf(W.f, G.coals[0] + (Math.random() - 0.5) * 0.36, 0, G.coals[2] + (Math.random() - 0.5) * 0.2); fx.emit('ember', p[0], p[1], p[2], 1, { spread: 0.04, up: 0.9, scale: 0.2 }); } }
    this.jolt = Math.max(0, this.jolt - dt * 7); T.shake = this.jolt * 0.006; if (!A) return; const glow = this.red <= 0 ? 0 : 0.2 + 0.42 * Math.min(1, this.red) + (this.red > 1 ? 0.3 * (this.red - 1) / 0.3 : 0), e = 1 - Math.exp(-dt * 10), bend = A.steps.find((q) => q.id === 'bend'), at = s && s.id === 'bend' ? A.n / s.n : A.steps.indexOf(bend) < A.i ? 1 : 0;
    // the bar grows longer and flatter, and out of it comes what it shall be. What is bent stays a rod until it goes round the horn.
    this.v = (this.v || 0) + ((bend ? at : ease(clamp((this.u - 0.15) / 0.85))) - (this.v || 0)) * e; if (A.i <= 0) this.v = 0; const B = this.bar, H = this.hot; if (B) { B.mood[2] = glow; const l = this.u, w = [1.5 + (bend ? 1.9 : 1.5) * l, 1.35 - 0.75 * l, 0.72 - (bend ? 0.42 : 0.1) * l]; for (let i = 0; i < 3; i++) B.scale[i] += (w[i] - B.scale[i]) * e; B.fade = this.v > 0.004 ? Math.min(0.999, this.v) : 0; B.show = this.v < 0.98; } if (H && !this.row) { H.mood[2] = glow; H.show = this.v > 0.02; H.fade = this.v < 0.98 ? -Math.max(0.001, this.v) : 0; }
    // where it is: in the embers, on the anvil, over the horn, in the water
    const x = b.x, y = T.top + 0.003, z = b.z, put = (p, q, r, quick = 13) => { if (!p) return; p.to = q; p.rto = r; p.quick = quick; }; if (this.row || !s && !this.dip) return; if (this.dip > 0) { const q = this.dip > 0.3 ? [G.water[0], G.water[1] - 0.1, G.water[2]] : [x, y + 0.05, z], r = this.dip > 0.3 ? [0, 0.5, 0.9] : [0, 0, 0]; for (const p of [B, H, this.soft]) put(p, q.slice(), r.slice(), 12); return; }
    if (s.id === 'heat') return; if (s.id === 'quench') return; const q = s.id === 'bend' ? [this.L.gear.horn[0] - 0.02, this.L.gear.horn[1] + 0.045, z] : [x, y, z]; for (const p of [B, H, this.soft]) put(p, q.slice(), s.id === 'bend' ? [0, (A.meter.sum || 0) * 0.5, 0.1] : [0, 0, 0], 14);
  }
  // Leads what is in the hands. at: where the pointer is on the face, or null
  work(A, on, at) {
    const W = this.W, T = this.T, b = this.L.board, s = A.step, g = W.tools.get('tongs'), tongs = g && g.l[0], y = T.top, grab = (p, yaw, pitch) => { if (!tongs) return; const r = [pitch, yaw, 0], c = Math.cos(pitch), f = [Math.sin(yaw) * c, -Math.sin(pitch), Math.cos(yaw) * c]; tongs.to = p; tongs.rto = r; tongs.quick = 24; tongs.under = -9; T.left([p[0] + f[0] * 0.2, p[1] + f[1] * 0.2 + 0.025, p[2] + f[2] * 0.2 + 0.02], 0.86, [-0.35, yaw * 0.55, 0.2]); }, away = () => { if (!tongs) return; tongs.to = tongs.home.slice(); tongs.rto = tongs.rest.slice(); tongs.quick = 10; tongs.under = 0; }, B = this.bar;
    if (s.id === 'heat') { const d = on ? 0 : 0.012 * Math.sin(W.t * 2.4); if (B) { B.to = [this.L.gear.coals[0] + 0.03, this.L.gear.coals[1] + (on ? 0.028 : 0.075) + d, this.L.gear.coals[2]]; B.quick = 12; } if (B) grab([B.at[0] - 0.07, B.at[1] + 0.008, B.at[2] + 0.01], -0.55, -0.42); T.right([0.36, 0.06, 0.34], 0.35); return true; }
    if (s.id === 'quench') { const L = A.line, F = T.bath, p = on && at ? [clamp(at[0], -0.3, 0.3), clamp(at[1], -0.32, 0.32)] : L[Math.max(0, Math.min(A.meter.at, L.length) - 1)], q = [F.o[0] + p[0], y + 0.06, F.o[2] + p[1]]; for (const P of [B, this.hot, this.soft]) if (P) { P.to = q.slice(); P.rto = [0, 0.3, 0.12]; P.quick = 24; } const H = this.hot || B; grab([H.at[0] - 0.09, H.at[1] + 0.02, H.at[2] + 0.015], -0.7, -0.35); T.right([0.36, 0.06, 0.34], 0.35); return true; }
    if (s.id === 'fill') { away(); const n = Math.min(A.meter.at, 5), x = on && at ? clamp(at[0], -0.24, 0.24) : A.line[n][0], z = on && at ? clamp(at[1], -0.08, 0.1) : 0; T.right([b.x + x + 0.02, y + 0.15, b.z + z + 0.05], 0.7, [-0.75, 0.2, 0.5 * (on ? 1 : 0)]); T.left([b.x - 0.3, y + 0.04, b.z + 0.13], 0.4, [-0.4, -0.5, 0]); return true; }
    if (s.id === 'bend') { away(); const a = on && at ? Math.atan2(at[1], at[0]) : A.meter.sum, [hx, hy, hz] = this.L.gear.horn; T.right([hx + 0.06 + Math.cos(a) * 0.045, hy + 0.11, hz + 0.06 + Math.sin(a) * 0.04], 0.75, [-0.6, 0.3, 0]); T.left([hx - 0.09 - Math.cos(a) * 0.045, hy + 0.11, hz + 0.06 - Math.sin(a) * 0.04], 0.75, [-0.6, -0.3, 0]); return true; }
    if (s.id === 'grip') { /* the left hand holds the end, the right one winds */ away(); const a = on && at ? Math.atan2(at[1], at[0]) : A.meter.sum, x = T.grip.o[0]; T.left([x - 0.085, y + 0.05, b.z + 0.07], 0.8, [-0.45, -0.5, 0.2]); T.right([x + 0.055 + Math.cos(a) * 0.012, y + 0.075 + 0.028 * Math.sin(a), b.z + 0.075 + Math.cos(a) * 0.022], 0.74, [-0.5, 0.35, -0.3 + 0.5 * Math.sin(a)]); return true; }
    if (s.way !== 'strike') { away(); return false; }
    const t = W.tool, q = t && t.l[0], spot = this.at || [0, 0]; if (s.id === 'beat') { const l = 0.066 * (1.5 + 1.5 * this.u); grab([b.x - Math.max(l * 0.5, 0.05) - 0.03, y + 0.016, b.z + 0.012], -0.95, -0.2); } else { away(); T.left([b.x - 0.2, y + 0.035, b.z + 0.08], 0.3, [-0.3, -0.75, 0]); } if (!q) { T.right([0.36, 0.1, 0.34], 0.35); return true; }
    const up = 1 - (W.blow || 0), px = at ? clamp(at[0], -0.24, 0.24) : spot[0], X = b.x + spot[0] + (px - spot[0]) * 0.7, Z = b.z + spot[1] + (at ? clamp(at[1], -0.1, 0.1) * 0.3 : 0), soft = s.id === 'set' || s.id === 'press' ? 0.5 : 1, p = [X, y + 0.024 + 0.115 * up * soft, Z + 0.02 * up], r = [-0.06 - 0.4 * up * soft, 1.12, 0], c = Math.cos(r[0]), f = [Math.sin(r[1]) * c, -Math.sin(r[0]), Math.cos(r[1]) * c]; q.to = p; q.rto = r; q.quick = 36; q.under = y; T.right([p[0] + f[0] * 0.2 + 0.012, p[1] + f[1] * 0.2 + 0.034, p[2] + f[2] * 0.2 + 0.028], 0.94, [-0.35 + r[0] * 0.3, 1.0, -0.35]); return true;
  }
  dom() {}
}
