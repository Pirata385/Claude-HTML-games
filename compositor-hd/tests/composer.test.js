'use strict';
// Tests for HD.Composer (js/composer.js). Run: cd compositor-hd && node --test tests/composer.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Composer = require('../js/composer.js');
const T = require('../js/theory.js');
const G = require('../js/genres.js');

const mod12 = (n) => ((n % 12) + 12) % 12;
const LENS = ['short', 'medium', 'long'];
const TRANSITIONS = ['none', 'riser', 'build', 'drop', 'impact', 'cut', 'fadeIn'];
const MONO = ['bass', 'lead', 'counter', 'vox'];
const GM_DRUMS = new Set(Object.values(G.DRUM_LANES).concat([29, 31, 35, 36, 37, 38, 39, 42, 43, 44, 46, 47, 49, 50, 51, 52, 53, 54, 56, 62, 63, 64, 70]));
const BUS_IDS = ['drums', 'bass', 'music', 'lead', 'fx'];
const AUTO_RE = /^(track:[a-z0-9]+\.(volumeDb|pan|lpf|hpf|send\.reverb|send\.delay)|bus:(drums|bass|music|lead|fx)\.(lpf|hpf|volumeDb)|master\.(volumeDb|hpf))$/;

const cache = new Map();
function song(p) {
  const k = JSON.stringify(p);
  if (!cache.has(k)) cache.set(k, Composer.compose(p));
  return cache.get(k);
}
const POOL = [];
for (const genre of G.GENRE_IDS) for (const length of LENS) for (const i of [0, 1]) POOL.push({ seed: 'pool-' + i + '-' + genre + '-' + length, genre, length });
// every mood and every vibe, spread over the genres
const MV = [];
G.MOOD_IDS.forEach((mood, i) => G.VIBE_IDS.forEach((vibe, j) => MV.push({ seed: 'mv-' + i + '-' + j, genre: G.GENRE_IDS[(i * 10 + j) % 15], mood, vibe, length: LENS[(i + j) % 3] })));

function isR3(x) { return Math.round(x * 1000) / 1000 === x; }
function walkNumbers(o, fn, p) {
  if (typeof o === 'number') { fn(o, p); return; }
  if (Array.isArray(o)) { o.forEach((x, i) => walkNumbers(x, fn, p + '[' + i + ']')); return; }
  if (o && typeof o === 'object') for (const k of Object.keys(o)) walkNumbers(o[k], fn, p + '.' + k);
}
function num(x, lo, hi, what) { assert.ok(typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi, what + ' = ' + x); }
function checkEQ(eq, what) {
  num(eq.hpf, 0, 20000, what + '.hpf'); num(eq.lpf, 0, 22000, what + '.lpf');
  num(eq.low.f, 20, 20000, what); num(eq.low.g, -24, 24, what);
  num(eq.mid.f, 20, 20000, what); num(eq.mid.g, -24, 24, what); num(eq.mid.q, 0.1, 20, what);
  num(eq.high.f, 20, 20000, what); num(eq.high.g, -24, 24, what);
}
function checkComp(c, what) {
  if (c === null) return;
  num(c.thresholdDb, -60, 0, what); num(c.ratio, 1, 20, what); num(c.attackMs, 0, 500, what); num(c.releaseMs, 1, 3000, what);
  num(c.kneeDb, 0, 24, what); num(c.makeupDb, -12, 24, what);
}
function checkDuck(d, what, trackIds) {
  if (d === null) return;
  assert.equal(d.source, 'drums', what);
  assert.ok(trackIds.includes('drums'), what + ' source track exists');
  assert.ok(Array.isArray(d.notes) && d.notes.length, what);
  num(d.depth, 0, 1, what); num(d.attackMs, 0, 100, what); num(d.holdMs, 0, 500, what); num(d.releaseBeats, 0.05, 4, what);
}
function checkDrive(d, what) {
  if (d === null) return;
  assert.ok(['soft', 'tape', 'hard', 'bit'].includes(d.type), what);
  num(d.drive, 0, 1, what); num(d.mix, 0, 1, what);
}

