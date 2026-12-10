'use strict';
// Tests for the drum kits (DESIGN.md §8, §11 C): mapped notes, peaks, spectral order, choke, determinism.
const test = require('node:test');
const assert = require('node:assert/strict');

const DSP = require('../js/dsp.js');
const I = require('../js/instruments.js');
const SR = 44100;
const KITS = ['kit808', 'kit909', 'kitTrap', 'kitAcoustic', 'kitMetal', 'kitLofi', 'kitBreak', 'kitFunk', 'kitSynthwave'];
const MAPPED = [29, 31];
for (let n = 35; n <= 57; n++) MAPPED.push(n);
MAPPED.push(62, 63, 64, 70, 82);

function peak(r) { let p = 0; for (let i = 0; i < r.left.length; i++) p = Math.max(p, Math.abs(r.left[i]), Math.abs(r.right[i])); return p; }
// Streaming render of one hit through the kit insert (no big buffers): {peak, first, finite}
function hit(kit, noteP) {
  const d = I.get(kit), env = I.makeEnv(d, {});
  const v = d.createVoice(env), ins = d.createInsert ? d.createInsert(env) : null;
  v.start(I.makeNote(d, Object.assign({ gate: 2646 }, noteP), env));
  const L = new Float64Array(128), R = new Float64Array(128);
  let pk = 0, first = null, finite = true, alive = true, tail = 0;
  for (let b = 0; b < 1500 && (alive || tail < 40); b++) {
    L.fill(0); R.fill(0);
    if (alive) alive = v.process(L, R, 0, 128); else tail++;
    if (b === 1) v.noteOff();
    if (ins) ins.process(L, R, 128);
    if (first === null) first = [L[0], R[0]];
    for (let i = 0; i < 128; i++) {
      if (!Number.isFinite(L[i]) || !Number.isFinite(R[i])) finite = false;
      const a = Math.abs(L[i]), c = Math.abs(R[i]);
      if (a > pk) pk = a; if (c > pk) pk = c;
    }
  }
  return { peak: pk, first, finite };
}
function energy(x, a, b) { let e = 0; for (let i = a; i < b; i++) e += x[i] * x[i]; return e; }
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr0 = Math.cos(ang), wi0 = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wr = 1, wi = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const vr = re[b] * wr - im[b] * wi, vi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - vr; im[b] = im[a] - vi; re[a] += vr; im[a] += vi;
        const t = wr * wr0 - wi * wi0; wi = wr * wi0 + wi * wr0; wr = t;
      }
    }
  }
}
function centroid(x) {
  const N = 8192, re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0; i < N && i < x.length; i++) re[i] = x[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
  fft(re, im);
  let a = 0, b = 0;
  for (let k = 1; k < N / 2; k++) { const e = re[k] * re[k] + im[k] * im[k]; a += k * SR / N * e; b += e; }
  return a / b;
}

test('every kit is registered as drums with choke, pieces and GS program', () => {
  const GS = { kitAcoustic: 0, kitBreak: 0, kitFunk: 0, kitMetal: 16, kit909: 24, kitSynthwave: 24, kit808: 25, kitTrap: 25, kitLofi: 25 };
  for (const k of KITS) {
    const d = I.get(k);
    assert.ok(d && d.kind === 'drums' && d.family === 'drums', k);
    assert.deepEqual(d.choke.map((a) => Array.from(a)), [[42, 44], [46]]);
    assert.equal(d.midiProgram, GS[k], k);
    for (const n of MAPPED) assert.equal(typeof d.pieces[n], 'string', k + ' piece ' + n);
  }
});

