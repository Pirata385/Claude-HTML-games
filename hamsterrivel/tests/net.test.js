// Online rooms over the in-memory transport: joining, playing, late joins, leaving, kicks.
const test = require('node:test');
const assert = require('node:assert');
const load = require('./load');

function fakeApp(HR, role) {
  const A = { role, players: [], nextPid: 2, localPid: 1, world: null, lobbyCfg: { mode: 'course', course: { rounds: 2, difficulty: 0.3 } }, lastResult: null, events: [], failed: null, net: null };
  A.setWorld = (w) => { A.world = w; };
  A.handleEvents = (evs) => { for (const e of evs) A.events.push(e); };
  A.playersChanged = () => { if (A.net && A.role === 'host') A.net.broadcastPlayers(); };
  A.netFailed = (msg) => { A.failed = msg; };
  return A;
}

function setup(modeId, cfg) {
  const HR = load();
  const hub = HR.Net.memoryHub();
  const host = fakeApp(HR, 'host');
  host.players = [{ id: 1, name: 'Anfitriã', look: {}, bot: false }];
  const w = new HR.World(null, { seed: 5 });
  for (const p of host.players) w.addPlayer(p);
  w.mode = HR.Modes[modeId || 'cage'](cfg || {});
  w.mode.start(w);
  host.world = w;
  host.net = HR.Net.host(host, { transport: hub.transport, code: 'ABCDEF' });
  let seq = 0;
  const env = {
    HR, hub, host,
    inp: (o) => Object.assign({}, HR.EMPTY_INPUT, { seq: ++seq }, o || {}),
    join(name, opts) {
      const cl = fakeApp(HR, 'client');
      cl.localPid = 0;
      cl.net = HR.Net.join(cl, 'ABCDEF', Object.assign({ transport: hub.transport, profile: { name, look: {} } }, opts || {}));
      return cl;
    },
    tick(clients, hostInput, clientInput) {
      const hw = host.world;
      if (hostInput) hw.inputs[1] = hostInput;
      host.net.hostInputs(hw);
      hw.step();
      const evs = hw.drainEvents();
      host.handleEvents(evs, hw);
      host.net.hostAfterTick(hw, evs);
      for (const c of clients) if (!c.failed) c.net.clientTick(clientInput ? clientInput(c) : env.inp());
      hub.flush();
    },
    run(clients, n, clientInput) { for (let i = 0; i < n; i++) env.tick(clients, null, clientInput); },
  };
  hub.flush();
  return env;
}

test('inputs and hamsters survive packing', () => {
  const HR = load();
  const f = { seq: 42, mx: -0.73, my: 1, jump: true, bite: false, grab: true, up: false, down: true, nJump: 7, nBite: 3, nGrab: 2, nUp: 9, cx: 1234, cy: -56, nClick: 4, nRot: 1 };
  const g = HR.Net.decInput(JSON.parse(JSON.stringify(HR.Net.encInput(f))));
  for (const k of Object.keys(f)) assert.strictEqual(g[k], f[k], k);
  // junk from a hostile guest decodes to harmless numbers
  const bad = HR.Net.decInput(['x', 1e9, null, 'y']);
  assert.strictEqual(bad.mx, 1); assert.strictEqual(bad.my, 0); assert.strictEqual(bad.nJump, 0);

  const h = HR.Ham.create(3, { id: 3, name: 'A', look: {} }, 100.26, 200.04);
  Object.assign(h, { vx: 55.4, vy: -120, face: -1, onGround: true, stunT: 0.333, cheeks: 2, carry: 5, station: { type: 'tube', id: 't1', s: 12.345, v: 3, ang: 0.5 } });
  h.anim.bite = 0.2; h.anim.moving = true;
  h.dead = true; h.ghost = { x: 90, y: 150, vx: 0, vy: 0, face: -1 };
  const r = JSON.parse(JSON.stringify(HR.Net.packHam(h)));
  const m = HR.Ham.create(3, { id: 3, name: 'A', look: {} }, 0, 0);
  HR.Net.applyHam(m, r, true);
  assert.strictEqual(m.x, 100.3); assert.strictEqual(m.y, 200); assert.strictEqual(m.vx, 55); assert.strictEqual(m.face, -1);
  assert.ok(m.onGround && m.dead && m.anim.moving);
  assert.strictEqual(m.cheeks, 2); assert.strictEqual(m.carry, 5); assert.strictEqual(m.station.id, 't1'); assert.strictEqual(m.station.s, 12.35);
  assert.strictEqual(m.ghost.x, 90); assert.strictEqual(m.ghost.face, -1);
  assert.ok(m.anim.bite > 0.15);
});

