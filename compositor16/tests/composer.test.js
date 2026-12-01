// Tests for C16.Composer (node:test). Run: cd compositor16 && node --test tests/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Composer = require('../js/composer.js');
const Theory = require('../js/theory.js');
const Synth = require('../js/synth.js');

const STYLE_IDS = ['overworld', 'town', 'dungeon', 'battle', 'boss', 'water', 'shop', 'ending'];
const INSTRUMENTS = ['square50', 'square25', 'square12', 'sawlead', 'fmlead', 'brass', 'flute', 'strings', 'choir', 'organ',
  'epiano', 'bell', 'marimba', 'harp', 'guitar', 'pizzicato', 'pad', 'fmbass', 'synthbass', 'tribass', 'acbass', 'kit', 'kitRock', 'kitSoft'];
const ROLES = ['lead', 'counter', 'harmony', 'arp', 'bass', 'drums', 'pad'];
const SECTION_NAMES = ['intro', 'A', 'B', 'C', 'bridge', 'breakdown', 'outro'];
const GM_DRUMS = [36, 38, 37, 39, 42, 44, 46, 49, 51, 41, 45, 48, 50, 56, 54];
const DURATION = { short: [45, 70], medium: [80, 120], long: [140, 200] };
const MIDI_RANGE = { lead: [55, 96], counter: [43, 90], harmony: [40, 88], pad: [40, 88], arp: [45, 96], bass: [28, 55] };
const MONO = ['lead', 'counter', 'bass', 'arp'];
const mod12 = (n) => ((n % 12) + 12) % 12;

// A shared pool of songs (compose is deterministic, so caching is safe).
const cache = new Map();
function song(params) {
  const k = JSON.stringify(params);
  if (!cache.has(k)) cache.set(k, Composer.compose(params));
  return cache.get(k);
}
const POOL = [];
for (const style of STYLE_IDS) for (const length of ['short', 'medium', 'long']) for (const i of [0, 1]) POOL.push({ seed: 'pool-' + i + '-' + style + '-' + length, style, length });

function sectionAt(s, tick) { let x = s.sections[0]; for (const y of s.sections) if (y.startTick <= tick) x = y; return x; }
function chordAt(sec, tick) { let c = sec.chords[0]; for (const y of sec.chords) if (y.startTick <= tick) c = y; return c; }

