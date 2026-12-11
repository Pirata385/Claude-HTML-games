// dev.js — the developer menu, for sandbox games only. Tap the word "Settings" at the top of the
// settings window ten times in a row and it unlocks: a DEV button sits just under the gear (in the
// yard and on the map). Inside: money, any bird you like added to your yard as yours (every kind,
// and the ones nobody can normally have: Shades, Furacão and the mainland arenas' bosses), rare
// events on demand (Furacão tonight, Shades out near you, the Grand Ring changing hands, the
// yard's little happenings, night or morning, the next day), and tests (heal and feed everyone,
// full training, a blessing, a run of bouts between your two best birds).
// The logic (dev.*) is DOM-free and tested in node; dev.open draws the menu.
(function () {
  'use strict';
  const RB = globalThis.RB;
  const { Rng } = RB.core;
  const ST = () => RB.state, EC = () => RB.economy;
  const dev = {};
  const TAPS = 10, TAP_GAP = 1500; // ms between taps that still count as "in a row"

  // A tap on the settings window's title. Returns '' (keep going), 'left:N', 'unlocked', 'already' or 'sandbox'.
  dev.tap = function (S, now) {
    if (!S) return '';
    const k = S._devTaps && now - S._devTaps.t < TAP_GAP ? S._devTaps : { n: 0, t: 0 };
    k.n++; k.t = now; S._devTaps = k;
    if (k.n < TAPS) return k.n >= 5 ? 'left:' + (TAPS - k.n) : '';
    k.n = 0;
    if (!S.sandbox) return 'sandbox';
    if (S.dev) return 'already';
    S.dev = true;
    return 'unlocked';
  };
  dev.on = (S) => !!(S && S.sandbox && S.dev);

  // ---- money
  dev.money = function (S, n) { S.money = Math.max(0, n === 0 ? 0 : S.money + n); if (n > 0) S.stats.earned += n; S.mustMuck = false; };

  // ---- birds: the specials first, then every kind there is
  const MAIN_ARENAS = () => EC().ARENAS.filter((a) => !a.island);
  const theName = (A) => (/^The /.test(A.name) ? A.name : 'the ' + A.name);
  dev.specials = () => [['shades', 'Shades, the legend'], ['furacao', 'Furacão']].concat(MAIN_ARENAS().map((a) => ['boss:' + a.id, a.boss.bird + ' (boss of ' + theName(a) + ')']));
  dev.kinds = () => RB.species.IDS.filter((id) => !RB.species.SPECIES[id].person).map((id) => [id, RB.species.nameOf(RB.species.SPECIES[id], 'M')]).sort((a, b) => a[1].localeCompare(b[1]));
  // Add a bird to your yard as yours: what is a kind id, 'shades', 'furacao' or 'boss:<arena id>'.
  dev.addBird = function (S, what, o) {
    o = o || {};
    const r = new Rng((S.seed ^ Math.imul(S.nextId + 1, 2654435761) ^ 0xdee) >>> 0), sex = o.sex || 'M', ADD = { at: 'home', bond: 0.6, origin: 'bought' };
    let c;
    if (what === 'shades') { // a copy of the legend, shades, sneakers and all (the one out in the world still roams)
      c = ST().addBird(S, ST().legendGenome(S), Object.assign({}, ADD, { name: ST().LEGEND_NAME, momKey: 'brahma', dadKey: 'brahma', mom: 'Brahma', dad: 'Brahma' }));
      c.acc = Object.assign({}, ST().LEGEND_ACC); c.legend = 'shades'; c.train = { muscle: 0.2, reflex: 0.2, lungs: 0.2, courage: 0.2, tough: 0.2 };
    } else if (what === 'furacao') { // the rooster of the night himself, with his own blessing
      c = ST().addBird(S, ST().furacaoGenome(S), Object.assign({}, ADD, { name: 'Furacão' }));
      c.blessed = S.day; c.train = { muscle: ST().TRAIN_MAX, reflex: ST().TRAIN_MAX, lungs: ST().TRAIN_MAX, courage: ST().TRAIN_MAX, tough: ST().TRAIN_MAX };
      ST().title(c, 'The rooster of the night');
    } else if (/^boss:/.test(what)) {
      const A = EC().ARENA[what.slice(5)];
      if (!A) return null;
      const b = EC().originalBoss(S, A);
      c = ST().addBird(S, b.g, Object.assign({}, ADD, { name: b.name }));
      c.train = Object.assign({}, b.train); if (b.gear) c.gear = b.gear;
      ST().title(c, 'Once the boss of ' + theName(A));
    } else if (RB.species.SPECIES[what]) {
      c = ST().addBird(S, RB.species.make(what, r, { sex, sport: 0 }), Object.assign({}, ADD, { momKey: what, dadKey: what, mom: RB.species.generic(what), dad: RB.species.generic(what) }));
    } else return null;
    c.age = Math.max(c.age, ST().pheno(c).growDays + 2); c.fed = true; c._P = null;
    if (RB.common && RB.common.discover) RB.common.discover(S, c);
    return c;
  };

  // ---- events
  // Furacão comes tonight: the clock goes to night, and he turns up in the yard (now, if you are there).
  dev.furacao = function (S) { if (S.time < 19 && S.time >= 6) S.time = 21; if (S.furacao && S.furacao.day === S.day) delete S.furacao.day; S.furacaoNow = true; };
  // Shades is out today, close to (x, y).
  dev.shades = function (S, x, y) { if (S.legend && S.legend.caught) return 'Shades is yours already: nothing to call out.'; if (ST().legendHoldsGrand(S)) return 'Shades is busy holding the Grand Ring.'; S.legendForce = { day: S.day, x, y }; return ''; };
  // The Grand Ring's champion leaves and a new one claims it (Shades, unless you have netted him).
  dev.grandChanges = function (S) { const lg = EC().leagueOf(S, 'grand'); lg.boss = false; lg.ever = true; lg.gen = (lg.gen || 0) + 1; delete lg.champ; delete lg.vacant; return EC().bossOf(S, EC().ARENA.grand); };

  // ---- tests
  dev.healAll = function (S) { for (const c of S.birds) { c.hp = 1; c.fed = true; c.hungry = 0; c.tired = false; c.rest = 0; c.cond = 1; c.trainedN = 0; c.trained = false; c._P = null; } };
  dev.maxTraining = function (S) { const M = ST().TRAIN_MAX; for (const c of S.birds) if (!c.person) { c.train = { muscle: M, reflex: M, lungs: M, courage: M, tough: M }; c._P = null; } };
  dev.blessWeakest = function (S) { const list = S.birds.filter((c) => !c.person && !c.blessed); if (!list.length) return null; const c = list.reduce((a, b) => (ST().statScore(ST().pheno(b)) < ST().statScore(ST().pheno(a)) ? b : a)); ST().bless(S, c); return c; };
  // n bouts between your two best birds (by the even-scale numbers): { a, b, wins: [a, b], avgT }.
  dev.bouts = function (S, n) {
    const list = S.birds.filter((c) => !c.person).sort((x, y) => ST().statScore(ST().pheno(y)) - ST().statScore(ST().pheno(x)));
    if (list.length < 2) return null;
    const [a, b] = list, wins = [0, 0]; let t = 0;
    for (let i = 0; i < n; i++) { const res = new RB.fight.Fight({ a: { P: ST().pheno(a) }, b: { P: ST().pheno(b) }, seed: 1000 + i }).run(); wins[res.winner]++; t += res.t; }
    return { a, b, wins, avgT: t / n };
  };

  // ---- the menu itself (browser only)
  const DEV_FILL = '#2b2f3a';
  dev.button = function (S, x, y) { // the DEV button, under the gear
    if (!dev.on(S)) return;
    const ui = RB.ui;
    if (ui.btn(x, y, 42, 30, 'DEV', { fill: DEV_FILL, size: 11 })) { RB.audio.play('click'); dev.open(S); }
  };
  dev.open = function (S) {
    const ui = RB.ui, pal = RB.pal, common = RB.common, st = { tab: 0, sex: 'M' };
    const say = (msg, col) => ui.toast(msg, col || pal.teal);
    const here = () => RB.game.name;
    ui.open({ draw() {
      const v = ui.view, box0 = ui.window('Dev menu', 440, Math.min(v.h - 16, 560), {});
      if (!box0) return;
      const th = common.tabs(st, ['Money', 'Birds', 'Events', 'Tests'], box0.x, box0.y, box0.w);
      const box = { x: box0.x, y: box0.y + th, w: box0.w, h: box0.h - th }, bw = (box.w - 8) / 2;
      const row = (i, label, fn, o) => { const x = box.x + (i % 2) * (bw + 8), y = box.y + 30 + Math.floor(i / 2) * 48; if (ui.btn(x, y, bw, 40, label, Object.assign({ size: 12, fill: pal.teal }, o || {}))) { RB.audio.play('click'); fn(); RB.game.save(); } };
      if (st.tab === 0) {
        ui.text('You have $' + S.money + '.', box.x, box.y + 16, { size: 13 });
        [[1000, '+$1,000'], [10000, '+$10,000'], [100000, '+$100,000'], [1000000, '+$1,000,000']].forEach(([n, label], i) => row(i, label, () => { dev.money(S, n); say(label); }, { fill: '#d9a21b', color: pal.ink }));
        row(4, 'Set to $0', () => { dev.money(S, 0); say('$0'); }, { fill: pal.grey });
        row(5, 'Pay off the bank', () => { S.debt = 0; say('Debt cleared.'); }, { fill: pal.plum });
      } else if (st.tab === 1) {
        const list = dev.specials().map((s) => s.concat(['special'])).concat(dev.kinds());
        ui.text('Added to your yard as yours.', box.x, box.y + 16, { size: 12, bold: false });
        if (ui.btn(box.x + box.w - 110, box.y, 110, 30, st.sex === 'M' ? 'Kinds: male' : 'Kinds: female', { size: 11, fill: st.sex === 'M' ? '#3d6fa5' : pal.coral })) st.sex = st.sex === 'M' ? 'F' : 'M';
        ui.list('devBirds', box.x, box.y + 36, box.w, box.h - 36, list.length, 44, (i, x, y, w) => {
          const [id, name, special] = list[i];
          ui.rect(x, y + 2, w - 6, 40, special ? '#f6edd2' : pal.paper, 8);
          ui.text(name, x + 10, y + 26, { size: 13, maxW: w - 110, color: special ? '#8a5a00' : pal.ink });
          if (ui.btn(x + w - 90, y + 6, 80, 32, 'Add', { size: 12, fill: special ? '#d9a21b' : pal.teal })) {
            const c = dev.addBird(S, id, { sex: st.sex });
            if (c) { say(c.name + ' is in your yard.'); RB.audio.play('good'); RB.game.save(); if (here() === 'coop') RB.game.go('coop'); }
          }
        });
      } else if (st.tab === 2) {
        ui.text('Rare things, on demand.', box.x, box.y + 16, { size: 12, bold: false });
        row(0, 'Furacão comes tonight', () => { dev.furacao(S); ui.closeAll(); RB.game.go('coop'); }, { fill: '#c9922a' });
        row(1, 'Shades is out, near you', () => {
          const m = RB.scenes.map && RB.scenes.map.debug && here() === 'map' ? RB.scenes.map.debug().car : null, home = RB.game.world.site.home;
          const why = dev.shades(S, (m ? m.x : home.x) + 260, (m ? m.y : home.y) + 160);
          if (why) say(why, pal.coral); else { RB.game.wild = null; say('Shades is out today, close by.' + (here() === 'map' ? '' : ' Drive out to find him.')); if (here() === 'map') RB.game.go('map'); }
        }, { fill: '#d9a21b', color: pal.ink });
        row(2, 'Grand Ring changes hands', () => { const b = dev.grandChanges(S); say('The Grand Ring\'s new champion: ' + b.bird + '.'); }, { fill: pal.plum });
        row(3, 'Night falls', () => { S.time = 20; say('20:00'); if (here() === 'coop' || here() === 'roost') RB.game.go(here()); }, { fill: '#2f3a5c' });
        row(4, 'Morning comes', () => { S.time = 8; say('8:00'); if (here() === 'coop' || here() === 'roost') RB.game.go(here()); }, { fill: '#e9b44c', color: pal.ink });
        row(5, 'Next day (sleep)', () => { const r = ST().sleep(S); ui.closeAll(); RB.game.go('coop'); say('Day ' + S.day + '. ' + ((r.lines || []).length ? r.lines[0] : '')); }, { fill: pal.grey });
        if (here() === 'coop') {
          row(6, 'A dispute in the yard', () => RB.scenes.coop.debug().startEvent('dispute'));
          row(7, 'A wild visitor', () => RB.scenes.coop.debug().startEvent('invader'));
          row(8, 'Someone finds a curio', () => RB.scenes.coop.debug().startEvent('curio'));
        } else ui.text('(The yard\'s little happenings: open this in the yard.)', box.x, box.y + 30 + 3 * 48 + 20, { size: 11, bold: false, color: pal.grey, maxW: box.w });
      } else {
        ui.text('Checks and shortcuts.', box.x, box.y + 16, { size: 12, bold: false });
        row(0, 'Heal and feed everyone', () => { dev.healAll(S); say('Everyone is well and fed.'); });
        row(1, 'Full training for all', () => { dev.maxTraining(S); say('Everyone trained to 35%.'); });
        row(2, 'Bless my weakest bird', () => { const c = dev.blessWeakest(S); say(c ? c.name + ' is blessed by Furacão.' : 'Nobody left to bless.', c ? '#c9922a' : pal.coral); }, { fill: '#c9922a' });
        row(3, '20 bouts: my best two', () => { const r = dev.bouts(S, 20); say(r ? r.a.name + ' ' + r.wins[0] + ' – ' + r.wins[1] + ' ' + r.b.name + ' · about ' + Math.round(r.avgT) + ' s a bout' : 'You need two birds.', r ? pal.ink : pal.coral); }, { fill: pal.ink });
        row(4, 'Save size', () => { let n = 0; try { n = JSON.stringify(ST().serialize(S)).length; } catch (e) { n = -1; } say('The save is ' + (n / 1024).toFixed(0) + ' KB.'); }, { fill: pal.grey });
        row(5, 'Every feat', () => { for (const id of Object.keys(common.ACH)) if (!S.codex.ach[id]) common.award(S, id); say('All feats awarded.'); }, { fill: pal.plum });
      }
    } });
  };

  RB.dev = dev;
  if (typeof module !== 'undefined') module.exports = dev;
})();
