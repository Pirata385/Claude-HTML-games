// Scrawl — equipment worn on the drawn body (head, torso, one item per arm, amulet), the
// artifacts (passive relics named after mathematics and physics), loot rolls, and the
// procedural pixel sprites that hang the gear on the creature's parts.
(function () {
  'use strict';
  const G = window.G;

  G.EQUIP_SLOTS = ['head', 'torso', 'hand', 'amulet'];
  const RAR = {};
  for (const r of G.RARITY) RAR[r.id] = r;
  const MAX_RELICS = 6;
  const BAG_CAP = 30;

  // ---------- equipment ----------
  // Each base leans on a few stats; w = weight of that stat in the base's budget.
  const BASES = {
    head: [
      { id: 'helm', name: 'Helm', w: { armor: 1, hp: 0.5 } },
      { id: 'crown', name: 'Crown', w: { mana: 1, dmg: 0.6 } },
      { id: 'hood', name: 'Hood', w: { manaRegen: 1, speed: 0.5 } },
      { id: 'horns', name: 'Horned Cap', w: { melee: 1, armor: 0.4 } },
      { id: 'circlet', name: 'Circlet', w: { crit: 1, mana: 0.5 } },
    ],
    torso: [
      { id: 'cuirass', name: 'Cuirass', w: { armor: 1.6, speed: -0.4 } },
      { id: 'robe', name: 'Robe', w: { mana: 1, manaRegen: 0.8 } },
      { id: 'carapace', name: 'Carapace', w: { armor: 1, hp: 1 } },
      { id: 'shroud', name: 'Shroud', w: { dodge: 1, speed: 0.4 } },
    ],
    hand: [
      { id: 'blade', name: 'Blade', w: { melee: 1.5, crit: 0.4 } },
      { id: 'staff', name: 'Staff', w: { dmg: 1, mana: 0.6 } },
      { id: 'wand', name: 'Wand', w: { dmg: 0.6, manaRegen: 0.8 } },
      { id: 'shield', name: 'Shield', w: { armor: 1.2, hp: 0.4 } },
      { id: 'scepter', name: 'Scepter', w: { pay: 1.3, mana: 0.3 } },
    ],
    amulet: [
      { id: 'amulet', name: 'Amulet', w: { hp: 1, res: 0.6 } },
      { id: 'pendant', name: 'Pendant', w: { pay: 1, mana: 0.4 } },
      { id: 'talisman', name: 'Talisman', w: { res: 1.2, armor: 0.3 } },
      { id: 'locket', name: 'Locket', w: { luck: 1, hp: 0.5 } },
    ],
  };
  // value of one point of budget for each stat
  const UNIT = { armor: 0.03, hp: 9, mana: 12, manaRegen: 1.6, speed: 0.025, melee: 0.09, dmg: 0.045, crit: 0.02, dodge: 0.02, pay: 0.09, res: 0.09, luck: 0.12 };
  const TYPES = ['fire', 'ice', 'lightning', 'acid', 'physical', 'resonance', 'void', 'holy'];
  const TYPE_WORD = { fire: 'Embers', ice: 'Rime', lightning: 'Storms', acid: 'Corrosion', physical: 'Force', resonance: 'Echoes', void: 'the Void', holy: 'Dawn' };
  const METALS = [
    { tier: 1, name: 'Rusted', col: '#8a6a4f', hi: '#b48a62' },
    { tier: 2, name: 'Bone', col: '#cfc6ad', hi: '#ece4cc' },
    { tier: 3, name: 'Iron', col: '#7d8490', hi: '#b7bec8' },
    { tier: 5, name: 'Silver', col: '#aeb8c6', hi: '#eef3fa' },
    { tier: 7, name: 'Obsidian', col: '#3c3346', hi: '#8f7fae' },
    { tier: 9, name: 'Starmetal', col: '#8fb4d8', hi: '#f2f8ff' },
  ];
  const AFFIX = [
    { stat: 'hp', pre: 'Vital', suf: 'of the Oak' },
    { stat: 'mana', pre: 'Arcane', suf: 'of the Well' },
    { stat: 'manaRegen', pre: 'Flowing', suf: 'of the Owl' },
    { stat: 'speed', pre: 'Swift', suf: 'of the Hare' },
    { stat: 'armor', pre: 'Warded', suf: 'of the Wall' },
    { stat: 'crit', pre: 'Keen', suf: 'of Fortune' },
    { stat: 'melee', pre: 'Brutal', suf: 'of the Bear' },
    { stat: 'dmg', pre: 'Potent', suf: 'of the Proof' },
    { stat: 'pay', pre: 'Charged', suf: null },
    { stat: 'res', pre: 'Shielded', suf: null },
  ];
  const round = (v, d) => Math.round(v * d) / d;

  function addStat(stats, stat, v, type) {
    if (stat === 'pay' || stat === 'res') {
      stats[stat] = stats[stat] || {};
      stats[stat][type] = round((stats[stat][type] || 0) + v * UNIT[stat], 100);
    } else {
      const d = stat === 'hp' || stat === 'mana' ? 1 : stat === 'manaRegen' ? 10 : 1000;
      stats[stat] = round((stats[stat] || 0) + v * UNIT[stat], d);
    }
  }
  function equip(rng, slot, tier, rarity, baseId) {
    tier = Math.max(1, tier || 1);
    rarity = rarity || G.Powers.rollRarity(rng, 0);
    const R = RAR[rarity] || RAR.common;
    let base = rng.pick(BASES[slot]);
    if (baseId) base = BASES[slot].find((b) => b.id === baseId) || base;
    const metal = METALS.filter((m) => m.tier <= tier).pop();
    const v = R.budget * (1 + 0.12 * (tier - 1)) * rng.range(0.9, 1.1);
    const stats = {};
    const type = rng.pick(TYPES);
    for (const k in base.w) addStat(stats, k, v * base.w[k], type);
    // affixes: one per rarity step
    const nAff = R.mods + (rarity === 'common' && rng.chance(0.4) ? 1 : 0);
    const pool = AFFIX.slice();
    const taken = [];
    for (let i = 0; i < nAff && pool.length; i++) {
      const a = pool.splice(rng.int(0, pool.length - 1), 1)[0];
      const t2 = a.stat === 'pay' || a.stat === 'res' ? rng.pick(TYPES) : null;
      addStat(stats, a.stat, v * 0.5, t2);
      taken.push({ a, t: t2 });
    }
    let pre = '', suf = '';
    for (const { a, t } of taken) {
      if (!pre && a.pre && (a.stat !== 'pay' || !suf)) pre = a.pre;
      else if (!suf) suf = a.suf || (t ? 'of ' + TYPE_WORD[t] : '');
    }
    if (!suf && base.w.pay) suf = 'of ' + TYPE_WORD[type];
    const name = [pre, metal.name, base.name].filter(Boolean).join(' ') + (suf ? ' ' + suf : '');
    return {
      uid: 'it' + rng.int(1, 2 ** 30).toString(36), kind: 'equip', slot, base: base.id, name, rarity, tier,
      stats, col: metal.col, hi: metal.hi, gem: R.col, seed: rng.int(1, 2 ** 30),
    };
  }
  function describe(it) {
    if (it.kind === 'artifact') { const a = ART[it.id]; return [a.text]; }
    const s = it.stats, out = [];
    const pct = (v) => (v > 0 ? '+' : '') + Math.round(v * 100) + '%';
    if (s.armor) out.push(pct(s.armor) + ' armor');
    if (s.hp) out.push('+' + s.hp + ' health');
    if (s.mana) out.push('+' + s.mana + ' mana');
    if (s.manaRegen) out.push('+' + s.manaRegen + ' mana/s');
    if (s.speed) out.push(pct(s.speed) + ' speed');
    if (s.melee) out.push(pct(s.melee) + ' melee damage');
    if (s.dmg) out.push(pct(s.dmg) + ' damage');
    if (s.crit) out.push(pct(s.crit) + ' critical chance');
    if (s.dodge) out.push(pct(s.dodge) + ' to evade');
    if (s.luck) out.push(pct(s.luck) + ' luck');
    for (const t in s.pay || {}) out.push(pct(s.pay[t]) + ' ' + t + ' damage');
    for (const t in s.res || {}) out.push(pct(s.res[t]) + ' ' + t + ' resistance');
    return out;
  }

  // ---------- artifacts ----------
  const add = (o, k, v) => { o[k] = (o[k] || 0) + v; };
  const addT = (o, k, t, v) => { o[k][t] = (o[k][t] || 0) + v; };
  G.ARTIFACTS = [
    { id: 'euclid', name: "Euclid's Compass", text: 'Projectiles split once more when they strike.', fx: (b) => add(b, 'split', 1) },
    { id: 'foucault', name: "Foucault's Pendulum", text: 'Orbiting powers turn 60% faster.', fx: (b) => add(b, 'orbitSpeed', 0.6) },
    { id: 'kepler', name: "Kepler's Orrery", text: 'Orbiting powers gain two more bodies.', fx: (b) => add(b, 'orbitals', 2) },
    { id: 'golden', name: 'Golden Ratio', text: '15% of blows strike for φ = 1.618×.', fx: (b) => { add(b, 'crit', 0.15); b.critMult = Math.max(b.critMult, 1.618); } },
    { id: 'mobius', name: 'Möbius Strip', text: 'Projectiles pass through the first wall they meet.', fx: (b) => add(b, 'phase', 1) },
    { id: 'hourglass', name: 'Cracked Hourglass', text: 'Below 30% health, the world around you slows.', fx: (b) => { b.hourglass = true; } },
    { id: 'hooke', name: "Hooke's Law", text: 'One more bounce; every bounce hits 25% harder.', fx: (b) => { add(b, 'bounce', 1); b.hookes = true; } },
    { id: 'newton', name: "Newton's Apple", text: 'Falls never hurt you.', fx: (b, m) => { m.fallImmune = true; } },
    { id: 'pascal', name: "Pascal's Triangle", text: 'Every third cast echoes once more.', fx: (b) => { b.pascal = true; } },
    { id: 'fibonacci', name: 'Fibonacci Shell', text: 'Every fifth cast costs no mana.', fx: (b) => { b.fib = true; } },
    { id: 'archimedes', name: "Archimedes' Lever", text: 'Your blows throw foes 80% farther.', fx: (b) => add(b, 'knock', 0.8) },
    { id: 'klein', name: 'Klein Bottle', text: '+40 mana. It holds more than it should.', fx: (b) => add(b, 'mana', 40) },
    { id: 'zeno', name: "Zeno's Arrow", text: 'Projectiles fly 30% slower but hit 35% harder.', fx: (b) => { add(b, 'projSpeed', -0.3); add(b, 'powerDmg', 0.35); } },
    { id: 'schrodinger', name: "Schrödinger's Box", text: '15% of blows aimed at you never happen.', fx: (b) => add(b, 'dodge', 0.15) },
    { id: 'maxwell', name: "Maxwell's Demon", text: 'Fire and ice powers deal 35% more.', fx: (b) => { addT(b, 'pay', 'fire', 0.35); addT(b, 'pay', 'ice', 0.35); } },
    { id: 'faraday', name: 'Faraday Cage', text: 'Lightning barely touches you (−75%).', fx: (b) => addT(b, 'res', 'lightning', 0.75) },
    { id: 'tesla', name: 'Tesla Coil', text: 'Your lightning leaps to one more foe.', fx: (b) => add(b, 'arc', 1) },
    { id: 'hilbert', name: "Hilbert's Hotel", text: 'Always room for more: shards fly to you from 2.5× farther.', fx: (b) => { b.magnet = Math.max(b.magnet, 2.5); } },
    { id: 'euler', name: "Euler's Identity", text: '+10% damage, health and mana.', fx: (b, m) => { add(b, 'dmg', 0.1); m.hpMult *= 1.1; add(b, 'mana', 10); } },
    { id: 'riemann', name: "Riemann's Zeta", text: 'Mana flows back 60% faster.', fx: (b) => add(b, 'manaRegen', 5.4) },
    { id: 'heisenberg', name: "Heisenberg's Lens", text: 'Your aim wavers, but powers hit 25% harder.', fx: (b) => { add(b, 'wobble', 0.12); add(b, 'powerDmg', 0.25); } },
    { id: 'planck', name: "Planck's Grain", text: 'Your blows tear off twice as many pixels.', fx: (b) => add(b, 'chip', 1) },
    { id: 'pythagoras', name: "Pythagoras' Lyre", text: 'Resonance deals 50% more, and you resist it.', fx: (b) => { addT(b, 'pay', 'resonance', 0.5); addT(b, 'res', 'resonance', 0.5); } },
    { id: 'mandelbrot', name: 'Mandelbrot Seed', text: 'Slain foes arc into up to three others nearby.', fx: (b) => { b.burst = true; } },
    { id: 'lorentz', name: 'Lorentz Clock', text: 'Wells, holes and slow fields last 50% longer.', fx: (b) => add(b, 'fieldLife', 0.5) },
    { id: 'galileo', name: "Galileo's Lens", text: 'You see 60% farther in the dark.', fx: (b) => add(b, 'light', 0.6) },
    { id: 'doppler', name: 'Doppler Bell', text: '+12% speed.', fx: (b) => add(b, 'speed', 0.12) },
    { id: 'noether', name: "Noether's Charm", text: '+12% armor: what is conserved, endures.', fx: (b) => add(b, 'armor', 0.12) },
    { id: 'turing', name: "Turing's Engine", text: 'Cooldowns run 20% faster.', fx: (b) => { b.cdMult *= 0.8; } },
    { id: 'godel', name: "Gödel's Knot", text: 'Once between rests, a killing blow leaves you at 30% health.', fx: (b) => { b.godel = true; } },
    { id: 'ouroboros', name: 'Ouroboros Ring', text: 'Heal 4% of the damage you deal.', fx: (b) => add(b, 'leech', 0.04) },
    { id: 'cantor', name: "Cantor's Dust", text: 'Foes leave 50% more soul shards.', fx: (b) => add(b, 'shardMult', 0.5) },
    { id: 'leibniz', name: "Leibniz's Monad", text: 'Lost parts grow back by themselves after 40 seconds.', fx: (b) => { b.regrow = 40; } },
    { id: 'babbage', name: "Babbage's Gear", text: 'Melee blows deal 45% more.', fx: (b) => add(b, 'melee', 0.45) },
    { id: 'kelvin', name: "Kelvin's Ember", text: 'Resist fire and ice by 40%.', fx: (b) => { addT(b, 'res', 'fire', 0.4); addT(b, 'res', 'ice', 0.4); } },
    { id: 'bernoulli', name: "Bernoulli's Wing", text: '+40 stamina and 20% more lift.', fx: (b, m) => { add(b, 'stamina', 40); m.flight *= 1.2; } },
  ];
  const ART = {};
  G.ARTIFACTS.forEach((a, i) => { ART[a.id] = a; a.rarity = i % 7 === 3 ? 'legendary' : i % 3 === 0 ? 'epic' : 'rare'; });

  function artifact(id) { const a = ART[id]; return { uid: 'ar' + id, kind: 'artifact', id, name: a.name, text: a.text, rarity: a.rarity }; }

  // ---------- the player's gear ----------
  function init(p) {
    p.equip = p.equip || { head: null, torso: null, amulet: null, hand: [] };
    if (!p.equip.hand) p.equip.hand = [];
    p.bag = p.bag || [];
    p.artifacts = p.artifacts || [];
    recompute(p);
  }
  function handSlots(p) { return Math.min(4, p.stats.arms || 0); }
  function worn(p) {
    const e = p.equip, out = [];
    if (!e) return out;
    for (const k of ['head', 'torso', 'amulet']) if (e[k]) out.push(e[k]);
    const n = handSlots(p);
    e.hand.forEach((it, i) => { if (it && i < n) out.push(it); });
    return out;
  }
  // Rebuilds the bonus sheet from what is worn and carried.
  function recompute(p) {
    const b = { armor: 0, hp: 0, mana: 0, stamina: 0, manaRegen: 0, speed: 0, jump: 0, melee: 0, dmg: 0, powerDmg: 0, crit: 0, critMult: 1.5, dodge: 0, leech: 0, luck: 0, pay: {}, res: {}, split: 0, bounce: 0, phase: 0, orbitals: 0, orbitSpeed: 0, projSpeed: 0, knock: 0, chip: 0, light: 0, shardMult: 0, fieldLife: 0, wobble: 0, arc: 0, magnet: 1, cdMult: 1 };
    const m = { speed: 1, jump: 1, armor: 0, hpMult: 1, dmgMult: 1, fallImmune: false, swim: 1, flight: 1 };
    for (const it of worn(p)) {
      const s = it.stats;
      for (const k in s) {
        if (k === 'pay' || k === 'res') for (const t in s[k]) b[k][t] = (b[k][t] || 0) + s[k][t];
        else b[k] = (b[k] || 0) + s[k];
      }
    }
    for (const a of p.artifacts || []) if (a.on && ART[a.id]) ART[a.id].fx(b, m, p);
    for (const t in b.res) b.res[t] = Math.min(0.85, b.res[t]);
    b.dodge = Math.min(0.5, b.dodge);
    m.speed = Math.max(0.4, 1 + b.speed);
    m.jump = 1 + b.jump;
    p.bonus = b;
    p.mods = m;
    p.cooldownMult = b.cdMult;
    p.magnetMult = b.magnet;
    p.hookes = !!b.hookes;
    if (p.rig) p.refreshStats(false);
  }
  function takeFromBag(p, it) { const i = p.bag.indexOf(it); if (i >= 0) p.bag.splice(i, 1); }
  function wear(p, it, idx) {
    if (!it || it.kind !== 'equip') return false;
    if (it.slot === 'hand') {
      const n = handSlots(p);
      if (!n) return false;
      let i = idx !== undefined ? idx : -1;
      if (i < 0) { for (let k = 0; k < n; k++) if (!p.equip.hand[k]) { i = k; break; } }
      if (i < 0) i = 0;
      if (i >= n) return false;
      takeFromBag(p, it);
      if (p.equip.hand[i]) p.bag.push(p.equip.hand[i]);
      p.equip.hand[i] = it;
    } else {
      takeFromBag(p, it);
      if (p.equip[it.slot]) p.bag.push(p.equip[it.slot]);
      p.equip[it.slot] = it;
    }
    recompute(p);
    return true;
  }
  function unwear(p, slot, idx) {
    let it;
    if (slot === 'hand') { it = p.equip.hand[idx || 0]; p.equip.hand[idx || 0] = null; }
    else { it = p.equip[slot]; p.equip[slot] = null; }
    if (it) p.bag.push(it);
    recompute(p);
    return it || null;
  }
  function addArtifact(p, id) {
    if (!ART[id] || p.artifacts.some((a) => a.id === id)) return false;
    const on = p.artifacts.filter((a) => a.on).length < MAX_RELICS;
    p.artifacts.push({ id, on });
    recompute(p);
    return true;
  }
  function setArtifact(p, id, on) {
    const a = p.artifacts.find((q) => q.id === id);
    if (!a) return false;
    if (on && !a.on && p.artifacts.filter((q) => q.on).length >= MAX_RELICS) return false;
    a.on = !!on;
    recompute(p);
    return true;
  }
  // Takes a loot item into the player's hands: relics are kept, gear goes in the bag.
  function grant(p, it) {
    if (it.kind === 'artifact') return addArtifact(p, it.id);
    if (p.bag.length >= BAG_CAP) return false;
    p.bag.push(it);
    return true;
  }
  function loot(rng, tier, o) {
    o = o || {};
    const owned = new Set(o.owned || []);
    const free = G.ARTIFACTS.filter((a) => !owned.has(a.id));
    if (free.length && rng.chance(o.relic !== undefined ? o.relic : 0.22)) return artifact(rng.pick(free).id);
    const slot = rng.weighted([['head', 2], ['torso', 2], ['hand', 3], ['amulet', 1.5]]);
    return equip(rng, slot, tier, G.Powers.rollRarity(rng, o.luck || 0));
  }

  // ---------- sprites ----------
  // Little pixel pictures, painted once per item from its seed.
  const spriteCache = new Map();
  function paint(it) {
    const rng = new G.RNG(it.seed || 7);
    const c = G.hexPx(it.col), hi = G.hexPx(it.hi), gem = G.hexPx(it.gem);
    const dk = G.pxShade(c, 0.6), out = 0xff15101c;
    let w = 12, h = 12;
    const S = { head: [13, 10], torso: [12, 12], hand: [18, 7], amulet: [7, 9] }[it.slot] || [12, 12];
    if (it.base === 'staff') S[0] = 22;
    if (it.base === 'shield') { S[0] = 9; S[1] = 12; }
    [w, h] = S;
    const px = new Uint32Array(w * h);
    const set = (x, y, v) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < w && y < h) px[y * w + x] = v; };
    const ell = (cx, cy, rx, ry, fill) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2; if (d <= 1) set(x, y, fill(x, y, d)); } };
    const metal = (x, y) => (y < h * 0.35 || (x + y) % 7 === 0 ? hi : c);
    switch (it.base) {
      case 'helm': case 'hood': case 'horns':
        ell(w / 2, h, w / 2, h - 1, (x, y) => (it.base === 'hood' ? (y < 3 ? hi : c) : metal(x, y)));
        for (let x = 1; x < w - 1; x++) set(x, h - 1, dk);
        if (it.base === 'helm') { for (let x = 3; x < w - 3; x++) set(x, h - 3, out); if (rng.chance(0.5)) for (let y = 0; y < 4; y++) set(w / 2, y, gem); }
        if (it.base === 'horns') for (let k = 0; k < 4; k++) { set(1 - k * 0.5, h - 4 - k, hi); set(w - 2 + k * 0.5, h - 4 - k, hi); }
        if (it.base === 'hood') for (let y = 2; y < h; y++) set(0, y, dk);
        break;
      case 'crown': case 'circlet': {
        const band = it.base === 'crown' ? 3 : 2;
        for (let y = h - band; y < h; y++) for (let x = 0; x < w; x++) set(x, y, y === h - band ? hi : c);
        if (it.base === 'crown') for (let k = 0; k < 4; k++) { const x = 1 + Math.round(k * (w - 3) / 3); for (let y = h - band - 3; y < h - band; y++) set(x, y, hi); set(x, h - band - 4, gem); }
        set(w >> 1, h - 2, gem); set((w >> 1) - 1, h - 2, gem);
        break;
      }
      case 'cuirass': case 'carapace': case 'robe': case 'shroud':
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const edge = Math.abs(x + 0.5 - w / 2) > w / 2 - 1 - (y < 2 ? 2 : 0);
          if (edge) continue;
          const band = it.base === 'cuirass' || it.base === 'carapace' ? (y % 4 === 0 ? hi : y % 4 === 3 ? dk : c) : (x + 0.5 < w / 2 ? c : dk);
          set(x, y, band);
        }
        set(w >> 1, 3, gem);
        break;
      case 'blade': {
        const L = 12 + rng.int(0, 4);
        for (let x = 0; x < 4; x++) set(x, 3, dk);
        for (let y = 1; y < 6; y++) set(4, y, hi);
        for (let x = 5; x < Math.min(w, 5 + L); x++) { set(x, 2, hi); set(x, 3, c); if (x < 5 + L - 2) set(x, 4, dk); }
        set(0, 3, gem);
        break;
      }
      case 'staff': case 'wand': case 'scepter': {
        const L = it.base === 'staff' ? w - 4 : it.base === 'wand' ? 10 : 13;
        for (let x = 0; x < L; x++) set(x, 3, x % 5 === 0 ? hi : G.pxShade(c, 0.8));
        if (it.base === 'scepter') { for (let y = 1; y < 6; y++) set(L, y, hi); set(L + 1, 3, gem); set(L + 2, 3, gem); set(L + 1, 2, gem); set(L + 1, 4, gem); }
        else ell(L + 2, 3.5, 2.2, 2.2, () => gem);
        break;
      }
      case 'shield':
        ell(w / 2, h / 2, w / 2, h / 2, (x, y, d) => (d > 0.6 ? hi : (x + y) % 2 ? c : dk));
        set(w >> 1, h >> 1, gem);
        break;
      default: // amulet, pendant, talisman, locket
        for (let y = 0; y < 3; y++) { set(1 + y, y, hi); set(w - 2 - y, y, hi); }
        ell(w / 2, h - 3, 2.6, 2.8, (x, y, d) => (d > 0.5 ? c : gem));
    }
    // outline
    const o = px.slice();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (px[y * w + x]) continue;
      if ((x > 0 && px[y * w + x - 1]) || (x < w - 1 && px[y * w + x + 1]) || (y > 0 && px[(y - 1) * w + x]) || (y < h - 1 && px[(y + 1) * w + x])) o[y * w + x] = out;
    }
    return { px: o, w, h };
  }
  function sprite(it) {
    if (!G.hasDOM || !it || it.kind !== 'equip') return null;
    let s = spriteCache.get(it.uid);
    if (!s) { const p = paint(it); s = { canvas: G.pxCanvas(p.px, p.w, p.h), w: p.w, h: p.h }; spriteCache.set(it.uid, s); }
    return s;
  }
  // A larger picture for the inventory: gear sprites, or a sigil for relics.
  function icon(it, size) {
    size = size || 40;
    const cv = G.makeCanvas(size, size), ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    if (it.kind === 'artifact') {
      const r = new G.RNG(G.strHash(it.id));
      const col = (RAR[it.rarity] || RAR.rare).col;
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.translate(size / 2, size / 2);
      const n = r.int(3, 8), k = r.int(1, 4);
      ctx.beginPath();
      for (let i = 0; i <= 120; i++) { const t = (i / 120) * G.TAU * (k % 2 ? 1 : 2); const rr = size * 0.36 * Math.cos((n / k) * t); ctx.lineTo(Math.cos(t) * rr, Math.sin(t) * rr); }
      ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.fillRect(-1, -1, 2, 2);
      return cv;
    }
    const s = sprite(it);
    const k = Math.max(1, Math.floor((size - 4) / Math.max(s.w, s.h)));
    ctx.drawImage(s.canvas, (size - s.w * k) / 2, (size - s.h * k) / 2, s.w * k, s.h * k);
    return cv;
  }
  // Where each piece of gear hangs on the body, computed from the part pixels.
  function topOf(part) {
    if (part._top) return part._top;
    for (let y = 0; y < part.h; y++) {
      let x0 = -1, x1 = -1;
      for (let x = 0; x < part.w; x++) if (part.px[y * part.w + x]) { if (x0 < 0) x0 = x; x1 = x; }
      if (x0 >= 0) return (part._top = { x: (x0 + x1 + 1) / 2, y, w: x1 - x0 + 1 });
    }
    return (part._top = { x: part.w / 2, y: 0, w: part.w });
  }
  function centreOf(part) {
    if (part._mid) return part._mid;
    let sx = 0, sy = 0, n = 0, x0 = 1e9, x1 = -1;
    for (let y = 0; y < part.h; y++) for (let x = 0; x < part.w; x++) if (part.px[y * part.w + x]) { sx += x; sy += y; n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
    return (part._mid = n ? { x: sx / n + 0.5, y: sy / n + 0.5, w: x1 - x0 + 1 } : { x: part.w / 2, y: part.h / 2, w: part.w });
  }
  function onSeg(ctx, c, s, camX, camY) {
    const f = c.rig.f, co = Math.cos(s.rho), sn = Math.sin(s.rho);
    ctx.setTransform(co * f * s.scx, sn * f * s.scx, -sn * s.scy, co * s.scy, Math.round(s.wx - camX), Math.round(s.wy - camY));
  }
  function drawWorn(ctx, c, camX, camY) {
    if (!G.hasDOM || !c.equip) return;
    const rig = c.rig, e = c.equip;
    const head = rig.order.find((q) => q.type === 'head' && !q.lost);
    const torso = rig.root;
    if (e.torso && torso && !torso.lost) {
      const s = sprite(e.torso), m = centreOf(torso), seg = torso.segs[0];
      onSeg(ctx, c, seg, camX, camY);
      const k = Math.max(0.5, Math.min(1.6, (m.w * 0.8) / s.w));
      ctx.globalAlpha = 0.92;
      ctx.drawImage(s.canvas, m.x - seg.start[0] - (s.w * k) / 2, m.y - seg.start[1] - (s.h * k) / 2, s.w * k, s.h * k);
      ctx.globalAlpha = 1;
    }
    if (e.amulet && (head || torso)) {
      const s = sprite(e.amulet), seg = (head || torso).segs[0];
      onSeg(ctx, c, seg, camX, camY);
      const t = head ? topOf(head) : centreOf(torso);
      const y = head ? head.h - 2 : t.y;
      ctx.drawImage(s.canvas, (head ? head.pivot[0] : t.x) - seg.start[0] - s.w / 2, y - seg.start[1], s.w, s.h);
    }
    if (e.head && head) {
      const s = sprite(e.head), t = topOf(head), seg = head.segs[0];
      onSeg(ctx, c, seg, camX, camY);
      const k = Math.max(0.6, Math.min(1.5, (t.w + 4) / s.w));
      ctx.drawImage(s.canvas, t.x - seg.start[0] - (s.w * k) / 2, t.y - seg.start[1] - s.h * k + 3, s.w * k, s.h * k);
    }
    const arms = rig.order.filter((q) => q.type === 'arm');
    const n = handSlots(c);
    for (let i = 0; i < Math.min(n, arms.length); i++) {
      const it = e.hand[i], arm = arms[i];
      if (!it || arm.lost || !arm.hand) continue;
      const s = sprite(it);
      const a = c.casting > 0 && arm === rig.castArm ? c.aim : arm.hand.ang;
      const co = Math.cos(a), sn = Math.sin(a), flip = Math.cos(a) < 0 ? -1 : 1;
      ctx.setTransform(co, sn, -sn * flip, co * flip, Math.round(arm.hand.x - camX), Math.round(arm.hand.y - camY));
      if (it.base === 'shield') { ctx.setTransform(c.f, 0, 0, 1, Math.round(arm.hand.x - camX), Math.round(arm.hand.y - camY)); ctx.drawImage(s.canvas, -2, -s.h / 2); }
      else ctx.drawImage(s.canvas, -3, -s.h / 2);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  G.Items = { equip, describe, artifact, init, recompute, wear, unwear, addArtifact, setArtifact, grant, loot, handSlots, worn, sprite, icon, drawWorn, paint, MAX_RELICS, BAG_CAP, ART };
})();