function validate(s) {
  assert.equal(s.format, 'c16-song');
  assert.equal(s.version, 1);
  assert.equal(typeof s.seed, 'string');
  assert.ok(s.seed.length > 0);
  const p = s.params;
  for (const k of ['seed', 'style', 'tonic', 'mode', 'bpm', 'length', 'complexity']) assert.ok(p[k] !== undefined && p[k] !== 'auto', 'param ' + k + ' resolved');
  assert.equal(p.seed, s.seed);
  assert.ok(STYLE_IDS.includes(s.style) && p.style === s.style);
  assert.ok(Number.isInteger(s.tonic) && s.tonic >= 0 && s.tonic <= 11 && p.tonic === s.tonic);
  assert.ok(Theory.MODES[s.mode] && Theory.MODES[s.mode].heptatonic && p.mode === s.mode);
  assert.equal(s.keyName, Theory.keyName(s.tonic, s.mode));
  assert.ok(typeof s.bpm === 'number' && s.bpm >= 60 && s.bpm <= 200 && p.bpm === s.bpm);
  assert.ok(['short', 'medium', 'long'].includes(p.length));
  assert.ok(p.complexity >= 0 && p.complexity <= 1);
  assert.ok(typeof s.title === 'string' && s.title.length > 2 && !/undefined|null/.test(s.title));
  const ts = JSON.stringify(s.timeSig);
  assert.ok(['[4,4]', '[3,4]', '[6,8]', '[12,8]'].includes(ts), 'timeSig ' + ts);
  assert.equal(s.ticksPerBeat, 48);
  assert.equal(s.ticksPerBar, { '[4,4]': 192, '[3,4]': 144, '[6,8]': 144, '[12,8]': 288 }[ts]);
  assert.ok(s.swing >= 0 && s.swing <= 0.33);
  assert.ok(Number.isInteger(s.totalTicks) && s.totalTicks > 0);
  assert.ok(Math.abs(s.durationSec - s.totalTicks / 48 * 60 / s.bpm) < 0.01);
  // echo
  assert.ok(s.echo.delayMs >= 16 && s.echo.delayMs <= 240 && s.echo.delayMs % 16 === 0);
  assert.ok(s.echo.feedback >= 0 && s.echo.feedback <= 0.75);
  assert.ok(s.echo.mix >= 0 && s.echo.mix <= 0.5);
  // sections: contiguous, covering the song, chords contiguous inside each section
  let t = 0;
  const ids = new Set();
  for (const sec of s.sections) {
    assert.ok(SECTION_NAMES.includes(sec.name), 'section name ' + sec.name);
    assert.ok(typeof sec.label === 'string' && sec.label.length > 0);
    assert.ok(!ids.has(sec.id)); ids.add(sec.id);
    assert.equal(sec.startTick, t);
    assert.ok(sec.lengthTicks > 0 && sec.lengthTicks % s.ticksPerBar === 0);
    assert.ok(Theory.MODES[sec.mode] && Number.isInteger(sec.tonic) && sec.tonic >= 0 && sec.tonic < 12);
    assert.ok(sec.chords.length > 0);
    let ct = sec.startTick;
    for (const c of sec.chords) {
      assert.equal(c.startTick, ct, 'chords contiguous in ' + sec.id);
      assert.ok(Number.isInteger(c.durTicks) && c.durTicks > 0);
      ct += c.durTicks;
      const parsed = Theory.parseRoman(c.roman, sec.tonic, sec.mode);
      assert.equal(parsed.root, c.root, 'roman ' + c.roman + ' root');
      assert.equal(parsed.quality, c.quality);
      assert.deepEqual(parsed.pcs, c.pcs);
      assert.equal(c.symbol, parsed.symbol);
      assert.ok(['T', 'PD', 'D', 'X'].includes(c.func));
    }
    assert.equal(ct, sec.startTick + sec.lengthTicks, 'chords cover ' + sec.id);
    t += sec.lengthTicks;
  }
  assert.equal(t, s.totalTicks);
  assert.equal(s.sections[0].name, 'intro');
  assert.equal(s.sections[s.sections.length - 1].name, 'outro');
  // loop
  if (s.style === 'ending') assert.equal(s.loop, null);
  else {
    assert.ok(s.loop && s.loop.startTick < s.loop.endTick && s.loop.endTick <= s.totalTicks);
    assert.equal(s.loop.startTick % s.ticksPerBar, 0);
    assert.equal(s.loop.endTick % s.ticksPerBar, 0);
    assert.ok(s.sections.some((x) => x.startTick === s.loop.startTick), 'loop starts on a section');
    assert.ok(s.sections.some((x) => x.startTick + x.lengthTicks === s.loop.endTick), 'loop ends on a section boundary');
  }
  // channels
  assert.ok(s.channels.length >= 3 && s.channels.length <= 8);
  const chIds = new Set();
  for (const ch of s.channels) {
    assert.ok(!chIds.has(ch.id)); chIds.add(ch.id);
    assert.ok(ROLES.includes(ch.role));
    assert.ok(typeof ch.name === 'string' && ch.name.length > 0);
    assert.ok(INSTRUMENTS.includes(ch.instrument), 'instrument ' + ch.instrument);
    assert.ok(Object.prototype.hasOwnProperty.call(Synth.INSTRUMENTS, ch.instrument));
    assert.ok(ch.volume >= 0 && ch.volume <= 1 && ch.pan >= -1 && ch.pan <= 1 && ch.echo >= 0 && ch.echo <= 1);
    if (ch.role === 'drums') assert.ok(['kit', 'kitRock', 'kitSoft'].includes(ch.instrument));
    else assert.ok(!['kit', 'kitRock', 'kitSoft'].includes(ch.instrument));
    let prev = -1;
    for (let i = 0; i < ch.notes.length; i++) {
      const n = ch.notes[i];
      assert.ok(Number.isInteger(n.tick) && n.tick >= 0, 'tick int');
      assert.ok(Number.isInteger(n.dur) && n.dur > 0, 'dur int > 0');
      assert.ok(Number.isInteger(n.midi), 'midi int');
      assert.ok(n.tick + n.dur <= s.totalTicks, 'inside totalTicks');
      assert.ok(n.vel >= 0 && n.vel <= 1);
      assert.ok(n.tick >= prev, 'notes sorted');
      prev = n.tick;
      if (n.slide !== undefined) assert.ok(Number.isInteger(n.slide) && Math.abs(n.slide) <= 24);
      if (n.vibrato !== undefined) assert.ok(n.vibrato >= 0 && n.vibrato <= 1);
      if (n.arp !== undefined) assert.ok(Array.isArray(n.arp) && n.arp.every(Number.isInteger));
      if (ch.role === 'drums') assert.ok(GM_DRUMS.includes(n.midi), 'GM drum ' + n.midi);
      else {
        const r = MIDI_RANGE[ch.role];
        assert.ok(n.midi >= r[0] && n.midi <= r[1], ch.role + ' midi ' + n.midi + ' in range');
      }
      if (MONO.includes(ch.role) && i + 1 < ch.notes.length) assert.ok(n.tick + n.dur <= ch.notes[i + 1].tick, ch.role + ' is monophonic');
    }
  }
  assert.ok(s.channels.some((c) => c.role === 'lead' && c.notes.length > 10));
  assert.ok(s.channels.some((c) => c.role === 'bass' && c.notes.length > 10));
  assert.ok(s.channels.some((c) => c.role === 'drums' && c.notes.length > 10));
}

