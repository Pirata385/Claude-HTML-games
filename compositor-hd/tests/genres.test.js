'use strict';
// Tests for HD.Genres (js/genres.js). Run: cd compositor-hd && node --test tests/genres.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const G = require('../js/genres.js');
const T = require('../js/theory.js');

const MODE_NAMES = Object.keys(T.MODES).filter((m) => T.MODES[m].heptatonic);
const METER_STEPS = { '4/4': 16, '6/8': 12, '12/8': 24 };
const STYLES = ['heroic', 'gentle', 'dark', 'driving', 'epic', 'jazzy', 'dreamy', 'modal', 'any'];
const FILLS = ['snare16', 'snare8', 'toms', 'toms16', 'roll', 'scratch', 'trapRoll', 'amenChop', 'tambor', 'minimal', 'none'];
const LEAD_MODES = ['topline', 'loop', 'riff', 'drop'];
const COMPS = ['pianoPop', 'strum', 'power8', 'powerPM', 'chug', 'tremolo', 'rhodes', 'stabOff', 'padHold', 'futureChop', 'phonkLoop', 'stab'];
const BASSES = ['popSync', 'root8', 'gallop', 'boomBap', '808trap', '808phonk', 'walking', 'houseOff', 'acid', 'rumble', 'reese', 'pulse8', 'edmSub', 'funk808'];
const PROG_TYPES = ['verse', 'pre', 'chorus', 'drop', 'bridge', 'breakdown', 'build'];

test('exports, ids and groups', () => {
  for (const k of ['GENRES', 'GENRE_IDS', 'GROUPS', 'MOODS', 'MOOD_IDS', 'VIBES', 'VIBE_IDS', 'SECTION_TYPES', 'ROLES', 'LENGTHS',
    'INSTRUMENT_KEYS', 'INSTRUMENT_RANGES', 'KIT_KEYS', 'DRUM_LANES', 'get', 'parseGrid', 'parseForm', 'combine']) assert.ok(G[k] !== undefined, k);
  assert.deepEqual(G.GENRE_IDS, ['pop', 'indieRock', 'rock', 'punk', 'metal', 'boomBap', 'trap', 'phonk', 'lofi', 'house', 'techno', 'dnb', 'synthwave', 'edm', 'funkCarioca']);
  assert.ok(G.GENRE_IDS.length >= 12);
  const inGroups = [];
  for (const g of G.GROUPS) { assert.ok(g.id && g.label && Array.isArray(g.genres)); for (const id of g.genres) inGroups.push(id); }
  assert.deepEqual(inGroups.slice().sort(), G.GENRE_IDS.slice().sort());
  assert.deepEqual(G.GROUPS.map((g) => g.label), ['Pop & Rock', 'Hip-hop', 'Eletrônica', 'Brasil']);
  assert.equal(G.MOOD_IDS.length, 11);
  assert.equal(G.VIBE_IDS.length, 10);
  assert.equal(G.get('trap').label, 'Trap');
  assert.throws(() => G.get('polka'), /Genres: gênero desconhecido "polka"/);
});

