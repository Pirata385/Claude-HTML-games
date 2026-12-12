// Hamsterrível — damage model: which part breaks how, death rules, locomotion from what is left.
// Pure logic (no DOM), unit-tested in tests/damage.test.js.
(function (root) {
  'use strict';
  const HR = root.HR;

  const PARTS = {
    head:   { max: 30, vital: true, sever: true },
    cheeks: { max: 12 },
    ears:   { max: 6, sever: true },
    chest:  { max: 36, vital: true },
    belly:  { max: 30, bisect: true },
    butt:   { max: 28, sever: true },
    tail:   { max: 8, sever: true },
    legFN:  { max: 14, leg: 'F', sever: true },
    legFF:  { max: 14, leg: 'F', sever: true },
    legBN:  { max: 14, leg: 'B', sever: true },
    legBF:  { max: 14, leg: 'B', sever: true },
  };
  const ORDER = ['head', 'cheeks', 'ears', 'chest', 'belly', 'butt', 'tail', 'legFN', 'legFF', 'legBN', 'legBF'];
  const CHILDREN = { head: ['cheeks', 'ears'], belly: ['butt'], butt: ['tail', 'legBN', 'legBF'] };
  const SMALL = { legFN: 1, legFF: 1, legBN: 1, legBF: 1, tail: 1, ears: 1, cheeks: 1 };
  // marks: k = 0 scratch, 1 open wound, 2 hole, 3 char, 4 bruise, 5 bone (break)
  const MARK = { scratch: 0, wound: 1, hole: 2, char: 3, bruise: 4, bone: 5 };
  const MAX_MARKS = 7;

  const Damage = HR.Damage = { PARTS, ORDER, CHILDREN, MARK };

  Damage.newBody = function () {
    const parts = {};
    for (const k of ORDER) parts[k] = { hp: PARTS[k].max, max: PARTS[k].max, gone: false, broken: false, burst: false, charred: 0, marks: [] };
    return { parts, eye: 0, teeth: 0, halved: false };   // eye: 0 ok, 1 hanging, 2 gone; teeth: broken count (0..2)
  };

  // Compact serialisation for network events and late-join sync.
  Damage.pack = function (body) {
    const p = {};
    for (const k of ORDER) {
      const s = body.parts[k];
      p[k] = [Math.round(s.hp * 10) / 10, (s.gone ? 1 : 0) | (s.broken ? 2 : 0) | (s.burst ? 4 : 0) | (s.charred << 3), s.marks.map((m) => [m.k, Math.round(m.x * 100) / 100, Math.round(m.y * 100) / 100, m.s])];
    }
    return { p, e: body.eye, t: body.teeth, h: body.halved ? 1 : 0 };
  };
  Damage.unpack = function (o) {
    const body = Damage.newBody();
    for (const k of ORDER) {
      const a = o.p[k]; if (!a) continue;
      const s = body.parts[k];
      s.hp = a[0]; s.gone = !!(a[1] & 1); s.broken = !!(a[1] & 2); s.burst = !!(a[1] & 4); s.charred = (a[1] >> 3) & 3;
      s.marks = a[2].map((m) => ({ k: m[0], x: m[1], y: m[2], s: m[3] }));
    }
    body.eye = o.e; body.teeth = o.t; body.halved = !!o.h;
    return body;
  };

  function addMark(part, k, hit, rnd, size) {
    const x = hit.lx !== undefined ? HR.clamp(hit.lx + (rnd() - 0.5) * 0.3, -0.85, 0.85) : (rnd() - 0.5) * 1.4;
    const y = hit.ly !== undefined ? HR.clamp(hit.ly + (rnd() - 0.5) * 0.3, -0.85, 0.85) : (rnd() - 0.5) * 1.4;
    part.marks.push({ k, x, y, s: size || 1 });
    if (part.marks.length > MAX_MARKS) part.marks.shift();
  }

  // Remove a part and its children. Returns removed names with a snapshot of their state (for gib sprites).
  function remove(body, name, how) {
    const out = [];
    const rec = (n) => {
      const s = body.parts[n];
      if (s.gone) return;
      out.push({ part: n, state: { charred: s.charred, broken: s.broken, marks: s.marks.slice() } });
      s.gone = true; s.hp = 0; if (how === 'burst') s.burst = true;
      for (const c of CHILDREN[n] || []) rec(c);
    };
    rec(name);
    if (body.parts.belly.gone) body.halved = true;
    return out;
  }

  // hit: { part, type, amount, dir:{x,y}, x, y, lx, ly, cauterize }
  // opts: { safe, rng }
  Damage.apply = function (body, hit, opts) {
    opts = opts || {};
    const rnd = opts.rng || Math.random;
    const outs = [];
    const name = hit.part;
    const P = body.parts[name];
    if (!P || P.gone) return outs;
    const def = PARTS[name];
    const type = hit.type;
    let amount = hit.amount;
    if (type === 'fall' && name === 'head') amount *= 1.5;
    if (type === 'bite' && body.parts.head.gone) return outs;
    const base = { part: name, type, x: hit.x, y: hit.y, dir: hit.dir || { x: 0, y: -1 } };
    const out = (k, extra) => { const o = Object.assign({ k }, base, extra || {}); outs.push(o); return o; };
    const wasDead = Damage.isDead(body);

    P.hp -= amount;
    const rel = amount / P.max;
    let level = (rel >= 0.6 || P.hp <= 0) ? 3 : rel >= 0.25 ? 2 : 1;
    if (opts.safe) { level = Math.min(level, 2); P.hp = Math.max(1, P.hp); }

    const sever = (how) => {
      const removed = remove(body, name, how);
      if (!removed.length) return;
      out(how === 'burst' ? 'burst' : name === 'belly' ? 'bisect' : 'sever', { removed, crumble: how === 'crumble', cauterize: !!hit.cauterize });
    };
    const pop = () => sever('burst');

    // the cage is safe: blunt and piercing hits leave only bruises and holes (no broken bones, eyes or teeth)
    if (opts.safe && level === 2 && (type === 'crush' || type === 'fall' || type === 'pierce')) {
      addMark(P, type === 'pierce' ? MARK.hole : MARK.bruise, hit, rnd);
      out(type === 'pierce' ? 'hole' : 'bruise');
      return outs;
    }

    switch (type) {
      case 'slash':
      case 'bite':
        if (level === 1) { addMark(P, MARK.scratch, hit, rnd); out('scratch'); }
        else if (level === 2) {
          addMark(P, hit.cauterize ? MARK.char : MARK.wound, hit, rnd, type === 'bite' ? 1 : 2); out('wound', { cauterize: !!hit.cauterize });
          if (type === 'bite' && name === 'cheeks') out('spill');
        } else {
          if (name === 'cheeks') pop();
          else if (def.sever || def.bisect) sever(hit.cauterize ? 'cut' : 'cut');
          else { addMark(P, MARK.wound, hit, rnd, 3); out('wound', { big: true }); }
        }
        break;
      case 'crush':
      case 'fall':
        if (level === 1) { addMark(P, MARK.bruise, hit, rnd); out('bruise'); }
        else if (level === 2) {
          if (def.leg || name === 'tail') { if (!P.broken) { P.broken = true; addMark(P, MARK.bone, hit, rnd); out('break'); } else { addMark(P, MARK.wound, hit, rnd); out('wound'); } }
          else if (name === 'head') {
            if (rnd() < 0.5 && body.eye < 2) { body.eye++; out('eyepop', { gone: body.eye === 2 }); }
            else if (body.teeth < 2) { body.teeth++; out('teeth'); }
            else { addMark(P, MARK.bruise, hit, rnd, 2); out('bruise'); }
          } else { addMark(P, MARK.bruise, hit, rnd, 2); addMark(P, MARK.wound, hit, rnd); out('wound'); }
        } else {
          if (name === 'belly') { const removed = remove(body, 'belly', 'burst'); out('bisect', { removed, burst: true }); }
          else pop();
        }
        break;
      case 'pierce':
        if (level === 1) { addMark(P, MARK.hole, hit, rnd); out('hole'); }
        else if (level === 2) {
          addMark(P, MARK.hole, hit, rnd, 2); out('hole'); out('pin');
          if (def.leg && !P.broken) { P.broken = true; out('break'); }
        } else {
          if (SMALL[name]) pop();
          else { addMark(P, MARK.hole, hit, rnd, 3); addMark(P, MARK.wound, hit, rnd, 2); out('wound', { big: true }); out('pin'); }
        }
        break;
      case 'burn':
        if (level === 1 && P.charred && P.hp < P.max * 0.5) level = 2;   // keep burning a singed part and it chars
        if (level === 1) { P.charred = Math.max(P.charred, 1); addMark(P, MARK.char, hit, rnd); out('singe'); }
        else if (level === 2) { P.charred = 2; addMark(P, MARK.char, hit, rnd, 2); out('char'); }
        else {
          P.charred = 2;
          if (name === 'cheeks') pop();
          else if (SMALL[name]) sever('crumble');
          else { addMark(P, MARK.char, hit, rnd, 3); out('char'); }
        }
        break;
      case 'shock':
        out('stun', { dur: 0.5 + rel * 1.2 });
        if (level >= 2) { P.charred = Math.max(P.charred, 1); out('singe'); }
        if (level === 3 && !opts.safe) {
          if (rnd() < 0.5 && body.eye < 2) { body.eye++; out('eyepop', { gone: body.eye === 2 }); }
          else if (!body.parts.cheeks.gone) { const removed = remove(body, 'cheeks', 'burst'); out('burst', { part: 'cheeks', removed }); }
        }
        break;
      case 'blast':
        if (level === 1) { P.charred = Math.max(P.charred, 1); addMark(P, MARK.scratch, hit, rnd); out('singe'); }
        else if (level === 2) { P.charred = 2; addMark(P, MARK.wound, hit, rnd, 2); out('wound'); }
        else {
          if (name === 'belly') { const removed = remove(body, 'belly', 'burst'); out('bisect', { removed, burst: true }); }
          else pop();
        }
        break;
    }

    if (opts.safe) {
      // the cage is a safe place: undo anything worse than a wound
      for (let i = outs.length - 1; i >= 0; i--) if (!/^(scratch|wound|hole|bruise|singe|char|stun|spill)$/.test(outs[i].k)) outs.splice(i, 1);
      return outs;
    }
    if (!wasDead && Damage.isDead(body)) out('death');
    return outs;
  };

  Damage.isDead = function (body) {
    const h = body.parts.head, c = body.parts.chest;
    return h.gone || h.hp <= 0 || c.gone || c.hp <= 0;
  };

  function legValue(p) { return p.gone ? 0 : p.broken ? 0.4 : 1; }

  // extra: { stun }
  Damage.locomotion = function (body, extra) {
    const P = body.parts;
    const F = legValue(P.legFN) + legValue(P.legFF);
    const B = legValue(P.legBN) + legValue(P.legBF);
    let r;
    if (body.halved) {
      if (F >= 0.8) r = { mode: 'crawl', speed: 0.45, jump: 0.35 };
      else if (F > 0) r = { mode: 'crawl', speed: 0.3, jump: 0.2 };
      else r = { mode: 'worm', speed: 0.1, jump: 0 };
    } else {
      const fb = F + B;
      if (B < 0.5 && F >= 0.8) r = { mode: 'drag', speed: 0.4 * Math.min(1, F / 2 + 0.3), jump: 0.3 };
      else if (F < 0.5 && B >= 0.8) r = { mode: 'hop', speed: 0.6, jump: B / 2 };
      else if (fb >= 3.8) r = { mode: 'run', speed: 1, jump: 1 };
      else if (fb >= 2.6) r = { mode: 'limp', speed: 0.75, jump: 0.85 };
      else if (fb >= 1.5) r = { mode: 'limp', speed: 0.55, jump: 0.6 };
      else if (fb > 0) r = { mode: 'drag', speed: 0.3, jump: 0.25 };
      else r = { mode: 'worm', speed: 0.1, jump: 0 };
    }
    r.incap = r.mode === 'worm';
    if (extra && extra.stun > 0) { r.incap = true; r.speed = 0; r.jump = 0; }
    return r;
  };

  // Heal used by the cage's bottle and house: fades marks and restores hp, never regrows parts.
  Damage.heal = function (body, amt) {
    for (const k of ORDER) {
      const s = body.parts[k];
      if (s.gone) continue;
      s.hp = Math.min(s.max, s.hp + amt);
      if (s.marks.length && Math.random() < amt * 0.08) s.marks.shift();
      if (s.charred && s.hp >= s.max) s.charred = 0;
    }
  };

  // Passive regeneration, one step. Lost parts grow back one at a time, a part before the ones hanging
  // from it (the belly, then the bum, the back legs, the front legs, the tail, the cheeks and ears),
  // each starting at half health; hp comes back fast; wounds close lightest first; eyes, teeth and
  // bones mend; burns fade. With Damage.REGEN a hamster is as good as new about 10 s after its last
  // hit. Deterministic (it runs on the host and the body is sent to everyone).
  // opts.canRegrowBelly(): false while there is no room behind for the back half to grow (it waits).
  // Returns { changed, regrown: part name or null, unhalved }.
  const CLOSE_ORDER = [MARK.bruise, MARK.scratch, MARK.hole, MARK.wound, MARK.char, MARK.bone];
  const REGROW_ORDER = ['belly', 'butt', 'legBN', 'legBF', 'legFN', 'legFF', 'tail', 'cheeks', 'ears'];
  const GROWS_ON = { butt: 'belly', tail: 'butt', legBN: 'butt', legBF: 'butt', cheeks: 'head', ears: 'head', legFN: 'chest', legFF: 'chest', belly: 'chest' };
  Damage.regen = function (body, amt, opts) {
    const res = { changed: false, regrown: null, unhalved: false };
    if (Damage.isDead(body)) return res;
    for (const k of REGROW_ORDER) {
      const s = body.parts[k];
      if (!s.gone || body.parts[GROWS_ON[k]].gone) continue;
      if (k === 'belly' && opts && opts.canRegrowBelly && !opts.canRegrowBelly()) continue;
      s.gone = false; s.burst = false; s.broken = false; s.charred = 0; s.marks = []; s.hp = s.max * 0.5;
      if (k === 'belly') { body.halved = false; res.unhalved = true; }
      res.regrown = k; res.changed = true;
      break;
    }
    for (const k of ORDER) {
      const s = body.parts[k];
      if (s.gone) continue;
      if (s.hp < s.max) { s.hp = Math.min(s.max, s.hp + amt * s.max / 30); res.changed = true; }
      const f = s.hp / s.max;
      if (f >= 0.6 && s.marks.length) {
        for (const kind of CLOSE_ORDER) {
          if ((kind === MARK.wound && f < 0.85) || ((kind === MARK.bone || kind === MARK.char) && f < 1)) continue;
          const i = s.marks.findIndex((m) => m.k === kind);
          if (i >= 0) { s.marks.splice(i, 1); res.changed = true; break; }
        }
      }
      if (f >= 1 && s.broken) { s.broken = false; res.changed = true; }
      if (f >= 1 && s.charred) { s.charred--; res.changed = true; }
    }
    const head = body.parts.head;
    if (head.hp >= head.max * 0.7 && (body.eye || body.teeth)) { if (body.eye) body.eye--; else body.teeth--; res.changed = true; }
    return res;
  };
  Damage.REGEN = { delay: 1.5, step: 0.5, amount: 1.75 };   // starts 1.5 s after the last hit; a step every 0.5 s (≈12% of each part per second)

  // Human-readable verbs for the kill feed, by damage type.
  Damage.VERB = {
    slash: 'fatiado', bite: 'mordido até a morte', crush: 'esmagado', fall: 'esborrachado', pierce: 'espetado',
    burn: 'torrado', shock: 'eletrocutado', blast: 'explodido', void: 'despencou no abismo', blender: 'batido no liquidificador',
  };
})(typeof window !== 'undefined' ? window : globalThis);