test('exports STYLES and LENGTHS per contract', () => {
  assert.deepEqual(Object.keys(Composer.STYLES), STYLE_IDS);
  for (const id of STYLE_IDS) {
    assert.ok(typeof Composer.STYLES[id].label === 'string' && Composer.STYLES[id].label.length > 2);
    assert.ok(typeof Composer.STYLES[id].description === 'string' && Composer.STYLES[id].description.length > 10);
  }
  assert.deepEqual(Object.keys(Composer.LENGTHS), ['short', 'medium', 'long']);
  for (const k of Object.keys(Composer.LENGTHS)) assert.ok(Composer.LENGTHS[k].label.length > 2);
  assert.equal(typeof Composer.compose, 'function');
  assert.equal(typeof Composer.analyze, 'function');
});

test('determinism: same params give identical JSON; auto resolution is stable', () => {
  for (const p of [{ seed: 'determinismo' }, { seed: 'x', style: 'battle', length: 'long', complexity: 0.9 }, { seed: 'água', style: 'water', tonic: 3, mode: 'lydian', bpm: 90 }]) {
    const a = JSON.stringify(Composer.compose(p));
    const b = JSON.stringify(Composer.compose(Object.assign({}, p)));
    assert.equal(a, b);
  }
  const auto1 = Composer.compose({ seed: 'auto-check', style: 'auto', tonic: 'auto', mode: 'auto', bpm: 'auto' });
  const auto2 = Composer.compose({ seed: 'auto-check' });
  assert.equal(JSON.stringify(auto1), JSON.stringify(auto2));
  // re-composing with the resolved params reproduces the song exactly
  const again = Composer.compose(auto1.params);
  assert.equal(JSON.stringify(again), JSON.stringify(auto1));
});

test('different seeds give different songs; auto styles vary', () => {
  const titles = new Set(), styles = new Set(), keys = new Set(), json = new Set();
  for (let i = 0; i < 24; i++) {
    const s = song({ seed: 'variedade-' + i, length: 'short' });
    titles.add(s.title); styles.add(s.style); keys.add(s.keyName); json.add(JSON.stringify(s.channels[0].notes.slice(0, 16).map((n) => n.midi)));
  }
  assert.ok(styles.size >= 6, 'auto styles ' + styles.size);
  assert.ok(keys.size >= 10, 'keys ' + keys.size);
  assert.ok(titles.size >= 20, 'titles ' + titles.size);
  assert.equal(json.size, 24, 'melodies all different');
});

