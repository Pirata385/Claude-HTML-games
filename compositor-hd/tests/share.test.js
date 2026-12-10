// Tests for js/share.js (shareable links) and lint of the UI script. Run: node --test tests/share.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Share = require('../js/share.js');

const SRC = path.join(__dirname, '..', 'js', 'share.js');
const APP = path.join(__dirname, '..', 'js', 'app.js');

const FULL = { seed: 'neon-garoa-42', genre: 'trap', mood: 'sombrio', vibe: 'noite', tonic: 6, mode: 'aeolian', bpm: 142, length: 'short', energy: 0.7, complexity: 0.35 };

test('toHash: exact canonical format (DESIGN.md §3.10)', () => {
  assert.equal(Share.toHash(FULL), '#seed=neon-garoa-42&genre=trap&mood=sombrio&vibe=noite&key=Gb&mode=aeolian&bpm=142&length=short&energy=0.70&complexity=0.35');
  assert.equal(Share.toHash({ seed: 'abc' }), '#seed=abc&genre=auto&mood=auto&vibe=auto&key=auto&mode=auto&bpm=auto&length=medium&energy=auto&complexity=0.50');
  assert.equal(Share.toHash({ seed: 'x', tonic: 1 }).split('&')[4], 'key=Db');
  assert.equal(Share.toHash({ seed: 'x', tonic: 0 }).split('&')[4], 'key=C');
});

test('normalize: defaults and every field present', () => {
  assert.deepEqual(Share.normalize({}), { seed: '', genre: 'auto', mood: 'auto', vibe: 'auto', tonic: 'auto', mode: 'auto', bpm: 'auto', length: 'medium', energy: 'auto', complexity: 0.5 });
  assert.deepEqual(Share.normalize(null), Share.normalize({}));
  assert.deepEqual(Share.normalize(FULL), FULL);
  assert.deepEqual(Object.keys(Share.normalize({ seed: 'a' })), ['seed', 'genre', 'mood', 'vibe', 'tonic', 'mode', 'bpm', 'length', 'energy', 'complexity']);
});

test('normalize: invalid user enums become auto/default; numbers are clamped and rounded', () => {
  const n = Share.normalize({ seed: '  espaço  ', genre: 'polka', mood: 'bravo', vibe: 42, tonic: 12, mode: 'majorPentatonic', bpm: 999, length: 'enorme', energy: 1.7, complexity: -3 });
  assert.deepEqual(n, { seed: 'espaço', genre: 'auto', mood: 'auto', vibe: 'auto', tonic: 'auto', mode: 'auto', bpm: 200, length: 'medium', energy: 1, complexity: 0 });
  assert.equal(Share.normalize({ bpm: 12 }).bpm, 60);
  assert.equal(Share.normalize({ bpm: '141.6' }).bpm, 142);
  assert.equal(Share.normalize({ bpm: 'rápido' }).bpm, 'auto');
  assert.equal(Share.normalize({ bpm: '' }).bpm, 'auto');
  assert.equal(Share.normalize({ energy: 0.456 }).energy, 0.46);
  assert.equal(Share.normalize({ energy: 'x' }).energy, 'auto');
  assert.equal(Share.normalize({ energy: 0 }).energy, 0, 'zero energy is a value, not auto');
  assert.equal(Share.normalize({ complexity: 'abc' }).complexity, 0.5);
  assert.equal(Share.normalize({ complexity: 0.333 }).complexity, 0.33);
  assert.equal(Share.normalize({ tonic: -1 }).tonic, 'auto');
  assert.equal(Share.normalize({ tonic: 2.5 }).tonic, 'auto');
  assert.equal(Share.normalize({ tonic: '11' }).tonic, 11);
  assert.equal(Share.normalize({ seed: 12345 }).seed, '12345');
  assert.equal(Share.normalize({ seed: {} }).seed, '');
  assert.equal(Share.normalize({ seed: 'a'.repeat(100) }).seed.length, Share.MAX_SEED);
  assert.equal(Array.from(Share.normalize({ seed: '😀'.repeat(70) }).seed).length, Share.MAX_SEED, 'cut by code point');
  assert.equal(Share.normalize({ seed: 'a\nb\tc' }).seed, 'abc');
});

