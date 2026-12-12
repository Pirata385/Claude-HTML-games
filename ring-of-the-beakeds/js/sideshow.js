// sideshow.js — the sideshow's three contests, run live (scenes/show.js draws them; no DOM here).
// Your bird meets three of the neighbours' birds (stable.js: showRivals) in:
//   the Dash: a race down four lanes, with a start that can be quick or slow, bursts, and tiring legs;
//   High Hop: each bird jumps twice, in turn, and its best jump counts (now and then one fluffs it);
//   the Pageant: each walks the runway, stops to show itself off, and three judges hold up a card.
// Nothing is settled at the start: every step draws its own luck from the contest's rng, which
// the scene seeds afresh each time, as the ring does.
(function () {
  'use strict';
  const RB = globalThis.RB;
  const { Rng, clamp } = RB.core;
  const ST = () => RB.state, EC = () => RB.economy;

  const DASH = 600; // the track's length, in the units of economy.dashTime
  const RUN_FOR = 4.2; // about how many seconds the winner takes to get there, on screen
  const JUDGES = [['Madame Odete', 0.4], ['Dona Cida', 0], ['Seu Juca', -0.4]]; // name, how kindly they mark
  const HOP = { walk: 0.9, crouch: 0.35, land: 0.45, show: 0.9 };
  const PAGE = { walk: 2, pose: 1.3, card: 0.7, leave: 1.3 };

  const say = (k, text, kind) => k.events.push({ t: k.t, kind: kind || 'say', text });

  // A contest: { id, sh, rng, ents: [{ c, me, name, who, P, ... }], t, stage, done, events, ranked }
  function make(S, showId, c, day, seed) {
    const sh = EC().SHOWS.find((s) => s.id === showId), rng = new Rng(seed >>> 0);
    const birds = [c].concat(RB.stable.showRivals(S, showId, 3));
    const ents = birds.map((b, i) => ({ i, c: b, me: i === 0, name: b.name, who: i === 0 ? 'you' : RB.stable.ownerName(S, b.owner), P: ST().pheno(b), score: 0, place: 0 }));
    const k = { id: showId, sh, rng, ents, day: day || { taste: 'big' }, t: 0, st: 0, stage: '', done: false, events: [], ranked: null };
    INIT[showId](k);
    return k;
  }
  // Moves a contest on by dt seconds of screen time.
  function step(k, dt) {
    if (k.done) return;
    k.t += dt; k.st += dt;
    STEP[k.id](k, dt);
    if (k.done && !k.ranked) rank(k);
  }
  // Runs it to the end (the scene's Skip, and the tests).
  function runOut(k, dt) { for (let i = 0; i < 20000 && !k.done; i++) step(k, dt || 1 / 30); return k; }
  const go = (k, stage) => { k.stage = stage; k.st = 0; };

  const INIT = {
    dash(k) {
      for (const e of k.ents) {
        const P = e.P;
        e.vt = Math.max(20, P.speedMax) * (0.8 + 0.2 * P.lungs); // the same top speed economy.dashTime uses
        e.form = k.rng.range(0.94, 1.05); // how it feels today
        e.react = k.rng.range(0.05, 0.3) * (1.3 - 0.6 * clamp(P.base.wits / 100, 0, 1)); // off the line
        e.d = 0; e.v = 0; e.n = 0; e.fin = null;
      }
      k.sim = 0; k.placed = 0; k.lead = -1; k.leadT = 0;
      k.rate = Math.min(...k.ents.map((e) => DASH / (e.vt * e.form))) / RUN_FOR; // race seconds per screen second
      go(k, 'count');
    },
    hop(k) {
      for (const e of k.ents) { e.H = EC().hopHeight(e.P); e.unit = Math.max(8, e.P.TD); e.jumps = []; e.best = 0; }
      k.turns = k.ents.map((e) => e.i).concat(k.ents.map((e) => e.i)); k.ti = 0; k.cur = null;
      go(k, 'walk');
    },
    pageant(k) {
      for (const e of k.ents) { e.base = EC().pageantScore(e.P, k.day.taste); e.cards = []; }
      k.turns = k.ents.map((e) => e.i); k.ti = 0;
      go(k, 'walk');
    },
  };

  const STEP = {
    dash(k, dt) {
      if (k.stage === 'count') { if (k.st >= 2.1) { go(k, 'run'); say(k, 'And they\'re off!', 'go'); } return; }
      const sdt = dt * k.rate;
      k.sim += sdt;
      for (const e of k.ents) {
        if (e.fin !== null || k.sim < e.react) continue;
        const P = e.P, tired = e.d > DASH * 0.6 ? 1 - 0.12 * (1 - clamp(P.base.stamina / 100, 0, 1)) * (e.d / DASH - 0.6) / 0.4 : 1;
        e.n = clamp(e.n + (k.rng.range(-1, 1) * 4 - e.n * 1.6) * sdt, -1, 1); // bursts and lulls
        const want = e.vt * e.form * (1 + 0.07 * e.n) * tired;
        e.v = e.v < want ? Math.min(want, e.v + e.vt * sdt / 0.45) : e.v + (want - e.v) * Math.min(1, sdt * 5);
        e.d += e.v * sdt;
        if (e.d >= DASH) {
          e.d = DASH; e.fin = k.sim; e.place = ++k.placed;
          say(k, k.placed === 1 ? e.name + ' wins it!' : e.name + ' comes in ' + ['', '', 'second', 'third', 'fourth'][k.placed] + '.', k.placed === 1 ? 'first' : 'finish');
        }
      }
      // who is in front
      const lead = k.ents.reduce((a, b) => (b.d > a.d ? b : a));
      if (k.placed === 0 && lead.i !== k.lead && lead.d > DASH * 0.1 && k.t - k.leadT > 1.1) { k.lead = lead.i; k.leadT = k.t; say(k, lead.name + ' takes the lead!', 'lead'); }
      if (k.placed === k.ents.length || (k.stage === 'run' && k.st > RUN_FOR * 2.6)) k.done = true;
    },
    hop(k) {
      const e = k.ents[k.turns[k.ti]];
      if (k.stage === 'walk' && k.st >= HOP.walk) go(k, 'crouch');
      else if (k.stage === 'crouch' && k.st >= HOP.crouch) {
        // the jump: a good one, or now and then a fluffed take-off
        const a = e.H * (k.rng.chance(0.12) ? k.rng.range(0.45, 0.75) : k.rng.range(0.82, 1.06));
        k.cur = { a, hw: a / 10 * e.unit, ta: clamp(0.55 + 0.22 * Math.sqrt(a / 10), 0.6, 1.5) };
        go(k, 'air'); say(k, e.name + ' jumps...', 'jump');
      } else if (k.stage === 'air' && k.st >= k.cur.ta) {
        const a = Math.round(k.cur.a), was = e.best;
        e.jumps.push(a); e.best = Math.max(e.best, a); e.score = e.best;
        go(k, 'land');
        const top = Math.max(...k.ents.map((x) => x.best));
        say(k, a + ' points' + (a > was && was ? ', a better jump.' : '.') + (a === top ? ' Best so far!' : ''), 'land');
      } else if (k.stage === 'land' && k.st >= HOP.land) go(k, 'show');
      else if (k.stage === 'show' && k.st >= HOP.show) {
        k.ti++; k.cur = null;
        if (k.ti >= k.turns.length) k.done = true; else go(k, 'walk');
      }
    },
    pageant(k) {
      const e = k.ents[k.turns[k.ti]];
      if (k.stage === 'walk' && k.st >= PAGE.walk) go(k, 'pose');
      else if (k.stage === 'pose' && k.st >= PAGE.pose) go(k, 'judge');
      else if (k.stage === 'judge') {
        const due = Math.min(JUDGES.length, Math.floor(k.st / PAGE.card));
        while (e.cards.length < due) {
          const j = e.cards.length, n = Math.round(clamp(e.base / 8 * k.rng.range(0.85, 1.15) + JUDGES[j][1], 1, 10));
          e.cards.push(n); e.score += n;
          say(k, JUDGES[j][0] + ': ' + n + (n >= 9 ? '!' : '.'), 'card');
        }
        if (k.st >= PAGE.card * (JUDGES.length + 0.6)) go(k, 'leave');
      } else if (k.stage === 'leave' && k.st >= PAGE.leave) {
        k.ti++;
        if (k.ti >= k.turns.length) k.done = true; else go(k, 'walk');
      }
    },
  };

  // The final order: the Dash by time (then by how far they got), High Hop by the best jump, the
  // Pageant by the judges' total (then by what the judges saw).
  function rank(k) {
    const by = k.id === 'dash' ? (a, b) => (a.fin === null ? Infinity : a.fin) - (b.fin === null ? Infinity : b.fin) || b.d - a.d
      : k.id === 'hop' ? (a, b) => b.best - a.best || a.i - b.i
        : (a, b) => b.score - a.score || b.base - a.base;
    k.ranked = k.ents.slice().sort(by);
    k.ranked.forEach((e, i) => { e.place = i + 1; });
    k.won = k.ranked[0].me;
  }
  // What a contestant did, in a few characters, for the scoreboard.
  function scoreText(k, e) {
    if (k.id === 'dash') return e.fin !== null ? e.fin.toFixed(2) + ' s' : Math.round(e.d / DASH * 100) + '%';
    if (k.id === 'hop') return e.jumps.length ? e.best + ' pts' : '—';
    return e.cards.length ? String(e.score) : '—';
  }
  // The prize, and the record of it, once the contest is over: { won, prize }.
  function settle(S, k) {
    const me = k.ents[0], c = me.c;
    c.shows = (c.shows || 0) + 1; // the Hall of Fame keeps count
    for (const e of k.ents) if (!e.me) e.c.shows = (e.c.shows || 0) + 1;
    const w = k.ranked[0].c;
    if (!k.won) { w.showWins = (w.showWins || 0) + 1; return { won: false, prize: 0 }; }
    S.money += k.sh.prize; S.stats.earned += k.sh.prize;
    c.bond = Math.min(1, c.bond + 0.04); c.showWins = (c.showWins || 0) + 1;
    if (c.showWins === 1) ST().note(S, c, 'won its first sideshow contest, the ' + k.sh.name);
    return { won: true, prize: k.sh.prize };
  }

  RB.sideshow = { DASH, RUN_FOR, JUDGES, HOP, PAGE, make, step, runOut, rank, scoreText, settle };
})();
