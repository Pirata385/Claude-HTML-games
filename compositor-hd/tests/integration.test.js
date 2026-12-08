'use strict';
// Integration (DESIGN.md §11): composer (A) + instruments (C) + engine/export (B) together.
// Skips while any of the parts is missing or the palette is not fully registered.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const JS = path.join(__dirname, '..', 'js');
const LOAD_ORDER = ['rng', 'theory', 'genres', 'composer', 'dsp', 'instruments', 'inst-synth', 'inst-guitar', 'drums', 'fx', 'engine', 'export'];

// ------------------------------------------------------------------------------------------------
// Availability
// ------------------------------------------------------------------------------------------------
let G = null, C = null, I = null, E = null, X = null, FX = null, why = '';
try {
  for (const f of LOAD_ORDER) if (!fs.existsSync(path.join(JS, f + '.js'))) throw new Error('falta js/' + f + '.js');
  G = require('../js/genres.js'); C = require('../js/composer.js'); I = require('../js/instruments.js');
  require('../js/inst-synth.js'); require('../js/inst-guitar.js'); require('../js/drums.js');
  E = require('../js/engine.js'); X = require('../js/export.js'); FX = require('../js/fx.js');
  if (typeof C.compose !== 'function') throw new Error('Composer.compose ausente');
  if (!Array.isArray(G.GENRE_IDS) || !G.GENRE_IDS.length) throw new Error('Genres.GENRE_IDS ausente');
  const keys = [].concat(G.INSTRUMENT_KEYS || [], G.KIT_KEYS || []);
  if (!keys.length) throw new Error('Genres.INSTRUMENT_KEYS/KIT_KEYS ausentes');
  const missing = keys.filter((k) => !I.has(k));
  if (missing.length) throw new Error('instrumentos não registrados: ' + missing.join(', '));
} catch (e) { why = String(e && e.message || e); }
const skip = why ? 'integração indisponível: ' + why : false;

function withWarnings(fn) {
  const warns = [], orig = console.warn;
  console.warn = (...a) => warns.push(a.map(String).join(' '));
  try { return { value: fn(), warns }; } finally { console.warn = orig; }
}
const db = (x) => 20 * Math.log10(x);

/** Second-difference spike at the loop jump (wrapped output = main + seam) relative to the largest one
 *  within ±100 ms around it: a click shows as a ratio well above 1. */
function wrapClick(r, useSeam) {
  const ls = r.loopStartSample, le = r.loopEndSample, N = Math.round(0.1 * r.sampleRate);
  let worst = 0;
  for (const [A, S] of [[r.left, r.loopSeam.left], [r.right, r.loopSeam.right]]) {
    const w = new Float64Array(2 * N);
    for (let k = 0; k < N; k++) { w[k] = A[le - N + k]; w[N + k] = A[ls + k] + (useSeam ? S[k] : 0); }
    let jun = 0, nb = 1e-12;
    for (let i = 2; i < 2 * N; i++) {
      const d = Math.abs(w[i] - 2 * w[i - 1] + w[i - 2]);
      if (i >= N - 1 && i <= N + 2) { if (d > jun) jun = d; } else if (d > nb) nb = d;
    }
    worst = Math.max(worst, jun / nb);
  }
  return worst;
}

// ------------------------------------------------------------------------------------------------
test('the whole palette is registered and every genre palette/kit is playable', { skip }, () => {
  for (const k of G.INSTRUMENT_KEYS) {
    const d = I.get(k);
    assert.ok(d && typeof d.createVoice === 'function', k);
    assert.equal(d.kind, 'melodic', k);
  }
  for (const k of G.KIT_KEYS) assert.equal(I.get(k).kind, 'drums', k);
});