test('normalize: ids are matched case-insensitively to their canonical spelling', () => {
  const n = Share.normalize({ genre: 'FUNKCARIOCA', mood: 'Feliz', vibe: 'PorDoSol', mode: 'harmonicminor', length: 'LONG' });
  assert.equal(n.genre, 'funkCarioca');
  assert.equal(n.mood, 'feliz');
  assert.equal(n.vibe, 'pordosol');
  assert.equal(n.mode, 'harmonicMinor');
  assert.equal(n.length, 'long');
  assert.equal(Share.normalize({ genre: 'AUTO' }).genre, 'auto');
});

test('key parsing: names with ♯/♭ or #/b, digits 0–11, invalid -> auto', () => {
  const cases = { C: 0, 'C#': 1, 'C♯': 1, Db: 1, 'D♭': 1, d: 2, 'D#': 3, Eb: 3, E: 4, 'E#': 5, Fb: 4, F: 5, 'F#': 6, Gb: 6, 'G♭': 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, bb: 10, B: 11, b: 11, Cb: 11, 'B#': 0, 0: 0, 7: 7, 11: 11 };
  for (const k of Object.keys(cases)) {
    assert.equal(Share.parseKey(k), cases[k], 'parseKey ' + k);
    const p = Share.fromHash('#seed=s&key=' + encodeURIComponent(k));
    assert.equal(p.tonic, cases[k], 'fromHash key=' + k);
  }
  for (const bad of ['H', '12', '-1', 'C##', 'Do', 'auto', '', 'C major']) {
    const p = Share.fromHash('#seed=s&key=' + encodeURIComponent(bad));
    assert.equal(p.tonic, 'auto', 'invalid key ' + JSON.stringify(bad));
  }
  assert.equal(Share.fromHash('#seed=s&key=F♯').tonic, 6, 'raw unicode in the hash');
  assert.equal(Share.fromHash('#seed=s&tonic=9').tonic, 9, 'tonic= alias');
});

test('fromHash(toHash(p)) deep-equals normalize(p) for many parameter sets', () => {
  const seeds = ['neon-garoa-42', 'a b', 'ação & reação = 100%', '#?/+:;,', '日本語', '😀 emoji', '  trim  ', ''];
  const genres = ['auto'].concat(Share.GENRE_IDS);
  let count = 0;
  for (let i = 0; i < 400; i++) {
    const p = {
      seed: seeds[i % seeds.length] + (i % 3 ? String(i) : ''),
      genre: genres[i % genres.length],
      mood: i % 5 ? Share.MOOD_IDS[i % Share.MOOD_IDS.length] : 'auto',
      vibe: i % 4 ? Share.VIBE_IDS[(i * 7) % Share.VIBE_IDS.length] : 'auto',
      tonic: i % 13 === 12 ? 'auto' : i % 13,
      mode: i % 11 === 10 ? 'auto' : Share.MODE_IDS[i % 10],
      bpm: i % 6 ? 55 + (i * 37) % 160 : 'auto',
      length: Share.LENGTH_IDS[i % 3],
      energy: i % 7 ? ((i * 13) % 101) / 100 + 0.001 : 'auto',
      complexity: ((i * 29) % 101) / 100,
    };
    assert.deepEqual(Share.fromHash(Share.toHash(p)), Share.normalize(p), JSON.stringify(p));
    count++;
  }
  assert.equal(count, 400);
  // also through a full URL and through the query-string form
  const h = Share.toHash(FULL);
  assert.deepEqual(Share.fromHash('file:///x/compositor-hd/index.html' + h), Share.normalize(FULL));
  assert.deepEqual(Share.fromHash('?' + h.slice(1)), Share.normalize(FULL));
  assert.deepEqual(Share.fromHash(h.slice(1)), Share.normalize(FULL));
});