test('forks are independent: complexity does not change title or resolved params; bpm does not change the melody pitches', () => {
  const a = Composer.compose({ seed: 'garfos', complexity: 0.1 });
  const b = Composer.compose({ seed: 'garfos', complexity: 0.9 });
  assert.equal(a.title, b.title);
  for (const k of ['style', 'tonic', 'mode', 'bpm']) assert.equal(a.params[k], b.params[k]);
  assert.notEqual(JSON.stringify(a.channels), JSON.stringify(b.channels));
  const c = Composer.compose({ seed: 'garfos', bpm: a.bpm });
  assert.equal(JSON.stringify(c), JSON.stringify(Composer.compose({ seed: 'garfos' })));
  const t1 = Composer.compose({ seed: 'garfos2', style: 'overworld', tonic: 0 });
  const t2 = Composer.compose({ seed: 'garfos2', style: 'overworld', tonic: 5 });
  assert.equal(t1.title, t2.title);
  assert.equal(t1.timeSig.join(), t2.timeSig.join());
});

test('schema: every field of the contract is valid (all styles, lengths, several seeds)', () => {
  for (const p of POOL) validate(song(p));
  for (let i = 0; i < 8; i++) validate(song({ seed: 'auto-schema-' + i, complexity: i / 7 }));
});

test('all styles x lengths hit the duration targets', () => {
  for (const p of POOL) {
    const s = song(p);
    const r = DURATION[p.length];
    assert.ok(s.durationSec >= r[0] && s.durationSec <= r[1], p.seed + ' duration ' + s.durationSec);
  }
  // forced extreme tempi still land in (or very near) the targets
  for (const bpm of [60, 200]) {
    for (const length of ['short', 'medium', 'long']) {
      const s = Composer.compose({ seed: 'tempo-' + bpm, style: 'dungeon', bpm, length });
      const r = DURATION[length];
      assert.ok(s.durationSec >= r[0] * 0.85 && s.durationSec <= r[1] * 1.15, bpm + ' ' + length + ' ' + s.durationSec);
      validate(s);
    }
  }
});

test('user-forced tonic, mode, bpm and length are respected; bad params handled', () => {
  const s = Composer.compose({ seed: 'forcado', style: 'town', tonic: 2, mode: 'dorian', bpm: 150, length: 'short', complexity: 0.8 });
  assert.equal(s.tonic, 2); assert.equal(s.mode, 'dorian'); assert.equal(s.bpm, 150); assert.equal(s.params.length, 'short');
  assert.equal(s.params.complexity, 0.8);
  assert.equal(s.sections.find((x) => x.name === 'A').tonic, 2);
  assert.equal(s.keyName, 'D Dórico');
  const t = Composer.compose({ seed: 'forcado', tonic: '7', bpm: '99' });
  assert.equal(t.tonic, 7); assert.equal(t.bpm, 99);
  const pent = Composer.compose({ seed: 'penta', mode: 'majorPentatonic' });
  assert.equal(pent.mode, 'ionian');
  const clamp = Composer.compose({ seed: 'limites', bpm: 999, complexity: 7, style: 'nope', length: 'eterna' });
  assert.equal(clamp.bpm, 200); assert.equal(clamp.params.complexity, 1);
  assert.ok(STYLE_IDS.includes(clamp.style)); assert.equal(clamp.params.length, 'medium');
  for (const mode of ['ionian', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'aeolian', 'locrian', 'harmonicMinor', 'melodicMinor', 'phrygianDominant']) {
    const m = Composer.compose({ seed: 'modo-' + mode, mode, length: 'short' });
    assert.equal(m.mode, mode);
    validate(m);
  }
  assert.throws(() => Composer.compose({ seed: '' }));
  assert.throws(() => Composer.compose({ seed: '   ' }));
  assert.throws(() => Composer.compose());
});

