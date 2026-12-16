// movedemo.js — the codex's replays: a bird showing one of its moves on a rag-doll gamecock, a
// burlap training dummy stuffed with straw (button eye, red felt comb). DOM-free: the codex draws it.
// RB.movedemo.make(id) -> { id, fight, t, fired, loop, step(dt) }: step it every frame; it starts
// again on its own every LEN seconds. RB.movedemo.dummyP(): the dummy's body.
(function () {
  'use strict';
  const RB = globalThis.RB;
  const { Rng } = RB.core;
  const LEN = 6; // seconds a replay runs before it starts again
  const FIRST = 0.5; // a moment to settle before the move

  // burlap, a little darker in the creases; a red felt comb and wattles; a wooden beak
  const BURLAP = { body: '#c8a878', wing: '#b8955f', tail: '#a8844f', head: '#cfb184', belly: '#dcc59a', accent: '#8a6a3f', comb: '#c0392b', skin: '#c0392b',
    beak: '#9c7a4f', leg: '#8a6a3f', iris: '#3b2a1a', pat: '#b08c5a', bodyDark: '#b2915f', wingDark: '#a3824f', legDark: '#765a33', tailDark: '#946f3f', wingTip: '#8f6e40', beakDark: '#86663f' };
  let dummy = null;
  function dummyP() {
    if (dummy) return dummy;
    const P = RB.pheno.express(RB.species.make('gamecock', new Rng(5), { sex: 'M', sport: 0 }));
    for (const k of Object.keys(P.css)) if (typeof P.css[k] === 'string') P.css[k] = BURLAP[k] || BURLAP.body;
    P.pattern = 'solid'; P.sheen = 0; P.hackle = false; P.dummy = true; P.kind = 'gamecock';
    return (dummy = P);
  }

  // a bird of the move's own kind (moves.js: MOVES[id].demo) that has the move
  const birds = {};
  function birdFor(id) {
    if (birds[id]) return birds[id];
    const kind = RB.moves.MOVES[id].demo;
    let P = null;
    for (let seed = 5; seed < 40; seed++) {
      P = RB.pheno.express(RB.species.make(kind, new Rng(seed), { sex: 'M', sport: 0 }));
      if (RB.moves.has(P, id)) break;
    }
    return (birds[id] = P);
  }

  // where the bird starts: the space between its body and the dummy's (fight.js: brain's gap)
  function startGap(f, me, id) {
    const P = me.P;
    if (id === 'peck' || id === 'bite' || id === 'scythe' || id === 'skydrop') return me.peckR * 0.5;
    if (id === 'buffet') return P.WL * 0.35;
    if (id === 'sand' || id === 'backkick') return P.LL * 0.5;
    if (id === 'spur' || id === 'talon') return Math.min(me.kickR * 0.5, me.standR); // a kick's reach
    if (id === 'flykick') return (me.standR * 1.3 + me.kickR * 0.85) / 2;
    return f.L * 2; // stoop, plunge, lance, fan: from a little way off
  }

  function make(id) {
    const d = { id, fight: null, t: 0, fired: false, loop: 0, seen: 0 };
    d.reset = function () {
      const f = new RB.fight.Fight({ a: { P: birdFor(id), name: 'Bird', auto: false }, b: { P: dummyP(), name: 'Dummy', dummy: true, hpFrac: 50 }, seed: 11 + d.loop });
      const a = f.fighters[0], b = f.fighters[1];
      a.cd = 99; // no blows of its own: only the move
      const g = startGap(f, a, id), want = b.rag.C.x - b.P.TD / 2 - g, dx = want - a.rag.C.x;
      a.prefer = g * 1.3; // and it keeps about that far off (fight.js: brain), not backing away
      a.flyCd = 0; // the flying kick is ready from the start
      for (const p of a.rag.parts) { p.x += dx; if (p.ox !== undefined) p.ox += dx; }
      for (const leg of a.rag.legs) if (leg.from) leg.from.x += dx;
      d.fight = f; d.t = 0; d.fired = false; d.seen = 0;
    };
    // has the move shown yet? (a special's 'move', a peck's or a buffet's swing, the flying kick's leap)
    const shows = (e) => e.side === 0 && ((e.type === 'move' && e.id === id) || (e.type === 'swing' && e.how === id) || (id === 'flykick' && e.type === 'flykick'));
    // call the move when the bird is ready for it
    function cue(f) {
      const a = f.fighters[0], b = f.fighters[1], rag = a.rag;
      if (rag.state !== 'stand' || rag.act || a.sp || a.fly) return;
      const dir = Math.sign(b.rag.C.x - rag.C.x) || rag.f, gap = Math.abs(b.rag.C.x - rag.C.x) - b.P.TD / 2;
      if (rag.f !== dir) { rag.flip(); return; }
      if (id === 'peck' || id === 'buffet') f.attack(a, b, gap, dir, id);
      else if (id === 'spur' || id === 'talon') f.attack(a, b, gap, dir, 'kick'); // a strike is the bird's kick
      else if (id === 'flykick') { if (a.flyCd <= 0 && rag.planted > 0) a.fly = { t: 0.2 }; }
      else if (f.inReach(a, b, id, gap)) f.special(0, id);
    }
    d.step = function (dt) {
      const f = d.fight;
      d.t += dt;
      if (d.t >= LEN) { d.loop++; d.reset(); return; }
      for (let i = 0; i < Math.round(dt / RB.fight.DT) && !f.over; i++) {
        f.fighters[0].cd = 99;
        if (!d.fired && d.t > FIRST) cue(f);
        f.step();
      }
      for (; d.seen < f.events.length; d.seen++) if (shows(f.events[d.seen])) d.fired = true;
    };
    d.reset();
    return d;
  }

  RB.movedemo = { make, dummyP, LEN };
})();