test('shared tables copied from DESIGN (§3.3, §4, §5.0, §8)', () => {
  assert.deepEqual(G.LENGTHS, {
    short: { label: 'Curta', target: [95, 130], range: [75, 150] },
    medium: { label: 'Média', target: [150, 200], range: [130, 225] },
    long: { label: 'Longa', target: [210, 260], range: [190, 300] },
  });
  assert.deepEqual(Object.keys(G.SECTION_TYPES), ['intro', 'verse', 'pre', 'chorus', 'post', 'build', 'drop', 'breakdown', 'bridge', 'solo', 'outro']);
  assert.deepEqual(G.SECTION_TYPES.chorus, { code: 'C', label: 'Refrão', energy: 0.82 });
  assert.deepEqual(G.SECTION_TYPES.pre, { code: 'P', label: 'Pré-refrão', energy: 0.62 });
  assert.equal(G.SECTION_TYPES.drop.energy, 1.0);
  assert.equal(G.ROLES.counter.label, 'Resposta');
  assert.equal(G.ROLES.vox.bus, 'lead');
  assert.equal(G.ROLES.perc.bus, 'drums');
  assert.equal(G.ROLES.texture.bus, 'fx');
  assert.deepEqual(G.ROLE_ORDER, ['drums', 'perc', 'bass', 'chords', 'chords2', 'pad', 'arp', 'lead', 'counter', 'vox', 'fx', 'texture']);
  assert.equal(G.INSTRUMENT_KEYS.length, 35);
  assert.deepEqual(G.INSTRUMENT_RANGES.supersaw, [48, 96]);
  assert.deepEqual(G.INSTRUMENT_RANGES.bass808, [24, 55]);
  assert.deepEqual(G.INSTRUMENT_RANGES.acid, [36, 60]);
  assert.deepEqual(G.INSTRUMENT_RANGES.piano, [21, 108]);
  assert.deepEqual(G.INSTRUMENT_RANGES.gtrDist, [35, 88]);
  assert.deepEqual(G.INSTRUMENT_RANGES.cowbellPhonk, [60, 96]);
  assert.equal(G.INSTRUMENT_RANGES.riser, null);
  assert.equal(G.INSTRUMENT_INFO.bass808.voiceMode, 'legato');
  assert.equal(G.INSTRUMENT_INFO.piano.maxVoices, 10);
  assert.equal(G.INSTRUMENT_INFO.vocalChop.gm, 54);
  assert.deepEqual(G.KIT_KEYS, ['kit808', 'kit909', 'kitTrap', 'kitAcoustic', 'kitMetal', 'kitLofi', 'kitBreak', 'kitFunk', 'kitSynthwave']);
  assert.deepEqual(G.DRUM_LANES, { K: 36, k: 35, S: 38, C: 39, X: 37, H: 42, P: 44, O: 46, R: 51, B: 53, Y: 49, N: 52, T: 50, M: 47, F: 43, W: 56, A: 54, Z: 70, Q: 62, J: 63, L: 64, G: 29 });
});

test('parseGrid: velocities, rolls, flams, errors', () => {
  const h = G.parseGrid('x.o.g.X.2.3.4.f.');
  assert.deepEqual(h.map((x) => x.step), [0, 2, 4, 6, 8, 10, 12, 14]);
  assert.deepEqual(h.map((x) => x.vel), [0.8, 0.55, 0.3, 1, 0.6, 0.6, 0.6, 0.8]);
  assert.deepEqual(h.map((x) => x.n), [1, 1, 1, 1, 2, 3, 4, 1]);
  assert.deepEqual(h.map((x) => x.flam), [false, false, false, false, false, false, false, true]);
  assert.equal(G.parseGrid('x...........', 12).length, 1);
  assert.equal(G.parseGrid('x...............x...............').length, 2);
  assert.throws(() => G.parseGrid('x..'), /Genres.parseGrid/);
  assert.throws(() => G.parseGrid('x..............Q'), /caractere inválido/);
  assert.throws(() => G.parseGrid('x...........', 16), /comprimento/);
});

test('parseForm: codes, optional group repetition, errors', () => {
  const f = G.parseForm('I4 V8 (V8 C8) O4');
  assert.deepEqual(f, [{ type: 'intro', bars: 4 }, { type: 'verse', bars: 8 }, { type: 'verse', bars: 8 }, { type: 'chorus', bars: 8 }, { type: 'outro', bars: 4 }]);
  assert.equal(G.parseForm('I4 V8 (V8 C8) O4', 0).length, 3);
  assert.equal(G.parseForm('I4 V8 (V8 C8) O4', 2).length, 7);
  assert.deepEqual(G.parseForm('P4 Q4 B8 D16 K8 R8 S8').map((x) => x.type), ['pre', 'post', 'build', 'drop', 'breakdown', 'bridge', 'solo']);
  assert.throws(() => G.parseForm('X4'), /seção inválida/);
  assert.throws(() => G.parseForm('(V8 C8'), /grupo/);
  assert.throws(() => G.parseForm(''), /Genres.parseForm/);
});

