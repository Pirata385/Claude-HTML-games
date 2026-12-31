// The people of a city inside the mountain (world/undercity.js). They are the same persons as in the town above, seen here
// while the player is below. They go along the net of the city, from node to node in the middle of the tunnels, so no way
// has to be searched and nobody gets stuck; those with wings take a short cut through the air of the great cavern.
import { hash2 } from '../core/rng.js';
import { looksAged } from './ages.js';
const face = (dx, dz) => Math.atan2(-dx, dz), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// Ways between any two nodes, worked out once.
function ways(N) {
  if (N.next) return N; const n = N.nodes.length, D = Array.from({ length: n }, () => new Float32Array(n).fill(1e9)), X = Array.from({ length: n }, () => new Int16Array(n).fill(-1)); for (let i = 0; i < n; i++) { D[i][i] = 0; X[i][i] = i; } for (const [i, j] of N.links) { const d = far(N.nodes[i], N.nodes[j]); D[i][j] = D[j][i] = d; X[i][j] = j; X[j][i] = i; } for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (D[i][k] + D[k][j] < D[i][j]) { D[i][j] = D[i][k] + D[k][j]; X[i][j] = X[i][k]; } Object.defineProperty(N, 'next', { value: X, enumerable: false }); Object.defineProperty(N, 'dist', { value: D, enumerable: false }); return N;
}
export const cityAt = (deep, x, z, r = 24) => (deep ? deep.all.find((b) => b.net && x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) || null : null);
const spotsOf = (b, k) => { const N = b.net; if (!N.by) { const m = new Map(); for (const s of N.spots) { if (!m.has(s.k)) m.set(s.k, []); m.get(s.k).push(s); } Object.defineProperty(N, 'by', { value: m, enumerable: false }); } return N.by.get(k) || []; };
const houseOf = (a, b) => { const l = spotsOf(b, 'home'), n = 1 + Math.max(...l.map((s) => s.h)), h = (a.i || 0) % n; return l.filter((s) => s.h === h); };
// Somebody appears where they would be at this hour.
export function dwell(c, a, b) { a.city = b; ways(b.net); a.cave = true; a.lift = 0; a.pathTo = null; a.home = null; const s = choose(c, a); a.spot = s; a.at = s.n; Object.assign(a, { x: s.x, y: s.y, z: s.z, yaw: s.yaw, tx: s.x, tz: s.z, act: s.act, there: true, wait: 2 + c.rnd() * 14, turnTo: s.yaw }); a.hx = 1e9; }
// What to do next. Nobody takes a place that somebody else has or is on the way to.
function choose(c, a) {
  const b = a.city, r = c.rnd, h = c.hour, night = h + (hash2(a.i || 0, 3, 9) - 0.5) > 21.5 || h < 5.2, taken = new Set(c.list.filter((o) => o !== a && o.city === b && o.spot).map((o) => o.spot)), pick = (...kinds) => { for (const k of kinds) { const l = (k === 'own' ? houseOf(a, b) : spotsOf(b, k)).filter((s) => !taken.has(s) && s !== a.spot && !s.rule && (night || !s.bed)); if (l.length) return l[Math.floor(r() * l.length)]; } return null; }; const any = () => pick('chat', 'market', 'rest', 'own', 'home', 'court', 'shrine', 'watch') || a.spot || b.net.spots[Math.floor(r() * b.net.spots.length)];
  if (a.job === 'ruler') { const t = spotsOf(b, 'throne')[0]; if (!night && !taken.has(t) && (a.spot !== t || r() < 0.6)) return t; return night ? pick('own') || any() : pick('court', 'shrine') || any(); } if (a.job === 'guard') return pick('watch', 'watch', 'chat') || any(); if (night) return pick('own', 'home') || any(); if (a.kid) return pick(r() < 0.8 ? 'nursery' : 'chat', 'nursery', 'own') || any(); if (a.job === 'smith' || a.job === 'builder') return (r() < 0.75 && pick('forge')) || any(); if (a.job === 'priest' || a.job === 'chosen') return (r() < 0.6 && pick('shrine')) || any(); if (a.job === 'noble') return (r() < 0.6 && pick('court')) || any(); if (a.job === 'trader') return (r() < 0.75 && pick('market')) || any(); if (a.job === 'elder') return pick(r() < 0.6 ? 'rest' : 'nurse', 'rest', 'own') || any();
  const q = r(); return pick(q < 0.34 ? 'market' : q < 0.6 ? 'chat' : q < 0.72 ? 'shrine' : q < 0.86 ? 'rest' : 'own') || any();
}
// On the way to a spot: the nodes in between, then the spot itself.
export function set(c, a, s) {
  const N = ways(a.city.net), path = []; let i = a.at; for (let k = 0; k < 40 && i !== s.n; k++) { path.push(N.nodes[i]); i = N.next[i][s.n]; if (i < 0) break; } path.push(N.nodes[s.n], s); a.pathTo = path; a.leg = 0; a.spot = s; a.goal = s.n; a.there = false; a.act = ''; a.late = 0; a.side = (c.rnd() - 0.5) * 0.9; a.wings = false; c.trips.gone++;
  // Over the heads of the others, when both ends lie in the great cavern.
  const ring = path.filter((n) => n.k === 'ring').length; if (a.az && a.az.wings && !a.kid && ring >= 3 && c.rnd() < 0.55) a.wings = true;
}
export const plan = (c, a) => set(c, a, choose(c, a));
// Told to stand still for a while: spoken to, or struck with wonder.
export function halt(a, act, stay, yaw) { a.paused = { act, t: stay, yaw }; a.act = act; a.a = 0; }
export function live(c, a, dt) {
  a.a += dt; a.cave = true; a.hide = false; const p = a.paused; if (a.fear > 0) { a.fear -= dt; if (!a.fled) { a.fled = true; a.paused = null; const h = houseOf(a, a.city)[0]; if (h) set(c, a, h); } if (a.fear <= 0) a.fled = false; } else if (p) { p.t -= dt; a.turnTo = p.yaw; stand(a, dt); if (p.t <= 0) { a.paused = null; if (a.there) a.act = a.spot ? a.spot.act : ''; else a.act = ''; } return; }
  if (a.there) { a.wait -= dt; stand(a, dt); if (a.wait <= 0) plan(c, a); return; } if (!a.pathTo) { plan(c, a); return; }
  const P = a.pathTo, t = P[a.leg], last = a.leg === P.length - 1, was = a.leg ? P[a.leg - 1] : null; let x = t.x, z = t.z, y = t.y; if (!last && was) { const l = far(was, t) || 1; x += (t.z - was.z) / l * a.side * 0.6; z -= (t.x - was.x) / l * a.side * 0.6; } const dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz), v = a.fear > 0 ? 4.4 : a.wings && a.lift > 0.8 ? 6.5 : a.kid ? 2.1 : looksAged(a) > 60 ? 1 : 1.45;
  if (d < (last ? 0.08 : 0.4)) { a.at = last ? a.at : P[a.leg] && a.city.net.nodes.indexOf(P[a.leg]); if (last) { a.at = a.spot.n; a.there = true; a.act = a.spot.act; a.a = 0; a.wait = (a.spot.act === 'sleep' ? 40 : a.spot.rule ? 50 : 6) + c.rnd() * (a.kid ? 8 : 16); a.turnTo = a.spot.yaw; a.pathTo = null; c.trips.come++; return; } a.leg++; return; }
  a.sp += (Math.min(v, last ? d * 3 + 0.35 : 9) - a.sp) * Math.min(1, dt * 5); a.run += ((a.sp > 2.4 && !(a.lift > 0.3) ? 1 : 0) - a.run) * Math.min(1, dt * 4); const s = Math.min(a.sp * dt, d); a.x += dx / d * s; a.z += dz / d * s; const h = Math.hypot(x - a.x, z - a.z); a.y0 = a.y0 === undefined ? a.y - (a.lift || 0) : a.y0; a.y0 += (y - a.y0) * Math.min(1, s / Math.max(0.05, h + s)); a.yaw += wrap(face(dx, dz) - a.yaw) * Math.min(1, dt * 7);
  const inRing = a.wings && t.k === 'ring' && P.slice(a.leg).filter((n) => n.k === 'ring').length > 1, want = inRing ? 3.2 + 1.2 * Math.sin(a.seed) : 0; a.lift = (a.lift || 0) + Math.max(-3.5 * dt, Math.min(3 * dt, want - (a.lift || 0))); if (a.lift < 0.03) a.lift = 0; a.aloft2 = a.lift; a.act = a.lift > 0.6 ? (a.sp > 3 ? 'soar' : 'hover') : a.act === 'soar' || a.act === 'hover' ? '' : a.act; a.y = a.y0 + a.lift; a.ph = (a.ph + s / ((a.kid ? 0.62 : 1) * (1.35 + 1.15 * a.run))) % 1; a.hx = 1e9;
}
function stand(a, dt) { a.sp += (0 - a.sp) * Math.min(1, dt * 8); a.run += (0 - a.run) * Math.min(1, dt * 6); if (a.lift > 0) { a.lift = Math.max(0, a.lift - dt * 3); a.aloft2 = a.lift; } if (a.y0 === undefined) a.y0 = a.y; a.y = a.y0 + (a.lift || 0); if (a.turnTo !== null && a.turnTo !== undefined) a.yaw += wrap(a.turnTo - a.yaw) * Math.min(1, dt * 5); }
// After a fight or a fall the way starts again at the nearest node of the net.
export function back(c, a) { const N = a.city.net; let m = 1e9; N.nodes.forEach((n, i) => { const d = far(n, a) + Math.abs(n.y - a.y) * 2; if (d < m) { m = d; a.at = i; } }); a.y0 = undefined; a.lift = 0; a.there = false; a.pathTo = null; a.paused = null; plan(c, a); }