// Song v2 schema (§4)
function validate(s) {
  assert.equal(s.format, 'hd-song');
  assert.equal(s.version, 2);
  assert.equal(s.generator, 'compositor-hd/1');
  assert.ok(typeof s.seed === 'string' && s.seed.length);
  const p = s.params;
  for (const k of ['seed', 'genre', 'mood', 'vibe', 'tonic', 'mode', 'bpm', 'length', 'energy', 'complexity']) assert.ok(p[k] !== undefined && p[k] !== 'auto', 'param ' + k);
  assert.equal(p.seed, s.seed);
  assert.ok(G.GENRE_IDS.includes(s.genre) && p.genre === s.genre);
  assert.ok(G.MOOD_IDS.includes(s.mood) && p.mood === s.mood);
  assert.ok(G.VIBE_IDS.includes(s.vibe) && p.vibe === s.vibe);
  assert.deepEqual(s.labels, { genre: G.GENRES[s.genre].label, mood: G.MOODS[s.mood].label, vibe: G.VIBES[s.vibe].label });
  assert.ok(typeof s.title === 'string' && s.title.length > 2 && !/undefined|null|NaN/.test(s.title));
  assert.ok(Number.isInteger(s.tonic) && s.tonic >= 0 && s.tonic <= 11 && p.tonic === s.tonic);
  assert.ok(T.MODES[s.mode] && T.MODES[s.mode].heptatonic && p.mode === s.mode);
  assert.equal(s.keyName, T.keyName(s.tonic, s.mode));
  assert.ok(Number.isInteger(s.bpm) && s.bpm >= 60 && s.bpm <= 200 && p.bpm === s.bpm);
  assert.ok(LENS.includes(p.length));
  num(p.energy, 0, 1, 'energy'); num(p.complexity, 0, 1, 'complexity');
  const ts = JSON.stringify(s.timeSig);
  assert.ok(['[4,4]', '[6,8]', '[12,8]'].includes(ts), ts);
  assert.equal(s.ticksPerBeat, 96);
  assert.equal(s.ticksPerBar, { '[4,4]': 384, '[6,8]': 288, '[12,8]': 576 }[ts]);
  assert.equal(s.stepsPerBar, { '[4,4]': 16, '[6,8]': 12, '[12,8]': 24 }[ts]);
  num(s.swing.amount, 0, 0.5, 'swing'); assert.ok(s.swing.unit === 16 || s.swing.unit === 8);
  assert.ok(Number.isInteger(s.totalTicks) && s.totalTicks > 0 && s.totalTicks % s.ticksPerBar === 0);
  assert.ok(Math.abs(s.durationSec - s.totalTicks / 96 * 60 / s.bpm) < 0.002);
  if (s.loop !== null) {
    assert.ok(Number.isInteger(s.loop.startTick) && Number.isInteger(s.loop.endTick) && s.loop.startTick < s.loop.endTick && s.loop.endTick <= s.totalTicks);
    assert.equal(s.loop.startTick % s.ticksPerBar, 0); assert.equal(s.loop.endTick % s.ticksPerBar, 0);
  }
  // sections
  let t = 0;
  const ids = new Set();
  s.sections.forEach((sec, i) => {
    assert.ok(G.SECTION_TYPES[sec.type], sec.type);
    assert.ok(!ids.has(sec.id)); ids.add(sec.id);
    assert.ok(sec.id.startsWith(sec.type));
    assert.ok(sec.label.startsWith(G.SECTION_TYPES[sec.type].label));
    assert.equal(sec.index, i);
    assert.equal(sec.startTick, t);
    assert.equal(sec.lengthTicks, sec.bars * s.ticksPerBar);
    num(sec.energy, 0.1, 1, 'section energy');
    assert.ok(Number.isInteger(sec.tonic) && sec.tonic >= 0 && sec.tonic < 12 && T.MODES[sec.mode]);
    assert.ok(TRANSITIONS.includes(sec.transitionIn), sec.transitionIn);
    let ct = sec.startTick;
    for (const c of sec.chords) {
      assert.equal(c.startTick, ct, 'chords contiguous');
      assert.ok(c.durTicks > 0 && Number.isInteger(c.durTicks));
      ct += c.durTicks;
      assert.ok(typeof c.roman === 'string' && typeof c.symbol === 'string' && T.CHORD_QUALITIES[c.quality]);
      assert.deepEqual(c.pcs, T.chordPcs(c.root, c.quality));
      assert.ok(['T', 'PD', 'D', 'X'].includes(c.func));
    }
    assert.equal(ct, sec.startTick + sec.lengthTicks, 'chords cover the section');
    t += sec.lengthTicks;
  });
  assert.equal(t, s.totalTicks);
  assert.equal(s.energyCurve.length, s.sections.length + 1);
  assert.deepEqual(s.energyCurve[s.energyCurve.length - 1].tick, s.totalTicks);
  // tracks
  assert.ok(s.tracks.length >= 3 && s.tracks.length <= 12);
  const order = s.tracks.map((tr) => G.ROLE_ORDER.indexOf(tr.id));
  for (let i = 1; i < order.length; i++) assert.ok(order[i] > order[i - 1], 'track order');
  const trackIds = s.tracks.map((tr) => tr.id);
  for (const tr of s.tracks) {
    assert.ok(order.every((x) => x >= 0));
    assert.equal(tr.role, tr.id === 'chords2' ? 'chords' : tr.id);
    assert.equal(tr.name, G.ROLES[tr.role].label + (tr.id === 'chords2' ? ' 2' : ''));
    assert.equal(tr.bus, G.ROLES[tr.role].bus);
    if (tr.role === 'drums') assert.ok(G.KIT_KEYS.includes(tr.instrument), tr.instrument);
    else assert.ok(G.INSTRUMENT_KEYS.includes(tr.instrument), tr.instrument);
    assert.equal(typeof tr.params, 'object');
    const m = tr.mix;
    num(m.volumeDb, -40, 6, tr.id + ' volume'); num(m.pan, -1, 1, 'pan'); num(m.width, 0, 1.5, 'width');
    num(m.sends.reverb, 0, 1, 'send'); num(m.sends.delay, 0, 1, 'send');
    checkEQ(m.eq, tr.id + '.eq'); checkDrive(m.drive, tr.id); checkComp(m.comp, tr.id); checkDuck(m.duck, tr.id, trackIds);
    let prev = null;
    for (const n of tr.notes) {
      assert.ok(Number.isInteger(n.tick) && Number.isInteger(n.dur) && Number.isInteger(n.midi), tr.id + ' ints');
      assert.ok(n.dur >= 1 && n.tick >= 0 && n.tick + n.dur <= s.totalTicks, tr.id + ' bounds');
      assert.ok(n.midi >= 0 && n.midi <= 127);
      num(n.vel, 0, 1, 'vel');
      if (prev) assert.ok(n.tick > prev.tick || (n.tick === prev.tick && n.midi > prev.midi), tr.id + ' sorted, no duplicates');
      if (prev && MONO.includes(tr.role)) assert.ok(n.tick > prev.tick && prev.tick + prev.dur <= n.tick, tr.id + ' mono');
      if (s.loop) {
        assert.ok(!(n.tick < s.loop.endTick && n.tick + n.dur > s.loop.endTick), 'cut at loop end');
        assert.ok(!(n.tick < s.loop.startTick && n.tick + n.dur > s.loop.startTick), 'cut at loop start');
      }
      if (tr.role === 'drums') { assert.ok(GM_DRUMS.has(n.midi), 'GM drum ' + n.midi); assert.ok(n.dur <= 24); }
      for (const k of Object.keys(n)) assert.ok(['tick', 'dur', 'midi', 'vel', 'glide', 'accent', 'pm', 'dead', 'bend', 'vib', 'vowel'].includes(k), 'note field ' + k);
      for (const k of ['glide', 'accent', 'pm', 'dead']) if (n[k] !== undefined) assert.equal(n[k], true);
      if (n.vib !== undefined) num(n.vib, 0, 1, 'vib');
      if (n.vowel !== undefined) assert.ok(Number.isInteger(n.vowel) && n.vowel >= 0 && n.vowel <= 4);
      if (n.bend !== undefined) assert.ok(n.bend !== 0 && Math.abs(n.bend) <= 24);
      prev = n;
    }
  }
  for (const lane of s.automation) {
    assert.ok(AUTO_RE.test(lane.target), lane.target);
    if (lane.target.startsWith('track:')) assert.ok(trackIds.includes(lane.target.slice(6).split('.')[0]), lane.target);
    assert.ok(['lin', 'exp'].includes(lane.curve));
    assert.ok(lane.points.length >= 2);
    for (let i = 0; i < lane.points.length; i++) {
      const [tk, v] = lane.points[i];
      assert.ok(Number.isInteger(tk) && tk >= 0 && tk <= s.totalTicks && Number.isFinite(v));
      if (i) assert.ok(tk >= lane.points[i - 1][0]);
    }
  }
  assert.deepEqual(Object.keys(s.buses).sort(), BUS_IDS.slice().sort());
  for (const b of BUS_IDS) { const bus = s.buses[b]; num(bus.volumeDb, -40, 12, b); checkEQ(bus.eq, b); checkComp(bus.comp, b); checkDrive(bus.drive, b); checkDuck(bus.duck, b, trackIds); }
  const rv = s.fx.reverb;
  assert.ok(['room', 'plate', 'hall'].includes(rv.type));
  num(rv.decaySec, 0.1, 10, 'decay'); num(rv.size, 0.5, 1.6, 'size'); num(rv.predelayMs, 0, 200, 'pre'); num(rv.damping, 500, 20000, 'damp');
  num(rv.hpf, 0, 2000, 'rhpf'); num(rv.width, 0, 1, 'rwidth'); num(rv.returnDb, -40, 6, 'return'); checkDuck(rv.duck, 'reverb', trackIds);
  const dl = s.fx.delay;
  assert.ok([0.25, 0.5, 0.75, 1, 0.333].includes(dl.beats));
  num(dl.feedback, 0, 0.7, 'fb'); num(dl.lpf, 200, 20000, 'dlpf'); num(dl.hpf, 0, 5000, 'dhpf'); assert.equal(typeof dl.pingPong, 'boolean'); num(dl.returnDb, -40, 6, 'dret');
  const ms = s.master;
  num(ms.eq.low.f, 20, 500, 'mlow'); num(ms.eq.low.g, -12, 12, 'mlowg'); num(ms.eq.high.f, 1000, 20000, 'mhigh'); num(ms.eq.high.g, -12, 12, 'mhighg');
  checkComp(ms.glue, 'glue');
  if (ms.tape !== null) num(ms.tape.drive, 0, 1, 'tape');
  if (ms.lofi !== null) num(ms.lofi.amount, 0, 1, 'lofi');
  num(ms.width, 0, 1.5, 'mwidth'); num(ms.targetRmsDb, -20, -6, 'rms'); assert.equal(ms.ceilingDb, -1);
  assert.equal(typeof s.stats, 'object');
  // numbers rounded to 3 decimals
  walkNumbers(s, (x, pth) => assert.ok(isR3(x), 'not r3 at ' + pth + ': ' + x), 'song');
}

