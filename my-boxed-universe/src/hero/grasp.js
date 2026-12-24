// Where the two hands are when one looks out of the body's own eyes. View space: x right, y up, -z ahead, metres.
// A pose: p place, r [tilt, turn, roll], curl 0 open .. 1 fist, spread of the fingers, tool: how the thing in it is held.
import { clamp, lerp, smooth } from '../core/noise.js';
const TAU = Math.PI * 2, mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)), pose = (p, r, curl = 0.35, spread = 0, tool = [-0.35, 0.1, 0.12]) => ({ p, r, curl, spread, tool });
const blend = (a, b, k) => ({ p: mix(a.p, b.p, k), r: mix(a.r, b.r, k), curl: lerp(a.curl, b.curl, k), spread: lerp(a.spread, b.spread, k), tool: mix(a.tool, b.tool, k) });
// Everything is written for a right hand; the left one is its mirror image.
const mirror = (h) => ({ p: [-h.p[0], h.p[1], h.p[2]], r: [h.r[0], -h.r[1], -h.r[2]], curl: h.curl, spread: h.spread, tool: [h.tool[0], -h.tool[1], -h.tool[2]] });
const FIST = [0.1, 0.1, -0.25], BACK = pose([0.3, -0.15, -0.31], [0.25, 0.1, -0.5], 1), SIDE = pose([0.45, -0.07, -0.52], [0.15, 0, -1.57], 0.05, 0.3), REINS = pose([0.09, -0.2, -0.46], [0.1, 0.15, -1.2], 0.95), OPEN = pose([0.19, -0.05, -0.55], [1.25, 0.1, 0], 0.14, 0.8), LOW = pose([0.3, -0.3, -0.42], [0.1, 0, -0.9], 0.9);
// st: act, a (seconds), k (length of a swing), charge, sp, ph, run, air, boost, t, whole; right, left: what each hand holds
export function grasp(st) {
  const { act, a, t } = st, u = clamp(a / (st.k || 0.5), 0, 1), c = st.charge || 0, held = !!st.right, off = !!st.left, w = clamp(st.sp / 4, 0, 1), run = st.run || 0, s = Math.sin(st.ph * TAU), breath = Math.sin(t * 1.6) * 0.004;
  let R = held ? pose([0.23, -0.19, -0.48], FIST, 1) : pose([0.24, -0.215, -0.47], [0.4, 0.2, -0.55], 0.4), L = off ? pose([0.27, -0.2, -0.5], FIST, 1, 0, [-0.12, 0.6, 0.12]) : pose([0.25, -0.225, -0.46], [0.4, 0.2, -0.55], 0.4);
  // ---- how the body moves
  if (st.air === 'swim') { const m = 0.3 + 0.7 * clamp(st.sp / 2, 0, 1), q = (st.ph * 1 + 0) % 1, e = q < 0.35 ? smooth(0, 0.35, q) * 0 : smooth(0.35, 0.85, q), f = pose([0.07 + 0.34 * e * m, -0.12 - 0.06 * e, -0.68 + 0.26 * e], [0.05, -0.5 * e, -0.3 - 0.9 * e], 0.08); R = blend(R, f, 0.95); if (!off) L = blend(L, f, 0.95); }
  else if (st.air === 'fly') { const b = clamp(st.boost || 0, 0, 1), h = pose([0.32, -0.2 + 0.012 * Math.sin(t * 1.9), -0.44], [0.15, -0.1, -1.1], 0.22, 0.4); R = blend(held ? R : h, pose([0.1, -0.13 + 0.006 * Math.sin(t * 17), -0.68], [0.12, 0.08, -0.15], 1), b); L = blend(off ? L : h, pose([0.3, -0.3, -0.36], [0, 0, -0.9], 0.9), b); }
  else { const sway = 0.013 * w + 0.012 * run, pump = 0.085 * run; for (const [h, d] of [[R, 1], [L, -1]]) { h.p[0] += s * sway * d; h.p[1] += Math.abs(s) * sway * 1.1 + breath + 0.035 * run; h.p[2] += s * pump * d; if (run && !(d > 0 ? held : off)) { h.curl = lerp(h.curl, 0.9, run); h.r[2] = lerp(h.r[2], -1.3, run); } } }
  // A gun is held ready: pointing ahead, the second hand under the barrel of a long one. aimed: in front of the eye.
  const kick = act === 'shot' ? Math.exp(-a * 13) : 0; if (st.gun && (!act || act === 'level' || act === 'shot' || act === 'load') && st.air !== 'swim' && !st.whole) { const m = clamp(st.aimed || 0, 0, 1), long = st.gun > 1, low = act ? 0 : 0.5 * run, x = lerp(0.15, 0.002, m), y = lerp(-0.165, long ? -0.088 : -0.1, m) + breath * (1 - m) - low * 0.08, z = (long ? -0.5 : -0.52) + 0.06 * kick; R = pose([x, y + 0.02 * kick, z], FIST, 1, 0, [-1.5 + 0.2 * kick - low, 0.1 * (1 - m) - low * 0.5, 0]); if (!off) L = long ? pose([-x + 0.045, y - 0.055, z - 0.17], [0.3, 0.2, -1.9], 0.85) : m > 0.2 || act === 'shot' ? pose([-x + 0.05, y - 0.055, z + 0.05], [0.25, 0.1, -1.35], 0.9) : L; if (act === 'load') { const q = Math.sin(a * 7); R.tool = [-0.95, 0.25, 0.35]; R.p[1] -= 0.03; L = pose([0.02 + 0.05 * q, -0.2 - 0.05 * q, -0.42], [0.5, 0.4, -1], 0.7); } }
  // ---- what they do
  const shiver = (n) => 0.004 * n * Math.sin(t * 61), out = (h, d) => (d ? (L = h) : (R = h)); switch (act) {
    case 'charge': R = blend(R, BACK, 0.35 + 0.65 * smooth(0, 0.35, c)); R.p[0] += shiver(c); R.p[1] += shiver(c * 0.7); R.curl = 1; if (!off) L = blend(L, pose([0.2, -0.17, -0.55], [0.3, 0.3, -0.8], 0.8), smooth(0, 0.4, c)); break;
    case 'punch': { const go = smooth(0, 0.07, a), home = smooth(0.17, 0.42, a); R = blend(blend(BACK, pose([0.05, -0.06, -0.88], [0.05, 0.1, -0.1], 1), go), R, home); if (!home) R.curl = 1; if (!off) L = blend(L, LOW, go * (1 - home)); break; }
    case 'slam': { const go = smooth(0.02, 0.1, a), home = smooth(0.35, 0.75, a), up = pose([0.12, 0.1, -0.48], [0.9, 0, 0], 1), down = pose([0.1, -0.36, -0.6], [-0.9, 0, 0], 1); R = blend(blend(up, down, go), R, home); break; }
    case 'spread': { const k = 0.3 + 0.7 * smooth(0, 0.5, c); R = blend(R, SIDE, k); L = blend(L, SIDE, k); R.p[1] += shiver(c); L.p[1] -= shiver(c); break; }
    case 'clap': { const go = smooth(0, 0.13, a), home = smooth(0.34, 0.95, a), meet = pose([0.026, -0.08, -0.52], [0.35, 0, -1.57], 0.04); R = blend(blend(SIDE, meet, go), R, home); L = blend(blend(SIDE, meet, go), L, home); break; }
    case 'heat': R = blend(R, LOW, 0.8); L = blend(L, LOW, 0.8); break;
    case 'cast': R = { ...OPEN, p: [OPEN.p[0], OPEN.p[1] + 0.012 * Math.sin(t * 5), OPEN.p[2]] }; if (!off) L = blend(L, OPEN, 0.55); break;
    case 'bear': { const b = 0.006 * Math.sin(t * 2.2); R = pose([0.33, 0.27 + b, -0.6], [1.35, 0.1, -0.25], 0.12, 1); L = mirror(pose([0.33, 0.27 - b, -0.6], [1.35, 0.1, -0.25], 0.12, 1)); break; }
    case 'mind': R = pose([0.11 + shiver(1), -0.1 + 0.008 * Math.sin(t * 2.3), -0.64], [0.75, 0.12, -0.1], 0.28, 1); break;
    case 'throw': { const go = smooth(0, 0.1, a), home = smooth(0.22, 0.5, a); R = blend(blend(pose([0.24, -0.02, -0.34], [1.2, 0, -0.2], 0.4), pose([0.06, -0.07, -0.82], [0.5, 0.1, 0], 0.05, 0.6), go), R, home); break; }
    case 'set': { const go = smooth(0, 0.14, a), home = smooth(0.24, 0.45, a), q = blend(L, pose([0.09, -0.13, -0.78], [0.2, 0.2, -1.2], 0.9), go * (1 - home)); L = q; break; }
    case 'slash': { const from = pose([0.33, -0.01, -0.42], FIST, 1, 0, [0.35, -0.5, -0.75]), to = pose([-0.15, -0.17, -0.55], FIST, 1, 0, [-1.15, 0.7, 1.25]), A = st.turn2 ? pose([-0.12, -0.05, -0.44], FIST, 1, 0, [-0.1, 0.4, 1.35]) : from, Z = st.turn2 ? pose([0.36, -0.15, -0.56], FIST, 1, 0, [-1.2, -0.7, -1.1]) : to; R = blend(blend(blend(R, A, smooth(0, 0.22, u)), Z, smooth(0.28, 0.58, u)), R, smooth(0.68, 1, u)); break; }
    case 'hew': { const A = pose([0.17, 0.07, -0.37], FIST, 1, 0, [0.75, 0, -0.15]), Z = pose([0.1, -0.24, -0.62], FIST, 1, 0, [-1.7, 0.05, 0.12]); R = blend(blend(blend(R, A, smooth(0, 0.28, u)), Z, smooth(0.32, 0.56, u)), R, smooth(0.66, 1, u)); if (!off) L = blend(L, { ...R, p: [-R.p[0] + 0.1, R.p[1] - 0.09, R.p[2] + 0.05], r: [0.3, 0.3, -1.2], curl: 1 }, 0.5 * smooth(0, 0.2, u) * (1 - smooth(0.7, 1, u))); break; }
    case 'thrust': { const A = pose([0.22, -0.15, -0.28], FIST, 1, 0, [-1.5, 0.05, 0]), Z = pose([0.09, -0.11, -0.8], FIST, 1, 0, [-1.55, 0.08, 0]); R = blend(blend(blend(R, A, smooth(0, 0.25, u)), Z, smooth(0.3, 0.5, u)), R, smooth(0.62, 1, u)); break; }
    case 'fist': { const go = smooth(0.12, 0.42, u), home = smooth(0.55, 1, u), h = st.turn2 && !off ? L : R; out(blend(blend(pose([0.25, -0.15, -0.34], [0.2, 0.1, -0.5], 1), pose([0.06, -0.07, -0.8], [0.05, 0.12, -0.1], 1), go), h, home), st.turn2 && !off); break; }
    case 'claw': { const go = smooth(0.1, 0.4, u), home = smooth(0.58, 1, u), h = st.turn2 && !off ? L : R; out(blend(blend(pose([0.42, 0.05, -0.42], [0.5, -0.35, -0.9], 0.45, 0.8), pose([-0.05, -0.16, -0.6], [0.25, 0.75, -0.5], 0.5, 0.8), go), h, home), st.turn2 && !off); break; }
    case 'guard': if (off) L = pose([0.11, -0.13, -0.47], FIST, 1, 0, [0, 1.4, 0]); else { R = held ? pose([0.12, -0.13, -0.42], FIST, 1, 0, [-0.15, 0, 1.15]) : pose([0.09, -0.08, -0.42], [1.25, 0.25, -0.5], 1); if (!held) L = pose([0.1, -0.11, -0.4], [1.25, 0.25, -0.5], 1); } break;
    case 'draw': { L = pose([0.05, -0.06, -0.62], FIST, 1, 0, [0, 0, 0.14]); R = pose([0.035, -0.07, -0.53 + 0.29 * c], [0.1, 0.1, -1.4], 0.8); if (c > 0.95) R.p[0] += shiver(1); break; }
    case 'angle': R = pose([0.15, -0.18, -0.47], FIST, 1, 0, [-0.35, 0.08, 0.05]); break;
    case 'reel': { const k = smooth(0, 0.18, a) * (1 - smooth(0.4, 0.8, a)); R = blend(pose([0.15, -0.18, -0.47], FIST, 1, 0, [-0.35, 0.08, 0.05]), pose([0.15, -0.07, -0.42], FIST, 1, 0, [0.5, 0.08, 0.05]), k); break; }
    case 'eat': { const k = smooth(0, 0.2, a) * (1 - smooth(0.65, 0.9, a)); R = blend(R, pose([0.03, -0.12 + 0.012 * Math.sin(a * 26), -0.27], [1.15, 0.5, -0.4], 0.75), k); break; }
    case 'bend': { const k = smooth(0, 0.25, a) * (1 - smooth(0.45, 0.8, a)); R = blend(R, pose([0.08, -0.27, -0.7], [-0.45, 0.15, -0.2], 0.25 + 0.6 * smooth(0.25, 0.45, a)), k); break; }
    case 'spell': { const k = smooth(0, 0.1, a) * (1 - smooth(0.4, 0.7, a)), h = pose([0.08, -0.05, -0.7], [1.2, 0.1, 0.1], 0.08, 1); if (off) R = blend(R, h, k); else L = blend(L, h, k); break; }
    default: if (st.whole === 'ride' || st.whole === 'sit') { if (!held) R = REINS; if (!off) L = REINS; }
  }
  return { R, L: mirror(L), gun: !!st.gun };
}
