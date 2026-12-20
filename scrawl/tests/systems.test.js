'use strict';
// Milestone 8 systems: settings, the Codex, the explored map, touch presses and sound.
const test = require('node:test');
const assert = require('node:assert');
const { load } = require('./harness');
const G = load(['core', 'materials', 'world', 'structures', 'sim', 'particles', 'destruction', 'render', 'rig', 'spritegen', 'creature', 'powers', 'enemies', 'pickups', 'items', 'places', 'bosses', 'heaven', 'angel', 'save', 'input', 'settings', 'codex', 'atlas', 'audio', 'game']);

const SEED = 12345;
const fakeR = () => ({ vw: 400, vh: 240, scale: 2, shake: 0, flash: 0, decay() {}, light: { addPoint() {}, addRadial() {} } });
const NOIN = { mx: 0, my: 0, jump: false, jumpPressed: false, down: false, cast: false, castPressed: false, melee: false, meleePressed: false };
const tick = (game, n) => { for (let i = 0; i < n; i++) game.update(1 / 60, NOIN); };
function world() { return new G.Game(fakeR(), { seed: SEED, design: G.PRESETS[0].make(), noDirector: true }); }
function events(game) { const ev = []; game.on((t, d) => ev.push([t, d])); return ev; }
function memStore() { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }; }

// ---------- settings ----------
test('settings load with defaults, clamp what they are given, and persist', () => {
  const S = G.Settings, st = memStore();
  const v = S.load(st);
  assert.strictEqual(v.quality, 'high');
  assert.ok(v.volume > 0 && v.volume <= 1);
  S.set('volume', 7);
  S.set('quality', 'potato');
  S.set('scale', 2.6);
  S.set('shake', -1);
  assert.strictEqual(S.v.volume, 1);
  assert.strictEqual(S.v.quality, 'high', 'an unknown quality is refused');
  assert.strictEqual(S.v.scale, 3);
  assert.strictEqual(S.v.shake, 0);
  S.set('quality', 'low');
  const again = S.load(st);
  assert.strictEqual(again.quality, 'low', 'kept across loads');
  assert.strictEqual(again.scale, 3);
  st.setItem('scrawl.settings', '{broken');
  assert.strictEqual(S.load(st).quality, 'high', 'a broken record falls back to defaults');
});

test('settings apply to the renderer and the game: scale, shake and how much of the world simulates', () => {
  const S = G.Settings;
  S.load(memStore());
  const game = world(), R = game.R;
  S.set('quality', 'low'); S.set('shake', 0.5); S.set('scale', 2);
  S.apply(R, game);
  assert.strictEqual(R.userScale, 2);
  assert.strictEqual(game.simMargin, S.MARGIN.low);
  R.shake = 0; game.shake(10);
  assert.strictEqual(R.shake, 5, 'shake is scaled');
  S.set('shake', 0); S.apply(R, game);
  R.shake = 0; game.shake(10);
  assert.strictEqual(R.shake, 0, 'and can be turned off');
  S.set('quality', 'high'); S.apply(R, game);
  assert.strictEqual(game.simMargin, S.MARGIN.high);
});

test('slow frames shrink the simulated margin and fast frames give it back', () => {
  const S = G.Settings;
  S.load(memStore());
  const game = world();
  S.apply(game.R, game);
  const full = game.simMargin;
  for (let i = 0; i < 40; i++) S.adapt(game, 30);
  assert.ok(game.simMargin < full, 'shrinks under load');
  assert.ok(game.simMargin >= 0);
  for (let i = 0; i < 200; i++) S.adapt(game, 10);
  assert.strictEqual(game.simMargin, full, 'returns to the chosen quality');
});

