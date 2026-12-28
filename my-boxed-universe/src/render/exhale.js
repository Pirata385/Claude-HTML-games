// How a dragon's breath looks and sounds, and what it does to the ground it reaches. Called every frame while one breathes
// (life/breath.js knows whom it hurts).
import { AFFINITY } from '../life/elements.js';
import { SPECIES } from '../creatures/species.js';
import { U } from './shaders.js';
import { clamp } from '../core/noise.js';
const R = Math.random, J2 = (k) => (R() - 0.5) * 2 * k;
// Motes that leave a mouth in a cone. n: how many, v: metres a second, w: how far they stray from the line.
function jet(fx, kind, o, d, n, v, w, q = {}) { for (n = Math.floor(n) + (R() < n % 1 ? 1 : 0); n > 0; n--) { const s = v * (0.7 + 0.45 * R()); fx.emit(kind, o[0] + d[0] * R() * 0.5, o[1] + d[1] * R() * 0.5, o[2] + d[2] * R() * 0.5, 1, { ...q, push: [(d[0] + J2(w)) * s, (d[1] + J2(w * 0.8)) * s, (d[2] + J2(w)) * s] }); } }
// Points from a to b. bend: how far a flash leaps aside on the way.
const zig = (a, b, bend) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(3, Math.min(14, Math.round(l / 1.6))); return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, k = Math.sin(Math.PI * t) * bend; return a.map((v, e) => v + (b[e] - v) * t + J2(k)); }); };
const VOICES = { gale: ['gust', 0.5], flood: ['water', 0.6], thorns: ['leaf', 0.8], gravel: ['earth', 0.6], fire: ['fire', 1], beam: ['sizzle', 0.6], dark: ['wind', 0.6], arc: ['sizzle', 0.9] };
export function exhale(L, a, J, dt, first) {
  const fx = L.fx, vex = U.uVex.value, el = AFFINITY[a.el] ? a.el : 'fire', A = AFFINITY[el], c = L.app.gfx.cam.position, big = clamp(SPECIES[a.spec].long / 10, 0.5, 1.6) * (a.size || 1), far = J.far, end = [J.o[0] + J.d[0] * far, (J.o[1] + J.d[1] * far) * vex, J.o[2] + J.d[2] * far], dist = Math.hypot(a.x - c.x, a.z - c.z), few = dist > 110 ? 0.4 : 1, mouths = a.snoutT > 0 && a.snouts.length ? a.snouts : [J.o];
  for (const m of mouths) {
    const o = [m[0], a.y * vex + m[1] - a.y, m[2]], v = [end[0] - o[0], end[1] - o[1], end[2] - o[2]], l = Math.hypot(...v) || 1, d = v.map((q) => q / l), V = Math.max(9, far * 1.55), n = dt * few / Math.sqrt(mouths.length); switch (A.breath) {
      case 'fire': jet(fx, 'blaze', o, d, n * 260, V, 0.12, { scale: 1.15 * big }); jet(fx, 'ember', o, d, n * 22, V * 0.8, 0.2, { scale: 1.6 }); jet(fx, 'soot', o, d, n * 6, V * 0.55, 0.12, { scale: 0.55 * big }); break;
      case 'gale': jet(fx, 'dust', o, d, n * 40, V * 1.2, 0.14, { scale: 0.9 * big, col: [232, 242, 246], a: 0.5 }); jet(fx, 'leaf', o, d, n * 14, V, 0.2, { scale: 1.2 }); jet(fx, 'air', o, d, n * 30, V * 1.6, 0.16, { scale: 1.6 }); break;
      case 'flood': jet(fx, 'spray', o, d, n * 210, V, 0.08, { scale: 1.15 * big, up: 1 }); jet(fx, 'dust', o, d, n * 22, V * 0.9, 0.1, { scale: 0.7 * big, col: [176, 220, 238], a: 0.7 }); break;
      case 'thorns': jet(fx, 'chip', o, d, n * 60, V * 0.95, 0.12, { scale: 3.4, col: [112, 144, 58], up: 1.5 }); jet(fx, 'leaf', o, d, n * 42, V, 0.16, { scale: 2.8, col: [104, 176, 72] }); jet(fx, 'dust', o, d, n * 9, V * 0.8, 0.12, { scale: 0.7 * big, col: [150, 186, 96], a: 0.6 }); break;
      case 'gravel': jet(fx, 'rock', o, d, n * 62, V, 0.12, { scale: 1.3 * big, up: 1.5 }); jet(fx, 'dust', o, d, n * 26, V * 0.85, 0.13, { scale: 0.9 * big }); break;
      case 'beam': fx.ray([o, end], (0.13 + 0.03 * Math.sin(U.uTime.value * 40)) * big, [255, 226, 140]); jet(fx, 'light', end, [0, 1, 0], n * 40, 5, 0.9, { scale: 2 }); break;
      case 'dark': jet(fx, 'smoke', o, d, n * 70, V * 1.05, 0.13, { scale: 1.25 * big, col: [34, 20, 52], a: 1.9, life: 0.42 }); jet(fx, 'ember', o, d, n * 24, V * 0.9, 0.18, { scale: 1.7, col: [176, 108, 255] }); break;
      default: for (let i = 0; i < 3; i++) fx.ray(zig(o, end.map((q) => q + J2(1)), 0.8 * big), (i ? 0.035 : 0.06) * big, i & 1 ? [255, 120, 226] : [168, 160, 255], 0.07); jet(fx, 'spark', end, [0, 1, 0], n * 50, 6, 0.9, { scale: 2, col: [255, 170, 240] });
    }
  }
  if (J.leaps) for (const [p, q] of J.leaps) fx.ray(zig([p.x, p.y * vex + 1, p.z], [q.x, q.y * vex + 1, q.z], 0.5), 0.05, [230, 150, 255], 0.16);
  a.hiss = (a.hiss || 0) - dt; if (first || a.hiss < 0) { a.hiss = 0.24; const [name, k] = VOICES[A.breath], near = clamp(1.15 - dist / 130, 0, 1); if (near > 0.03) L.app.sound.play(name, k, near); if (J.end) { const r = L.app.rider, roof = r && r.on && (r.depth > 2 || (r.visit && r.visit.on)); /* what is above a hall does not burn from within */ if (A.breath === 'fire' && !roof && R() < 0.7) L.sky.ignite(J.o[0] + J.d[0] * far + J2(1.5), J.o[2] + J.d[2] * far + J2(1.5), 1); if (A.breath !== 'beam') fx.emit(A.breath === 'flood' ? 'splash' : 'dust', end[0], end[1] + 0.2, end[2], 6, { spread: 1.5, speed: 3, scale: A.breath === 'flood' ? 2.5 : 0.8 }); } }
}
// A roar that can be heard far away: when it warns, and when it draws breath.
export function roar(L, a) { const loud = a.act === 'roar' || a.act === 'gasp' ? a.act : ''; if (loud === (a.said || '')) return; a.said = loud; if (!loud) return; const c = L.app.gfx.cam.position, d = Math.hypot(a.x - c.x, a.z - c.z), n = clamp(1.1 - d / 170, 0, 1); if (n > 0.02) L.app.sound.call(L._voice(SPECIES[a.spec]), (loud === 'roar' ? 0.34 : 0.2) * n, clamp((a.x - c.x) / 60, -0.8, 0.8)); }