test('every genre composes and renders 20 s: no warnings, no NaN, peak under the ceiling, every playing track sounds', { skip }, () => {
  const rows = [];
  for (const g of G.GENRE_IDS) {
    const { value: song, warns: w1 } = withWarnings(() => C.compose({ seed: 'integra-' + g, genre: g, mood: 'auto', vibe: 'auto', length: 'short' }));
    const full = song.totalTicks;
    song.totalTicks = Math.min(full, Math.round(E.secToTick(song, 20)));
    const t0 = process.hrtime.bigint();
    const { value: r, warns: w2 } = withWarnings(() => E.renderSync(song, { instruments: I, tailSec: 1 }));
    const sec = Number(process.hrtime.bigint() - t0) / 1e9;
    assert.deepEqual(w1.concat(w2), [], g + ': warnings');
    assert.equal(r.length, E.tickToSample(song, song.totalTicks, 44100) + 44100);
    const ceil = Math.pow(10, song.master.ceilingDb / 20);
    let pk = 0;
    for (let i = 0; i < r.length; i++) {
      const a = r.left[i], b = r.right[i];
      if (!(Math.abs(a) <= 1) || !(Math.abs(b) <= 1)) assert.fail(g + ': non-finite or > 1 at ' + i);
      if (Math.abs(a) > pk) pk = Math.abs(a);
      if (Math.abs(b) > pk) pk = Math.abs(b);
    }
    assert.ok(pk <= ceil + 1e-7, g + ': peak ' + db(pk).toFixed(3));
    assert.ok(r.rmsDb > -30, g + ': audible (' + r.rmsDb.toFixed(1) + ' dB)');
    const s20 = E.tickToSample(song, song.totalTicks, 44100);
    for (const t of song.tracks) {
      const n = t.notes.filter((x) => x.tick < song.totalTicks).length;
      if (!n) continue;
      const m = r.meters.tracks[t.id];
      let mx = 0;
      for (let k = 0; k < Math.ceil(s20 / 1024); k++) if (m[k] > mx) mx = m[k];
      assert.ok(mx > 0, g + ': track ' + t.id + ' (' + t.instrument + ') is silent with ' + n + ' notes');
    }
    rows.push(g + ' ' + sec.toFixed(2) + ' s');
  }
  console.log('# 20 s renders: ' + rows.join(', '));
});

test('full songs: deterministic (sync = async with other chunks), loudness target, ceiling, seam without clicks', { skip }, async () => {
  for (const g of ['boomBap', 'lofi', 'punk']) {
    const song = C.compose({ seed: 'integra', genre: g, mood: 'auto', vibe: 'auto', length: 'short' });
    const t0 = process.hrtime.bigint();
    const r = E.renderSync(song, { instruments: I });
    const sec = Number(process.hrtime.bigint() - t0) / 1e9;
    const a = await E.render(song, { instruments: I, _chunkSamples: 128 * 37 });
    for (const [x, y, nm] of [[r.left, a.left, 'L'], [r.right, a.right, 'R']]) {
      assert.equal(x.length, y.length);
      for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) assert.fail(g + ': async differs at ' + nm + i);
    }
    assert.equal(r.makeupDb, a.makeupDb);
    for (let i = 0; i < r.loopSeam.left.length; i++) if (r.loopSeam.left[i] !== a.loopSeam.left[i]) assert.fail(g + ': seam differs at ' + i);
    // the same song JSON (round trip) renders the same audio
    const b = E.renderSync(JSON.parse(JSON.stringify(song)), { instruments: I, loopSeam: false });
    for (let i = 0; i < r.length; i += 97) if (r.left[i] !== b.left[i]) assert.fail(g + ': JSON round trip differs at ' + i);
    // levels: reported loudness is the measured one; target within ±1 dB unless make-up hit +9 (§9.1)
    const m = FX.createLoudness(44100);
    m.add(r.left, r.right, r.length, 0);
    assert.ok(Math.abs(m.result() - r.rmsDb) < 1e-6);
    const target = song.master.targetRmsDb;
    assert.ok(r.makeupDb >= -6 && r.makeupDb <= 9, g + ': makeup ' + r.makeupDb);
    assert.ok(r.rmsDb <= target + 1, g + ': too loud ' + r.rmsDb.toFixed(2));
    assert.ok(r.rmsDb >= target - 1 || r.makeupDb >= 9 - 1e-9, g + ': ' + r.rmsDb.toFixed(2) + ' dB for ' + target + ' with make-up ' + r.makeupDb.toFixed(2));
    const ceil = Math.pow(10, song.master.ceilingDb / 20);
    assert.ok(r.peak <= ceil + 1e-7, g + ': peak');
    for (let k = 0; k < r.loopSeam.left.length; k++) {
      const p = Math.max(Math.abs(r.left[r.loopStartSample + k] + r.loopSeam.left[k]), Math.abs(r.right[r.loopStartSample + k] + r.loopSeam.right[k]));
      if (!(p <= 1)) assert.fail(g + ': looped output out of range at ' + k);
    }
    // seam: the wrapped output has no click at the jump
    assert.ok(r.loopSeam && r.loopSeam.startSample === r.loopStartSample, g + ': seam present');
    const click = wrapClick(r, true), naive = wrapClick(r, false);
    assert.ok(click < 1.5, g + ': click ratio at the loop jump ' + click.toFixed(2) + ' (without seam ' + naive.toFixed(2) + ')');
    console.log('# ' + g + ': ' + r.durationSec.toFixed(1) + ' s in ' + sec.toFixed(2) + ' s; loudness ' + r.rmsDb.toFixed(2) + ' dB (target ' + target +
      ', make-up ' + r.makeupDb.toFixed(2) + '); peak ' + db(r.peak).toFixed(2) + ' dBFS; wrap click ' + click.toFixed(2) + ' (naive ' + naive.toFixed(2) + ')');
  }
});