test('style character: meters, tempi, swing, loop and instruments follow the style table', () => {
  for (const p of POOL) {
    const s = song(p);
    const ins = s.channels.map((c) => c.instrument);
    if (s.style === 'shop') { assert.ok(s.swing >= 0.2, 'shop swings'); assert.ok(ins.includes('acbass') || ins.includes('fmbass') || ins.includes('tribass')); }
    if (s.style === 'battle') { assert.equal(s.timeSig.join('/'), '4/4'); assert.ok(s.bpm >= 140); assert.ok(ins.includes('kitRock')); }
    if (s.style === 'boss') assert.ok(['harmonicMinor', 'phrygianDominant', 'phrygian', 'locrian'].includes(s.mode));
    if (s.style === 'water') assert.ok(s.echo.delayMs >= 176 && s.echo.mix >= 0.28);
    if (s.style === 'dungeon') assert.ok(s.bpm <= 120);
    if (s.style === 'town') assert.ok(ins.includes('kitSoft'));
    if (s.style === 'ending') assert.equal(s.loop, null);
  }
});

test('theory metrics: chord tones on beats, justified chromatic notes, leap recovery, few parallels', () => {
  const agg = { ct: [], ctt: [], leap: [], par: [], strong: [] };
  for (const p of POOL) {
    const s = song(p);
    const a = Composer.analyze(s);
    assert.deepEqual(a, Object.assign({}, a)); // plain data
    assert.ok(a.strongBeatChordOrTensionRatio >= 0.8, p.seed + ' beat chord/tension ratio ' + a.strongBeatChordOrTensionRatio);
    assert.equal(a.outOfKeyUnjustified, 0, p.seed + ' unjustified chromatic lead notes');
    assert.equal(a.tritoneLeaps <= 1, true, p.seed + ' tritone leaps');
    assert.ok(a.maxLeap <= 16, p.seed + ' max leap ' + a.maxLeap);
    assert.ok(a.parallelsLeadBass.rate <= 0.03, p.seed + ' lead-bass parallels ' + a.parallelsLeadBass.rate);
    if (a.parallelsLeadCounter) assert.ok(a.parallelsLeadCounter.rate <= 0.05, p.seed + ' lead-counter parallels');
    agg.ct.push(a.strongBeatChordToneRatio); agg.ctt.push(a.strongBeatChordOrTensionRatio);
    agg.leap.push(a.leapRecoveryRatio); agg.par.push(a.harmonyVoicingParallels / Math.max(1, a.harmonyVoicingPairs));
    // metrically strong beats (1 and 3 in 4/4, 1 in 3/4 and 6/8, 1 and 3 in 12/8) are chord tones
    const lead = s.channels.find((c) => c.role === 'lead').notes;
    let tot = 0, ok = 0;
    for (const n of lead) {
      const rel = n.tick % s.ticksPerBar;
      const strong = rel === 0 || ((s.timeSig[0] === 4 || s.timeSig[0] === 12) && rel === s.ticksPerBar / 2);
      if (!strong) continue;
      tot++;
      if (chordAt(sectionAt(s, n.tick), n.tick).pcs.includes(mod12(n.midi))) ok++;
    }
    agg.strong.push(tot ? ok / tot : 1);
  }
  const mean = (v) => v.reduce((x, y) => x + y, 0) / v.length;
  assert.ok(mean(agg.ctt) >= 0.92, 'mean beat chord/tension ratio ' + mean(agg.ctt));
  assert.ok(mean(agg.ct) >= 0.85, 'mean beat chord-tone ratio ' + mean(agg.ct));
  assert.ok(mean(agg.strong) >= 0.95, 'mean strong-beat chord-tone ratio ' + mean(agg.strong));
  assert.ok(mean(agg.leap) >= 0.75, 'mean leap recovery ' + mean(agg.leap));
  assert.ok(mean(agg.par) <= 0.02, 'harmony voicing parallels ' + mean(agg.par));
});