test('every kit answers every mapped note: starts at 0, finite, peak .05-.7 (vel 1 and accent)', () => {
  for (const k of KITS) {
    for (const n of MAPPED) {
      for (const p of [{ vel: 1 }, { vel: 1, accent: true }, { vel: 0.5 }]) {
        const r = hit(k, Object.assign({ midi: n }, p));
        assert.ok(r.first[0] === 0 && r.first[1] === 0, `${k} ${n} first sample`);
        assert.ok(r.finite, `${k} ${n} finite`);
        const pk = r.peak;
        assert.ok((p.vel < 1 || pk >= 0.05) && pk <= 0.7, `${k} note ${n} vel ${p.vel}: peak ${pk.toFixed(3)}`);
      }
    }
  }
});

test('kick peak is about .5 at vel .8; kick louder than hats', () => {
  for (const k of KITS) {
    const kick = hit(k, { midi: 36, vel: 0.8 }).peak;
    assert.ok(kick > 0.38 && kick < 0.6, `${k} kick ${kick.toFixed(2)}`);
    assert.ok(kick > hit(k, { midi: 42, vel: 0.8 }).peak, k);
  }
});

test('spectral centroid: kick < snare < closed hat (every kit)', () => {
  for (const k of KITS) {
    const c = [36, 38, 42].map((n) => centroid(I.renderNote(k, { midi: n, vel: 0.9 }, { seconds: 0.2 }).left));
    assert.ok(c[0] < c[1] && c[1] < c[2], `${k}: ${c.map((x) => x.toFixed(0)).join(' < ')}`);
    assert.ok(c[0] < 400, `${k} kick centroid ${c[0].toFixed(0)}`);
  }
});

test('unmapped notes use the nearest mapped piece', () => {
  for (const [n, near] of [[60, 62], [27, 29], [90, 82], [58, 57], [33, 31], [30, 29]]) {
    const a = I.renderNote('kit909', { midi: n }, { seconds: 0.3 }), b = I.renderNote('kit909', { midi: near }, { seconds: 0.3 });
    assert.deepEqual(a.left, b.left, `${n} -> ${near}`);
  }
});

test('choke: a closed / pedal hat stops a ringing open hat', () => {
  for (const k of KITS) {
    const t = Math.round(0.08 * SR);
    const free = I.renderSequence(k, [{ start: 0, midi: 46, gate: 2646, vel: 1 }], { seconds: 0.6 });
    const choked = I.renderSequence(k, [{ start: 0, midi: 46, gate: 2646, vel: 1 }, { start: t, midi: 44, gate: 2646, vel: 0.05 }], { seconds: 0.6 });
    const a = t + Math.round(0.06 * SR), b = Math.round(0.5 * SR);
    assert.ok(energy(choked.left, a, b) < 0.05 * energy(free.left, a, b), k);
  }
});

test('one-shot hits ignore noteOff and end within tailSec', () => {
  for (const k of KITS) {
    const d = I.get(k);
    const env = I.makeEnv(d, {});
    for (const n of [36, 38, 46, 49, 51]) {
      const v = d.createVoice(env);
      v.start(I.makeNote(d, { midi: n, vel: 1, gate: 100 }, env));
      const L = new Float64Array(128), R = new Float64Array(128);
      let blocks = 0, alive = true, after = 0;
      while (alive && blocks < 400 * 4) {
        L.fill(0); R.fill(0);
        alive = v.process(L, R, 0, 128);
        if (blocks === 0) v.noteOff();
        if (blocks === 20) for (let i = 0; i < 128; i++) after = Math.max(after, Math.abs(L[i]));
        blocks++;
      }
      assert.ok(!alive && blocks * 128 <= d.tailSec * SR + 128, `${k} ${n} ended after ${blocks} blocks`);
      if (n !== 36 || k !== 'kitMetal') assert.ok(after > 0 || n === 38, `${k} ${n} still sounding after noteOff`);
    }
  }
});