test('every genre is complete and its data valid', () => {
  for (const id of G.GENRE_IDS) {
    const g = G.GENRES[id];
    const ctxt = 'genre ' + id;
    assert.equal(g.id, id, ctxt);
    for (const k of ['label', 'group', 'desc']) assert.ok(typeof g[k] === 'string' && g[k].length > 1, ctxt + ' ' + k);
    assert.ok(G.GROUPS.find((x) => x.id === g.group).genres.includes(id), ctxt);
    assert.ok(g.bpm[0] >= 60 && g.bpm[1] <= 200 && g.bpm[0] < g.bpm[1], ctxt);
    for (const [m, w] of g.meters) assert.ok(METER_STEPS[m] && w > 0, ctxt);
    assert.ok(g.swing.p >= 0 && g.swing.p <= 1 && (g.swing.unit === 16 || g.swing.unit === 8) && g.swing.range[0] <= g.swing.range[1], ctxt);
    for (const [m, w] of g.modes) assert.ok(MODE_NAMES.includes(m) && w > 0, ctxt + ' mode ' + m);
    for (const [s, w] of g.progStyle) assert.ok(STYLES.includes(s) && w > 0, ctxt);
    for (const t of Object.keys(g.progs)) assert.ok(PROG_TYPES.includes(t), ctxt + ' prog type ' + t);
    for (const [cpb, w] of g.hr) assert.ok([0.5, 1, 2].includes(cpb) && w > 0, ctxt);
    for (const len of ['short', 'medium', 'long']) {
      assert.ok(g.forms[len].length >= 1, ctxt);
      for (const [f, w] of g.forms[len]) { assert.ok(w > 0); for (const gt of [0, 1, 2]) assert.ok(G.parseForm(f, gt).length >= 3, ctxt + ' form ' + f); }
    }
    for (const [k, w] of g.kits) assert.ok(G.KIT_KEYS.includes(k) && w > 0, ctxt + ' kit ' + k);
    assert.ok(g.grooves.lo && g.grooves.a && g.grooves.b, ctxt + ' grooves lo/a/b');
    const checkGrooves = (set, steps) => {
      for (const key of Object.keys(set)) {
        for (const lane of Object.keys(set[key])) {
          assert.ok(G.DRUM_LANES[lane] !== undefined, ctxt + ' lane ' + lane);
          const str = set[key][lane];
          assert.ok(str.length === steps || str.length === 2 * steps, ctxt + ' ' + key + '.' + lane + ' length');
          G.parseGrid(str, steps);
        }
      }
    };
    checkGrooves(g.grooves, 16);
    if (g.meterGrooves) for (const m of Object.keys(g.meterGrooves)) checkGrooves(g.meterGrooves[m], METER_STEPS[m]);
    if (g.variants) {
      let p = 0;
      for (const v of Object.keys(g.variants)) { p += g.variants[v].p; if (g.variants[v].grooves) checkGrooves(g.variants[v].grooves, 16); }
      assert.ok(Math.abs(p - 1) < 1e-9, ctxt + ' variant probabilities');
    }
    assert.ok(FILLS.includes(g.fill), ctxt);
    assert.ok(Number.isInteger(g.humanize) && g.humanize >= 0, ctxt);
    assert.ok(LEAD_MODES.includes(g.leadMode), ctxt);
    for (const c of Array.isArray(g.comp) ? g.comp : [g.comp]) assert.ok(COMPS.includes(c), ctxt + ' comp ' + c);
    for (const [b, w] of g.bassStyle) assert.ok(BASSES.includes(b) && w > 0, ctxt + ' bass ' + b);
    for (const role of Object.keys(g.palette)) {
      assert.ok(G.ROLES[role], ctxt + ' role ' + role);
      for (const row of g.palette[role]) {
        assert.ok(G.INSTRUMENT_KEYS.includes(row[0]), ctxt + ' palette ' + row[0]);
        assert.ok(row[1] > 0);
        if (row[2]) assert.equal(typeof row[2], 'object');
      }
    }
    assert.ok(g.palette.lead && g.palette.bass, ctxt + ' lead + bass');
    assert.ok(Array.isArray(g.production));
    assert.ok(['fade', 'bigEnding', 'cut'].includes(g.ending), ctxt);
    assert.ok(['room', 'plate', 'hall'].includes(g.mix.reverb.type) && g.mix.reverb.decay > 0, ctxt);
    assert.ok(g.mix.targetRmsDb < -8 && g.mix.targetRmsDb > -14 && g.mix.glue >= 1.5, ctxt);
    for (const m of G.MOOD_IDS) assert.ok(g.moods[m] > 0, ctxt + ' mood affinity');
    for (const v of G.VIBE_IDS) assert.ok(g.vibes[v] > 0, ctxt + ' vibe affinity');
  }
  // §5.1 spot checks
  assert.deepEqual(G.GENRES.dnb.bpm, [170, 176]);
  assert.ok(G.GENRES.punk.bpm[0] >= 160);
  assert.equal(G.GENRES.house.grooves.a.K, 'x...x...x...x...');
  assert.equal(G.GENRES.funkCarioca.grooves.a.K, 'x..x..x...x..x..');
  assert.equal(G.GENRES.trap.grooves.b.H, 'xxxx3xxxxxx4xx3x');
  assert.equal(G.GENRES.metal.grooves.breakdown.N, 'x.......x.......');
  assert.equal(G.GENRES.phonk.palette.lead[0][0], 'cowbellPhonk');
  assert.equal(G.GENRES.lofi.humanize, 4);
  assert.equal(G.GENRES.rock.humanize, 3);
  assert.equal(G.GENRES.house.humanize, 0);
  assert.equal(G.GENRES.pop.grooves.lo.K, 'x.......x.......'); // default lo
  assert.deepEqual(G.GENRES.funkCarioca.variants.v150.bpm, [148, 152]);
});