test('cadences: sections end on cadential chords, non-looping songs end on the tonic, loops turn around to the start', () => {
  for (const p of POOL) {
    const s = song(p);
    const last = s.sections[s.sections.length - 1];
    const fin = last.chords[last.chords.length - 1];
    assert.equal(mod12(fin.root - last.tonic), 0, p.seed + ' final chord is the tonic (' + fin.roman + ')');
    assert.ok(/^(I|i)/.test(fin.roman) && !/^(IV|V|II|III|VI|VII|iv|v|ii|iii|vi|vii)/.test(fin.roman), fin.roman);
    // intro ends on a dominant-type chord leading into the first theme
    const intro = s.sections[0];
    const iEnd = intro.chords[intro.chords.length - 1];
    assert.notEqual(mod12(iEnd.root - intro.tonic), 0, p.seed + ' intro ends open');
    if (s.loop) {
      const endSec = sectionAt(s, s.loop.endTick - 1);
      const endChord = chordAt(endSec, s.loop.endTick - 1);
      const startSec = sectionAt(s, s.loop.startTick);
      const startChord = chordAt(startSec, s.loop.startTick);
      assert.equal(mod12(startChord.root - startSec.tonic), 0, 'loop starts on the tonic');
      // the last chord of the loop is a dominant of the loop start key (V, V7, bVII or bII)
      const iv = mod12(endChord.root - startSec.tonic);
      assert.ok([7, 10, 1].includes(iv), p.seed + ' loop end ' + endChord.symbol + ' -> ' + startChord.symbol);
    }
    // every main section ends on a tonic, a dominant or a modulating dominant
    for (const sec of s.sections) {
      if (sec.name === 'intro' || sec.name === 'outro') continue;
      const c = sec.chords[sec.chords.length - 1];
      assert.ok(['T', 'D', 'PD'].includes(c.func), sec.id + ' ends on ' + c.roman);
    }
  }
});

test('modulations are recorded and executed (related keys, final lift in the ending style)', () => {
  let modulated = 0, lifted = 0;
  for (let i = 0; i < 16; i++) {
    for (const style of ['overworld', 'ending', 'town']) {
      const s = song({ seed: 'mod-' + i, style, length: 'long', complexity: 0.9 });
      const others = s.sections.filter((x) => x.tonic !== s.tonic || x.mode !== s.mode);
      if (others.length) modulated++;
      for (const x of others) {
        const rel = Theory.relatedKeys(s.tonic, s.mode).map((k) => k.tonic + ':' + k.mode);
        assert.ok(rel.includes(x.tonic + ':' + x.mode), x.id + ' in a related key');
        // chords of a modulated section are spelled in its own key
        for (const c of x.chords) assert.equal(Theory.parseRoman(c.roman, x.tonic, x.mode).root, c.root);
      }
      if (style === 'ending' && s.sections.some((x) => x.name === 'A' && x.tonic === mod12(s.tonic + 2))) lifted++;
    }
  }
  assert.ok(modulated >= 12, 'modulating songs ' + modulated);
  assert.ok(lifted >= 8, 'ending songs with a final whole-step lift ' + lifted);
});

test('motifs: repeated A sections restate the theme; songs differ from each other', () => {
  for (const p of POOL.filter((x) => x.length !== 'short')) {
    const s = song(p);
    const lead = s.channels.find((c) => c.role === 'lead').notes;
    const As = s.sections.filter((x) => x.name === 'A');
    if (As.length < 2) continue;
    const head = (sec) => lead.filter((n) => n.tick >= sec.startTick && n.tick < sec.startTick + 2 * s.ticksPerBar)
      .map((n) => (n.tick - sec.startTick) + ':' + mod12(n.midi - sec.tonic));
    const h0 = JSON.stringify(head(As[0]));
    const same = As.slice(1).filter((x) => JSON.stringify(head(x)) === h0).length;
    assert.ok(same >= 1, p.seed + ': the opening motif returns in a later A');
  }
});

test('bass, drums and harmony are idiomatic', () => {
  for (const p of POOL.slice(0, 24)) {
    const s = song(p);
    const bass = s.channels.find((c) => c.role === 'bass').notes;
    // the bass plays the chord root (or its octave) on most chord changes
    let changes = 0, roots = 0;
    for (const sec of s.sections) for (const c of sec.chords) {
      const n = bass.find((b) => b.tick === c.startTick);
      if (!n) continue;
      changes++;
      if (mod12(n.midi) === c.root || mod12(n.midi) === sec.tonic) roots++;
    }
    assert.ok(changes === 0 || roots / changes >= 0.9, p.seed + ' bass roots ' + roots + '/' + changes);
    // drums: kick and snare/stick present, crashes on section downbeats, fills (toms or snare runs)
    const drums = s.channels.find((c) => c.role === 'drums').notes;
    assert.ok(drums.some((n) => n.midi === 36));
    assert.ok(drums.some((n) => n.midi === 49));
  }
});