test('API surface', () => {
  assert.equal(Composer.TPB, 96);
  assert.equal(Composer.VERSION, 1);
  for (const f of ['compose', 'resolveParams', 'analyze']) assert.equal(typeof Composer[f], 'function');
  assert.throws(() => Composer.compose(), /Composer.compose: parâmetros ausentes/);
  assert.throws(() => Composer.compose(null), /parâmetros ausentes/);
  assert.throws(() => Composer.compose({ seed: '  ' }), /Composer.compose: a semente não pode ser vazia/);
  assert.throws(() => Composer.compose({}), /semente/);
});

test('resolveParams: autos, explicit values, invalid enums, clamping', () => {
  const r = Composer.resolveParams({ seed: 'auto-1' });
  assert.ok(G.GENRE_IDS.includes(r.genre) && G.MOOD_IDS.includes(r.mood) && G.VIBE_IDS.includes(r.vibe));
  assert.ok(r.tonic >= 0 && r.tonic < 12 && T.MODES[r.mode].heptatonic && r.length === 'medium' && r.complexity === 0.5);
  assert.ok(r.energy >= 0.15 && r.energy <= 0.95);
  const s = song({ seed: 'auto-1' });
  for (const k of ['genre', 'mood', 'vibe', 'tonic', 'mode', 'bpm', 'energy']) assert.equal(s.params[k], r[k], k);
  assert.equal(s.stats.meter, r.meter);
  const e = Composer.resolveParams({ seed: 'x', genre: 'trap', mood: 'sombrio', vibe: 'noite', tonic: 6, mode: 'phrygian', bpm: 142, length: 'long', energy: 0.7, complexity: 0.9 });
  assert.deepEqual([e.genre, e.mood, e.vibe, e.tonic, e.mode, e.bpm, e.length, e.energy, e.complexity], ['trap', 'sombrio', 'noite', 6, 'phrygian', 142, 'long', 0.7, 0.9]);
  const bad = Composer.resolveParams({ seed: 'x', genre: 'polka', mood: 'auto', vibe: 'lua', mode: 'majorPentatonic', length: 'xl', bpm: 999, energy: 4, complexity: -2, tonic: 14 });
  assert.ok(G.GENRE_IDS.includes(bad.genre) && G.VIBE_IDS.includes(bad.vibe) && T.MODES[bad.mode].heptatonic);
  assert.equal(bad.length, 'medium'); assert.equal(bad.bpm, 200); assert.equal(bad.energy, 1); assert.equal(bad.complexity, 0); assert.equal(bad.tonic, 2);
  assert.equal(Composer.resolveParams({ seed: 'x', bpm: '30' }).bpm, 60);
  // same seed, different explicit genre -> same auto forks per concern (auto genre does not leak)
  const a = Composer.resolveParams({ seed: 'k', genre: 'house' }), b = Composer.resolveParams({ seed: 'k', genre: 'house', complexity: 1 });
  assert.equal(a.mood, b.mood); assert.equal(a.bpm, b.bpm);
  // the user's mode is accepted even outside the genre's modes
  assert.equal(Composer.resolveParams({ seed: 'x', genre: 'metal', mode: 'lydian' }).mode, 'lydian');
  // funk 150 variant follows an explicit tempo
  assert.equal(Composer.resolveParams({ seed: 'x', genre: 'funkCarioca', bpm: 150 }).variant, 'v150');
  assert.equal(Composer.resolveParams({ seed: 'x', genre: 'funkCarioca', bpm: 130 }).variant, 'base');
});