// ---------- codex ----------
test('the Codex records foes in sight once, counts kills, and keeps through a save', () => {
  const game = world();
  const ev = events(game);
  tick(game, 2);
  const p = game.player;
  const wolf = G.Enemies.spawn(game, 'wolf', p.cx + 60, p.cy - 10, { seed: 3 });
  const far = G.Enemies.spawn(game, 'knight', p.cx + 3000, p.cy - 10, { seed: 4 });
  tick(game, 40);
  const cx = game.codex;
  assert.ok(cx.foes.wolf, 'the wolf in sight is recorded');
  assert.ok(!cx.foes.knight, 'a foe out of sight is not');
  assert.strictEqual(ev.filter(([t, d]) => t === 'codex' && d.id === 'wolf').length, 1, 'announced once');
  tick(game, 40);
  assert.strictEqual(ev.filter(([t, d]) => t === 'codex' && d.id === 'wolf').length, 1, 'still once');
  wolf.hurt(1e6, { type: 'physical', source: p });
  tick(game, 2);
  assert.strictEqual(cx.foes.wolf.kills, 1);
  assert.ok(Object.keys(cx.materials).length >= 2, 'the ground underfoot is recorded');
  far.dead = true;
  const back = G.Save.revive(JSON.parse(G.Save.serialize(game)), fakeR());
  assert.strictEqual(back.codex.foes.wolf.kills, 1);
});

test('Codex entries list everything, known or not, with names hidden until found', () => {
  const game = world();
  G.Codex.ensure(game);
  const foes = G.Codex.entries(game, 'foes');
  assert.strictEqual(foes.length, Object.keys(G.ENEMIES).length);
  assert.ok(foes.every((e) => !e.known && e.name === '???'));
  G.Codex.note(game, 'foes', 'bat');
  const bat = G.Codex.entries(game, 'foes').find((e) => e.id === 'bat');
  assert.ok(bat.known && bat.name === 'Gloom Bat' && bat.text.length > 10);
  const g = G.Codex.entries(game, 'guardians');
  assert.strictEqual(g.length, 7 + 3, 'seven guardians and the angel\'s three forms');
  assert.strictEqual(G.Codex.entries(game, 'relics').length, G.ARTIFACTS.length);
  assert.ok(G.Codex.entries(game, 'materials').every((e) => e.id !== G.M.AIR));
  assert.strictEqual(G.Codex.count(game, 'foes')[0], 1);
});

test('relics taken and guardians faced are recorded', () => {
  const game = world();
  tick(game, 2);
  const p = game.player;
  G.Items.addArtifact(p, G.ARTIFACTS[0].id);
  tick(game, 40);
  assert.ok(game.codex.relics[G.ARTIFACTS[0].id]);
  game.emit('bossStart', { i: 2, name: G.GUARDIANS[2].name });
  assert.ok(game.codex.guardians[2]);
  game.emit('bossStart', { i: 7, form: 1, name: 'Cherub' });
  assert.ok(game.codex.guardians.cherub);
});

// ---------- the map ----------
test('the map remembers where you have been, draws it small, and keeps it through a save', () => {
  const game = world();
  tick(game, 20);
  const A = G.Atlas;
  const p = game.player;
  const k0 = G.World.key(Math.floor(p.cx / 64), Math.floor(p.cy / 64));
  assert.ok(game.explored.has(k0), 'the chunk you stand in');
  assert.ok(!game.explored.has(G.World.key(Math.floor(p.cx / 64) + 60, 0)), 'not the far east');
  const th = A.thumb(game, k0);
  assert.strictEqual(th.length, A.T * A.T);
  assert.ok(Array.from(th).some((v) => v !== 0), 'something is drawn');
  const below = G.World.key(Math.floor(p.cx / 64), Math.floor(p.cy / 64) + 2);
  game.explored.add(below);
  const tb = A.thumb(game, below);
  assert.ok(Array.from(tb).filter((v) => v >>> 24 === 255).length > A.T * A.T * 0.5, 'earth below is mostly opaque');
  const n = game.explored.size;
  const back = G.Save.revive(JSON.parse(G.Save.serialize(game)), fakeR());
  assert.strictEqual(back.explored.size, n);
  assert.ok(back.explored.has(k0));
});