test('every archetype parses in at least one mode of its genre', () => {
  for (const id of G.GENRE_IDS) {
    const g = G.GENRES[id];
    const modes = g.modes.map((x) => x[0]);
    for (const t of Object.keys(g.progs)) {
      for (const a of g.progs[t]) {
        const allowed = a[2] ? a[2] : modes;
        if (a[2]) for (const m of a[2]) assert.ok(modes.includes(m), id + ' ' + t + ' restricted to a foreign mode ' + m);
        const ok = allowed.filter((m) => { try { T.realizeProgression(a[0], 0, m); return true; } catch (e) { return false; } });
        assert.ok(ok.length >= 1, id + ' ' + t + ' ' + a[0].join(' '));
        assert.ok(a[1] > 0);
      }
    }
  }
});

test('combine(g, m, v) for every genre x mood x vibe', () => {
  for (const g of G.GENRE_IDS) {
    const genre = G.GENRES[g];
    for (const m of G.MOOD_IDS) {
      for (const v of G.VIBE_IDS) {
        const p = G.combine(g, m, v);
        const c = g + '/' + m + '/' + v;
        const modes = Object.keys(p.modeWeights);
        assert.deepEqual(modes, genre.modes.map((x) => x[0]), c);
        assert.ok(modes.some((x) => p.modeWeights[x] > 0), c);
        assert.ok(p.bpmRange[0] <= p.bpmRange[1] && p.bpmRange[0] >= 60 && p.bpmRange[1] <= 200, c);
        assert.ok(p.bpmRange[0] >= Math.floor(genre.bpm[0] * 0.94) && p.bpmRange[1] <= Math.ceil(genre.bpm[1] * 1.06), c);
        if (['house', 'techno', 'dnb', 'funkCarioca'].includes(g)) assert.deepEqual(p.bpmRange, genre.bpm, c);
        assert.ok(Math.abs(p.energyBias) <= 0.35 && Math.abs(p.density) <= 0.5 && Math.abs(p.brightness) <= 0.5, c);
        assert.ok([0, 1, 2].includes(p.colorLevel), c);
        if (['rock', 'punk', 'metal', 'phonk', 'techno', 'funkCarioca'].includes(g)) assert.equal(p.colorLevel, 0, c);
        assert.ok(p.chromaticism >= 0 && p.chromaticism <= 1 && p.minorBias >= -1 && p.minorBias <= 1, c);
        assert.ok(p.reverb.mix >= 0 && p.reverb.mix <= 0.8 && p.reverb.size >= 0.5 && p.reverb.size <= 1.6, c);
        assert.ok(p.delayMix >= 0 && p.delayMix <= 0.8 && p.lofi >= 0 && p.lofi <= 0.8 && p.width >= 0.6 && p.width <= 1.5, c);
        assert.ok(p.swing.unit === genre.swing.unit && p.swing.p === genre.swing.p, c);
        for (const role of Object.keys(p.palette)) for (const row of p.palette[role]) assert.ok(G.INSTRUMENT_KEYS.includes(row[0]) && row[1] > 0, c);
        assert.ok(Array.isArray(p.production), c);
        if (['rock', 'punk', 'metal'].includes(g)) assert.equal(p.texture, null, c);
        else if (v === 'chuva') assert.equal(p.texture, 'rain', c);
        else if (v === 'estudo') assert.equal(p.texture, 'vinyl', c);
        else if (['boomBap', 'lofi', 'phonk'].includes(g)) assert.equal(p.texture, 'vinyl', c);
        else assert.equal(p.texture, null, c);
      }
    }
  }
  // the moods really move things
  const happy = G.combine('pop', 'feliz', 'festa'), dark = G.combine('pop', 'sombrio', 'noite');
  assert.ok(happy.modeWeights.ionian / happy.modeWeights.aeolian > 5 * dark.modeWeights.ionian / dark.modeWeights.aeolian);
  assert.ok(happy.bpmRange[0] > dark.bpmRange[0] && happy.energyBias > dark.energyBias && happy.brightness > dark.brightness);
  assert.equal(G.combine('lofi', 'relaxado', 'chuva').colorLevel, 2);
  assert.equal(G.combine('lofi', 'relaxado', 'pordosol').swing.range[0], 0.17);
  assert.equal(G.combine('rock', 'relaxado', 'pordosol').swing.p, 0);
  // vibe bias x1.5 only for instruments already in the palette
  const n = G.combine('pop', 'feliz', 'noite');
  assert.equal(n.palette.lead.find((r) => r[0] === 'sawLead')[1], 4.5);
  assert.ok(!n.palette.chords.find((r) => r[0] === 'epianoFM'));
  assert.equal(G.combine('metal', 'epico', 'noite').palette.pad.find((r) => r[0] === 'strings')[1], 4.5);
  assert.ok(G.combine('trap', 'agressivo', 'academia').production.includes('drive'));
  assert.throws(() => G.combine('pop', 'zangado', 'noite'), /mood/);
  assert.throws(() => G.combine('pop', 'feliz', 'lua'), /vibe/);
});

test('combine is pure and deterministic', () => {
  const a = JSON.stringify(G.combine('house', 'feliz', 'festa'));
  G.combine('house', 'sombrio', 'chuva');
  assert.equal(JSON.stringify(G.combine('house', 'feliz', 'festa')), a);
  assert.equal(G.GENRES.house.palette.chords[0][1], 3); // not mutated
});

test('loads in a browser-like context (no module) and attaches HD.Genres', () => {
  const ctx = { console };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/genres.js'), 'utf8'), ctx);
  assert.equal(ctx.HD.Genres.GENRE_IDS.length, 15);
  assert.equal(ctx.HD.Genres.get('edm').label, 'EDM / Future bass');
});