test('determinism: identical JSON for identical parameters', () => {
  for (const p of [{ seed: 'det-a' }, { seed: 'det-b', genre: 'metal', length: 'long' }, { seed: 'det-c', genre: 'lofi', mood: 'relaxado', vibe: 'chuva' }, { seed: 'det-d', genre: 'edm', energy: 0.9, complexity: 0.8 }]) {
    const a = JSON.stringify(Composer.compose(p));
    const b = JSON.stringify(Composer.compose(JSON.parse(JSON.stringify(p))));
    assert.equal(a, b);
  }
  assert.notEqual(JSON.stringify(Composer.compose({ seed: 'det-a', genre: 'pop' }).tracks), JSON.stringify(Composer.compose({ seed: 'det-a2', genre: 'pop' }).tracks));
});

test('schema §4 for all genres x lengths (pool) and every mood x vibe', () => {
  for (const p of POOL) validate(song(p));
  for (const p of MV) validate(song(p));
});

test('durations stay inside the length range for every genre', () => {
  for (const p of POOL) {
    const s = song(p);
    const L = G.LENGTHS[p.length];
    assert.ok(s.durationSec >= L.range[0] && s.durationSec <= L.range[1], p.genre + ' ' + p.length + ' ' + s.durationSec);
  }
  for (const genre of G.GENRE_IDS) {
    for (const length of LENS) {
      for (const bpm of [G.GENRES[genre].bpm[0], G.GENRES[genre].bpm[1]]) {
        const s = song({ seed: 'dur-' + genre, genre, length, bpm });
        const L = G.LENGTHS[length];
        assert.ok(s.durationSec >= L.range[0] && s.durationSec <= L.range[1], genre + ' ' + length + ' @' + bpm + ' ' + s.durationSec);
      }
    }
  }
});