test('map markers: you, the altars you found, your lost shards, and lairs you have seen', () => {
  const game = world();
  tick(game, 4);
  const p = game.player;
  const kinds = () => G.Atlas.markers(game).map((m) => m.kind);
  assert.ok(kinds().includes('player'));
  assert.ok(kinds().includes('altar'), 'the Altar of Beginnings');
  game.pickups.add('cache', p.cx + 40, p.cy, { value: 5, still: true });
  assert.ok(kinds().includes('cache'));
  const L = game.gen.lairs[0];
  assert.ok(!G.Atlas.markers(game).some((m) => m.kind === 'lair'), 'unseen lairs stay secret');
  game.explored.add(G.World.key(Math.floor(L.x / 64), Math.floor((L.cy !== undefined ? L.cy : L.surf) / 64)));
  const lm = G.Atlas.markers(game).find((m) => m.kind === 'lair');
  assert.ok(lm && lm.name === G.GUARDIANS[L.boss].name);
});

// ---------- touch presses ----------
test('touch buttons press an action for exactly one step', () => {
  const I = G.Input;
  I.touchPress('interact');
  assert.ok(I.pressed('interact'));
  I.spendPresses();
  assert.ok(!I.pressed('interact'));
  I.touchPress('map');
  I.endFrame();
  assert.ok(!I.pressed('map'));
});

// ---------- sound ----------
function fakeAudio() {
  const made = { osc: 0, src: 0 };
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
  const node = () => ({ connect(n) { return n; }, disconnect() {}, gain: param(), frequency: param(), Q: param(), pan: param(), detune: param(), playbackRate: param(), type: '', start() {}, stop() {}, buffer: null, loop: false, onended: null });
  const ctx = {
    currentTime: 0, sampleRate: 44100, state: 'running', destination: node(),
    createGain: node, createBiquadFilter: node, createStereoPanner: node, createDynamicsCompressor: () => Object.assign(node(), { threshold: param(), ratio: param(), knee: param(), attack: param(), release: param() }),
    createOscillator() { made.osc++; return node(); },
    createBufferSource() { made.src++; return node(); },
    createBuffer(ch, n) { return { getChannelData: () => new Float32Array(n) }; },
    resume() { return Promise.resolve(); },
  };
  return { ctx, made };
}

test('sound fades with distance and pans to the side it came from', () => {
  const game = world();
  tick(game, 2);
  const A = G.Audio, c = game.cam;
  const near = A.spatial(game, c.x, c.y), right = A.spatial(game, c.x + 150, c.y), far = A.spatial(game, c.x + 5000, c.y);
  assert.ok(near.g > 0.9);
  assert.ok(right.g < near.g && right.g > 0);
  assert.ok(right.pan > 0.2);
  assert.ok(A.spatial(game, c.x - 150, c.y).pan < -0.2);
  assert.strictEqual(far.g, 0);
});

test('sounds play for nearby events, stay quiet for far ones, and never throw without audio', () => {
  const game = world();
  tick(game, 2);
  const A = G.Audio;
  A.ctx = null;
  for (const t of ['cast', 'boom', 'hurt', 'death', 'jump', 'land', 'pickup', 'key', 'bossStart', 'holy', 'codex', 'nomana', 'ascend', 'angelSlain'])
    A.onEvent(t, { who: game.player, x: game.cam.x, y: game.cam.y, r: 10, p: game.player.powers[0], v: 300, dmg: 5, o: {}, i: 0, k: 0 }, game);
  const { ctx, made } = fakeAudio();
  A.attach(ctx);
  A.reset();
  A.onEvent('boom', { x: game.cam.x + 9000, y: game.cam.y, r: 20 }, game);
  assert.strictEqual(made.osc + made.src, 0, 'too far to hear');
  A.onEvent('boom', { x: game.cam.x + 20, y: game.cam.y, r: 20 }, game);
  assert.ok(made.osc + made.src > 0, 'a boom nearby');
  const before = made.osc + made.src;
  for (let i = 0; i < 30; i++) A.onEvent('boom', { x: game.cam.x, y: game.cam.y, r: 20 }, game);
  assert.ok(made.osc + made.src - before < 30 * 2, 'a storm of booms is thinned');
  A.attach(null);
});