test('determinism, slice independence and per-hit variation', () => {
  for (const k of KITS) {
    const d = I.get(k);
    const env = I.makeEnv(d, {});
    for (const n of [36, 38, 39, 42, 49, 29]) {
      const note = I.makeNote(d, { midi: n, vel: 0.9, index: 7, gate: 2646 }, env);
      const run = (slices) => {
        const v = d.createVoice(env); v.start(note);
        const out = new Float64Array(SR), R = new Float64Array(SR);
        let pos = 0, i = 0;
        while (pos < SR) { const s = Math.min(slices[i++ % slices.length], SR - pos); if (!v.process(out, R, pos, s)) break; pos += s; }
        return out;
      };
      const a = run([128]), b = run([7, 128, 1, 64, 33, 128, 99]);
      for (let j = 0; j < SR; j++) if (a[j] !== b[j]) assert.fail(`${k} ${n} differs at ${j}`);
    }
  }
  const h1 = I.renderNote('kitAcoustic', { midi: 38, index: 1 }, { seconds: 0.3 }), h2 = I.renderNote('kitAcoustic', { midi: 38, index: 2 }, { seconds: 0.3 });
  assert.notDeepEqual(h1.left, h2.left, 'noise / round robin differ between hits');
});

test('kill(round(.003 sr)) silences a crash in 3 ms', () => {
  const d = I.get('kit808'), env = I.makeEnv(d, {});
  const v = d.createVoice(env);
  v.start(I.makeNote(d, { midi: 49, vel: 1, gate: 2646 }, env));
  const L = new Float64Array(256), R = new Float64Array(256);
  for (let b = 0; b < 10; b++) v.process(L, R, 0, 128);
  const ks = Math.round(0.003 * SR);
  v.kill(ks);
  L.fill(0); R.fill(0);
  assert.equal(v.process(L, R, 0, 128), true);
  assert.equal(v.process(L, R, 128, 128), false);
  assert.ok(Math.abs(L[0]) > 0, 'still sounding when the fade starts');
  for (let i = ks; i < 256; i++) assert.equal(L[i], 0, 'silent at ' + i);
  assert.equal(v.process(L, R, 0, 128), false);
});

test('velocity scales the level monotonically', () => {
  for (const k of KITS) for (const n of [36, 38, 42]) {
    const p = [0.2, 0.5, 0.9].map((v) => hit(k, { midi: n, vel: v }).peak);
    assert.ok(p[0] < p[1] && p[1] < p[2], `${k} ${n}: ${p.map((x) => x.toFixed(2))}`);
  }
});

test('gated synthwave snare: dense for ~250 ms, then cut', () => {
  const r = I.renderNote('kitSynthwave', { midi: 38, vel: 1 }, { seconds: 0.5 });
  const e1 = energy(r.left, Math.round(0.15 * SR), Math.round(0.22 * SR));
  const e2 = energy(r.left, Math.round(0.33 * SR), Math.round(0.40 * SR));
  assert.ok(e1 > 100 * e2);
  const acoustic = I.renderNote('kitAcoustic', { midi: 38, vel: 1 }, { seconds: 0.5 });
  assert.ok(e1 > 3 * energy(acoustic.left, Math.round(0.15 * SR), Math.round(0.22 * SR)));
});

test('kit inserts: zeros in -> exact zeros out', () => {
  for (const k of KITS) {
    const d = I.get(k);
    if (!d.createInsert) continue;
    const ins = d.createInsert(I.makeEnv(d, {}));
    const L = new Float64Array(128), R = new Float64Array(128), nz = DSP.makeNoise(4);
    for (let b = 0; b < 50; b++) { for (let i = 0; i < 128; i++) { L[i] = nz.next() * 0.7; R[i] = nz.next() * 0.7; } ins.process(L, R, 128); }
    for (let b = 0; b < Math.ceil((ins.tailSec + 0.5) * SR / 128); b++) { L.fill(0); R.fill(0); ins.process(L, R, 128); }
    L.fill(0); R.fill(0); ins.process(L, R, 128);
    for (let i = 0; i < 128; i++) assert.ok(L[i] === 0 && R[i] === 0, k);
  }
});