test('instrument keys only from §8; ranges respected; mono roles clean', () => {
  for (const p of POOL.concat(MV)) {
    const s = song(p);
    const st = s.stats;
    for (const id of Object.keys(st.outOfRange)) assert.equal(st.outOfRange[id], 0, p.genre + ' ' + id + ' out of range');
    for (const id of Object.keys(st.monoOverlaps)) assert.equal(st.monoOverlaps[id], 0, p.genre + ' ' + id + ' overlaps');
    for (const tr of s.tracks) {
      const r = G.INSTRUMENT_RANGES[tr.instrument];
      if (r && tr.role !== 'drums') for (const n of tr.notes) assert.ok(n.midi >= r[0] && n.midi <= r[1], tr.instrument + ' ' + n.midi);
      if (tr.role === 'bass') for (const n of tr.notes) assert.ok(n.midi >= 24 && n.midi <= 60);
    }
    for (const id of MONO) if (st.polyphonyMax[id] !== undefined) assert.equal(st.polyphonyMax[id], 1, id);
  }
});

test('lead metrics (§7.3): chord tones on beats, steps, leaps, tritones, recovery, key, hook repetition', () => {
  const byGenre = {};
  for (const p of POOL.concat(MV)) {
    const s = song(p);
    const st = s.stats;
    const c = p.genre + ' ' + p.seed;
    assert.ok(st.strongBeatChordToneRatio >= 0.7, c + ' strong ' + st.strongBeatChordToneRatio);
    if (s.stats.leadMode === 'topline') assert.ok(st.stepRatio >= 0.5, c + ' step ' + st.stepRatio);
    assert.ok(st.maxLeap <= 12, c + ' leap ' + st.maxLeap);
    assert.equal(st.tritoneLeaps, 0, c);
    assert.equal(st.outOfKeyUnjustified, 0, c);
    assert.ok(st.hookRepeatRatio >= 0.8, c + ' hook ' + st.hookRepeatRatio);
    (byGenre[p.genre] = byGenre[p.genre] || []).push(st.leapRecoveryRatio);
  }
  let all = [];
  for (const g of Object.keys(byGenre)) {
    const v = byGenre[g];
    all = all.concat(v);
    const avg = v.reduce((a, b) => a + b, 0) / v.length;
    assert.ok(avg >= 0.7, g + ' leap recovery ' + avg);
  }
  assert.ok(all.reduce((a, b) => a + b, 0) / all.length >= 0.85);
});

test('hook is memorised: identical in every chorus but the last (topline pop)', () => {
  for (const seed of ['hk1', 'hk2', 'hk3']) {
    const s = song({ seed, genre: 'pop', length: 'medium' });
    const lead = s.tracks.find((t) => t.id === 'lead').notes;
    const ch = s.sections.filter((x) => x.type === 'chorus');
    assert.ok(ch.length >= 3);
    const rel = (sec) => lead.filter((n) => n.tick >= sec.startTick && n.tick < sec.startTick + sec.lengthTicks).map((n) => (n.tick - sec.startTick) + ':' + n.midi);
    const ref = rel(ch[0]);
    assert.ok(ref.length >= 12, 'hook has notes');
    for (let i = 1; i < ch.length - 1; i++) {
      const cur = rel(ch[i]);
      const same = cur.filter((k) => ref.includes(k)).length;
      assert.ok(same / Math.max(1, cur.length) >= 0.9, seed + ' chorus ' + (i + 1));
    }
    assert.equal(s.stats.hookRepeatRatio >= 0.9, true);
  }
});