test('big messages are cut into pieces and put back together', () => {
  const HR = load();
  const hub = HR.Net.memoryHub();
  let got = null, guest = null;
  hub.transport.listen('ROOM22', { open() {}, error() {}, link(raw) { const l = HR.Net.wrapLink(raw); l.onmessage = (m) => { got = m; }; } });
  hub.transport.connect('ROOM22', { open(raw) { guest = HR.Net.wrapLink(raw); }, error() {} });
  hub.flush();
  const big = { t: 'x', s: 'ç'.repeat(5) + 'ab'.repeat(40000), n: [1, 2, 3] };
  guest.send(big);
  assert.ok(hub.queue.length > 3, 'sent in several frames');
  hub.flush();
  assert.strictEqual(JSON.stringify(got), JSON.stringify(big));   // (objects from the vm realm: compare as text)
});

test('a guest joins the cage, gets a hamster, sees the world and moves with its own inputs', () => {
  const env = setup('cage');
  const { host, HR } = env;
  assert.strictEqual(host.net.status, 'open');
  const cl = env.join('Convidado');
  env.hub.flush();
  env.run([cl], 3);
  assert.strictEqual(cl.failed, null);
  assert.strictEqual(cl.net.status, 'open');
  assert.strictEqual(cl.localPid, 2);
  assert.strictEqual(host.players.length, 2);
  assert.strictEqual(cl.players.length, 2);
  assert.strictEqual(cl.players.find((p) => p.id === 2).name, 'Convidado');
  const hh = host.world.hamOf(2);
  assert.ok(hh, 'the host spawned the guest in the cage');
  const mw = cl.world;
  assert.ok(mw && mw.lobby && mw.mode.id === 'cage', 'the guest mirrors the cage');
  assert.strictEqual(mw.hams.length, 2);
  assert.strictEqual(mw.level.w, host.world.level.w);
  // let everyone land, then walk right
  env.run([cl], 90);
  const x0 = hh.x;
  env.run([cl], 60, () => env.inp({ mx: 1 }));
  assert.ok(hh.x > x0 + 40, 'the host moved the guest hamster: ' + x0 + ' → ' + hh.x);
  const mine = mw.hamOf(2);
  assert.ok(Math.abs(mine.x - hh.x) < 24, 'the prediction stays close to the host: ' + mine.x + ' vs ' + hh.x);
  env.run([cl], 30);
  assert.ok(Math.abs(mine.x - hh.x) < 3, 'and settles on it once still: ' + mine.x + ' vs ' + hh.x);
  // the other hamster (the host's) is mirrored too
  const other = mw.hamOf(1), real = host.world.hamOf(1);
  assert.ok(Math.abs(other.x - real.x) < 6 && Math.abs(other.y - real.y) < 6);
});

test('the guest\'s own hamster answers at once (prediction), before the host has the input', () => {
  const env = setup('cage');
  const cl = env.join('Rápido');
  env.hub.flush();
  env.run([cl], 120);
  const mine = cl.world.hamOf(2);
  const x0 = mine.x;
  // one tick of input: the mirror moves now, without a round trip
  cl.net.clientTick(env.inp({ mx: 1 }));
  assert.ok(mine.x > x0, 'moved locally on the same tick');
});

test('wounds reach the guest with the hit event (gore is drawn from the host\'s body)', () => {
  const env = setup('train');
  const { host } = env;
  const cl = env.join('Vítima');
  env.hub.flush();
  env.run([cl], 3);
  // mid-match guests wait for the mode to let them in; the sandbox lets them in at once
  env.run([cl], 3);
  const hh = host.world.hamOf(2);
  assert.ok(hh, 'admitted into the sandbox');
  env.run([cl], 40);
  host.world.damage(hh, { part: 'tail', type: 'slash', amount: 99, dir: { x: 1, y: 0 }, x: hh.x, y: hh.y }, { kind: 'obstacle', owner: 1, otype: 'saw' });
  env.run([cl], 2);
  assert.ok(hh.body.parts.tail.gone);
  const hit = cl.events.find((e) => e.e === 'hit' && e.id === 2);
  assert.ok(hit && hit.body && typeof hit.bv === 'number', 'the hit event carries the body and its version');
  // the mirror body follows
  env.run([cl], 6);
  assert.ok(cl.world.hamOf(2).body.parts.tail.gone, 'the guest sees the tail gone');
});