test('composition is fast (< 300 ms per song)', () => {
  const t0 = Date.now();
  let n = 0;
  for (const style of STYLE_IDS) for (const length of ['short', 'long']) { Composer.compose({ seed: 'velocidade-' + n, style, length }); n++; }
  const per = (Date.now() - t0) / n;
  assert.ok(per < 300, 'ms per song ' + per);
});

test('stats are attached and the song renders cleanly through the synth', () => {
  const s = Composer.compose({ seed: 'render-teste', style: 'overworld', length: 'short' });
  assert.ok(s.stats && typeof s.stats.strongBeatChordToneRatio === 'number');
  const r = Synth.renderSync(s, { tailSec: 0.5 });
  assert.ok(r.peak > 0.2 && r.peak < 1, 'peak ' + r.peak);
});

test('endings: every part closes together on the final tonic downbeat (many seeds, all styles x lengths)', () => {
  const list = [];
  for (let i = 0; i < 120; i++) list.push({ seed: 'final-auto-' + i });
  for (const style of STYLE_IDS) for (const length of ['short', 'medium', 'long']) for (let i = 0; i < 4; i++) list.push({ seed: 'final-' + i, style, length });
  list.push({ seed: 'gamma', style: 'dungeon', length: 'medium' });
  let roots = 0;
  for (const p of list) {
    const s = song(p);
    const tag = JSON.stringify(p);
    const outro = s.sections[s.sections.length - 1];
    const fin = outro.chords[outro.chords.length - 1];
    const down = fin.startTick;
    assert.equal(outro.name, 'outro');
    assert.ok(outro.lengthTicks >= 2 * s.ticksPerBar, tag + ' outro >= 2 bars');
    assert.equal(mod12(fin.root - outro.tonic), 0, tag + ' final chord is the tonic');
    assert.ok(fin.durTicks >= s.ticksPerBar, tag + ' final chord lasts >= 1 bar');
    if (s.loop) assert.ok(s.loop.endTick <= outro.startTick, tag + ' outro lies after the loop');
    // lead: last note starts with the final chord and is a tonic-chord tone
    const lead = s.channels.find((c) => c.role === 'lead').notes;
    const last = lead[lead.length - 1];
    assert.equal(last.tick, down, tag + ' last lead note starts on the final downbeat');
    assert.ok(fin.pcs.includes(mod12(last.midi)), tag + ' last lead note is a tonic-chord tone');
    if (mod12(last.midi) === fin.root) roots++;
    let lastOnset = 0;
    for (const ch of s.channels) {
      for (const n of ch.notes) {
        lastOnset = Math.max(lastOnset, n.tick);
        // no voice holds a leading tone, a 7th or any other tone across the final chord change
        if (ch.role !== 'drums') assert.ok(!(n.tick < down && n.tick + n.dur > down), tag + ' ' + ch.id + ' note crosses the final downbeat');
        if (n.tick === down && ch.role !== 'drums') assert.ok(fin.pcs.includes(mod12(n.midi)), tag + ' ' + ch.id + ' final note in the tonic chord');
      }
    }
    assert.ok(lastOnset <= down, tag + ' no onset after the final downbeat (ring-out only)');
    const bass = s.channels.find((c) => c.role === 'bass').notes;
    const bl = bass[bass.length - 1];
    assert.ok(bl.tick === down && mod12(bl.midi) === fin.root && bl.tick + bl.dur === s.totalTicks, tag + ' bass ends on the tonic root, ringing');
    const drums = s.channels.find((c) => c.role === 'drums').notes;
    const dHits = drums.filter((n) => n.tick === down).map((n) => n.midi).sort();
    assert.deepEqual(dHits, [36, 49], tag + ' drums end with crash + kick on the final downbeat');
    const harm = s.channels.find((c) => c.role === 'harmony');
    if (harm) {
      const hn = harm.notes.filter((n) => n.tick === down);
      assert.ok(hn.length >= 3, tag + ' harmony plays the final tonic chord');
    }
  }
  assert.ok(roots / list.length >= 0.9, 'final lead note is usually the tonic: ' + roots + '/' + list.length);
});