test('browser-style load of every module (vm, no module) renders the same audio as Node', { skip }, () => {
  const ctx = { console };
  vm.createContext(ctx);
  for (const f of LOAD_ORDER) vm.runInContext(fs.readFileSync(path.join(JS, f + '.js'), 'utf8'), ctx, { filename: f + '.js' });
  const HD = ctx.HD;
  for (const k of ['RNG', 'Theory', 'Genres', 'Composer', 'DSP', 'Instruments', 'FX', 'Engine', 'Export']) assert.ok(HD[k], 'HD.' + k);
  const params = { seed: 'vm-load', genre: 'house', mood: 'auto', vibe: 'auto', length: 'short' };
  const sv = HD.Composer.compose(params), sn = C.compose(params);
  assert.equal(JSON.stringify(sv), JSON.stringify(sn), 'same song in the browser-style load');
  sv.totalTicks = sn.totalTicks = Math.round(E.secToTick(sn, 12));
  const rv = HD.Engine.renderSync(sv, { instruments: HD.Instruments, tailSec: 0.5 });
  const rn = E.renderSync(sn, { instruments: I, tailSec: 0.5 });
  assert.equal(rv.length, rn.length);
  for (let i = 0; i < rn.length; i++) if (rv.left[i] !== rn.left[i] || rv.right[i] !== rn.right[i]) assert.fail('vm render differs at ' + i);
  const wav = new Uint8Array(HD.Export.toWAV(rv));
  assert.deepEqual(wav.subarray(0, 64), new Uint8Array(X.toWAV(rn)).subarray(0, 64));
});

test('stems of a real song: one file per unmuted track, equal lengths, numbered names, LEIA-ME last', { skip }, async () => {
  const song = C.compose({ seed: 'integra-stems', genre: 'synthwave', mood: 'auto', vibe: 'auto', length: 'short' });
  song.totalTicks = Math.round(E.secToTick(song, 16));
  const mute = song.tracks[song.tracks.length - 1].id;
  const res = await X.renderStems(song, { instruments: I, mutes: { [mute]: true }, grouped: false });
  const wavs = res.files.filter((f) => f.name.endsWith('.wav'));
  assert.equal(wavs.length, song.tracks.length - 1);
  assert.equal(res.files[res.files.length - 1].name, 'LEIA-ME.txt');
  const lens = new Set(wavs.map((f) => f.data.length));
  assert.equal(lens.size, 1, 'equal lengths');
  wavs.forEach((f, i) => assert.match(f.name, new RegExp('^' + String(i + 1).padStart(2, '0') + '-[a-z0-9-]+\\.wav$')));
});
