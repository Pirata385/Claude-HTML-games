// Bodies that come apart. tear() makes a copy of a body whose limbs, head, trunk and tail are separate closed pieces, red
// inside and with a stump of bone, each on a bone of its own: thrown apart, one draw call still shows them all.
// cutSoup() splits any mesh along a plane. Pure geometry; what moves the pieces is in life/remains.js.
import { Skin } from './skin.js';
import { HB, shows } from './human.js';
const BONE = [236, 226, 204], flesh = (c) => (j) => c.map((v) => v * (j % 3 === 0 ? 1.18 : j % 3 === 1 ? 0.94 : 0.8));
// Which bones stay together: [name, ...bones].
function limbs(rig, human) {
  if (human) return [['hips', HB.HIPS], ['chest', HB.CHEST, HB.CAPE], ['head', HB.HEAD], ['arm', HB.UAL], ['arm', HB.FAL, HB.OFF], ['arm', HB.UAR], ['arm', HB.FAR, HB.TOOL], ['leg', HB.THL], ['leg', HB.SHL, HB.FTL], ['leg', HB.THR], ['leg', HB.SHR, HB.FTR], ...(rig.bones.length > 16 ? [['tail', 16, 17], ['tail', 18, 19], ['wing', 20, 21, 22, 23], ['wing', 24, 25, 26, 27]] : [])];
  const o = [['hips', rig.hips], ['chest', rig.chest]], n = rig.neck, t = rig.tail, h = n.length > 2 ? n.length >> 1 : 0; if (h) o.push(['neck', ...n.slice(0, h)]); o.push(['head', rig.head, ...n.slice(h), ...(rig.jaw >= 0 ? [rig.jaw] : []), ...rig.trunk]); if (t.length > 2) o.push(['tail', ...t.slice(0, t.length >> 1)], ['tail', ...t.slice(t.length >> 1)]); else if (t.length) o.push(['tail', ...t]); for (const L of rig.legs) o.push(['leg', L.u], ['leg', L.l, L.f]); for (const w of rig.wings) o.push(['wing', w.a], ['wing', w.e]); const f = rig.fins, m = Math.max(1, Math.ceil(f.length / 6)); for (let i = 0; i < f.length; i += m) o.push(['fin', ...f.slice(i, i + m).map((q) => q.b)]); return o;
}
// Corners that touch the ground first: four points far from each other.
function corners(P, c) { const far = (score) => { let b = null, m = -1; for (const p of P) { const v = score(p); if (v > m) { m = v; b = p; } } return b; }, d = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2, a = far((p) => d(p, c)), b = far((p) => d(p, a)), e = far((p) => Math.min(d(p, a), d(p, b))), f = far((p) => Math.min(d(p, a), d(p, b), d(p, e))); return [a, b, e, f].map((p) => [p[0] - c[0], p[1] - c[1], p[2] - c[2]]); }
const measure = (P) => { const c = [0, 0, 0]; for (const p of P) for (let e = 0; e < 3; e++) c[e] += p[e] / P.length; let r = 0; for (const p of P) r += Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) / P.length; return { c, r: Math.max(0.004, r * 1.1), pts: corners(P, c) }; };
// o: blood [r, g, b], human. Returns { skin, parts: [{ name, bone (of the living body), c (middle at rest), r, pts }] }.
export function tear(s, rig, o) {
  const L = limbs(rig, o.human), of = new Map(); L.forEach((l, i) => l.slice(1).forEach((b) => { if (!of.has(b)) of.set(b, i); })); const T = new Skin(), P = L.map(() => []), at = []; for (let i = 0; i < s.count; i += 3) { const votes = {}; let best = 0, m = -1; for (let v = i; v < i + 3; v++) for (const [b, w] of [[s.b[v * 4], s.b[v * 4 + 2]], [s.b[v * 4 + 1], 255 - s.b[v * 4 + 2]]]) { const k = of.has(b) ? of.get(b) : 0; votes[k] = (votes[k] || 0) + w; if (votes[k] > m) { m = votes[k]; best = k; } } at.push(best); }
  const used = [...new Set(at)].sort((a, b) => a - b), no = new Map(used.map((k, i) => [k, i])); for (let i = 0; i < s.count; i += 3) { const k = no.get(at[i / 3]), V = [0, 1, 2].map((e) => { const q = (i + e) * 3, p = [s.p[q], s.p[q + 1], s.p[q + 2]]; P[at[i / 3]].push(p); return [...p, k, k, 1]; }); T.group = s.n[i * 4 + 3]; T.tri(...V, [s.c[i * 4], s.c[i * 4 + 1], s.c[i * 4 + 2]], s.c[i * 4 + 3]); }
  T.group = 0; const parts = used.map((k) => ({ name: L[k][0], bone: L[k][1], ...measure(P[k]) })), lids = [], red = flesh(o.blood);
  // Pieces are closed one by one: two of them share every torn edge.
  const whole = new Skin(); for (let k = 0; k < parts.length; k++) { const q = new Skin(); for (let i = 0; i < T.count; i += 3) if (T.b[i * 4] === k) for (let v = i; v < i + 3; v++) { q.p.push(T.p[v * 3], T.p[v * 3 + 1], T.p[v * 3 + 2]); q.n.push(...T.n.slice(v * 4, v * 4 + 4)); q.c.push(...T.c.slice(v * 4, v * 4 + 4)); q.b.push(...T.b.slice(v * 4, v * 4 + 4)); } q.seal({ col: red, lids }); for (const n of ['p', 'n', 'c', 'b']) for (const v of q[n]) whole[n].push(v); }
  // A stump of bone in every large wound.
  const big = Math.max(...parts.map((q) => q.r)); for (const l of lids.filter((q) => !q.group && q.r > big * 0.09 && q.r > 0.012).sort((a, b) => b.r - a.r).slice(0, 14)) { const r = l.r * 0.3, e = l.r * 0.75; whole.tube([[l.c[0] - l.n[0] * r, l.c[1] - l.n[1] * r, l.c[2] - l.n[2] * r], [l.c[0] + l.n[0] * e, l.c[1] + l.n[1] * e, l.c[2] + l.n[2] * e]], [r, r * 0.8], 5, BONE, [l.bone, l.bone, 1], 0, 3); }
  // What was inside.
  const mid = parts.find((q) => q.name === 'chest') || parts[0], G = [[1.1, 0.75, 0.8], [1.25, 1, 1.05], [0.8, 0.6, 0.62], [1.15, 1.6, 1.5]], m = big > 0.03 ? 5 : 2; for (let i = 0; i < m; i++) { const k = parts.length, r = big * (0.2 - i * 0.022), c = mid.c.map((v, e) => v + ((i * (e + 2) * 0.37) % 1 - 0.5) * big * 0.5), tint = G[i % 4]; whole.blob(c, [r, r * 0.7, r * (i & 1 ? 1.7 : 1.15)], o.blood.map((v, e) => Math.min(255, v * tint[e] + (e ? 14 : 24))), k, 0, 0, 0.12); parts.push({ name: 'meat', bone: mid.bone, c, r, pts: corners([[r, 0, 0], [-r, 0, 0], [0, r * 0.7, 0], [0, 0, r * 1.4], [0, -r * 0.7, 0], [0, 0, -r * 1.4]].map((p) => p.map((v, e) => v + c[e])), c) }); }
  return { skin: whole, parts };
}
// The body as it stands this moment: bones applied, tints baked in, only what is worn. out: bone matrices (poseBody).
export function bake(s, out, { tints = [], mask, hold = 0 } = {}) {
  const T = new Skin(), rgb = tints.map((t) => [Math.floor(t / 65536) / 255, (Math.floor(t / 256) % 256) / 255, (t % 256) / 255]), at = (v) => { const p = [s.p[v * 3], s.p[v * 3 + 1], s.p[v * 3 + 2]], w = s.b[v * 4 + 2] / 255, m = (b, e) => { const o = b * 12 + e * 4; return out[o] * p[0] + out[o + 1] * p[1] + out[o + 2] * p[2] + out[o + 3]; }; return [0, 1, 2].map((e) => m(s.b[v * 4], e) * w + m(s.b[v * 4 + 1], e) * (1 - w)).concat(0, 0, 1); };
  for (let i = 0; i < s.count; i += 3) { const g = s.n[i * 4 + 3]; if (g && mask !== undefined && !shows(g, mask, hold)) continue; const sl = s.c[i * 4 + 3], t = rgb[sl === 6 ? 4 : sl - 1]; T.group = g; T.tri(at(i), at(i + 1), at(i + 2), [0, 1, 2].map((e) => s.c[i * 4 + e] * (t ? t[e] * 1.02 : 1)), 0); } T.group = 0; return T;
}
// Splits a mesh along the plane [x, y, z, d]. Returns [in front, behind], each closed with a lid, or null if it was missed.
// o.flesh: colour of the lids. What is a lid starts at .lid in the list of corners.
export function cutSoup(s, P, o = {}) {
  const A = new Skin(), B = new Skin(), D = (v) => s.p[v * 3] * P[0] + s.p[v * 3 + 1] * P[1] + s.p[v * 3 + 2] * P[2] - P[3], V = (v) => [s.p[v * 3], s.p[v * 3 + 1], s.p[v * 3 + 2], 0, 0, 1], less = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2], mix = (a, da, b, db) => { if (less(a, b) > 0) return mix(b, db, a, da); const t = da / (da - db); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, 0, 0, 1]; };
  for (let i = 0; i < s.count; i += 3) { const d = [D(i), D(i + 1), D(i + 2)], q = [V(i), V(i + 1), V(i + 2)], up = d.map((v) => v >= 0), n = up[0] + up[1] + up[2], col = [s.c[i * 4], s.c[i * 4 + 1], s.c[i * 4 + 2]], sl = s.c[i * 4 + 3]; A.group = B.group = s.n[i * 4 + 3]; if (n === 3) { A.tri(...q, col, sl); continue; } if (n === 0) { B.tri(...q, col, sl); continue; } const k = n === 1 ? up.indexOf(true) : up.indexOf(false), a = q[k], b = q[(k + 1) % 3], c = q[(k + 2) % 3], x = mix(a, d[k], b, d[(k + 1) % 3]), y = mix(a, d[k], c, d[(k + 2) % 3]), one = n === 1 ? A : B, two = n === 1 ? B : A; one.tri(a, x, y, col, sl); two.tri(x, b, c, col, sl); two.tri(x, c, y, col, sl); }
  if (!A.count || !B.count) return null; for (const T of [A, B]) { T.group = 0; T.lid = T.count; T.seal({ col: flesh(o.flesh || [120, 24, 22]), plane: P }); } return [A, B];
}
export { measure };