test('complexity keeps title, form, drums and duration but changes the parts; energy keeps title and form', () => {
  for (const genre of ['pop', 'trap', 'metal', 'house', 'lofi', 'funkCarioca']) {
    const a = song({ seed: 'cx', genre, complexity: 0 });
    const b = song({ seed: 'cx', genre, complexity: 1 });
    assert.equal(a.title, b.title);
    assert.equal(a.stats.sections, b.stats.sections);
    assert.deepEqual(a.tracks.find((t) => t.id === 'drums').notes, b.tracks.find((t) => t.id === 'drums').notes, genre + ' drums');
    assert.equal(a.durationSec, b.durationSec);
    assert.ok(JSON.stringify(a.tracks) !== JSON.stringify(b.tracks), genre + ': complexity changes some part');
    const lo = song({ seed: 'cx', genre, energy: 0.2 });
    const hi = song({ seed: 'cx', genre, energy: 0.95 });
    assert.equal(lo.title, hi.title);
    assert.equal(lo.stats.sections, hi.stats.sections);
    const hits = (x) => x.tracks.find((t) => t.id === 'drums').notes.length;
    assert.ok(hits(hi) > hits(lo), genre + ' energy raises drum density');
  }
});

test('form, loop, turnaround and ending', () => {
  for (const p of POOL) {
    const s = song(p);
    assert.equal(s.stats.finalChordIsTonic, true, p.genre);
    assert.ok(s.sections[0].type === 'intro' && s.sections[s.sections.length - 1].type === 'outro');
    assert.ok(s.loop, 'loop');
    assert.equal(s.loop.startTick, s.sections[1].startTick);
    assert.equal(s.loop.endTick, s.sections[s.sections.length - 1].startTick);
    const L = s.stats.loop;
    assert.equal(L.barAligned, true);
    // turnaround: the loop's last chord leads into its first chord by fifth or step
    const rel = mod12(L.endRoot - L.startRoot);
    assert.ok([7, 11, 1, 2, 10].includes(rel), p.genre + ' turnaround ' + L.endChord + ' -> ' + L.startChord);
    // ids / labels
    const chorus2 = s.sections.filter((x) => x.type === 'chorus')[1];
    if (chorus2) { assert.equal(chorus2.id, 'chorus2'); assert.equal(chorus2.label, 'Refrão 2'); }
  }
  // fade endings automate the master (or every track but the texture in lo-fi)
  const pop = song({ seed: 'end', genre: 'pop' });
  assert.ok(pop.automation.some((l) => l.target === 'master.volumeDb' && l.points[l.points.length - 1][1] === -40));
  const lofi = song({ seed: 'end', genre: 'lofi' });
  assert.ok(lofi.automation.some((l) => l.target === 'track:lead.volumeDb' || l.target === 'track:chords.volumeDb'));
  assert.ok(!lofi.automation.some((l) => l.target === 'track:texture.volumeDb'));
  // big ending: crash in the last bar; cut: a single kick, then silence
  const rock = song({ seed: 'end', genre: 'rock' });
  const lastBar = rock.totalTicks - rock.ticksPerBar;
  assert.ok(rock.tracks.find((t) => t.id === 'drums').notes.some((n) => n.tick >= lastBar && n.midi === 49));
  const trap = song({ seed: 'end', genre: 'trap' });
  const tl = trap.totalTicks - trap.ticksPerBar;
  const d = trap.tracks.find((t) => t.id === 'drums').notes.filter((n) => n.tick >= tl);
  assert.ok(d.some((n) => n.tick === tl && n.midi === 36) && d.every((n) => n.tick === tl));
});

function drumsIn(s, sec) { return s.tracks.find((t) => t.id === 'drums').notes.filter((n) => n.tick >= sec.startTick && n.tick < sec.startTick + sec.lengthTicks); }

