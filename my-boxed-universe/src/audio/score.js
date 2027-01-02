// The composer. Writes short pieces from a mood and the seed of a world; no sound is made here. A piece has four phrases:
// the tune, its answer, something else, and the tune again. The music box in the basement always plays the same theme.
import { Rng, hashInt } from '../core/rng.js';
const str = (s) => { let h = 2166136261; for (const c of String(s)) h = hashInt(h, c.charCodeAt(0), 7) >>> 0; return h; };
export const SCALES = { ionian: [0, 2, 4, 5, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], aeolian: [0, 2, 3, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], spice: [0, 1, 4, 5, 7, 8, 10], glass: [0, 2, 4, 6, 8, 9, 11] };
// [step of the scale, beats]; a step of null is a breath.
export const THEME = [[4, 1], [5, 0.5], [4, 0.5], [2, 1], [0, 1], [1, 1], [2, 0.5], [4, 0.5], [1, 2]];
// chords: steps of the scale, one for each bar. parts: who plays. rest: seconds of silence afterwards.
export const MOODS = {
  basement: { scale: 'ionian', root: 5, bpm: 72, chords: [[0, 5, 3, 4], [0, 2, 3, 4], [5, 3, 0, 4], [0, 5, 3, 0]], lead: 'box', up: 2, keys: 'box', pad: 'pad', bass: 'bass', busy: 0.4, rest: [6, 14] },
  day: { scale: 'lydian', bpm: 66, chords: [[0, 1, 5, 4], [0, 4, 1, 3], [5, 1, 3, 4], [0, 1, 4, 0]], lead: 'flute', up: 1, keys: 'harp', pad: 'pad', bass: 'bass', busy: 0.5, rest: [18, 45] },
  night: { scale: 'dorian', bpm: 54, chords: [[0, 3, 0, 4], [0, 6, 3, 0], [2, 3, 5, 4], [0, 3, 6, 0]], lead: 'felt', up: 1, pad: 'pad', bass: 'bass', busy: 0.2, rest: [25, 60] },
  wild: { scale: 'mixolydian', bpm: 78, chords: [[0, 6, 3, 0], [0, 4, 6, 3], [5, 3, 6, 4], [0, 6, 3, 0]], lead: 'flute', up: 1, keys: 'harp', pad: 'pad', bass: 'bass', busy: 0.55, rest: [25, 70] },
  town: { scale: 'dorian', bpm: 100, chords: [[0, 6, 0, 3], [0, 6, 2, 6], [2, 6, 3, 4], [0, 6, 3, 0]], lead: 'reed', up: 1, keys: 'harp', bass: 'bass', drum: 'dance', busy: 0.8, rest: [20, 50] },
  deep: { scale: 'phrygian', bpm: 46, chords: [[0, 1, 0, 0], [0, 5, 1, 0], [3, 1, 5, 1], [0, 1, 0, 0]], lead: 'felt', up: 1, pad: 'choir', bass: 'drone', busy: 0, thin: 0.5, rest: [15, 40] },
  danger: { scale: 'phrygian', bpm: 126, chords: [[0, 0, 1, 0], [0, 0, 5, 1], [3, 3, 1, 1], [0, 1, 5, 0]], keys: 'growl', bass: 'pulse', drum: 'hunt', busy: 0.4, rest: [0, 0] },
  war: { scale: 'aeolian', bpm: 104, chords: [[0, 5, 6, 0], [0, 3, 5, 6], [2, 6, 5, 4], [0, 5, 6, 0]], lead: 'horn', up: 0, pad: 'growl', bass: 'pulse', drum: 'march', slow: true, busy: 0, rest: [2, 8] },
  bench: { scale: 'ionian', bpm: 92, chords: [[0, 3, 0, 4], [5, 3, 1, 4], [3, 0, 1, 4], [0, 3, 4, 0]], lead: 'harp', up: 1, keys: 'felt', bass: 'bass', drum: 'tick', busy: 0.6, thin: 0.25, rest: [12, 30] },
  reef: { scale: 'lydian', bpm: 58, chords: [[0, 1, 4, 1], [5, 1, 0, 4], [3, 1, 5, 4], [0, 4, 1, 0]], lead: 'box', up: 1, keys: 'harp', pad: 'choir', bass: 'drone', busy: 0.35, thin: 0.35, rest: [12, 30] },
  sail: { scale: 'mixolydian', bpm: 112, chords: [[0, 0, 6, 0], [0, 3, 0, 4], [3, 0, 6, 4], [0, 6, 3, 0]], lead: 'reed', up: 1, keys: 'harp', bass: 'bass', drum: 'dance', busy: 0.6, rest: [18, 45] },
  space: { scale: 'lydian', bpm: 42, chords: [[0, 1, 0, 5], [3, 1, 5, 4], [2, 5, 1, 4], [0, 1, 5, 0]], lead: 'box', up: 2, pad: 'choir', bass: 'drone', busy: 0, thin: 0.45, rest: [10, 26] },
  doom: { scale: 'spice', bpm: 60, chords: [[0, 1, 0, 1], [3, 1, 5, 1], [0, 5, 3, 1], [0, 1, 1, 0]], lead: 'horn', up: 0, pad: 'choir', keys: 'growl', bass: 'drone', drum: 'toll', busy: 0.3, rest: [0, 2] },
};
// The ground of a planet colours what is played on it.
const KIND = { lava: 'phrygian', desert: 'spice', ice: 'aeolian', strange: 'glass', rock: 'aeolian', ocean: 'lydian', jungle: 'dorian' }, TINTED = new Set(['day', 'wild', 'night', 'town']);
// The tune of a world: two bars that walk, leap once and settle.
export function motifOf(seed) {
  const r = new Rng(hashInt(str(seed), 77, 3)), R = r.pick([[1, 1, 0.5, 0.5, 1], [1.5, 0.5, 1, 1], [1, 0.5, 0.5, 2], [0.5, 0.5, 1, 1, 1], [2, 1, 1]]), S = r.pick([[2, 1, 1], [1, 1, 2], [1.5, 0.5, 2], [3, 1], [1, 1, 1, 1]]), o = []; let s = r.pick([0, 2, 4]), leap = r.int(R.length + S.length - 2) + 1; for (const d of [...R, ...S]) { o.push([s, d]); leap--; const j = leap === 0 ? r.pick([3, 4, -3]) : r.pick([1, -1, 1, -1, 2, -2]); s += j; if (s > 7) s -= 4; if (s < -2) s += 4; } return o;
}
export function moodOf(s) {
  if (s.doom) return 'doom'; if (s.mode === 'menu') return 'basement'; if (s.mode === 'bench') return 'bench'; if (s.mode === 'space') return 'space'; if (s.hunted) return 'danger'; if (s.battle) return 'war'; if (s.sunk > 0.6 && s.fathoms < 26) return 'reef'; if (s.deep > 0.6) return 'deep'; if (s.night) return 'night'; if (s.town > 0.35) return 'town'; if (s.sail) return 'sail'; return s.high > 0.5 ? 'day' : 'wild';
}
// n: which piece of this mood it is. kind: of the planet, if it is one.
export function compose(mood, seed, n = 0, kind = '') {
  const M = MOODS[mood], home = mood === 'basement', h = home ? 11 : str(seed), r = new Rng(hashInt(h, n + 1, str(mood))), scale = TINTED.has(mood) && KIND[kind] ? KIND[kind] : M.scale, S = SCALES[scale], root = M.root === undefined ? h % 12 : M.root, bpm = M.bpm * (home ? 1 : 0.94 + (h % 97) / 97 * 0.12), tune = home ? THEME : motifOf(seed), notes = [], chords = [];
  const step = (k, oct) => { const o = Math.floor(k / 7); return root + S[((k % 7) + 7) % 7] + 12 * (o + oct); }, put = (i, t, d, f, v, lead) => { while (f > 96) f -= 12; while (f < 28) f += 12; notes.push({ t, d, f, v: Math.min(1, v), i, ...(lead ? { lead: true } : {}) }); }, hit = (i, t, v) => notes.push({ t, d: 0.25, f: 0, v, i });
  const plan = [0, 1, 2, 0], bars = plan.flatMap((q, i) => M.chords[i === 3 ? 3 : q]), beats = bars.length * 4; for (const c of bars) chords.push([0, 2, 4].map((k) => (step(c + k, 0) % 12 + 12) % 12)); let near = 60 + (root % 5);
  // Voices of a chord as close as they can be to the last one.
  const voiced = (c) => { const o = [0, 2, 4].map((k) => { let f = step(c + k, 4); while (f > near + 6) f -= 12; while (f < near - 6) f += 12; return f; }).sort((a, b) => a - b); near = near * 0.6 + (o[0] + o[1] + o[2]) / 3 * 0.4; return o; };
  bars.forEach((c, b) => {
    const t = b * 4, last = b === bars.length - 1, soft = b < 1 || last ? 0.7 : 1, V = voiced(c); if (M.pad && (b % 2 === 0 || bars[b - 1] !== c)) V.forEach((f) => { put(M.pad, t, bars[b + 1] === c && b % 2 === 0 ? 8 : 4, f, 0.32 * soft); });
    if (M.bass) { const f = step(c, 2) + (step(c, 2) < 34 ? 12 : 0); if (M.bass === 'pulse') for (let i = 0; i < 8; i += M.slow ? 2 : 1) put('pulse', t + i * 0.5, 0.4, f, (i % 4 ? 0.42 : 0.62)); else if (M.bass === 'drone') { if (b % 2 === 0) put('drone', t, 8, f, 0.4); } else { put('bass', t, 2, f, 0.5 * soft); if (!last && r.next() < 0.35 + M.busy * 0.5) put('bass', t + 2, 1.5, r.next() < 0.6 ? f : step(c + 4, 2) + (step(c + 4, 2) < 34 ? 12 : 0), 0.38); } }
    if (M.keys && !last) { const run = [V[0], V[1], V[2], V[1] + 12, V[2], V[1]], grid = M.busy > 0.7 ? 0.5 : 1; for (let i = 0; i * grid < 4; i++) if (r.next() < M.busy + (i ? 0 : 0.3)) put(M.keys, t + i * grid, grid * 1.5, run[i % 6], (i ? 0.26 : 0.36) * soft); }
    if (M.drum) { const D = { dance: [[0, 'drum', 0.6], [1, 'shake', 0.25], [1.5, 'drum', 0.35], [2, 'drum', 0.5], [3, 'shake', 0.3], [3.5, 'shake', 0.2]], hunt: [[0, 'drum', 0.9], [0.75, 'drum', 0.5], [1.5, 'drum', 0.7], [2, 'shake', 0.3], [2.5, 'drum', 0.6], [3.25, 'drum', 0.55]], march: [[0, 'drum', 0.85], [1, 'drum', 0.4], [1.5, 'drum', 0.4], [2, 'drum', 0.75], [3, 'drum', 0.45], [3.5, 'shake', 0.3]], tick: [[0, 'tick', 0.4], [1, 'tick', 0.2], [2, 'tick', 0.35], [3, 'tick', 0.2]], toll: [[0, 'drum', 1]] }[M.drum]; for (const [q, i, v] of D) if (q === 0 || r.next() < 0.9) hit(i, t + q, v * soft); }
  });
  // The tune, bent so that it stands on the chord whenever a bar begins.
  if (M.lead) for (let p = 0; p < 4; p++) {
    const t0 = p * 16, part = plan[p]; if (part === 2 && M.thin > 0.3 && r.next() < 0.5) continue; const shapes = part === 2 ? [tune.map(([s, d]) => [4 - s, d]), tune] : [tune, tune]; for (let half = 0; half < 2; half++) {
      let t = t0 + half * 8; const src = shapes[half], end = t0 + half * 8 + 8, answer = half === 1; for (const [i, [s, d]] of src.entries()) {
        if (t >= end - 0.01) break; const c = bars[Math.floor(t / 4)], final = p === 3 && half === 1 && (i === src.length - 1 || t + d >= end - 0.01), strong = Math.abs(t % 4) < 0.01; let k = s + (answer && part !== 2 ? r.pick([0, 0, -1, 1]) * (i > 1 ? 1 : 0) : 0) + (part === 1 ? 1 : 0); if (strong || final) { let best = k, m = 99; for (let e = k - 4; e <= k + 4; e++) { const q = ((e - c) % 7 + 7) % 7, w = Math.abs(e - k); if ((q === 0 || q === 2 || q === 4) && w < m) { m = w; best = e; } } k = best; } const len = Math.min(d, end - t), skip = !strong && !final && M.thin && i && (part === 0 && half === 0 ? ((i * 37 + 11) % 100) / 100 < M.thin * 0.5 : r.next() < M.thin); if (!skip) put(M.lead, t, final ? Math.max(len, 3) : len * 1.05, step(k, 3 + M.up), (strong ? 0.62 : 0.5) * (p === 0 ? 0.85 : 1), true); t += len;
      }
    }
  }
  notes.sort((a, b) => a.t - b.t || a.f - b.f); return { mood, bpm, beats, phrase: 16, scale, root, chords, notes, rest: M.rest };
}