test('fromHash: null without known parameters; partial hashes fill defaults; garbage is tolerated', () => {
  assert.equal(Share.fromHash(''), null);
  assert.equal(Share.fromHash('#'), null);
  assert.equal(Share.fromHash(null), null);
  assert.equal(Share.fromHash('#apps'), null);
  assert.equal(Share.fromHash('#foo=bar&x=1'), null);
  assert.deepEqual(Share.fromHash('#genre=house'), Object.assign(Share.normalize({}), { genre: 'house' }));
  assert.equal(Share.fromHash('#seed=%E0%A4%A&genre=pop').seed, '%E0%A4%A', 'bad escapes are kept literally');
  assert.equal(Share.fromHash('#seed=a+b').seed, 'a b', '+ means space');
  assert.equal(Share.fromHash('#SEED=x&Genre=Trap').genre, 'trap', 'keys are case-insensitive');
  assert.equal(Share.fromHash('#seed=one&seed=two').seed, 'one', 'first occurrence wins');
  const p = Share.fromHash('#seed=x&genre=nope&mood=&vibe=chuva&mode=blues&bpm=abc&length=&energy=&complexity=');
  assert.deepEqual(p, Object.assign(Share.normalize({}), { seed: 'x', vibe: 'chuva' }));
});

test('same(): compares parameter sets by their canonical hash', () => {
  assert.ok(Share.same({ seed: 'a', genre: 'TRAP' }, { seed: 'a', genre: 'trap', complexity: 0.5 }));
  assert.ok(!Share.same({ seed: 'a' }, { seed: 'b' }));
});

test('id lists match DESIGN.md §5/§6', () => {
  assert.equal(Share.GENRE_IDS.length, 15);
  assert.deepEqual(Share.MOOD_IDS, ['feliz', 'melancolico', 'sombrio', 'epico', 'relaxado', 'energetico', 'romantico', 'misterioso', 'agressivo', 'nostalgico', 'sonhador']);
  assert.deepEqual(Share.VIBE_IDS, ['noite', 'academia', 'estudo', 'festa', 'estrada', 'praia', 'chuva', 'espaco', 'pordosol', 'drift']);
  assert.equal(Share.MODE_IDS.length, 10);
  assert.ok(Object.isFrozen(Share.DEFAULTS));
});

test('browser-style load: vm context without module/URLSearchParams defines HD.Share', () => {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(SRC, 'utf8'), ctx, { filename: 'share.js' });
  assert.ok(ctx.HD && ctx.HD.Share);
  const S = ctx.HD.Share;
  assert.equal(S.toHash(FULL), Share.toHash(FULL));
  assert.equal(JSON.stringify(S.fromHash(Share.toHash(FULL))), JSON.stringify(Share.normalize(FULL)));
  const ctx2 = { HD: { MIDI: {} } };
  vm.createContext(ctx2);
  vm.runInContext(fs.readFileSync(SRC, 'utf8'), ctx2);
  assert.ok(ctx2.HD.MIDI && ctx2.HD.Share, 'keeps the existing namespace');
});

const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');

test('lint: share.js uses no forbidden APIs', () => {
  const src = strip(fs.readFileSync(SRC, 'utf8'));
  assert.doesNotMatch(src, /Math\.random|\bDate\b|performance\.now|gaussian|crypto/);
  assert.doesNotMatch(src, /Math\.(sin|cos|tan|exp|log|log2|pow|tanh|atan|cbrt|hypot)\b/);
  assert.doesNotMatch(src, /URLSearchParams|document|window\./, 'pure module');
});

test('lint: app.js uses Math.random only to draw a seed, and no transcendental Math or Date', { skip: !fs.existsSync(APP) }, () => {
  const src = strip(fs.readFileSync(APP, 'utf8'));
  const randoms = src.match(/Math\.random/g) || [];
  assert.ok(randoms.length <= 1, 'Math.random appears at most once (randomSeed)');
  if (randoms.length) {
    const at = src.indexOf('Math.random');
    const fn = src.lastIndexOf('function ', at);
    assert.match(src.slice(fn, fn + 40), /^function randomSeed\b/, 'Math.random only inside randomSeed()');
  }
  assert.doesNotMatch(src, /\bDate\b|performance\.now|gaussian/);
  assert.doesNotMatch(src, /Math\.(sin|cos|tan|exp|log|log2|log10|pow|tanh|atan|atan2|cbrt|hypot)\b/);
});