test('genre character (§5.2 signatures)', () => {
  // house: four-on-the-floor in the drop, off-beat bass and stabs
  for (const seed of ['h1', 'h2']) {
    const s = song({ seed, genre: 'house' });
    const drop = s.sections.find((x) => x.type === 'drop');
    const kicks = new Set(drumsIn(s, drop).filter((n) => n.midi === 36).map((n) => n.tick));
    for (let t = drop.startTick; t < drop.startTick + drop.lengthTicks; t += 96) assert.ok(kicks.has(t), 'house 4x4 at ' + t);
    const bass = s.tracks.find((t) => t.id === 'bass').notes.filter((n) => n.tick >= drop.startTick && n.tick < drop.startTick + drop.lengthTicks);
    assert.ok(bass.length && bass.every((n) => Math.abs(((n.tick - drop.startTick) % 96) - 48) <= 12), 'house off-beat bass');
    assert.ok(s.tracks.find((t) => t.id === 'bass').mix.duck, 'sidechain on the bass');
  }
  // trap: rolls on the hats and 808 glides; half-time clap on beat 3
  let rolls = 0, glides = 0;
  for (const seed of ['t1', 't2', 't3']) {
    const s = song({ seed, genre: 'trap', energy: 0.8 });
    const hats = s.tracks.find((t) => t.id === 'drums').notes.filter((n) => n.midi === 42);
    for (let i = 1; i < hats.length; i++) if (hats[i].tick - hats[i - 1].tick < 24 && hats[i].tick - hats[i - 1].tick > 0) rolls++;
    glides += s.tracks.find((t) => t.id === 'bass').notes.filter((n) => n.glide).length;
    assert.equal(s.tracks.find((t) => t.id === 'bass').instrument, 'bass808');
    const ch = s.sections.find((x) => x.type === 'chorus');
    assert.ok(drumsIn(s, ch).some((n) => n.midi === 39 && (n.tick - ch.startTick) % 384 === 192), 'clap on 3');
  }
  assert.ok(rolls > 10, 'trap hat rolls ' + rolls);
  assert.ok(glides > 0, 'trap 808 glides');
  // metal: double kick at high energy, palm mutes, dark modes
  const m = song({ seed: 'm1', genre: 'metal', energy: 0.92 });
  const mc = m.sections.find((x) => x.type === 'chorus');
  const bars = {};
  for (const n of drumsIn(m, mc)) if (n.midi === 36) { const b = Math.floor((n.tick - mc.startTick) / m.ticksPerBar); bars[b] = (bars[b] || 0) + 1; }
  assert.ok(Object.values(bars).some((c) => c >= 12), 'metal double kick');
  assert.ok(m.tracks.find((t) => t.id === 'chords').notes.some((n) => n.pm), 'palm-muted chugs');
  assert.ok(['aeolian', 'phrygian', 'harmonicMinor', 'phrygianDominant'].includes(song({ seed: 'm2', genre: 'metal' }).mode));
  // punk >= 160 BPM with downstroke eighths
  for (const seed of ['p1', 'p2', 'p3']) assert.ok(song({ seed, genre: 'punk' }).bpm >= 160);
  // lo-fi: swing and texture
  for (const seed of ['l1', 'l2']) {
    const s = song({ seed, genre: 'lofi' });
    assert.ok(s.swing.amount >= 0.14 && s.swing.amount <= 0.28, 'lofi swing ' + s.swing.amount);
    assert.ok(s.tracks.some((t) => t.role === 'texture'), 'lofi texture');
    assert.ok(s.master.lofi && s.master.lofi.amount >= 0.5);
  }
  // funk carioca: congas (tamborzão)
  const f = song({ seed: 'f1', genre: 'funkCarioca' });
  assert.ok(f.tracks.find((t) => t.id === 'drums').notes.filter((n) => n.midi >= 62 && n.midi <= 64).length > 50, 'funk congas');
  // dnb 170-176
  for (const seed of ['d1', 'd2', 'd3']) { const b = song({ seed, genre: 'dnb' }).bpm; assert.ok(b >= 170 && b <= 176); }
  assert.equal(song({ seed: 'd1', genre: 'dnb' }).tracks.find((t) => t.id === 'bass').instrument, 'reese');
  // phonk: cowbell lead in 16ths, distorted 808
  const ph = song({ seed: 'ph', genre: 'phonk' });
  assert.equal(ph.tracks.find((t) => t.id === 'lead').instrument, 'cowbellPhonk');
  assert.ok(ph.tracks.find((t) => t.id === 'bass').params.dist >= 0.7);
  // edm >= 140: half-time drop; build with accelerating snare
  const edm = song({ seed: 'e1', genre: 'edm', bpm: 150 });
  const ed = edm.sections.find((x) => x.type === 'drop');
  assert.ok(drumsIn(edm, ed).some((n) => (n.midi === 39) && (n.tick - ed.startTick) % 384 === 192));
  const b = edm.sections.find((x) => x.type === 'build');
  assert.ok(drumsIn(edm, b).filter((n) => n.midi === 39).length >= 40, 'edm build snare');
  assert.ok(edm.automation.some((l) => l.target === 'bus:music.hpf'));
  // synthwave arp, indie guitar arpeggio
  assert.ok(song({ seed: 's1', genre: 'synthwave' }).tracks.some((t) => t.id === 'arp'));
  const ind = song({ seed: 'i1', genre: 'indieRock' });
  assert.equal(ind.tracks.find((t) => t.id === 'arp').instrument, 'gtrClean');
  assert.ok(ind.tracks.some((t) => t.id === 'chords2'));
  // boom bap: swing and laid-back snare
  const bb = song({ seed: 'b1', genre: 'boomBap' });
  assert.ok(bb.swing.amount >= 0.12);
  // pop: post-chorus vocal chops
  assert.ok(song({ seed: 'po', genre: 'pop' }).tracks.some((t) => t.id === 'vox'));
});

