// Whoever flies comes down sooner or later, and then needs something to stand on. The genomes of birds, winged reptiles
// and insects say nothing about legs: footed() adds them when the body is built, so that the natives of older boxes have
// them as well, and lifts the whole body until its feet are at zero, like those of everybody else. Birds get two legs;
// those with wings of skin walk on all fours, on their wrists; insects stand on the legs they have.
import { clamp, lerp } from '../core/noise.js';
const ABSOLUTE = new Set(['wings', 'paddles', 'stubs', 'shell']); // parts that say where they are in metres
function lifted(G, d) {
  const up = (l) => (l || []).map((q) => [q[0], q[1] + d, ...q.slice(2)]); return { ...G, spine: up(G.spine), neck: up(G.neck), tail: up(G.tail), ...(G.heads ? { heads: G.heads.map((h) => ({ ...h, neck: up(h.neck) })) } : {}), parts: (G.parts || []).map((p) => (ABSOLUTE.has(p.k) && p.at ? { ...p, at: [p.at[0], p.at[1] + d, ...p.at.slice(2)] } : p.k === 'crawlers' && p.floor !== undefined ? { ...p, floor: p.floor + d } : p)) };
}
// How a wing lies along the flank, for poses (pose.js): the leading edge low on the side, the feathers over the back, the
// tip above the tail. Folded feathers slide over each other, so the wing becomes shorter and narrower than when it is
// spread. G: a footed genome. off: how far the root moves, lead: where the leading edge looks, s: what is left of the arm
// (length, depth) and of the hand.
export function furled(G) {
  const W = (G.parts || []).find((p) => p.k === 'wings'); if (!W || W.kind === 'bug') return null; const S = G.spine, q = S.reduce((a, b) => (Math.abs(b[0] - W.at[0]) < Math.abs(a[0] - W.at[0]) ? b : a)), [, cy, w, h] = q, fan = (G.parts || []).find((p) => p.k === 'fan'), T = G.tail || [], end = Math.min(S[0][0], ...T.map((t) => t[0])) - (fan ? fan.l * 0.7 : 0), low = [w * 1.12, cy - h * 0.35], top = [w * 0.06, cy + h * 1.12], d = [low[0] - top[0], low[1] - top[1]], deep = Math.hypot(...d), chord = W.chord * (W.kind === 'skin' ? 1.25 : 0.97), all = Math.max(0.1, W.at[0] - end), arm = Math.min(W.span * 0.42, all * 0.55), hand = Math.min(W.span * 0.58, all - arm * 0.92);
  return { off: [low[0] - W.at[2], low[1] - W.at[1]], lead: [d[0] / deep, d[1] / deep, 0], s: [arm / (W.span * 0.42), Math.min(1, deep / chord), hand / (W.span * 0.58), Math.min(1, deep / chord)] };
}
export function footed(G) {
  if (G.bird || (G.kind !== 'fly' && G.kind !== 'bug')) return G; const S = G.spine, r = Math.max(...S.map((q) => q[3])), mid = (S[0][1] + S[S.length - 1][1]) / 2; // an arched back stays arched
  if (G.kind === 'bug') { const c = (G.parts || []).find((p) => p.k === 'crawlers' && p.floor !== undefined); return { ...lifted(G, (c ? -c.floor : r * 1.6 - mid)), bird: true }; }
  if ((G.legs || []).length) return { ...G, kind: 'walk', air: true, bird: true }; const W = (G.parts || []).find((p) => p.k === 'wings'); if (!W) return G;
  const a = S[0][0], b = S[S.length - 1][0], L = (b - a) / 0.92, N = G.neck && G.neck.length ? G.neck[G.neck.length - 1][0] - b : 0, skin = W.kind === 'skin', H = skin ? clamp(Math.min(W.span * 0.29, L * 1.05), r * 1.7, L * 1.4) : Math.max(r + L * 0.12, r * 0.6 + L * (0.32 + 0.5 * clamp(N / L, 0, 0.8))), z = lerp(a, b, skin ? 0.16 : 0.42), low = H - r, C = G.col;
  const leg = skin ? { x: r * 0.8, xf: r * 1.25, p: [[z, H - r * 0.2], [z + low * 0.3, H * 0.52], [z - low * 0.12, H * 0.2], [z + L * 0.03, 0]], r: [r * 0.42, r * 0.25, r * 0.15, r * 0.12], toe: L * 0.13 } : { x: r * 0.45, xf: r * 0.55, p: [[z, H - r * 0.4], [z + low * 0.28, H - r * 0.4 - low * 0.32], [z - low * 0.3, low * 0.42], [z + L * 0.03, 0]], r: [r * 0.42, r * 0.22, r * 0.11, r * 0.095], toe: L * 0.17 };
  return { ...lifted(G, H - mid), kind: 'walk', air: true, bird: true, prop: skin || undefined, legs: [{ on: 'hip', foot: 'bird', ...leg }], col: { ...C, leg: C.side || C.back, shin: C.leg || C.back, foot: C.leg || C.back, ...(skin ? { bone: C.leg } : {}) } };
}