test('late joiners watch the running round and play from the next one', () => {
  const env = setup('course', { rounds: 3, difficulty: 0.2, seed: 11 });
  const { host } = env;
  env.run([], 200);   // the round is running
  const cl = env.join('Atrasado');
  env.hub.flush();
  env.run([cl], 3);
  const p = host.players.find((x) => x.id === 2);
  assert.ok(p.spectator && p.lateJoin, 'joins as a spectator');
  assert.ok(!host.world.hamOf(2));
  assert.ok(cl.world && cl.world.mode.id === 'course', 'but already sees the course');
  // end the round: the host's hamster falls off the world
  host.world.kill(host.world.hamOf(1), 'void');
  const round = host.world.mode.round;
  for (let i = 0; i < 60 * 7 && host.world.mode.round === round; i++) env.tick([cl]);
  assert.strictEqual(host.world.mode.round, round + 1, 'next round');
  assert.ok(!p.spectator && !p.lateJoin, 'admitted');
  assert.ok(host.world.hamOf(2), 'with a hamster on the new course');
  env.run([cl], 4);
  assert.ok(cl.world.hamOf(2), 'which the guest sees');
  assert.strictEqual(cl.world.level.w, host.world.level.w, 'on the new level');
});

test('leaving, kicking and a full room', () => {
  const env = setup('cage');
  const { host, HR } = env;
  const a = env.join('A'), b = env.join('B');
  env.hub.flush();
  env.run([a, b], 3);
  assert.strictEqual(host.players.length, 3);
  assert.strictEqual(a.players.length, 3);
  // A leaves: the host and B forget A
  a.net.close();
  env.run([b], 3);
  assert.strictEqual(host.players.length, 2);
  assert.ok(!host.world.hamOf(2));
  assert.strictEqual(b.players.length, 2);
  env.run([b], 4);
  assert.ok(!b.world.hamOf(2), 'its hamster is gone from the mirror too');
  // the host kicks B
  host.net.kick(3);
  env.run([b], 2);
  assert.match(b.failed, /expulso/);
  assert.strictEqual(host.players.length, 1);
  // a full room says so
  for (let i = 0; i < 7; i++) host.players.push({ id: 100 + i, name: 'Bot' + i, bot: true, look: {} });
  const c = env.join('C');
  env.hub.flush();
  env.run([c], 2);
  assert.match(c.failed, /cheia/);
});

test('a wrong code fails with a clear message, and the host closing ends the guests\' session', () => {
  const env = setup('cage');
  const app = fakeApp(env.HR, 'client');
  app.net = env.HR.Net.join(app, 'QQQQQQ', { transport: env.hub.transport, profile: { name: 'X' } });
  env.hub.flush();
  assert.match(app.failed, /Sala não encontrada/);
  const g = env.join('G');
  env.hub.flush();
  env.run([g], 3);
  env.host.net.close();
  env.hub.flush();
  assert.match(g.failed, /fechou/);
});

test('Party Run cursors travel from the guest to the host', () => {
  const env = setup('party', { limitType: 'runs', limit: 1, map: 0, seed: 3 });
  const { host } = env;
  // the guest arrives during the first pick and is let in at the next one; add it before starting instead
  const cl = env.join('Cursor');
  env.hub.flush();
  env.run([cl], 2);
  const p = host.players.find((x) => x.id === 2);
  assert.ok(p.lateJoin);
  // start a fresh match with both players, as main.js does
  const w = new env.HR.World(null, { seed: 9 });
  for (const q of host.players) { q.spectator = false; q.lateJoin = false; w.addPlayer(q); }
  w.mode = env.HR.Modes.party({ limitType: 'runs', limit: 1, map: 0, seed: 3 });
  w.mode.start(w);
  host.world = w;
  env.run([cl], 3);
  assert.strictEqual(cl.world.mode.id, 'party');
  const hud = cl.world.hud;
  assert.ok(hud && hud.box && hud.cursors, 'the guest sees the item box and cursors');
  const box = hud.box[0];
  env.run([cl], 5, () => env.inp({ cx: box.x + 10, cy: box.y + 10 }));
  const c = host.world.mode.cursors[2];
  assert.ok(Math.abs(c.x - (box.x + 10)) < 1 && Math.abs(c.y - (box.y + 10)) < 1, 'the host has the guest cursor');
  env.run([cl], 3, () => env.inp({ cx: box.x + 10, cy: box.y + 10, nClick: 1 }));
  assert.ok(c.item, 'and the click picked an item: ' + c.item);
});