test('moods and vibes audibly change the result', () => {
  let diffMode = 0;
  for (const seed of ['mo1', 'mo2', 'mo3', 'mo4']) {
    const a = song({ seed, genre: 'pop', mood: 'feliz' });
    const b = song({ seed, genre: 'pop', mood: 'sombrio' });
    if (a.mode !== b.mode) diffMode++;
    assert.ok(a.bpm >= b.bpm, 'happier is not slower');
    assert.ok(JSON.stringify(a.tracks) !== JSON.stringify(b.tracks));
  }
  assert.ok(diffMode >= 2, 'feliz vs sombrio changes the mode');
  const minor = (s) => T.MODES[s.mode].intervals[2] === 3;
  let happyMajor = 0, darkMinor = 0;
  for (let i = 0; i < 12; i++) {
    if (!minor(song({ seed: 'mm' + i, genre: 'pop', mood: 'feliz' }))) happyMajor++;
    if (minor(song({ seed: 'mm' + i, genre: 'pop', mood: 'sombrio' }))) darkMinor++;
  }
  // §6 weights: feliz pop is major ~94 %, sombrio pop is minor ~74 %
  assert.ok(happyMajor >= 10 && darkMinor >= 6, happyMajor + ' / ' + darkMinor);
  const rain = song({ seed: 'rain', genre: 'pop', vibe: 'chuva' });
  assert.equal(rain.tracks.find((t) => t.role === 'texture').instrument, 'rain');
  const gym = song({ seed: 'gym', genre: 'trap', vibe: 'academia' });
  const study = song({ seed: 'gym', genre: 'trap', vibe: 'estudo' });
  assert.ok(gym.params.energy > study.params.energy && gym.bpm > study.bpm);
  assert.ok(study.tracks.find((t) => t.id === 'lead').mix.volumeDb < gym.tracks.find((t) => t.id === 'lead').mix.volumeDb);
  const space = song({ seed: 'sp', genre: 'synthwave', vibe: 'espaco' });
  const night = song({ seed: 'sp', genre: 'synthwave', vibe: 'academia' });
  assert.ok(space.fx.reverb.returnDb > night.fx.reverb.returnDb && space.master.width > night.master.width);
});

test('analyze is a pure function of the song', () => {
  const s = song({ seed: 'an', genre: 'rock' });
  const a = Composer.analyze(JSON.parse(JSON.stringify(s)));
  for (const k of ['strongBeatChordToneRatio', 'stepRatio', 'maxLeap', 'tritoneLeaps', 'leapRecoveryRatio', 'outOfKeyUnjustified', 'hookRepeatRatio',
    'noteCount', 'ranges', 'polyphonyMax', 'outOfRange', 'monoOverlaps', 'drumHitsPerBar', 'sections', 'durationSec', 'loop', 'finalChordIsTonic', 'leadMode', 'meter']) {
    assert.ok(a[k] !== undefined, k);
    assert.deepEqual(a[k], s.stats[k], k);
  }
  assert.ok(/^intro:\d+ /.test(a.sections));
});

test('performance: compose well under 500 ms', () => {
  let worst = 0;
  for (const genre of G.GENRE_IDS) {
    const t0 = process.hrtime.bigint();
    Composer.compose({ seed: 'perf-' + genre, genre, length: 'long', complexity: 1, energy: 0.95 });
    worst = Math.max(worst, Number(process.hrtime.bigint() - t0) / 1e6);
  }
  assert.ok(worst < 500, 'worst ' + worst + ' ms');
});

test('loads in a browser-like context (no module) and composes', () => {
  const ctx = { console };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of ['rng.js', 'theory.js', 'genres.js', 'composer.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/' + f), 'utf8'), ctx);
  const s = ctx.HD.Composer.compose({ seed: 'vm', genre: 'house' });
  assert.equal(JSON.stringify(s), JSON.stringify(Composer.compose({ seed: 'vm', genre: 'house' })));
});

test('lint: no Math.random / Date / performance / gaussian / transcendentals in area A files', () => {
  for (const f of ['theory.js', 'genres.js', 'composer.js']) {
    const src = fs.readFileSync(path.join(__dirname, '../js/' + f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert.ok(!/Math\.random|\bDate\b|performance\.now|gaussian|Math\.(sin|cos|tan|exp|log|log2|log10|pow|tanh|atan|cbrt|hypot)\b/.test(src), f);
  }
});