// ---------- review fixes ----------
test('the map draws at most a budget of new chunk pictures per frame; cached ones are free', () => {
  const game = world();
  tick(game, 2);
  const keys = [];
  for (let i = 0; i < 6; i++) { const k = G.World.key(100 + i, 0); game.explored.add(k); keys.push(k); }
  const budget = { n: 2 };
  const got = keys.map((k) => G.Atlas.thumb(game, k, budget));
  assert.strictEqual(got.filter(Boolean).length, 2, 'only two new pictures');
  assert.strictEqual(budget.n, 0);
  assert.ok(keys.slice(0, 2).every((k) => G.Atlas.thumb(game, k, budget)), 'the two drawn are served from the cache');
  assert.ok(!G.Atlas.thumb(game, keys[3], budget), 'still nothing new this frame');
});

test('touch controls stay hidden on a computer with a mouse, even if its screen takes touch', () => {
  const S = G.Settings;
  S.load(memStore());
  // a stand-in for the browser window: which pointers it has, and whether it takes touch
  const env = (fine, coarse, touch) => S.touchOn({ matchMedia: (q) => ({ matches: q === '(any-pointer: fine)' ? fine : q === '(pointer: coarse)' ? coarse : false }), ontouch: touch, maxTouchPoints: touch ? 10 : 0 });
  assert.strictEqual(env(true, false, true), false, 'a touch laptop used with a mouse');
  assert.strictEqual(env(false, true, true), true, 'a phone');
  assert.strictEqual(env(true, false, false), false, 'a desktop');
  S.set('touch', 'on');
  assert.strictEqual(env(true, false, false), true, 'forced on');
  S.set('touch', 'off');
  assert.strictEqual(env(false, true, true), false, 'forced off');
});

// ---------- the four small Codex and map fixes ----------
test('every foe in the Codex has its own description, not only its family', () => {
  const game = world();
  for (const id of Object.keys(G.ENEMIES)) G.Codex.note(game, 'foes', id);
  for (const e of G.Codex.entries(game, 'foes')) assert.ok(!/^\s*(Beast|Entity|Undead) —/.test(e.text), `${e.id} has a description of its own`);
});

test('the Ophanim has a Codex portrait: a wheel with eyes', () => {
  const n = 44, px = G.Angel.portrait(n);
  assert.strictEqual(px.length, n * n);
  const painted = Array.from(px).filter((v) => v >>> 24).length;
  assert.ok(painted > n * n * 0.08, 'a visible wheel');
  assert.ok(Array.from(px).some((v) => (v & 0xffffff) === 0xffffff), 'with the whites of eyes');
});

test('several Codex finds at once make one notice', () => {
  const S = G.Codex.summary;
  assert.strictEqual(S(['Ash Wolf']), 'Codex: Ash Wolf');
  assert.strictEqual(S(['Ash Wolf', 'Gloom Bat']), 'Codex: Ash Wolf and Gloom Bat');
  assert.strictEqual(S(['Ash Wolf', 'Gloom Bat', 'Shade', 'Ghoul']), 'Codex: Ash Wolf and 3 more');
});

test('drawing far chunks on the map leaves the live world as it was, edits included', () => {
  const game = world();
  tick(game, 2);
  const w = game.world, cx = 400, cy = 2;
  const k = G.World.key(cx, cy);
  // a chunk the player changed, then walked away from: its edits are stored, not loaded
  const c = w.chunk(cx, cy);
  for (let i = 0; i < 4096; i++) c.mat[i] = G.M.GOLD;
  c.modified = true;
  w.unloadFar(0, 0, 3);
  assert.ok(!w.chunks.has(k), 'unloaded');
  const before = w.chunks.size;
  game.explored.add(k);
  const th = G.Atlas.thumb(game, k);
  assert.strictEqual(w.chunks.size, before, 'no chunk loaded into the world');
  assert.ok(w.store.has(k), 'its stored edits are still stored');
  assert.ok(Array.from(th).every((v) => [0, 1, 2, 3].some((s) => (G.PAL[G.M.GOLD * 4 + s] >>> 0) === v)), 'the picture shows the edits');
});
