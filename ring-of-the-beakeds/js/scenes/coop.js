// scenes/coop.js — home. A side-on yard where the birds are real ragdolls: tap one for its card,
// drag one into the truck, a nest, the training dummy or the BFC truck. The truck's bed is
// part of the yard: whoever rides in it stands in it, and can be dragged in and out at any time. Feed from the bar
// at the bottom, sleep to end the day, or drive out to the map.
(function () {
  'use strict';
  const RB = globalThis.RB;
  const { Rng, clamp, lerp, TAU } = RB.core;
  const ui = RB.ui, pal = RB.pal, input = RB.input, ST = RB.state, common = RB.common, props = RB.props;
  const DT = RB.fight.DT;

  let S, pw, birds, cam, parts, acc, selected, grab, cand, rng, lay, pan, t, hit, bedBox, ev, evT, fur, furP, flashT = 0;
  // the double kick at the end of a dispute: screen shake, the yard held still for the impact frames,
  // the camera pulling back (zk), and the walls at either end wobbling when a bird slams into them
  let shake = 0, stop = 0, impact = null, zk = 1, wallHit = [0, 0];
  let find = null, findT = 0, incT = 0; // a find lying in the yard; the eggs' clock
  const BED_Y = -46, BED_MAX = 380;

  function layout() {
    const n = ST.nestCount(S);
    lay = { truck: -250, feeder: -60, nests: [], dummy: null };
    lay.bedR = lay.truck + 18; lay.house = lay.bedR - BED_MAX - 150; lay.left = lay.house - 120;
    for (let i = 0; i < n; i++) lay.nests.push(80 + i * 150);
    let x = 80 + n * 150;
    lay.inc = null;
    if (ST.incLevel(S)) { lay.inc = x - 5; x += 130; } // the electronic incubator, by the nests
    if (S.up.dummy) { lay.dummy = x - 10; x += 120; }
    lay.box = x + 58; lay.fame = lay.box + 175; lay.right = lay.fame + 90; lay.walk0 = lay.truck + 90; lay.walk1 = lay.box - 118; // lay.box: the BFC truck
    lay.bedLen = 80;
  }
  // Landscape fits the whole yard when it can; portrait stays close and pans.
  function baseZoom() {
    const v = ui.view, byH = v.h * 0.72 / 330;
    return v.portrait ? clamp(byH, 0.8, 1.45) : clamp(Math.min(byH, v.w / (lay.right - lay.left + 30)), 0.82, 1.25);
  }
  const zoom = () => baseZoom() * zk; // zk < 1 while the camera pulls back for a dispute's finale
  const groundY = () => ui.view.h - 92;
  const toWorld = (px, py) => ({ x: cam.x + (px - ui.view.w / 2) / zoom(), y: (py - groundY()) / zoom() });

  // The truck bed grows with whoever rides in it.
  function bedLen() {
    let sum = 40;
    for (const c of ST.at(S, 'cage')) sum += ST.pheno(c).TL * 0.8 + 14;
    return clamp(sum, 80, BED_MAX);
  }
  const bedL = () => lay.bedR - lay.bedLen;
  const inBed = (c) => c.at === 'cage';
  function mkRag(c, x) {
    const P = ST.pheno(c), bed = inBed(c), m = Math.min(P.TL * 0.5 + 6, lay.bedLen / 2 - 1);
    const rx = bed ? clamp(x === undefined ? rng.range(bedL() + m, lay.bedR - m) : x, bedL() + m, lay.bedR - m) : clamp(x, lay.walk0, lay.walk1);
    const rag = new RB.creature.Rag(pw, P, rx, bed ? BED_Y : 0, rng.chance(0.5) ? 1 : -1);
    const e = { c, P, rag, mode: 'idle', tx: x, t: rng.range(0.3, 3), blink: rng.range(1, 5), voice: rng.range(4, 20) };
    birds.push(e);
    return e;
  }
  function dropRag(e) { e.rag.remove(); birds.splice(birds.indexOf(e), 1); }
  function rebuild() {
    for (const e of birds.slice()) dropRag(e);
    lay.bedLen = bedLen(); fitBed();
    for (const c of ST.at(S, 'home')) mkRag(c, rng.range(lay.walk0, lay.walk1));
    for (const c of ST.at(S, 'cage')) mkRag(c);
  }
  function fitBed() { if (bedBox) { bedBox.x0 = bedL(); bedBox.x1 = lay.bedR; } }
  // Move a whole ragdoll sideways (to keep riders inside the bed).
  function shiftRag(rag, dx) {
    for (const p of rag.parts) { p.x += dx; p.ox += dx; }
    for (const leg of rag.legs) { if (leg.sw) { leg.sw.x0 += dx; leg.sw.x1 += dx; } if (leg.from) leg.from.x += dx; }
  }
  function spark(x, y, kind, n, text) {
    for (let i = 0; i < (n || 1); i++) parts.push({ x: x + rng.range(-12, 12), y: y + rng.range(-8, 8), vx: rng.range(-40, 40), vy: rng.range(-90, -30), life: 1, kind, text, rot: rng.range(0, TAU) });
  }
  // Bits flying out every way from (x, y): 'star', 'dust' or 'feather' (col: its colour).
  function burst(x, y, n, kind, col, sp) {
    for (let i = 0; i < n; i++) { const a = rng.range(0, TAU), v = rng.range(60, sp || 300); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, life: rng.range(0.6, 1.1), kind, text: col, rot: rng.range(0, TAU) }); }
  }
  // A word that pops up and floats away ("SLAM!").
  function word(x, y, str, col, size) { parts.push({ x, y, vx: 0, vy: -50, life: 1.3, kind: 'word', text: str, col, size: size || 26, rot: 0 }); }
  const impactOn = () => !RB.game.settings || RB.game.settings.impactFrames !== false;


  // ---- habits and little happenings (all for show: nothing here touches the save)
  const walkSp = (P, k) => Math.min(P.speedMax * k, 40 + P.speedMax * k * 0.3);
  // Head for x; true once there.
  function goTo(e, x, k) {
    const rag = e.rag, dx = x - rag.midX();
    if (Math.abs(dx) < 12) { rag.vxDes = 0; return true; }
    const dir = Math.sign(dx); if (dir !== rag.f && !rag.act) rag.flip();
    rag.vxDes = dir * walkSp(e.P, k);
    return false;
  }
  function face(e, x) { const dir = Math.sign(x - e.rag.midX()) || 1; if (dir !== e.rag.f && !e.rag.act) e.rag.flip(); }
  function sing(e) { if (!e.c.person) RB.audio.voice(e.P.voice, 'crow'); e.say = { text: '♪ ♫', t: 1.8 }; e.rag.wingV = 10; }
  // Shoo a bird a little way off from x.
  function startle(o, fromX) {
    if (o.c.visitor) { o.mode = 'leave'; if ((o.rag.midX() < fromX ? -1 : 1) !== o.rag.f && !o.rag.act) o.rag.flip(); return; }
    if (o.mode === 'dispute' || o.mode === 'curio' || o.mode === 'brawl') return;
    o.mode = 'walk'; o.tx = clamp(o.rag.midX() + (o.rag.midX() < fromX ? -1 : 1) * rng.range(110, 220), lay.walk0, lay.walk1); o.t = 3;
    if (!o.c.person && rng.chance(0.5)) RB.audio.voice(o.P.voice, 'squawk');
    spark(o.rag.midX(), o.rag.midY() - o.P.TD * 0.5, 'feather', 2, o.P.css.body);
  }
  function startQuirk(e, q) {
    const yard = birds.filter((o) => o !== e && !inBed(o.c) && o.rag.state === 'stand');
    if (q === 'circles') { e.mode = 'circle'; e.t = rng.range(3, 6); e.qT = 0; e.qDir = e.rag.f; return true; }
    if (q === 'chaser') { const tg = yard.filter((o) => !o.c.person); if (!tg.length) return false; e.mode = 'chase'; e.target = rng.pick(tg); e.t = rng.range(3, 5); return true; }
    if (q === 'grudge') { const tc = ST.grudgeTarget(e.c, yard.map((o) => o.c)); if (!tc) return false; e.mode = 'pester'; e.target = yard.find((o) => o.c === tc); e.t = rng.range(4, 6); return true; }
    if (q === 'starer') { const spots = [lay.feeder, lay.house + 90, lay.box, lay.truck + 60].concat(lay.nests, lay.dummy !== null ? [lay.dummy] : []); e.mode = 'stare'; e.sx = rng.pick(spots); e.sx2 = clamp(e.sx + (e.rag.midX() < e.sx ? -70 : 70), lay.walk0, lay.walk1); e.t = rng.range(6, 11); return true; }
    if (q === 'singer') { sing(e); e.mode = 'idle'; e.t = rng.range(2, 4); return true; }
    return false;
  }
  // Odd things a bird may come across in the yard.
  const CURIOS = [['a bottle cap', '#c9c2b2', 'disc'], ['an odd sock', '#e76f51', 'sock'], ['a rubber duck', '#f2c14e', 'duck'], ['a glass marble', '#6fa8c9', 'ball'], ['a rusty key', '#a0522d', 'key'],
    ['a toy soldier', '#3d6fa5', 'stick'], ['a shiny pebble', '#dfe7ee', 'ball'], ['a tiny trophy', '#f2c14e', 'cup'], ['a fortune cookie', '#e2b862', 'disc'], ['a lost earring', '#c9a227', 'ring'], ['a mysterious egg-shaped stone', '#8b97a8', 'egg']];
  const CURIO_END = ['Hmph.', 'Mine!', '?!', '...', 'Boring.', 'Ooh.', 'Hm.'];
  const yardBirds = () => birds.filter((e) => !inBed(e.c) && !e.c.person && !e.c.visitor && e.rag.state === 'stand' && !e.mode.startsWith('dispute') && e.mode !== 'brawl' && (!grab || grab.e !== e));
  function startEvent(kind) {
    if (kind === 'curio') return startFind();
    const yard = yardBirds();
    kind = kind || rng.weighted([['dispute', 3], ['invader', 3]], (q) => q[1])[0];
    if (kind === 'dispute') {
      if (yard.length < 2) return false;
      const a = rng.pick(yard), b = rng.pick(yard.filter((o) => o !== a));
      ev = { kind, a, b, t: 8, stage: 'standoff', mid: clamp((a.rag.midX() + b.rag.midX()) / 2, lay.walk0 + 70, lay.walk1 - 70), gap: (a.P.TL + b.P.TL) * 0.45 + 18 };
      a.mode = 'dispute'; b.mode = 'dispute'; a.kicked = false; b.kicked = false;
      ui.toast(a.c.name + ' and ' + b.c.name + ' square off over a patch of the yard.', pal.brick);
      RB.audio.voice(a.P.voice, 'squawk');
      return true;
    }
    if (kind === 'invader') {
      const sp = rng.weighted(RB.world.FAUNA.farm.day.concat(RB.world.FAUNA.wetland.day), (q) => q[1])[0];
      const g = RB.species.make(sp, rng, { sport: 0.05 }), nm = RB.species.nameOf(RB.species.SPECIES[sp], g.sex).toLowerCase();
      const c = { id: -1 - rng.int(1, 1e6), name: 'A wild ' + nm, g, age: 60, train: { muscle: 0, lungs: 0, reflex: 0, courage: 0 }, cond: 1, hp: 1, fed: true, visitor: true, at: 'home', person: null, hat: null };
      const v = mkRag(c, lay.walk1);
      v.mode = 'walk'; v.tx = rng.range(lay.walk0 + 100, lay.walk1 - 60); v.t = 4; v.visits = rng.int(2, 3);
      ev = { kind, v, t: 22, stage: 'wander', notice: rng.range(1.5, 3), nm };
      ui.toast((/^[aeiou]/.test(nm) ? 'An ' : 'A ') + nm + ' wanders into the yard.', pal.teal);
      return true;
    }
    return false;
  }
  // ---- finds: now and then a bird turns something up in the yard. It lies there glinting under a '?' until
  // you tap it to see what it is (state.js: curioPrize: an item, clothes, money or a mystery egg), or a
  // couple of minutes go by and it is lost in the grass.
  function startFind() {
    const yard = yardBirds().filter((e) => e.mode !== 'curio');
    if (find || !yard.length) return false;
    const o = rng.pick(CURIOS), finder = yard.find((e) => ST.quirkOf(S, e.c) === 'starer') || rng.pick(yard);
    find = { o, x: rng.range(lay.walk0 + 40, lay.walk1 - 40), finder, t: 150, peck: 7, found: false };
    finder.mode = 'curio';
    ui.toast(finder.c.name + ' has found ' + o[0] + '. Tap it to see what it is!', pal.plum);
    return true;
  }
  function updateFind(dt) {
    find.t -= dt;
    const f = find.finder;
    if (find.found) find.peck -= dt;
    if (f && (!birds.includes(f) || f.mode !== 'curio' || find.peck <= 0)) { // the finder loses interest; the find stays put
      if (birds.includes(f) && f.mode === 'curio') { f.mode = 'idle'; f.t = 1; f.say = { text: rng.pick(CURIO_END), t: 2.2 }; }
      find.finder = null;
    }
    if (find.t <= 0) { spark(find.x, -8, 'poof', 3); if (find.finder && find.finder.mode === 'curio') find.finder.mode = 'idle'; find = null; }
  }
  function claimFind() {
    const f = find; find = null;
    if (f.finder && birds.includes(f.finder) && f.finder.mode === 'curio') { f.finder.mode = 'idle'; f.finder.t = 1; }
    const p = ST.curioPrize(S, rng), the = f.o[0].replace(/^(a|an) /, 'the ');
    let msg = 'Under ' + the + ': ' + p.text + '!';
    if (p.kind === 'egg') msg += p.inc ? ' Into the incubator it goes.' : ' It goes in the basket by the house' + (ST.incLevel(S) ? ' (the incubator is full).' : '.');
    if (p.kind === 'clothes') msg += ' Dress a bird in it from its card.';
    ui.toast(msg, p.kind === 'money' ? pal.mustard : p.kind === 'egg' ? pal.plum : pal.teal);
    RB.audio.play(p.kind === 'money' ? 'coin' : 'found');
    burst(f.x, -14, 7, 'star', '#f2c14e', 160);
    word(f.x, -40, p.kind === 'money' ? '+$' + p.amount : p.kind === 'egg' ? 'an egg!' : p.kind === 'clothes' ? 'clothes!' : '+' + (p.n > 1 ? p.n + ' ' : '') + RB.items.ITEMS[p.id].name.toLowerCase(), p.kind === 'money' ? '#c9962a' : pal.plum, 18);
    common.checkAch(S);
    RB.game.save();
  }
  // ---- Furacão, the rooster of the night (state.js): on a rare night, a clap of thunder and there he is,
  // perched on top of the Hall of Fame board on one leg, blazing in a golden aura. He looks your weakest
  // bird over, blesses it with a beam of light, and is gone in a bolt of lightning. Timeline (seconds): 0 he appears, 2.6 the beam, 3.2 the blessing,
  // 6 the lightning takes him, 7 a word about what happened.
  const isNight = () => S.time >= 19 || S.time < 6;
  function furacaoStart() {
    const c = ST.furacaoPick(S), e = c && birds.find((b) => b.c === c && !inBed(b.c));
    if (!e) { fur = null; return; }
    furP = furP || RB.pheno.express(ST.furacaoGenome(S));
    fur = { t: 0, e, x: lay.fame, y: HALL_TOP, blessed: false, gone: false }; // on top of the Hall of Fame board
    RB.audio.play('thunder'); flashT = 0.6;
    ui.toast('A clap of thunder... and a rooster nobody has seen before stands on the Hall of Fame board, on one leg, blazing gold.', '#c9922a');
  }
  function furacaoUpdate(dt) {
    if (fur.wait !== undefined) { fur.wait -= dt; if (fur.wait <= 0) furacaoStart(); return; }
    fur.t += dt;
    const e = fur.e, live = birds.includes(e);
    const half = ui.view.w / 2 / zoom(), bx = live ? e.rag.midX() : fur.x;
    const want = Math.abs(fur.x - bx) < half * 1.6 ? (fur.x + bx) / 2 : fur.x + Math.sign(bx - fur.x) * half * 0.55; // both of them, or him (with the beam pointing the way)
    cam.x += (want - cam.x) * Math.min(1, dt * 2);
    for (const o of birds) if (!inBed(o.c) && o.rag.state === 'stand') { face(o, fur.x); if (o.mode !== 'dispute') o.rag.vxDes = 0; }
    if (!fur.blessed && fur.t >= 3.2) {
      fur.blessed = true;
      if (live) { ST.bless(S, e.c); RB.audio.play('good'); for (let i = 0; i < 3; i++) spark(e.rag.midX(), e.rag.midY() - e.P.TD * 0.5, 'feather', 2, '#9fd0ff'); ui.toast('Furacão blesses ' + e.c.name + '.', '#3d6fa5'); }
    }
    if (!fur.gone && fur.t >= 6) { fur.gone = true; RB.audio.play('thunder'); flashT = 0.8; spark(fur.x, -40, 'poof', 8); }
    if (fur.t >= 7) {
      const c = e.c, ok = fur.blessed && c.blessed;
      fur = null; RB.game.save(); common.award(S, 'storm'); common.checkAch(S);
      if (ok) ui.message('Furacão', 'A rooster stood in your yard on one leg, eyes like lightning, and looked ' + c.name + ' over. A beam of light, a clap of thunder, and he was gone.\n\n' + c.name + ' is blessed for good: training full in everything, a stronger, quicker, tougher and braver body, a quicker second wind, and now and then, in the ring, a blow with the storm behind it.', null, { ok: 'Whoa', head: '#3d6fa5' });
    }
  }
  function furacaoDraw(ctx) {
    if (!fur || fur.wait !== undefined || !furP) return;
    const P = furP, x = fur.x, t0 = fur.t;
    if (fur.gone) { // the bolt that takes him
      if (t0 < 6.35) { ctx.strokeStyle = '#fff6d8'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); let yy = -1100, xx = x + 40; ctx.moveTo(xx, yy); while (yy < fur.y - 10) { yy += 70; xx = x + Math.sin(yy * 0.07 + t0 * 50) * 30; ctx.lineTo(xx, yy); } ctx.stroke(); }
      return;
    }
    const k = Math.min(1, t0 / 0.5), y0 = fur.y;
    ctx.save(); ctx.globalAlpha *= k;
    const pose = RB.pose.animPose(P, { x, y: y0, f: -1, time: t, phase: 0, speed: 0 });
    saiyanAura(ctx, P, pose, x, y0, t0, true); // the golden aura, behind him
    // on one leg: the near one drawn up under the body, the other straight beneath him
    const near = pose.legs.find((l) => l.side === 0), far = pose.legs.find((l) => l.side === 1);
    if (near) { near.fy = y0 - P.LLv * 0.55; near.fx = near.ax - P.LLv * 0.15; near.lift = 1; }
    if (far) { far.fx = (pose.hx + pose.cx) / 2; far.fy = y0; }
    pose.eye = t0 > 2.4 && t0 < 3.6 ? 'angry' : '';
    RB.art.drawCreature(ctx, P, pose);
    // the beam onto the chosen bird
    if (t0 > 2.6 && t0 < 4.2 && birds.includes(fur.e)) {
      const e = fur.e, a = Math.min(1, (t0 - 2.6) / 0.3) * Math.min(1, (4.2 - t0) / 0.4), hx = pose.neck[pose.neck.length - 2], hy = pose.neck[pose.neck.length - 1];
      const g = ctx.createLinearGradient(hx, hy, e.rag.midX(), e.rag.midY()); g.addColorStop(0, 'rgba(255,240,170,' + (0.9 * a).toFixed(2) + ')'); g.addColorStop(1, 'rgba(159,208,255,' + (0.7 * a).toFixed(2) + ')');
      ctx.strokeStyle = g; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(e.rag.midX(), e.rag.midY() - e.P.TD * 0.3); ctx.stroke();
      ctx.fillStyle = 'rgba(255,240,170,' + (0.35 * a).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(e.rag.midX(), e.rag.midY() - e.P.TD * 0.3, e.P.TL * 0.9, 0, TAU); ctx.fill();
    }
    saiyanAura(ctx, P, pose, x, y0, t0, false); // sparks and crackle in front
    props.label(ctx, 'Furacão', x, y0 - P.rest - P.TD - P.NL - 40, 16, '#ffe9a0');
    ctx.restore();
  }
  // A golden aura like a fighter powering up: a blaze of flickering flame spikes round him, white-hot
  // at the heart, rising sparks and a crackle of lightning. back: the blaze (behind him); else the
  // sparks and bolts (in front).
  function saiyanAura(ctx, P, pose, x, y0, t0, back) {
    const cy = y0 - (P.rest + P.TD) * 0.6, rx = P.TL * 1.05, ry = (P.rest + P.TD + P.NL) * 0.75, pulse = 1 + 0.06 * Math.sin(t * 18);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (back) {
      for (let layer = 0; layer < 3; layer++) { // outer gold, inner yellow, white core
        const s = (1.25 - layer * 0.28) * pulse, n = 22, col = layer === 0 ? 'rgba(242,170,40,0.38)' : layer === 1 ? 'rgba(255,214,90,0.42)' : 'rgba(255,250,220,0.5)';
        ctx.fillStyle = col; ctx.beginPath();
        for (let i = 0; i <= n * 2; i++) {
          const a = Math.PI * 0.5 + (i / (n * 2)) * TAU, tip = i % 2 === 0, up = Math.max(0, -Math.sin(a)); // the flames rise: longer at the top
          const flick = tip ? 1 + 0.35 * Math.abs(Math.sin(t * 13 + i * 1.7 + layer)) + up * (0.7 + 0.3 * Math.sin(t * 9 + i)) : 0.78;
          const px = x + Math.cos(a) * rx * s * (tip ? 0.95 : 1) * (tip ? 1 : flick), py = cy + Math.sin(a) * ry * s * (tip ? flick : 1) - (tip ? up * ry * 0.25 : 0);
          if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
        }
        ctx.closePath(); ctx.fill();
      }
    } else {
      for (let i = 0; i < 10; i++) { // sparks rising off him
        const k = ((t * 0.9 + i * 0.137) % 1), sx = x + Math.sin(i * 12.9 + t) * rx * 0.9, sy = cy + ry * 0.6 - k * ry * 2;
        ctx.fillStyle = 'rgba(255,236,150,' + (0.9 * (1 - k)).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(sx, sy, 2.5 * (1 - k) + 1, 0, TAU); ctx.fill();
      }
      if (Math.sin(t * 11) > 0.3) { // a crackle of lightning round him
        ctx.strokeStyle = 'rgba(200,235,255,0.9)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        const a0 = (t * 5) % TAU; ctx.beginPath(); ctx.moveTo(x + Math.cos(a0) * rx * 0.8, cy + Math.sin(a0) * ry * 0.8);
        for (let k = 1; k <= 4; k++) ctx.lineTo(x + Math.cos(a0 + k * 0.22) * rx * (0.8 + (k % 2 ? 0.15 : -0.1)), cy + Math.sin(a0 + k * 0.22) * ry * (0.8 + (k % 2 ? -0.12 : 0.1)));
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  // ---- a dispute: two birds square off over a patch of the yard, puffing up and pecking, until it ends the way
  // these things end: both leap and kick at once, the kicks meet in mid-air (impact frames, the yard held
  // still), and each is flung the other way across the yard into the wall at its end. The whole yard shakes.
  // Stages: standoff, kick, clash, fly, after (dizzy for a bit, then back to their business).
  const KICK_AT = 3.2; // seconds of the standoff left when they go for it
  const IMPACT_FRAMES = 0.2, IMPACT_LEN = 0.45;
  const wallX = (dir) => (dir < 0 ? lay.left - 20 : lay.right + 20); // the face of the wall at either end
  function endDispute() {
    for (const e of [ev.a, ev.b]) {
      e.fly = null;
      if (birds.includes(e) && (e.mode === 'dispute')) { e.mode = 'walk'; e.tx = clamp(e.rag.midX() + (e === ev.a ? -1 : 1) * rng.range(100, 200), lay.walk0, lay.walk1); e.t = 3; }
    }
    ev = null;
  }
  function disputeGone() {
    return [ev.a, ev.b].some((e) => !birds.includes(e) || inBed(e.c) || (grab && grab.e === e));
  }
  // Both kicks land at once.
  function clash() {
    const a = ev.a, b = ev.b, foot = (e) => (e.rag.act && e.rag.act.type === 'kick' && e.rag.act.leg ? e.rag.act.leg.foot : null), fa = foot(a), fb = foot(b);
    let x = (a.rag.midX() + b.rag.midX()) / 2, y = (a.rag.midY() + b.rag.midY()) / 2;
    if (fa && fb) { x = (fa.x + fb.x) / 2; y = (fa.y + fb.y) / 2; }
    ev.stage = 'clash';
    const on = impactOn();
    stop = on ? 0.38 : 0.12;
    impact = { t: 0, x, y, seed: rng.next() * TAU, on, birds: [a, b] };
    shake = Math.max(shake, 1.4);
    RB.audio.play('crit'); RB.audio.play('kick');
  }
  // After the impact frames: away they go, each towards the wall behind it, arriving a little above the ground.
  function launch() {
    const a = ev.a, b = ev.b, g = pw.g, dirA = Math.sign(a.rag.midX() - b.rag.midX()) || -1;
    ev.stage = 'fly'; ev.ft = 0;
    for (const [e, dir] of [[a, dirA], [b, -dirA]]) {
      const rag = e.rag, dist = Math.max(40, Math.abs(wallX(dir) - rag.midX()) - e.P.TL * 0.5);
      rag.endAct(); rag.knockdown(2.4); rag.eye = 'scared';
      const T = Math.max(0.6, dist / 2200), vx = dir * dist / T, vy = (g * T * T / 2 + 110) / T;
      for (const p of rag.parts) if (p.im > 0) { p.vx = vx; p.vy = -vy; }
      e.fly = { dir, hit: false };
      burst(rag.midX(), rag.midY(), 5, 'feather', e.P.css.body, 220);
      if (!e.c.person) RB.audio.voice(e.P.voice, 'squawk');
    }
    word(impact ? impact.x : (a.rag.midX() + b.rag.midX()) / 2, (impact ? impact.y : -60) - 40, 'POW!', pal.coral, 30);
    RB.audio.play('whoosh');
  }
  function wallSlam(e, d) {
    e.fly.hit = true; e.dizzy = 4.5;
    const W = wallX(d), y = e.rag.midY();
    shake = 3; wallHit[d < 0 ? 0 : 1] = 1; hit = 1;
    burst(W - d * 8, y, 12, 'dust', '#d9c39a', 260); burst(W - d * 8, y, 6, 'star', '#ffffff', 200); burst(W - d * 8, y, 5, 'feather', e.P.css.body, 200);
    word(W - d * 90, y - 50, 'SLAM!', pal.coral, 30);
    RB.audio.play('thud'); RB.audio.play('crit');
  }
  // The camera for the finale: on the clash as they leap, then pulled back to show both walls; where the
  // screen is too narrow for that, it follows one bird to its wall and then swings over to the other.
  function cinema(dt) {
    let zT = 1, xT = null;
    const d = ev && ev.kind === 'dispute' ? ev : null;
    if (d && (d.stage === 'kick' || d.stage === 'clash')) { xT = (d.a.rag.midX() + d.b.rag.midX()) / 2; zT = 1.3; } // in close for the kicks
    else if (d && (d.stage === 'fly' || (d.stage === 'after' && d.at < 2.2))) {
      const v = ui.view, base = baseZoom(), fit = v.w / (lay.right - lay.left + 240), floor = v.portrait ? 0.58 : 0.36;
      zT = Math.min(base, Math.max(fit, floor)) / base;
      if (fit >= floor) xT = (lay.left + lay.right) / 2;
      else { const e = d.ft > 1.25 ? d.b : d.a; if (birds.includes(e)) xT = e.rag.midX(); }
    }
    zk += (zT - zk) * Math.min(1, dt * (zT < zk ? 8 : zT > 1 ? 9 : 2));
    if (xT !== null && !grab) cam.x += (xT - cam.x) * Math.min(1, dt * (zT < 1 && ui.view.portrait ? 10 : 6));
  }
  function updateDispute(dt) {
    const a = ev.a, b = ev.b;
    if (ev.stage === 'standoff') {
      if (disputeGone() || ev.t <= -4) { endDispute(); return; }
      const near = Math.abs(a.rag.midX() - b.rag.midX()) < ev.gap * 2 + 40;
      if (ev.t <= KICK_AT && near && a.rag.state === 'stand' && b.rag.state === 'stand') { ev.stage = 'kick'; ev.kt = 0; for (const e of [a, b]) { e.rag.vxDes = 0; if (!e.c.person) RB.audio.voice(e.P.voice, 'squawk'); } }
    } else if (ev.stage === 'kick') {
      if (disputeGone()) { endDispute(); return; }
      ev.kt += dt;
      const d = Math.abs(a.rag.midX() - b.rag.midX()), out = (e) => !!(e.rag.act && e.rag.act.type === 'kick' && e.rag.act.phase >= 2);
      const reach = (a.P.TL + b.P.TL) * 0.5 + (a.P.LL + b.P.LL) * 0.4;
      if ((out(a) && out(b) && d <= reach) || (ev.kt > 0.55 && (out(a) || out(b)) && d <= reach * 1.4) || ev.kt > 0.95) clash();
    } else if (ev.stage === 'fly' || ev.stage === 'after') {
      ev.ft += dt;
      for (const e of [a, b]) {
        if (!birds.includes(e) || !e.fly || e.fly.hit) continue;
        const d = e.fly.dir, W = wallX(d);
        if (e.rag.parts.some((p) => (W - p.x) * d <= (p.r || 2) + 2.5)) wallSlam(e, d);
        else if (ev.ft > 2.5) e.fly.hit = true; // it never got there
      }
      if (ev.stage === 'fly' && [a, b].every((e) => !birds.includes(e) || !e.fly || e.fly.hit)) { ev.stage = 'after'; ev.at = 0; }
      if (ev.stage === 'after') {
        ev.at += dt;
        if ((ev.at > 1.5 && [a, b].every((e) => !birds.includes(e) || e.rag.state === 'stand')) || ev.at > 9) endDispute();
      }
    }
  }

  // ---- a wild visitor: it wanders in, and the most aggressive bird in the yard goes for it. Your bird always
  // wins (it is on home ground); the loser is left flat on its back, and you decide whether to keep it.
  // Stages: wander, charge, brawl, beaten (waiting for your answer), leaving.
  function champion() {
    const all = yardBirds().filter((e) => !e.c.visitor && e.mode !== 'curio');
    const grown = all.filter((e) => e.P.stage !== 'chick'), pool = grown.length ? grown : all;
    let best = null;
    for (const e of pool) if (!best || e.P.aggression > best.P.aggression) best = e;
    return best;
  }
  function visitorBeaten() {
    const v = ev.v, f = ev.f;
    ev.stage = 'beaten'; ev.bt = 0;
    v.rag.endAct(); v.rag.knockdown(1e9); v.rag.eye = 'ko'; v.dizzy = 1e9;
    const dir = Math.sign(v.rag.midX() - f.rag.midX()) || 1;
    for (const p of v.rag.parts) if (p.im > 0) { p.vx = dir * 380; p.vy = -330; }
    shake = Math.max(shake, 1.6); hit = 1;
    burst(v.rag.midX(), v.rag.midY(), 8, 'feather', v.P.css.body, 260); burst(v.rag.midX(), v.rag.midY(), 5, 'star', '#ffffff', 180);
    word(v.rag.midX(), v.rag.midY() - 60, 'K.O.!', pal.coral, 28);
    RB.audio.play('crit'); RB.audio.play('thud');
    f.mode = 'idle'; f.t = 2.5; f.say = { text: rng.pick(['Hah!', 'And stay out!', 'My yard!', '!!']), t: 2.4 }; f.rag.wingV = 18;
    if (!f.c.person) RB.audio.voice(f.P.voice, 'crow');
  }
  // The question, once the visitor has landed.
  function askKeep() {
    const v = ev.v, f = ev.f, nm = ev.nm;
    ev.asked = true;
    ui.confirm('Keep the ' + nm + '?', (f ? f.c.name : 'Your bird') + ' beat the wild ' + nm + ' fair and square. Keep it' + (ST.atHome(S).length < ST.coopCap(S) ? '' : ' (the coop is full: it goes in the truck)') + ', or let it go home?', 'Keep it', () => {
      if (!ev || ev.v !== v) return;
      const x = v.rag.midX(), c = ST.keepVisitor(S, v.c.g, f ? f.c : null);
      dropRag(v); ev = null;
      const e = mkRag(c, clamp(x, lay.walk0, lay.walk1)); e.rag.knockdown(1.2); e.rag.eye = 'ko'; e.dizzy = 2;
      common.discover(S, c);
      ui.toast(c.name + ', a ' + ST.kind(c).toLowerCase() + ', joins your flock' + (c.at === 'cage' ? ' (in the truck)' : '') + '.', pal.teal);
      RB.audio.play('catch');
      common.checkAch(S); RB.game.save();
    }, { fill: pal.teal, no: 'Let it go', onNo: () => letGo(v) });
  }
  function letGo(v) {
    if (!ev || ev.v !== v) return;
    ev.stage = 'leaving'; ev.t = 30;
    v.rag.downDur = v.rag.stateT + 0.2; v.rag.eye = ''; v.dizzy = 1.5; v.mode = 'leave'; v.flee = true;
  }
  function updateInvader(dt) {
    const v = ev.v;
    if (!birds.includes(v) || v.gone || (ev.stage !== 'beaten' && ev.t < -12)) {
      if (birds.includes(v)) { spark(v.rag.midX(), v.rag.midY(), 'poof', 4); dropRag(v); }
      if (ev.f && birds.includes(ev.f) && ev.f.mode === 'brawl') { ev.f.mode = 'idle'; ev.f.t = 1; }
      ev = null; return;
    }
    const f = ev.f, fGone = f && (!birds.includes(f) || inBed(f.c) || (grab && grab.e === f) || f.rag.state === 'ko');
    if (ev.stage === 'wander') {
      ev.notice -= dt;
      if (ev.t <= 0 && v.mode !== 'leave') { v.mode = 'leave'; if (v.rag.f < 0 && !v.rag.act) v.rag.flip(); }
      for (const e of birds) { // the flock takes notice
        if (e === v || inBed(e.c) || e.mode !== 'idle' || e.rag.state !== 'stand' || e.c.person) continue;
        if (Math.abs(v.rag.midX() - e.rag.midX()) < 260 && rng.chance(dt * 2)) face(e, v.rag.midX());
      }
      if (ev.notice <= 0 && v.mode !== 'leave' && v.rag.midX() < lay.walk1 + 40) {
        const c = champion();
        if (c) {
          ev.f = c; ev.stage = 'charge'; c.mode = 'brawl'; c.target = null; c.say = { text: '!', t: 1.2 }; c.rag.eye = 'angry';
          v.mode = 'brawl';
          if (!c.c.person) RB.audio.voice(c.P.voice, 'squawk');
          ui.toast(c.c.name + ' goes for the ' + ev.nm + '!', pal.brick);
        }
      }
    } else if (ev.stage === 'charge' || ev.stage === 'brawl') {
      if (fGone) { letGo(v); v.rag.downDur = 0; return; } // its foe gone, the visitor makes a run for it
      ev.bt = (ev.bt || 0) + dt;
      const near = Math.abs(v.rag.midX() - f.rag.midX()) < f.P.TL * 0.5 + v.P.TL * 0.5 + f.P.NL * 0.8 + 16;
      if (ev.stage === 'charge' && near) { ev.stage = 'brawl'; ev.bt = 0; ev.hits = 0; ev.need = rng.int(3, 5); ev.pend = null; f.cd = 0.2; }
      if (ev.stage === 'brawl') {
        // a blow lands a moment after it is thrown, if the two are still close enough
        if (ev.pend && ev.bt >= ev.pend.at) {
          const pnd = ev.pend; ev.pend = null;
          const dir = Math.sign(v.rag.midX() - f.rag.midX()) || 1, close = Math.abs(v.rag.midX() - f.rag.midX()) < f.P.TL * 0.6 + v.P.TL * 0.6 + f.P.NL + f.P.LL + 20;
          if (close && v.rag.state !== 'down') {
            ev.hits++;
            if (ev.hits >= ev.need || ev.bt > 12) { visitorBeaten(); return; }
            v.rag.push(dir * (pnd.kick ? 230 : 150), -50, pnd.kick ? 'body' : 'head');
            burst(v.rag.midX(), v.rag.midY() - v.P.TD * 0.3, 3, 'feather', v.P.css.body, 160);
            RB.audio.play(pnd.kick ? 'kick' : 'peck');
            if (rng.chance(0.4)) v.say = { text: rng.pick(['!', '?!', '#@!']), t: 0.8 };
          }
        }
        if (ev.bt > 14) { visitorBeaten(); return; }
      }
    } else if (ev.stage === 'beaten') {
      ev.bt += dt;
      if (!ev.asked && ev.bt > 1.1 && !ui.modals.length) askKeep();
    } else if (ev.stage === 'leaving') {
      if (ev.f && birds.includes(ev.f) && ev.f.mode === 'brawl') { ev.f.mode = 'idle'; ev.f.t = 1; }
    }
  }
  function updateEvent(dt) {
    ev.t -= dt;
    if (ev.kind === 'dispute') updateDispute(dt);
    else if (ev.kind === 'invader') updateInvader(dt);
  }
  // A visiting wild bird: wanders to a spot or two, then leaves the way it came.
  function visitorThink(e, dt) {
    const rag = e.rag; e.t -= dt;
    if (e.mode === 'brawl' && ev && ev.kind === 'invader' && ev.v === e) { // squaring up to the bird that came for it
      const f = ev.f;
      rag.eye = 'angry'; rag.vxDes = 0;
      if (f && birds.includes(f)) {
        face(e, f.rag.midX());
        if (ev.stage === 'brawl' && !rag.act && rng.chance(dt * 0.9)) rag.startPeck(() => ({ x: f.rag.head.x, y: f.rag.head.y })); // pecks back, for all the good it does
      }
      return;
    }
    if (e.mode === 'leave') {
      if (e.flee) { // running for it
        const dir = 1; // out the way it came in
        if (dir !== rag.f && !rag.act) rag.flip();
        rag.vxDes = dir * walkSp(e.P, 1);
        if (rng.chance(dt * 3)) spark(rag.midX() - dir * e.P.TL * 0.5, -4, 'poof', 1);
      } else rag.vxDes = rag.f * walkSp(e.P, 0.55);
      if (rag.midX() > lay.right - 30 || rag.midX() < lay.left + 40) e.gone = true;
      return;
    }
    if (e.mode !== 'walk' || e.t <= 0) {
      if (e.visits-- <= 0) { e.mode = 'leave'; if (rag.f < 0 && !rag.act) rag.flip(); return; }
      e.mode = 'walk'; e.tx = rng.range(lay.walk0 + 60, lay.walk1 - 40); e.t = rng.range(3, 5);
    }
    if (goTo(e, e.tx, 0.35) && !rag.act && rng.chance(dt)) rag.startPeck(() => ({ x: rag.C.x + rag.f * (e.P.NL * 0.6 + 8), y: -2 }));
  }
  // A bird in one of the special moods above. Returns true if it took charge this frame.
  function moodThink(e, dt) {
    const rag = e.rag, P = e.P;
    if (e.mode === 'dispute' && ev && ev.kind === 'dispute' && ev.stage !== 'standoff') {
      const other = e === ev.a ? ev.b : ev.a;
      rag.vxDes = 0; rag.eye = 'angry';
      if (ev.stage === 'kick' && !e.kicked && rag.state === 'stand') { // both go for it at once
        if (rag.act && rag.act.type !== 'kick') rag.endAct();
        face(e, other.rag.midX());
        if (rag.startKick(() => ({ x: other.rag.midX(), y: other.rag.midY() }), 0.9)) e.kicked = true;
      }
      return true;
    }
    if (e.mode === 'brawl' && ev && ev.kind === 'invader' && ev.f === e) { // seeing off a wild visitor
      const v = ev.v, dx = v.rag.midX() - rag.midX(), reach = P.TL * 0.5 + v.P.TL * 0.5 + P.NL * 0.6 + 10;
      rag.eye = 'angry';
      if (Math.abs(dx) > reach) goTo(e, v.rag.midX() - Math.sign(dx) * (reach - 6), ev.stage === 'charge' ? 0.85 : 0.6);
      else { rag.vxDes = 0; face(e, v.rag.midX()); }
      if (ev.stage === 'brawl') {
        e.cd = (e.cd || 0) - dt;
        if (e.cd <= 0 && !rag.act && !ev.pend && Math.abs(dx) < reach + 30) {
          const kick = rng.chance(0.35) && rag.planted > 0;
          const ok = kick ? rag.startKick(() => ({ x: v.rag.midX(), y: v.rag.midY() }), 0.6) : rag.startPeck(() => ({ x: v.rag.head.x, y: v.rag.head.y }));
          if (ok) { ev.pend = { at: ev.bt + (kick ? 0.3 : 0.2), kick }; e.cd = rng.range(0.45, 0.85); rag.wingV = 12; }
          if (rng.chance(0.3) && !e.c.person) RB.audio.voice(P.voice, 'squawk');
        }
      }
      return true;
    }
    if (e.mode === 'dispute' && ev && ev.kind === 'dispute') {
      const other = e === ev.a ? ev.b : ev.a, side = e === ev.a ? -1 : 1;
      if (goTo(e, ev.mid + side * ev.gap, 0.45)) {
        face(e, other.rag.midX()); rag.eye = 'angry';
        if (!rag.act && rng.chance(dt * 1.6)) { rag.wingV = 14; if (rng.chance(0.5)) rag.startPeck(() => ({ x: other.rag.head.x, y: other.rag.head.y })); }
        if (rng.chance(dt * 1.2)) spark((rag.midX() + other.rag.midX()) / 2, rag.midY() - P.TD * 0.4, 'feather', 1, rng.chance(0.5) ? P.css.body : other.P.css.body);
        if (rng.chance(dt * 0.4) && !e.c.person) RB.audio.voice(P.voice, 'squawk');
      }
      return true;
    }
    if (e.mode === 'curio' && find && find.finder === e) {
      const side = rag.midX() < find.x ? -1 : 1;
      if (goTo(e, find.x + side * (P.TL * 0.5 + 14), 0.4)) {
        face(e, find.x);
        if (!find.found) { find.found = true; e.say = { text: '?', t: 1.5 }; }
        if (!rag.act && rng.chance(dt * 0.9)) rag.startPeck(() => ({ x: find.x, y: -3 }));
      }
      return true;
    }
    if (e.mode === 'curio' || e.mode === 'brawl' || e.mode === 'dispute') { e.mode = 'idle'; e.t = 0.5; } // what it was busy with is over
    return false;
  }

  function think(e, dt) {
    const rag = e.rag, P = e.P;
    e.blink -= dt; if (e.blink < -0.12) e.blink = rng.range(1.5, 6);
    e.voice -= dt;
    if (e.voice < 0) { e.voice = rng.range(8, 30); if (birds.length && !e.c.person && rng.chance(0.5)) RB.audio.voice(P.voice, 'cluck'); }
    if (e.say) { e.say.t -= dt; if (e.say.t <= 0) e.say = null; }
    if (rag.state !== 'stand') { rag.vxDes = 0; return; }
    if (e.c.visitor) { rag.eye = e.blink < 0 ? 'blink' : ''; visitorThink(e, dt); return; }
    const asleep = S.time >= 20 && !e.c.person;
    rag.crouchT = asleep ? 0.55 : 1;
    rag.eye = asleep ? 'sleep' : e.blink < 0 ? 'blink' : '';
    const habit = ST.quirkOf(S, e.c);
    if (asleep) { if (habit === 'singer' && rng.chance(dt * 0.05)) sing(e); rag.vxDes = 0; return; } // the night singer
    const bed = inBed(e.c), m = Math.min(P.TL * 0.5 + 6, lay.bedLen / 2 - 1);
    const lo = bed ? bedL() + m : lay.walk0, hi = bed ? lay.bedR - m : lay.walk1, floorY = bed ? BED_Y : 0;
    if (!bed && moodThink(e, dt)) return;
    // anyone in the yard who has not eaten today goes to the feeder; one grain fills any creature
    if (!bed && !e.c.fed && S.feeder > 0) {
      const fx = lay.feeder + (e.c.id % 2 ? 1 : -1) * (24 + e.P.TL * 0.3), dx = fx - rag.midX();
      // once at the feeder it stays put while pecking (a peck lunges a little)
      if (Math.abs(dx) > (e.atFeed ? 26 + e.P.TL * 0.5 : 16)) { const dir = Math.sign(dx); if (dir !== rag.f && !rag.act) rag.flip(); rag.vxDes = dir * Math.min(P.speedMax * 0.5, 60 + P.speedMax * 0.15); e.atFeed = false; e.eatT = 0; return; }
      e.atFeed = true;
      rag.vxDes = 0;
      const face = Math.sign(lay.feeder - rag.midX()) || 1;
      if (face !== rag.f && !rag.act) rag.flip();
      if (!rag.act && !e.c.person) rag.startPeck(() => ({ x: lay.feeder, y: -26 }));
      e.eatT = (e.eatT || 0) + dt;
      if (e.eatT > 0.9) { S.feeder--; ST.eat(e.c); e.eatT = 0; e.atFeed = false; spark(lay.feeder, -44, 'heart', 1); e.t = rng.range(0.5, 2); e.mode = 'idle'; }
      return;
    }
    e.t -= dt;
    if (e.t <= 0 && !bed && habit && rng.chance(0.32) && startQuirk(e, habit)) { /* its own little ways */ }
    else if (e.t <= 0) {
      e.target = null;
      const r = rng.next();
      if (r < 0.5) { e.mode = 'walk'; e.tx = rng.range(lo, Math.max(lo, hi)); e.t = rng.range(2, 6); }
      else if (r < 0.75 && !e.c.person) { e.mode = 'idle'; e.t = rng.range(1, 2); rag.startPeck(() => ({ x: rag.C.x + rag.f * (P.NL * 0.6 + 8), y: floorY - 2 })); }
      else if (r < 0.82) { e.mode = 'idle'; rag.wingV = 16; e.t = rng.range(1, 2.5); }
      else { e.mode = 'idle'; e.t = rng.range(1, 4); }
    }
    if (e.mode === 'walk') {
      const dx = e.tx - rag.midX();
      if (Math.abs(dx) < 14) { e.mode = 'idle'; rag.vxDes = 0; }
      else { const dir = Math.sign(dx); if (dir !== rag.f && !rag.act) rag.flip(); rag.vxDes = dir * Math.min(P.speedMax * 0.4, 50 + P.speedMax * 0.12); }
    } else if (e.mode === 'circle') { // round and round (side-on: about-turn after about-turn)
      e.qT -= dt;
      const x = rag.midX();
      if (e.qT <= 0 || (x < lo + 20 && e.qDir < 0) || (x > hi - 20 && e.qDir > 0)) { e.qDir = -e.qDir; e.qT = rng.range(0.4, 0.8); }
      if (e.qDir !== rag.f && !rag.act) rag.flip();
      rag.vxDes = e.qDir * walkSp(P, 0.3);
    } else if (e.mode === 'chase' || e.mode === 'pester') {
      const o = e.target;
      if (!o || !birds.includes(o) || inBed(o.c)) { e.mode = 'idle'; e.target = null; rag.vxDes = 0; return; }
      const near = Math.abs(o.rag.midX() - rag.midX()) < P.TL * 0.6 + o.P.TL * 0.5 + 12;
      if (!near) goTo(e, o.rag.midX(), e.mode === 'chase' ? 0.6 : 0.4);
      else {
        rag.vxDes = 0; face(e, o.rag.midX());
        if (e.mode === 'pester') { rag.eye = 'angry'; if (!rag.act && rng.chance(dt * 1.5)) { rag.startPeck(() => ({ x: o.rag.C.x, y: o.rag.C.y })); if (rng.chance(0.4)) e.say = { text: '!', t: 1 }; if (rng.chance(0.5)) startle(o, rag.midX()); } }
        else startle(o, rag.midX());
      }
    } else if (e.mode === 'stare') { // fixed on something, for ages
      if (goTo(e, e.sx2, 0.35)) { face(e, e.sx); if (!e.say && rng.chance(dt * 0.25)) e.say = { text: rng.pick(['...', '?', '!?']), t: 1.4 }; }
    } else rag.vxDes = 0;
  }

  // ---- what you can do with a creature from its card
  function actions(c) {
    const a = [];
    if (c.at === 'home') a.push({ label: 'To truck', icon: 'truck', fn: () => place(c, 'cage') });
    else a.push({ label: 'To yard', icon: 'home', fn: () => place(c, 'home') });
    a.push({ label: 'Wear', icon: 'hat', fill: pal.plum, fn: () => wear(c) });
    if (S.up.dummy) a.push({ label: 'Train', icon: 'weight', fill: pal.mustard, disabled: !ST.sessionsLeft(S, c) || ST.isRetired(c), fn: () => trainPick(c) });
    if (!c.person && RB.field.isRaptor(c)) { // a bird of prey has places of its own: a cage in the house, the truck's hawk box
      if (c.at !== 'house') a.push({ label: 'House cage', icon: 'home', fill: '#8a5a34', fn: () => place(c, 'house') });
      if (c.at !== 'hawk') a.push({ label: 'Hawk box', icon: 'glove', fill: '#8a5a34', fn: () => place(c, 'hawk') });
    }
    if (!c.person && RB.angling.isFisher(ST.pheno(c))) { // a fishing bird too: a place in the house's fishing room, a seat in the boat's cabin
      if (c.at !== 'pool') a.push({ label: 'Fishing room', icon: 'home', fill: '#2f6f8f', fn: () => place(c, 'pool') });
      if (c.at !== 'fish') a.push({ label: 'Fishing cabin', icon: 'fish', fill: '#2f6f8f', fn: () => place(c, 'fish') }); // aboard the boat
    }
    if (!ST.bound(c)) a.push({ label: c.person ? 'Let go' : 'Set free', icon: 'feather', fill: pal.grey, fn: () => release(c) });
    return a;
  }
  // Move a creature between the yard and a container, keeping its ragdoll in step.
  function place(c, to, x) {
    const msg = ST.move(S, c, to);
    if (msg) { ui.toast(msg, pal.coral); RB.audio.play('error'); return false; }
    const e = birds.find((b) => b.c === c);
    lay.bedLen = bedLen(); fitBed();
    if (to === 'home') { if (!e) mkRag(c, x === undefined ? lay.feeder + rng.range(-80, 200) : x); }
    else if (to === 'cage') {
      // keep the ragdoll if it was dropped over the bed; otherwise it hops in
      if (e && (e.rag.midX() < bedL() - 10 || e.rag.midX() > lay.bedR + 10)) { dropRag(e); mkRag(c); }
      else if (!e) mkRag(c);
    } else if (e) { spark(e.rag.midX(), e.rag.midY(), 'poof', 5); dropRag(e); }
    RB.audio.play(to === 'crate' ? 'thud' : 'click');
    if (to === 'home' && x !== undefined && e) { /* dragged out: it stays where it was dropped */ }
    if (to === 'crate') ui.toast(c.name + ' is in the BFC truck, which drives off tonight. Changed your mind? Tap the truck and take ' + (c.person ? 'them' : 'it') + ' out before you sleep.', pal.brick);
    return true;
  }
  function release(c) {
    ui.confirm(c.person ? 'Let ' + c.name + ' go?' : 'Set ' + c.name + ' free?', c.person ? c.name + ' walks home, and will not forget this.' : c.name + ' goes back to the wild near the farm, still answering to that name. Net it again one day if you miss it.', c.person ? 'Let go' : 'Set free', () => {
      const e = birds.find((b) => b.c === c);
      if (e) dropRag(e);
      if (c.person) { const back = ST.releasePerson(S, c, 40); if (back) ui.toast(back.name + ', who was minding ' + c.name + '\'s place, is back in the truck.', pal.plum); }
      const home = RB.game.world.site.home;
      ST.setFree(S, c, home.x, home.y + 150); // it lives on round the farm under its own name, and its genes join the wild there
      ui.closeAll();
    });
  }
  // The wardrobe (shared with the truck on the road).
  const wear = (c) => common.wardrobe(c);
  // Each session says what it trains, how much it adds, and which of the bird's numbers go up.
  const RATE_NAMES = { power: 'Power', speed: 'Speed', tough: 'Toughness', stamina: 'Stamina', guts: 'Guts', wits: 'Wits', fury: 'Fury' };
  function trainPick(c) {
    const labels = { muscle: 'Strength', reflex: 'Reflexes', lungs: 'Wind', courage: 'Nerve', tough: 'Toughness' };
    const pct = (x) => Math.round(x * 1000) / 10 + '%';
    ui.open({ draw() {
      const box = ui.window('Train ' + c.name, 380, 368, {});
      if (!box) return;
      const left = ST.sessionsLeft(S, c), cap = pct(ST.TRAIN_MAX), weights = c.gear === 'anklets';
      ui.para('One session a day (a tonic adds two more, once a day). Each session adds ' + pct(ST.TRAIN_STEP * (weights ? 1.5 : 1)) + (weights ? ' (training weights: half again as much)' : '') + ' to one kind of training, up to ' + cap + '. Sessions left today: ' + left + '.', box.x, box.y, box.w, { size: 12 });
      ST.TRAIN.forEach((stat, i) => {
        const y = box.y + 52 + i * 52, pv = ST.trainPreview(c, stat), maxed = pv.gain <= 0, tx = box.x + 132, tw = box.w - 132;
        ui.text(maxed ? labels[stat] + ' maxed out (' + cap + ')' : '+' + pct(pv.gain) + ' ' + labels[stat].toLowerCase() + ' (now ' + pct(pv.from) + ')', tx, y + 14, { size: 12, maxW: tw });
        const shown = new Set(pv.rates.map((r) => r[0]));
        const parts = pv.rates.map((r) => RATE_NAMES[r[0]] + ' +' + r[1]).concat(pv.affects.filter((k) => !shown.has(k)).map((k) => RATE_NAMES[k] + ' +<1'));
        ui.text(maxed ? 'Nothing more to gain here.' : parts.length ? parts.join(' · ') : 'Too small to show in the numbers yet.', tx, y + 30, { size: 11, bold: false, color: maxed ? pal.grey : pal.teal, maxW: tw });
        ui.bar(tx, y + 38, tw, 6, (c.train[stat] || 0) / ST.TRAIN_MAX, pal.mustard);
        if (ui.btn(box.x, y, 122, 44, labels[stat], { fill: pal.mustard, color: pal.ink, size: 13, disabled: maxed })) {
          const msg = ST.train(S, c, stat);
          if (msg) ui.toast(msg, pal.coral); else { hit = 1; RB.audio.play('kick'); ui.toast(c.name + ' trained ' + labels[stat].toLowerCase() + '.', pal.teal); const e = birds.find((b) => b.c === c); if (e) { const x = e.rag.midX(); dropRag(e); mkRag(c, x); } }
          ui.close();
        }
      });
    } });
  }
  // The feeder: pick how many grains to pour in at once.
  function feederWindow() {
    const mouths = () => S.birds.length;
    let n = Math.max(1, mouths() - S.feeder);
    ui.open({ draw() {
      const box = ui.window('Feeder', 340, 300, {});
      if (!box) return;
      const have = ST.count(S, 'grain'), most = Math.min(999, have);
      n = Math.max(0, Math.min(n, most));
      const nights = mouths() ? Math.floor(S.feeder / mouths()) : 0;
      ui.para('Holds ' + S.feeder + ' grain' + (mouths() ? ' (' + (nights === 1 ? 'one night' : nights + ' nights') + ' for your ' + mouths() + ' mouths)' : '') + '. Each creature eats one a night; what is left stays for the next. You have ' + ST.fmtCount(have) + ' grain.', box.x, box.y, box.w, { size: 13 });
      // the amount: steppers and quick picks
      const sy = box.y + 76, bw = (box.w - 4 * 6 - 90) / 4;
      const step = (d, i) => { if (ui.btn(box.x + i * (bw + 6) + (i >= 2 ? 90 + 6 : 0), sy, bw, 40, (d > 0 ? '+' : '−') + Math.abs(d), { fill: pal.soft, color: pal.ink, size: 14, flat: true })) { n = Math.max(0, Math.min(most, n + d)); RB.audio.play('click'); } };
      step(-10, 0); step(-1, 1); step(1, 2); step(10, 3);
      ui.rect(box.x + 2 * (bw + 6), sy, 90, 40, pal.paper, 10);
      ui.text(String(n), box.x + 2 * (bw + 6) + 45, sy + 27, { size: 20, align: 'center' });
      const qy = sy + 50, qw = (box.w - 12) / 3;
      const quick = (label, v, i) => { if (ui.btn(box.x + i * (qw + 6), qy, qw, 34, label, { fill: pal.soft, color: pal.ink, size: 12, flat: true, disabled: v <= 0 })) { n = Math.min(most, v); RB.audio.play('click'); } };
      quick('Tonight', mouths() - S.feeder, 0);
      quick('A week', mouths() * 7 - S.feeder, 1);
      quick(have === Infinity ? '100' : 'All (' + most + ')', have === Infinity ? 100 : most, 2);
      if (ui.btn(box.x, box.y + box.h - 44, box.w, 40, n > 0 ? 'Pour in ' + n + ' grain' : have ? 'Pick an amount' : 'No grain: Feed & Seed sells it', { icon: 'grain', fill: pal.mustard, color: pal.ink, disabled: n <= 0 })) {
        if (ST.take(S, 'grain', n)) { S.feeder += n; RB.audio.play('click'); ui.toast(n + ' grain in the feeder. It now holds ' + S.feeder + '.', pal.teal); RB.game.save(); n = Math.max(0, Math.min(n, ST.count(S, 'grain'))); }
      }
    } });
  }
  const eggFrom = (e) => (e.amalgam ? 'An egg made into an amalgam of ' + e.amalgam.length + ' ' + RB.lab.poolWord(e.amalgam) + ' at the lab: ' + e.amalgam.map((d) => d.name).join(', ') + '.' : e.mystery ? 'A mystery egg your birds turned up in the yard. Nobody knows what is inside.' : e.fossil ? 'Rebuilt at the lab from fossil fragments of a ' + e.mom.toLowerCase() + '.' : 'From a ' + e.dad.toLowerCase() + ' and a ' + e.mom.toLowerCase() + '.');
  const eggName = (e) => (e.amalgam ? 'Amalgam egg (' + e.amalgam.length + ' ' + RB.lab.poolWord(e.amalgam) + ')' : e.mystery ? 'Mystery egg' : e.fossil ? e.mom + ' (fossil)' : e.dad + ' × ' + e.mom);
  // Hours of the clock, as text: '2 days 3 h', '5 h 20', '12 min'.
  function fmtLeft(h) {
    if (h <= 0) return 'ready';
    if (h < 1) return Math.max(1, Math.round(h * 60)) + ' min';
    if (h >= 24) { const d = Math.floor(h / 24), r = Math.floor(h - d * 24); return d + (d === 1 ? ' day' : ' days') + (r ? ' ' + r + ' h' : ''); }
    return Math.floor(h) + ' h ' + String(Math.floor((h % 1) * 60)).padStart(2, '0');
  }
  const clockNote = () => ' (the day lasts six minutes, and so does the night, here or out on the map' + (ST.canSkipTime(S) ? '; or tap the clock to wait' : '') + ')';
  function eggWindow(e) {
    if (ST.eggReady(S, e)) { hatchWindow(e); return; }
    if (e.nest === 'inc') { incubatorWindow(); return; }
    const when = ' It will be ready to hatch in ' + fmtLeft(ST.eggLeft(S, e)) + ' (a ' + Math.round(e.need) + '-hour egg); then tap it and help the chick out.';
    if (ST.incLevel(S)) {
      const full = ST.inIncubator(S).length >= ST.incCap(S), sp = ST.incSpeed(S);
      ui.confirm('Egg', eggFrom(e) + when + (full ? ' The incubator is full.' : ' The incubator would hatch it ' + sp + ' times as fast: ready in ' + fmtLeft(ST.eggLeft(S, e) / sp) + '.'), full ? 'Incubator' : 'Into the incubator', () => (full ? incubatorWindow() : intoIncubator(e)), { fill: pal.teal, no: 'Leave it' });
    } else ui.message('Egg', eggFrom(e) + when);
  }
  // ---- the electronic incubator (state.js: incubate, eggLeft): eggs go in from here or from an egg's
  // own window, and hatch 1.5, 2, 4 or 8 times as fast as in a nest. With Prof. Bequer's isotope tray,
  // a glowing isotope makes it hot: eggs in it while it is hot hatch mutated.
  function intoIncubator(e) {
    const msg = ST.incubate(S, e);
    if (msg) { ui.toast(msg, pal.coral); RB.audio.play('error'); return false; }
    RB.audio.play('click'); RB.game.save();
    const left = ST.eggLeft(S, e);
    ui.toast(left <= 0 ? 'Into the incubator: it is ready to hatch!' : 'Into the incubator. Ready to hatch in ' + fmtLeft(left) + '.', pal.teal);
    return true;
  }
  // The radiation trefoil: three blades round a dot.
  function radSign(ctx, x, y, r, hot) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.fillStyle = hot ? '#1f2a33' : '#6b6255';
    for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * TAU / 3; ctx.beginPath(); ctx.moveTo(Math.cos(a - 0.5) * r * 0.26, Math.sin(a - 0.5) * r * 0.26); ctx.arc(0, 0, r * 0.84, a - 0.5, a + 0.5); ctx.arc(0, 0, r * 0.26, a + 0.5, a - 0.5, true); ctx.closePath(); ctx.fill(); }
    ctx.beginPath(); ctx.arc(0, 0, r * 0.16, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function incubatorWindow() {
    ui.open({ draw() {
      const v = ui.view, box = ui.window('Electronic incubator', 460, Math.min(v.h - 16, 600), {});
      if (!box) return;
      const inside = ST.inIncubator(S), cap = ST.incCap(S), out = S.eggs.filter((e) => e.nest !== 'inc'), lvl = ST.incLevel(S), sp = ST.incSpeed(S), ctx = ui.ctx;
      const ph = ui.para('Holds ' + cap + ' eggs and hatches them ' + sp + ' times as fast as a nest' + clockNote() + '. When an egg is ready, tap it to help the chick out.' + (lvl < ST.INC_CAP.length - 1 ? ' Upgrades at Feed & Seed.' : ''), box.x, box.y, box.w, { size: 12 });
      let y0 = box.y + ph + 8;
      if (ST.isoTray(S)) { // the isotope tray: how hot it is, and a button to drop another isotope in
        const rad = S.incRad || 0, have = ST.count(S, 'isotope');
        ui.rect(box.x, y0, box.w, 52, rad > 0 ? '#e3f4c8' : pal.paper, 10);
        radSign(ctx, box.x + 24, y0 + 26, 15, rad > 0);
        ui.text(rad > 0 ? 'Isotope tray: hot' : 'Isotope tray: cold', box.x + 48, y0 + 20, { size: 13, maxW: box.w - 200 });
        ui.bar(box.x + 48, y0 + 30, box.w - 200, 8, rad, '#7bc043');
        ui.text(rad > 0 ? 'Eggs in it now hatch mutated · cools a quarter a night' : 'Drop in a glowing isotope to make it hot', box.x + 48, y0 + 48, { size: 10, bold: false, color: pal.grey, maxW: box.w - 200 });
        if (ui.btn(box.x + box.w - 140, y0 + 8, 132, 36, 'Add isotope (' + ST.fmtCount(have) + ')', { size: 12, fill: '#5d8f2f', disabled: !have || rad >= 1 })) {
          const msg = ST.dropIsotope(S);
          if (msg) { ui.toast(msg, pal.coral); RB.audio.play('error'); } else { RB.audio.play('zap'); RB.game.save(); ui.toast('The isotope tray glows. Eggs in the incubator will hatch mutated.', '#5d8f2f'); }
        }
        y0 += 60;
      }
      const rows = inside.map((e) => ({ e, in: true })).concat(out.map((e) => ({ e, in: false })));
      ui.text('In it: ' + inside.length + '/' + cap + (out.length ? '  ·  eggs elsewhere: ' + out.length : ''), box.x, y0 + 12, { size: 12, color: pal.plum });
      y0 += 18;
      if (!rows.length) { ui.para('No eggs anywhere yet. Pair birds in a nest, rebuild a fossil at the lab, or tap what your birds dig up in the yard.', box.x, y0 + 6, box.w, { size: 12, bold: false }); return; }
      ui.list('incub', box.x, y0, box.w, box.y + box.h - y0, rows.length, 58, (i, x, y, w) => {
        const r = rows[i], e = r.e, ready = ST.eggReady(S, e), left = ST.eggLeft(S, e);
        ui.rect(x, y + 2, w - 6, 52, ready ? '#fff1c9' : r.in ? '#e6f1ee' : pal.paper, 10);
        if (e.rad > 0) { ctx.fillStyle = 'rgba(140,230,90,' + (0.25 + 0.15 * Math.sin(ui.time * 4)).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(x + 26, y + 28, 21, 0, TAU); ctx.fill(); }
        ctx.save(); ctx.translate(x + 26, y + 28); if (ready) ctx.rotate(Math.sin(ui.time * 14 + i) * 0.15);
        RB.art.drawEgg(ctx, 0, 0, 15, e.col, e.spot, e.id); ctx.restore();
        ui.text(eggName(e), x + 50, y + 22, { size: 13, maxW: w - 170 });
        ui.bar(x + 50, y + 30, w - 170, 7, ST.eggProgress(S, e), ready ? '#e0a526' : r.in ? pal.teal : pal.grey);
        ui.text((r.in ? '' : ST.eggWhere(e) + ' · ') + (ready ? 'ready: tap Hatch!' : 'ready in ' + fmtLeft(left)) + (e.rad > 0 ? ' · glowing' : ''), x + 50, y + 49, { size: 10, bold: false, color: pal.grey, maxW: w - 170 });
        if (ready) { if (ui.btn(x + w - 112, y + 9, 100, 38, 'Hatch', { size: 13, fill: '#e0a526', color: pal.ink })) { ui.close(); hatchWindow(e); } }
        else if (!r.in && ui.btn(x + w - 112, y + 9, 100, 38, 'Put in', { size: 13, fill: pal.teal, disabled: inside.length >= cap })) intoIncubator(e);
      });
    } });
  }
  // ---- hatching: the ready egg rocks in its window; tap it a few times (more for a bigger egg) and the
  // shell cracks a bit more each time, until the chick breaks out. Then it walks into the yard.
  function hatchWindow(e) {
    if (!S.eggs.includes(e)) return;
    if (ST.atHome(S).length >= ST.coopCap(S)) { RB.audio.play('error'); ui.message('No room', 'This egg is ready to hatch, but the coop is full (' + ST.coopCap(S) + '). Make room first: put someone in the truck, a nest or the BFC truck, or build onto the coop at Feed & Seed.'); return; }
    const need = clamp(4 + Math.round((e.need || 24) / 24), 5, 10), er = new Rng(e.id * 7919 + 13);
    const cracks = []; // one zigzag per tap, from a random point on the shell
    for (let i = 0; i < need; i++) { const a = er.range(-2.4, 2.4), pts = [[Math.sin(a) * 0.9, -Math.cos(a) * 0.9]]; for (let k = 0; k < 4; k++) { const p = pts[pts.length - 1]; pts.push([p[0] * 0.72 + er.range(-0.18, 0.18), p[1] * 0.72 + er.range(-0.12, 0.2)]); } cracks.push(pts); }
    const st = { taps: 0, kick: 0, h: null, P: null, bits: [], t: 0, flash: 0 };
    ui.open({ onClose() { if (st.h) hatchedNews(st.h); }, draw(_, dt) {
      dt = Math.min(0.05, dt || 0.016); st.t += dt; st.kick = Math.max(0, st.kick - dt * 3); st.flash = Math.max(0, st.flash - dt * 2);
      const box = ui.window(st.h ? 'Hatched!' : 'Hatching', 380, 460, {});
      if (!box) return;
      const ctx = ui.ctx, cx = box.x + box.w / 2, cy = box.y + box.h * 0.46, r = Math.min(box.w * 0.24, box.h * 0.22);
      if (!st.h) ui.para('Tap the egg to help the chick out!', box.x, box.y, box.w, { size: 13, align: 'center' });
      // the glow of a hot egg, and the nest under it
      if (e.rad > 0) { ctx.fillStyle = 'rgba(140,230,90,' + (0.22 + 0.12 * Math.sin(st.t * 5)).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(cx, cy, r * 1.7, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#c99a5b'; ctx.beginPath(); ctx.ellipse(cx, cy + r * 1.28, r * 1.4, r * 0.32, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#a07a44'; ctx.lineWidth = 2; for (let i = -5; i <= 5; i++) { ctx.beginPath(); ctx.moveTo(cx + i * r * 0.24, cy + r * 1.08); ctx.lineTo(cx + i * r * 0.22 + 8, cy + r * 1.48); ctx.stroke(); }
      if (!st.h) {
        // the egg rocks, harder with every crack, and jumps when tapped
        const k = st.taps / need, ang = Math.sin(st.t * (5 + k * 9)) * (0.08 + k * 0.18) + Math.sin(st.t * 40) * st.kick * 0.12;
        ctx.save(); ctx.translate(cx, cy + r * 1.1); ctx.rotate(ang); ctx.translate(0, -r * 1.1 - st.kick * 10);
        RB.art.drawEgg(ctx, 0, 0, r, e.col, e.spot, e.id);
        ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
        for (let i = 0; i < st.taps; i++) { const pts = cracks[i]; ctx.beginPath(); pts.forEach((p, j) => (j ? ctx.lineTo : ctx.moveTo).call(ctx, p[0] * r * 0.8, p[1] * r)); ctx.stroke(); }
        ctx.restore();
        ui.bar(box.x + 40, box.y + box.h - 30, box.w - 80, 10, k, '#e0a526');
        if (ui.tapIn(cx - r * 1.4, cy - r * 1.6, r * 2.8, r * 3)) {
          st.taps++; st.kick = 1; RB.audio.play(st.taps >= need ? 'hatch' : 'peck');
          for (let i = 0; i < 5; i++) { const a = er.range(0, TAU), sp = er.range(80, 220); st.bits.push({ x: cx + Math.cos(a) * r * 0.6, y: cy + Math.sin(a) * r * 0.8, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, rot: er.range(0, TAU), life: 1 }); }
          if (st.taps >= need) {
            const h = ST.hatchEgg(S, e);
            if (!h) { ui.close(); ui.message('No room', 'The coop filled up: make room, then try again.'); return; }
            st.h = h; st.P = ST.pheno(h.chick); st.flash = 1; st.t = 0;
            for (let i = 0; i < 14; i++) { const a = er.range(0, TAU), sp = er.range(120, 320); st.bits.push({ x: cx, y: cy - r * 0.4, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 160, rot: er.range(0, TAU), life: 1.3 }); }
            hatched(h, e);
          }
        }
      } else {
        // the chick stands in the bottom half of the shell
        const pop = Math.min(1, st.t * 3), bob = Math.sin(st.t * 6) * 2;
        RB.art.drawFitted(ctx, st.P, cx - r * 1.3, cy - r * 1.7 + (1 - pop) * r + bob, r * 2.6, r * 2.2, common.drawOpts(st.h.chick));
        ctx.save(); ctx.translate(cx, cy + r * 0.45);
        ctx.fillStyle = e.col; ctx.beginPath(); ctx.moveTo(-r * 0.86, 0);
        for (let i = 0; i <= 8; i++) ctx.lineTo(-r * 0.86 + i * r * 0.215, i % 2 ? -r * 0.24 : 0);
        ctx.lineTo(r * 0.86, 0); ctx.ellipse(0, 0, r * 0.86, r * 0.7, 0, 0, Math.PI); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
        const c = st.h.chick;
        ui.text(c.name, cx, box.y + 18, { size: 20, align: 'center' });
        ui.text(ST.kind(c) + ' · ' + (c.g.sex === 'M' ? 'male' : 'female') + (e.rad > 0 ? ' · hatched glowing' : ''), cx, box.y + 38, { size: 12, align: 'center', bold: false, color: pal.grey, maxW: box.w - 10 });
        if (ui.btn(cx - 80, box.y + box.h - 44, 160, 40, 'Welcome!', { fill: pal.teal, key: 'Enter' })) ui.close();
      }
      // flying bits of shell, and the flash as it breaks
      for (const b of st.bits) {
        b.life -= dt; b.vy += 600 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += dt * 8;
        if (b.life <= 0) continue;
        ctx.save(); ctx.globalAlpha = Math.min(1, b.life * 2); ctx.translate(b.x, b.y); ctx.rotate(b.rot);
        ctx.fillStyle = e.col; ctx.beginPath(); ctx.moveTo(-5, -3); ctx.lineTo(4, -4); ctx.lineTo(5, 3); ctx.lineTo(-3, 4); ctx.closePath(); ctx.fill(); ctx.restore();
      }
      st.bits = st.bits.filter((b) => b.life > 0);
      if (st.flash > 0) { ctx.fillStyle = 'rgba(255,250,220,' + (st.flash * 0.7).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(cx, cy, r * 2.2, 0, TAU); ctx.fill(); }
    } });
  }
  // A chick just out of its shell walks into the yard (the news, and any achievement, once its window closes).
  function hatched(h, egg) {
    const x = egg.nest === 'inc' && lay.inc !== null ? lay.inc : egg.nest >= 0 ? lay.nests[egg.nest] : egg.nest < 0 ? lay.house + 150 : lay.feeder;
    const e = mkRag(h.chick, clamp((x === undefined ? lay.feeder : x) + rng.range(-40, 40), lay.walk0, lay.walk1));
    spark(e.rag.midX(), -20, 'heart', 3); burst(e.rag.midX(), -30, 5, 'star', '#f2c14e', 140);
    RB.game.save();
  }
  function hatchedNews(h) { ui.toast(h.line, pal.teal); common.checkAch(S); RB.game.save(); }
  function doSleep() {
    const rep = ST.sleep(S);
    layout(); rebuild();
    common.checkAch(S);
    RB.game.save();
    RB.audio.play('sleep');
    ui.message('Day ' + S.day, rep.lines.length ? rep.lines.join('\n') : 'A quiet night.', () => {
      const cock = S.birds.find((c) => !c.person && c.g.sex === 'M' && ST.isAdult(c));
      if (cock) RB.audio.voice(ST.pheno(cock).voice, 'crow');
    }, { ok: 'Good morning' });
  }
  function feedBird(c, x, y) {
    const msg = ST.feed(S, c, selected);
    if (!msg) { ui.toast('None left.', pal.coral); return; }
    ui.toast(msg, pal.teal); RB.audio.play('good'); spark(x, y, selected === 'mushroom' || selected === 'isotope' ? 'poof' : 'heart', 4);
    const e = birds.find((b) => b.c === c);
    if (e && e.P !== ST.pheno(c)) { const bx = e.rag.midX(); dropRag(e); mkRag(c, bx); }
    if (!ST.count(S, selected)) selected = null;
  }
  // Open a list of who is inside a container.
  // Tap the truck: load or unload everyone at once (or drag them one by one).
  function truckWindow() {
    ui.open({ draw() {
      const n = ST.at(S, 'cage').length, yard = ST.at(S, 'home');
      const box = ui.window('The truck', 320, 214, {});
      if (!box) return;
      ui.para('It carries as many as you like. Drag birds in and out of the bed, or move everyone at once.', box.x, box.y, box.w, { size: 12 });
      const y = box.y + box.h - 94;
      if (ui.btn(box.x, y, box.w, 42, 'Unload everyone (' + n + ')', { icon: 'home', disabled: !n })) {
        let left = 0;
        for (const c of ST.at(S, 'cage')) if (!place(c, 'home', rng.range(lay.walk0, lay.walk1))) { left++; break; }
        if (left) ui.toast('The coop is full: the rest stay in the truck.', pal.coral);
        ui.close();
      }
      if (ui.btn(box.x, y + 50, box.w, 42, 'Load everyone from the yard (' + yard.length + ')', { icon: 'truck', fill: pal.mustard, color: pal.ink, disabled: !yard.length })) {
        for (const c of yard) place(c, 'cage');
        ui.close();
      }
    } });
  }
  function inside(where, title) {
    const list = ST.at(S, where);
    if (!list.length) return false;
    common.pick(title, list, (c) => place(c, 'home', where === 'cage' ? lay.truck + 120 : where === 'crate' ? lay.box - 130 : undefined), () => ({ text: '', ok: true, label: 'Take out' }));
    return true;
  }


  // ---- the Hall of Fame: a board by the gate with the birds that made your story
  const fameP = new Map();
  function famePheno(e) {
    const k = e.id + ':' + e.age + ':' + e.g.a.slice(0, 24);
    let P = fameP.get(k);
    if (!P) { P = RB.pheno.express(RB.genome.deserialize(e.g), { age: e.age }); if (e.mutant) RB.pheno.mutant(P, e.mutant); fameP.set(k, P); }
    return P;
  }
  function hallWindow() {
    ST.fameCheck(S);
    let tab = 'all';
    ui.open({ draw() {
      const v = ui.view, all = S.fame.slice().sort((a, b) => ST.fameRank(b) - ST.fameRank(a));
      const box = ui.window('Hall of Fame', 520, Math.min(v.h - 16, 620), {});
      if (!box) return;
      // the tabs, in as many rows as the width needs, the rows evenly filled
      const tabs = ST.FAME_TABS, fit = Math.max(3, Math.min(tabs.length, Math.floor((box.w + 6) / 88))), per = Math.ceil(tabs.length / Math.ceil(tabs.length / fit)), tw = (box.w - (per - 1) * 6) / per;
      tabs.forEach(([id, label], i) => {
        const x = box.x + (i % per) * (tw + 6), y = box.y + Math.floor(i / per) * 36, n = all.filter((e) => ST.fameIn(e, id)).length;
        if (ui.btn(x, y, tw, 30, label + (id !== 'all' && n ? ' ' + n : ''), { fill: tab === id ? pal.ink : pal.soft, color: tab === id ? pal.white : pal.ink, size: 12, flat: true })) { tab = id; RB.audio.play('click'); }
      });
      let y0 = box.y + Math.ceil(tabs.length / per) * 36 + 4;
      const list = all.filter((e) => ST.fameIn(e, tab));
      if (tab === 'records' || tab === 'all') {
        const recs = ST.RECORDS.map(([, name]) => { const e = all.find((q) => q.titles.includes(name)); return e ? name.slice(8) + ': ' + e.name : null; }).filter(Boolean);
        ui.text(recs.length ? 'Records · ' + recs.join(' · ') : 'No records set yet.', box.x, y0 + 8, { size: 11, color: pal.plum, maxW: box.w });
        y0 += 18;
      }
      if (!list.length) {
        const why = { all: 'Nobody here yet. Birds you fight with, enter in the sideshow, or catch with outstanding numbers can earn a place: as champions, record holders, veterans, sideshow stars, talents or birds with a story. Birds born on your islands only count once you take them home.',
          champions: 'No arena champions yet.', fighters: 'No veterans yet: ten wins in the ring.', records: 'No records yet.', sideshow: 'No sideshow stars yet: three wins at the sideshow.',
          talents: 'No talents yet: a bird caught in the wild, or taken off one of your islands, with numbers few of its kind ever have.',
          retired: 'No retired standouts yet: a bird that made a name (a title, a record, or three wins or more) and then grew old in your care.', stories: 'No curious stories yet.' }[tab];
        ui.para(why, box.x, y0 + 8, box.w, { size: 13 }); return;
      }
      ui.list('hall' + tab, box.x, y0, box.w, box.y + box.h - y0, list.length, 66, (i, x, y, w) => {
        const e = list[i];
        ui.rect(x, y + 2, w - 6, 60, e.gone ? '#ece3cf' : pal.soft, 10);
        common.portrait({ P: famePheno(e) }, x + 4, y + 6, 52, 52, { fill: pal.paper, draw: { hat: e.hat, acc: e.acc } });
        if (e.titles.some((q) => q.startsWith('Champion'))) ui.icon('trophy', x + 50, y + 12, 13, pal.mustard);
        const shown = tab === 'all' ? e.titles : e.titles.filter((q) => ST.fameTabOf(q) === tab).concat(e.titles.filter((q) => ST.fameTabOf(q) !== tab));
        ui.text(e.name + '  ·  ' + e.kind, x + 64, y + 21, { size: 14, maxW: w - 150 });
        ui.text(shown.slice(0, 2).join(' · ') + (shown.length > 2 ? ' · +' + (shown.length - 2) : ''), x + 64, y + 38, { size: 11, color: pal.plum, maxW: w - 150 });
        ui.text(e.wins + '–' + e.losses + (e.shows ? '  ·  sideshow ' + (e.showWins || 0) + '/' + e.shows : '') + (e.retired && !/^Retired/.test(e.status) ? '  ·  retired' : '') + '  ·  ' + e.status, x + 64, y + 54, { size: 10, bold: false, color: pal.grey, maxW: w - 150 });
        if (ui.btn(x + w - 78, y + 15, 66, 34, 'Story', { size: 12, fill: pal.plum })) { RB.audio.play('click'); fameStory(e); }
      });
    } });
  }
  function fameStory(e) {
    ui.open({ draw() {
      const v = ui.view, box = ui.window(e.name, 480, Math.min(v.h - 16, 560), {});
      if (!box) return;
      const pw = Math.min(118, box.w * 0.34);
      common.portrait({ P: famePheno(e) }, box.x, box.y, pw, pw, { fill: pal.soft, draw: { hat: e.hat, acc: e.acc } });
      const tx = box.x + pw + 12, tw = box.w - pw - 12;
      let ty = box.y + 12;
      ui.icon(e.sex === 'M' ? 'male' : 'female', tx + 7, ty - 4, 14, e.sex === 'M' ? '#3d6fa5' : pal.coral);
      ui.text(e.kind, tx + 20, ty, { size: 14, maxW: tw - 22 }); ty += 18;
      for (const ln of ['Record ' + e.wins + '–' + e.losses + (e.shows ? '  ·  sideshow ' + (e.showWins || 0) + ' of ' + e.shows : '') + '  ·  ' + common.fmtKg(e.kg), 'Age ' + e.age + ' days  ·  in the Hall since day ' + e.since, 'Speed ' + e.speed + ' · Power ' + e.power + ' · Toughness ' + e.tough]) { ui.text(ln, tx, ty, { size: 11, bold: false, maxW: tw }); ty += 15; }
      let cx = tx;
      for (const t of e.titles) { const w = Math.min(tw, ui.width(t, 10) + 12); if (cx + w > tx + tw) { cx = tx; ty += 18; } ui.rect(cx, ty, w, 15, t.startsWith('Champion') ? pal.mustard : t.startsWith('Record') ? pal.teal : t.startsWith('Retired') ? pal.grey : pal.plum, 7); ui.text(t, cx + 6, ty + 11, { size: 10, color: pal.white, maxW: w - 10 }); cx += w + 4; }
      const by = Math.max(box.y + pw + 10, ty + 24), lines = ui.wrap(ST.fameBio(e), box.w - 8, 12, false);
      ui.list('story' + e.id, box.x, by, box.w, box.y + box.h - by, lines.length, 17, (i, x, y) => ui.text(lines[i], x + 2, y + 13, { size: 12, bold: false }));
    } });
  }
  // The board itself: two posts, a painted sign and a gold cup, and a brass plate per famous bird.
  const HALL_TOP = -170; // the top edge of the Hall of Fame board (Furacão perches there)
  function drawHallBoard(ctx, x) {
    ctx.fillStyle = '#7a5236'; ctx.fillRect(x - 52, -150, 8, 150); ctx.fillRect(x + 44, -150, 8, 150);
    ctx.fillStyle = '#9a6a44'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - 62, -170, 124, 92, 8) : ctx.rect(x - 62, -170, 124, 92); ctx.fill();
    ctx.fillStyle = '#b98656'; ctx.fillRect(x - 55, -163, 110, 78);
    ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.moveTo(x - 12, -156); ctx.lineTo(x + 12, -156); ctx.lineTo(x + 8, -140); ctx.lineTo(x - 8, -140); ctx.closePath(); ctx.fill(); ctx.fillRect(x - 2, -140, 4, 6); ctx.fillRect(x - 8, -134, 16, 3);
    props.label(ctx, 'HALL OF FAME', x, -116, 11, '#3a2a1a');
    const n = Math.min(8, (S.fame || []).length);
    for (let i = 0; i < n; i++) { ctx.fillStyle = '#d9b45a'; ctx.fillRect(x - 50 + (i % 4) * 26, -104 + Math.floor(i / 4) * 9, 22, 6); }
  }

  // The walls at either end of the yard (what a bird flung by a double kick slams into): planks on a frame.
  function drawWall(ctx, x, d, wob) {
    const w = 26, h = 150, x0 = d < 0 ? x - w : x, k = Math.sin(t * 70) * wob * 5;
    ctx.save(); ctx.translate(k, 0);
    ctx.fillStyle = '#7a5236'; ctx.fillRect(x0 - 3, -h - 8, w + 6, 10); // the cap
    for (let i = 0; i < 3; i++) { ctx.fillStyle = i % 2 ? '#a77548' : '#b98656'; ctx.fillRect(x0 + i * (w / 3), -h, w / 3 - 1, h); }
    ctx.fillStyle = '#7a5236'; ctx.fillRect(x0, -h * 0.75, w, 7); ctx.fillRect(x0, -h * 0.3, w, 7);
    ctx.fillStyle = 'rgba(35,49,74,0.16)'; ctx.fillRect(d < 0 ? x - 4 : x, -h, 4, h);
    ctx.restore();
  }
  // An egg in the yard (a nest or the basket): a ready one rocks and shines, a hot one glows green.
  function drawYardEgg(ctx, e, x, y, k) {
    const ready = ST.eggReady(S, e);
    if (e.rad > 0) { ctx.fillStyle = 'rgba(140,230,90,' + (0.25 + 0.15 * Math.sin(t * 4 + k)).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(x, y, 16, 0, TAU); ctx.fill(); }
    if (ready) { ctx.fillStyle = 'rgba(255,222,120,' + (0.35 + 0.2 * Math.sin(t * 6 + k)).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(x, y, 15, 0, TAU); ctx.fill(); }
    ctx.save(); ctx.translate(x, y + 9); if (ready) ctx.rotate(Math.sin(t * 16 + k * 1.7) * 0.18 * (Math.sin(t * 2.3 + k) > -0.2 ? 1 : 0.2)); ctx.translate(0, -9);
    RB.art.drawEgg(ctx, 0, 0, 10, e.col, e.spot, e.id); ctx.restore();
    if (ready) props.label(ctx, '!', x, y - 18 + Math.sin(t * 5 + k) * 2, 14, '#c47f00');
  }
  // The electronic incubator: a white box with a glass front, the eggs on a warm tray, a little screen
  // with the time to the next egg being ready, a light, a lightning-bolt sticker when fully upgraded, and
  // the isotope tray on its side once Prof. Bequer has fitted it (glowing green while hot).
  function drawIncubator(ctx, x) {
    const cap = ST.incCap(S), eggs = ST.inIncubator(S), cols = cap <= 2 ? 2 : cap <= 6 ? 3 : 5, rowsN = Math.ceil(cap / cols);
    const w = 86 + (cols - 2) * 18, h = 46 + rowsN * 22, y0 = -h - 14;
    ctx.fillStyle = '#9aa3ad'; ctx.fillRect(x - w / 2 + 6, -14, 6, 14); ctx.fillRect(x + w / 2 - 12, -14, 6, 14); // legs
    if (ST.isoTray(S)) { // the isotope tray: a lead box on the side, with the trefoil
      const rad = S.incRad || 0, tx = x + w / 2 - 4, ty = y0 + h - 40;
      if (rad > 0) { ctx.fillStyle = 'rgba(140,230,90,' + (0.2 + 0.25 * rad + 0.1 * Math.sin(t * 5)).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(tx + 12, ty + 16, 30, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#59636b'; ctx.fillRect(tx, ty, 26, 30); ctx.fillStyle = '#434b52'; ctx.fillRect(tx, ty, 26, 5);
      radSign(ctx, tx + 13, ty + 18, 8, rad > 0);
    }
    ctx.fillStyle = '#eef1f4'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - w / 2, y0, w, h, 9) : ctx.rect(x - w / 2, y0, w, h); ctx.fill();
    ctx.fillStyle = '#d5dbe1'; ctx.fillRect(x - w / 2, y0 + h - 8, w, 8);
    // the window and the warm tray (green while the isotopes are hot)
    const wx = x - w / 2 + 7, wy = y0 + 18, ww = w - 14, wh = h - 30, hot = (S.incRad || 0) > 0;
    ctx.fillStyle = hot ? '#d9f5a8' : '#ffd59a'; ctx.fillRect(wx, wy, ww, wh);
    ctx.fillStyle = (hot ? 'rgba(120,220,70,' : 'rgba(255,170,80,') + (0.25 + 0.12 * Math.sin(t * 3)).toFixed(2) + ')'; ctx.fillRect(wx, wy, ww, wh);
    const cw = ww / cols, ch = wh / rowsN;
    for (let i = 0; i < cap; i++) {
      const cx = wx + (i % cols + 0.5) * cw, cy = wy + (Math.floor(i / cols) + 0.62) * ch, e = eggs[i];
      ctx.fillStyle = 'rgba(122,82,54,0.35)'; ctx.beginPath(); ctx.ellipse(cx, cy + ch * 0.28, cw * 0.32, 2.5, 0, 0, TAU); ctx.fill();
      if (e) { const ready = ST.eggReady(S, e), wig = ready ? Math.sin(t * 18 + i) * 0.14 : 0; ctx.save(); ctx.translate(cx, cy); ctx.rotate(wig); RB.art.drawEgg(ctx, 0, 0, Math.min(9, ch * 0.42, cw * 0.36), e.col, e.spot, e.id); ctx.restore(); }
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(wx + 4, wy + wh - 4); ctx.lineTo(wx + 14, wy + 4); ctx.stroke(); // glare
    // the screen and the light
    const next = eggs.length ? Math.min(...eggs.map((e) => ST.eggLeft(S, e))) : null;
    ctx.fillStyle = '#1f2a33'; ctx.fillRect(x - w / 2 + 7, y0 + 4, w - 30, 11);
    const scr = next === null ? '-- : --' : next <= 0 ? 'READY' : next >= 24 ? Math.floor(next / 24) + 'd' + String(Math.floor(next % 24)).padStart(2, '0') + 'h' : Math.floor(next) + 'h' + String(Math.floor((next % 1) * 60)).padStart(2, '0');
    props.label(ctx, scr, x - 11, y0 + 10, 8, next !== null && next <= 0 ? '#7cf29a' : '#ff9d5c');
    ctx.fillStyle = eggs.length ? (Math.sin(t * 5) > 0 ? '#ff5a4e' : '#a8322b') : '#5b6b5f'; ctx.beginPath(); ctx.arc(x + w / 2 - 14, y0 + 9.5, 4, 0, TAU); ctx.fill();
    props.label(ctx, ST.incSpeed(S) + '×', x - w / 2 + 14, y0 + h - 2, 8, '#56606a');
    if (ST.incLevel(S) >= ST.INC_CAP.length - 1) { ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.moveTo(x + w / 2 - 6, y0 + h - 30); ctx.lineTo(x + w / 2 - 14, y0 + h - 18); ctx.lineTo(x + w / 2 - 9, y0 + h - 18); ctx.lineTo(x + w / 2 - 13, y0 + h - 8); ctx.lineTo(x + w / 2 - 3, y0 + h - 22); ctx.lineTo(x + w / 2 - 8, y0 + h - 22); ctx.closePath(); ctx.fill(); }
  }
  // Dizzy stars going round over a bird's head.
  function drawDizzy(ctx, e) {
    const r = e.rag, hx = r.head.x, hy = r.head.y - e.P.HR * 1.8;
    for (let i = 0; i < 3; i++) {
      const a = t * 5 + i * TAU / 3, sx = hx + Math.cos(a) * (e.P.HR * 1.6 + 8), sy = hy + Math.sin(a) * 4;
      ctx.fillStyle = i % 2 ? '#f2c14e' : '#ffffff'; ctx.beginPath();
      for (let k = 0; k < 10; k++) { const rr = (k % 2 ? 2.2 : 5.5), b = k * Math.PI / 5 + a; ctx.lineTo(sx + Math.cos(b) * rr, sy + Math.sin(b) * rr); }
      ctx.closePath(); ctx.fill();
    }
  }
  // The impact frames of the double kick, over the whole yard: two stark frames (black with white cut-outs,
  // then white with black), speed lines bursting from where the kicks met, then a shockwave.
  function drawImpact(ctx, z) {
    const v = ui.view, it = impact, L = 90, x0 = cam.x - v.w / 2 / z - 60, x1 = cam.x + v.w / 2 / z + 60, y0 = -groundY() / z - 60, y1 = (v.h - groundY()) / z + 60;
    if (it.on && it.t < IMPACT_FRAMES) {
      const dark = it.t < IMPACT_FRAMES / 2, bg = dark ? '#0b0b12' : '#fdfbf3', fg = dark ? '#fdfbf3' : '#0b0b12';
      ctx.fillStyle = bg; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      ctx.strokeStyle = fg; ctx.lineCap = 'round';
      for (let i = 0; i < 32; i++) {
        const a = it.seed + i * TAU / 32 + (i % 2) * 0.06, r0 = L * (0.28 + 0.12 * (i % 3)), r1 = L * (5 + (i % 4) * 1.6);
        ctx.lineWidth = L * (0.012 + 0.02 * ((i * 7) % 3));
        ctx.beginPath(); ctx.moveTo(it.x + Math.cos(a) * r0, it.y + Math.sin(a) * r0); ctx.lineTo(it.x + Math.cos(a) * r1, it.y + Math.sin(a) * r1); ctx.stroke();
      }
      for (const e of it.birds) if (birds.includes(e)) RB.art.drawCreature(ctx, e.P, e.rag.getPose(), { sil: fg });
      ctx.fillStyle = fg; ctx.beginPath();
      for (let k = 0; k < 16; k++) { const r = L * (k % 2 ? 0.14 : 0.4), b = it.seed + k * Math.PI / 8; ctx.lineTo(it.x + Math.cos(b) * r, it.y + Math.sin(b) * r); }
      ctx.closePath(); ctx.fill();
    } else {
      const u = it.on ? (it.t - IMPACT_FRAMES) / (IMPACT_LEN - IMPACT_FRAMES) : it.t / IMPACT_LEN;
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.9 * (1 - u)).toFixed(2) + ')'; ctx.lineWidth = L * 0.06 * (1 - u) + 0.5;
      ctx.beginPath(); ctx.arc(it.x, it.y, L * (0.3 + 2.2 * u), 0, TAU); ctx.stroke();
    }
  }

  // The odd thing found in the yard, lying on the ground at x.
  function drawCurio(ctx, o, x) {
    const col = o[1], sh = o[2];
    ctx.save(); ctx.translate(x, 0);
    ctx.fillStyle = 'rgba(35,49,74,0.15)'; ctx.beginPath(); ctx.ellipse(0, 0, 12, 3, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = col;
    if (sh === 'disc') { ctx.beginPath(); ctx.ellipse(0, -3, 9, 4, 0, 0, TAU); ctx.fill(); }
    else if (sh === 'ball') { ctx.beginPath(); ctx.arc(0, -6, 6, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(-2, -8, 2, 0, TAU); ctx.fill(); }
    else if (sh === 'sock') { ctx.fillRect(-3, -18, 7, 14); ctx.beginPath(); ctx.ellipse(4, -4, 8, 4, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.fillRect(-3, -18, 7, 3); }
    else if (sh === 'duck') { ctx.beginPath(); ctx.ellipse(0, -6, 9, 6, 0, 0, TAU); ctx.arc(6, -13, 4.5, 0, TAU); ctx.fill(); ctx.fillStyle = '#e76f51'; ctx.beginPath(); ctx.moveTo(10, -13); ctx.lineTo(15, -12); ctx.lineTo(10, -11); ctx.fill(); }
    else if (sh === 'key') { ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(-6, -4, 4, 0, TAU); ctx.moveTo(-2, -4); ctx.lineTo(10, -4); ctx.lineTo(10, -1); ctx.moveTo(7, -4); ctx.lineTo(7, -1); ctx.stroke(); }
    else if (sh === 'stick') { ctx.fillRect(-2, -16, 4, 14); ctx.beginPath(); ctx.arc(0, -18, 3, 0, TAU); ctx.fill(); ctx.fillStyle = '#23314a'; ctx.fillRect(-3, -4, 6, 3); }
    else if (sh === 'cup') { ctx.beginPath(); ctx.moveTo(-6, -16); ctx.lineTo(6, -16); ctx.lineTo(3, -8); ctx.lineTo(-3, -8); ctx.closePath(); ctx.fill(); ctx.fillRect(-1, -8, 2, 5); ctx.fillRect(-5, -3, 10, 3); }
    else if (sh === 'ring') { ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -5, 4, 0, TAU); ctx.stroke(); ctx.fillStyle = '#6fa8c9'; ctx.beginPath(); ctx.arc(0, -9.5, 2, 0, TAU); ctx.fill(); }
    else if (sh === 'egg') { ctx.beginPath(); ctx.ellipse(0, -8, 6, 8, 0.2, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(-2, -11, 1.5, 3, 0.4, 0, TAU); ctx.fill(); }
    // a little glint so it catches the eye, and a '?' bobbing over it: tap me
    if (Math.sin(t * 4) > 0.6) { ctx.fillStyle = '#ffffff'; ctx.fillRect(6, -20, 2, 6); ctx.fillRect(4, -18, 6, 2); }
    const by = -40 + Math.sin(t * 3) * 4;
    ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.beginPath(); ctx.arc(0, by, 11, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-4, by + 9); ctx.lineTo(4, by + 9); ctx.lineTo(0, by + 15); ctx.closePath(); ctx.fill();
    props.label(ctx, '?', 0, by + 1, 15, pal.plum);
    ctx.restore();
  }

  RB.scenes.coop = {
    enter(args) {
      S = RB.game.S; rng = new Rng((S.seed ^ S.day * 977 ^ 0xc00b) >>> 0);
      pw = new RB.physics.World(); pw.box(-4000, 0, 4000, 600);
      birds = []; parts = []; acc = 0; selected = null; grab = null; cand = null; pan = null; t = 0; hit = 0; ev = null; evT = rng.range(40, 110);
      shake = 0; stop = 0; impact = null; zk = 1; wallHit = [0, 0]; find = null; findT = rng.range(25, 60); incT = 0;
      layout();
      pw.box(-4000, -3000, lay.left - 20, 0); pw.box(lay.right + 20, -3000, 4000, 0);
      bedBox = pw.box(lay.bedR - 80, BED_Y, lay.bedR, -16); bedBox.only = true; // only those riding in the truck stand on its bed; the rest walk by
      cam = { x: (lay.truck + lay.box) / 2 };
      rebuild();
      ST.fameCheck(S);
      RB.audio.setTune(S.time >= 19 ? 'night' : 'day');
      S.pos = null;
      fur = null; flashT = 0;
      if (isNight() && ST.furacaoTonight(S) && !args.intro) fur = { wait: rng.range(3, 6) }; // a rare night: he is coming
      if (S.furacaoNow) { delete S.furacaoNow; fur = { wait: 1 }; } // called by the dev menu
      if (args.intro) {
        ui.message('A coop of your own', 'Aunt Dalva left you her coop, a rooster and a hen, and a debt of $15,000 to Big Wattle.\n\nShe also left you Flecha, a falcon that is fully trained and drank the tonic of eternal vigor: it will never die. It rides in the truck, with a falconer\'s glove to fly it from.\n\nThe only trade that pays around here is the ring. Catch birds out on the map, breed the good ones, splice the strange ones at the lab, and fight your way from the Backyard Pit to the Grand Ring.\n\nNobody gets hurt for good. Mostly.', null, { ok: 'Let\'s go' });
      }
    },
    exit() { for (const e of birds.slice()) e.rag.remove(); birds = []; bedBox = null; },
    debug() { return { hatchWindow, incubatorWindow, eggWindow, fur: () => fur, furacaoStart, birds, lay, cam, zoom: zoom(), groundY: groundY(), trainPick, feederWindow, startEvent, ev: () => ev, find: () => find, claimFind: () => find && claimFind(), impact: () => impact, stop: () => stop, shake: () => shake,
      incubatorWindow, eggWindow, toWorld, hallWindow: () => hallWindow(), wear: (c) => wear(c) }; },

    update(dt) {
      if (common.checkBroke(S, 'coop')) return;
      // time passes at home as it does out on the map: six minutes of day, six of night. Night falls in the yard (and on a
      // rare night Furacão comes); stay up until dawn and the night is over as if you had gone to bed.
      const before = S.time;
      S.time = Math.min(29.95, S.time + dt * ST.timeRate(S));
      if (before < 19 && S.time >= 19) {
        ui.toast('Night falls. The Cellar and the Night Market are open.', pal.plum);
        if (!fur && ST.furacaoTonight(S)) fur = { wait: rng.range(3, 6) };
      }
      if (S.time >= 29.95 && !grab && !ev) { find = null; doSleep(); return; }
      t += dt; hit = Math.max(0, hit - dt * 3); shake = Math.max(0, shake - dt * 4.5); wallHit = wallHit.map((w) => Math.max(0, w - dt * 2.2));
      if (impact) { impact.t += dt; if (impact.t > IMPACT_LEN) impact = null; }
      RB.audio.setTune(S.time >= 19 ? 'night' : 'day'); // night music after dark, day music again in the morning
      cinema(dt);
      const v = ui.view, z = zoom();
      // pointers: grab a bird, or pan the yard
      for (const p of input.ptrs) {
        if (p.ui) continue;
        const w = toWorld(p.x, p.y);
        if (p.fresh) {
          cand = null; pan = null;
          let best = null, bd = 1e9;
          for (const e of birds) { if (e.c.visitor) continue; const d = Math.hypot(e.rag.midX() - w.x, e.rag.midY() - w.y), r = e.P.TD * 0.8 + e.P.TL * 0.35 + 16 / z; if (d < r && d < bd) { bd = d; best = e; } }
          if (best) cand = { e: best, id: p.id }; else pan = { id: p.id, x0: cam.x, px: p.x };
        }
        if (cand && cand.id === p.id && !grab && p.moved > 10) {
          grab = { e: cand.e, id: p.id, vx: 0, vy: 0 };
          const rag = grab.e.rag; rag.knockdown(1e6); rag.C.im = 0; rag.eye = 'scared';
          if (!grab.e.c.person) RB.audio.voice(grab.e.P.voice, 'squawk');
        }
        if (grab && grab.id === p.id) {
          grab.tx = w.x; grab.ty = Math.min(w.y, -grab.e.P.TD * 0.5);
          if (p.x < 40) cam.x -= 300 * dt; else if (p.x > v.w - 40) cam.x += 300 * dt;
        } else if (pan && pan.id === p.id && p.moved > 6) cam.x = pan.x0 - (p.x - pan.px) / z;
      }
      for (const p of input.ups) {
        if (grab && grab.id === p.id) {
          const e = grab.e, rag = e.rag, x = rag.C.x;
          rag.C.im = 1 / rag.C.m; rag.C.vx = clamp(grab.vx, -900, 900); rag.C.vy = clamp(grab.vy, -900, 600);
          rag.stateT = 0; rag.downDur = 0.8; rag.eye = '';
          let to = null;
          if (x > bedL() - 14 && x < lay.truck + 66) to = 'cage';
          else if (Math.abs(x - lay.box) < 86) to = 'crate';
          else if (lay.dummy !== null && Math.abs(x - lay.dummy) < 50) { trainPick(e.c); }
          else lay.nests.forEach((nx, i) => { if (Math.abs(x - nx) < 72) to = 'nest' + i; });
          if (!to && inBed(e.c)) to = 'home';
          if (to && to !== e.c.at) {
            if (!place(e.c, to, x) && inBed(e.c)) { shiftRag(rag, clamp(x, bedL() + 10, lay.bedR - 10) - x); }
          }
          grab = null;
        }
      }
      if (input.key('ArrowLeft', 'KeyA')) cam.x -= 420 * dt;
      if (input.key('ArrowRight', 'KeyD')) cam.x += 420 * dt;
      const half = v.w / 2 / z;
      cam.x = lay.right - lay.left + 120 < half * 2 ? (lay.left + lay.right) / 2 : clamp(cam.x, lay.left - 60 + half, lay.right + 60 - half);

      // taps: a bird, an egg or a piece of furniture
      const tap = input.worldTap();
      if (tap) {
        const w = toWorld(tap.x, tap.y);
        let best = null, bd = 1e9;
        for (const e of birds) { const d = Math.hypot(e.rag.midX() - w.x, e.rag.midY() - w.y), r = e.P.TD * 0.8 + e.P.TL * 0.35 + 16 / z; if (d < r && d < bd) { bd = d; best = e; } }
        const fr = Math.max(28, 34 / z);
        if (find && Math.abs(w.x - find.x) < fr && w.y > -60 && w.y < 20) { claimFind(); best = null; }
        else if (lay.inc !== null && !best && Math.abs(w.x - lay.inc) < 70 && w.y > -130) { RB.audio.play('click'); const rd = ST.inIncubator(S).find((e) => ST.eggReady(S, e)); if (rd) hatchWindow(rd); else incubatorWindow(); }
        else if (best && best.c.visitor) {
          if (ev && ev.kind === 'invader' && ev.v === best && ev.stage === 'beaten' && !ui.modals.length) askKeep();
          else ui.toast(best.c.name + ' is only passing through.', pal.teal);
        }
        else if (best) { if (selected) feedBird(best.c, best.rag.midX(), best.rag.midY() - best.P.TD); else { RB.audio.play('click'); common.card(best.c, actions); } }
        else if (w.x > bedL() - 10 && w.x < lay.truck + 70 && w.y > -110) truckWindow();
        else if (Math.abs(w.x - lay.feeder) < 55 && w.y > -60) { if (selected === 'grain' && ST.take(S, 'grain')) { S.feeder++; RB.audio.play('click'); } else feederWindow(); }
        else if (Math.abs(w.x - lay.box) < 88 && w.y > -130) { if (!inside('crate', 'In the BFC truck')) ui.toast('The BFC truck. Drag a bird you are done with into it: it drives off with them tonight.', pal.brick); }
        else if (lay.dummy !== null && Math.abs(w.x - lay.dummy) < 45 && w.y > -130) ui.toast('Drag a bird onto the dummy to train it.');
        else if (Math.abs(w.x - lay.fame) < 66 && w.y > -175) { RB.audio.play('click'); hallWindow(); }
        else if (Math.abs(w.x - lay.house) < 100 && w.y > -200) { RB.audio.play('click'); RB.game.go('house'); } // inside: the birds of prey's cages, and the fishing birds' room
        else lay.nests.forEach((nx, i) => {
          if (Math.abs(w.x - nx) > 72 || w.y < -160) return;
          const mine = S.eggs.filter((e) => e.nest === i), egg = mine.find((e) => ST.eggReady(S, e)) || mine[0];
          if (egg && w.y > -75) eggWindow(egg);
          else if (!inside('nest' + i, 'Nest ' + (i + 1))) ui.toast('Drag a male and a female here, then sleep.');
        });
        const basket = S.eggs.filter((e) => e.nest < 0);
        if (!best && basket.length && Math.abs(w.x - (lay.house + 150)) < 40 + basket.length * 6 && w.y > -50) eggWindow(basket.find((e) => ST.eggReady(S, e)) || basket[0]);
      }

      flashT = Math.max(0, flashT - dt * 1.8);
      if (fur && !ui.modals.length) furacaoUpdate(dt);
      // now and then something happens in the yard (a dispute, a visitor), and every so often a bird finds something
      evT -= dt; findT -= dt;
      if (ev) updateEvent(dt);
      else if (evT <= 0) { evT = rng.range(70, 140); if (!ui.modals.length && !grab && S.time < 19.5 && rng.chance(0.6)) startEvent(); }
      if (find) updateFind(dt);
      else if (findT <= 0) { findT = rng.range(40, 90); if (!ui.modals.length && !grab && S.time < 19.5) startFind(); }
      // the eggs' clock: tell when one comes ready (it waits to be tapped)
      incT -= dt;
      if (incT <= 0 && S.eggs.length) {
        incT = 0.5;
        for (const e of ST.readyEggs(S)) { ui.toast('An egg ' + ST.eggWhere(e) + ' is ready to hatch: tap it!', '#c47f00'); RB.audio.play('bell'); }
      }
      for (const e of birds) if (e.dizzy > 0) e.dizzy -= dt;
      // the double kick holds the yard still for its impact frames, then flings them apart
      if (stop > 0) { stop -= dt; if (stop <= 0 && ev && ev.kind === 'dispute' && ev.stage === 'clash') launch(); return; }
      // creatures think and the yard steps
      for (const e of birds) {
        if (e.P !== ST.pheno(e.c)) { const x = e.rag.midX(); dropRag(e); mkRag(e.c, x); continue; }
        if (!grab || grab.e !== e) think(e, dt);
      }
      acc = Math.min(acc + dt, 0.1);
      while (acc >= DT) {
        if (grab) {
          const C = grab.e.rag.C, nx = lerp(C.x, grab.tx, 0.35), ny = lerp(C.y, grab.ty, 0.35);
          grab.vx = (nx - C.x) / DT; grab.vy = (ny - C.y) / DT; C.vx = grab.vx; C.vy = grab.vy; C.x = nx; C.y = ny;
        }
        for (const e of birds) { const gh = !inBed(e.c) && !(grab && grab.e === e); if (e.rag.ghost !== gh) e.rag.setGhost(gh); e.rag.control(DT); }
        pw.step(DT);
        for (const e of birds) e.rag.post();
        for (const e of birds) {
          if (!inBed(e.c) || (grab && grab.e === e)) continue;
          const m = Math.min(e.P.TL * 0.5 + 4, lay.bedLen / 2 - 1), x = e.rag.midX();
          if (x < bedL() + m) shiftRag(e.rag, bedL() + m - x); else if (x > lay.bedR - m) shiftRag(e.rag, lay.bedR - m - x);
        }
        acc -= DT;
      }
      for (const p of parts) {
        const k = p.kind;
        p.life -= dt * (k === 'heart' ? 0.9 : k === 'feather' ? 0.7 : k === 'word' ? 0.8 : k === 'star' ? 1.2 : k === 'dust' ? 1.1 : 1.6);
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vy += (k === 'heart' ? -20 : k === 'feather' ? 30 : k === 'word' ? 0 : k === 'star' ? 260 : k === 'dust' ? 60 : 120) * dt;
        if (k === 'feather' || k === 'dust') { p.vx *= 0.97; p.rot += dt * 3; } else if (k === 'star') p.rot += dt * 8;
      }
      parts = parts.filter((p) => p.life > 0);
    },

    draw(ctx) {
      const v = ui.view, z = zoom(), gy = groundY(), sky = common.sky(S.time);
      const g = ctx.createLinearGradient(0, 0, 0, gy); g.addColorStop(0, sky.top); g.addColorStop(1, sky.low);
      ctx.fillStyle = g; ctx.fillRect(0, 0, v.w, gy);
      if (sky.night > 0.3) { ctx.fillStyle = 'rgba(255,255,255,' + (sky.night * 0.8) + ')'; for (let i = 0; i < 40; i++) ctx.fillRect((i * 173.3) % v.w, (i * 71.7) % (gy * 0.7), 1.6, 1.6); }
      const sunA = (S.time - 6) / 13 * Math.PI;
      ctx.fillStyle = S.time >= 19 ? '#f3efe0' : '#fbe9a8'; ctx.beginPath(); ctx.arc(v.w * (0.12 + 0.76 * clamp((S.time - 6) / 13, 0, 1)), gy * 0.75 - Math.sin(clamp(sunA, 0, Math.PI)) * gy * 0.55, 24, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,' + (0.75 - 0.5 * sky.night) + ')';
      for (let i = 0; i < 4; i++) { const cx = ((i * 310 + t * 6 - cam.x * 0.05) % (v.w + 240) + v.w + 240) % (v.w + 240) - 120, cy = 40 + i * 26; ctx.beginPath(); ctx.ellipse(cx, cy, 46, 12, 0, 0, TAU); ctx.ellipse(cx + 26, cy - 8, 28, 11, 0, 0, TAU); ctx.fill(); }
      ctx.fillStyle = common.mix('#a9c877', '#3d5a56', sky.night * 0.7);
      ctx.beginPath(); ctx.moveTo(0, gy);
      for (let x = 0; x <= v.w + 20; x += 20) ctx.lineTo(x, gy - 50 - Math.sin((x + cam.x * 0.25) * 0.006) * 24 - Math.sin((x + cam.x * 0.25) * 0.017) * 9);
      ctx.lineTo(v.w, gy); ctx.closePath(); ctx.fill();
      ctx.fillStyle = common.mix('#b9cf7a', '#3f5f55', sky.night * 0.7); ctx.fillRect(0, gy - 2, v.w, v.h - gy + 2);
      ctx.fillStyle = common.mix('#a6c067', '#38554d', sky.night * 0.7); ctx.fillRect(0, gy + 18, v.w, v.h - gy);

      ctx.save();
      const shx = shake ? Math.sin(t * 91) * shake * 4 : 0, shy = shake ? Math.cos(t * 77) * shake * 4 : 0; // the whole yard shakes
      ctx.translate(v.w / 2 - cam.x * z + shx, gy + shy); ctx.scale(z, z);
      props.fence(ctx, lay.left, lay.right, -6);
      drawWall(ctx, wallX(-1), -1, wallHit[0]); drawWall(ctx, wallX(1), 1, wallHit[1]);
      props.house(ctx, lay.house, 0);
      // the truck and who is in it
      const caged = ST.at(S, 'cage');
      // the truck, with whoever rides in it standing between the cage and the front rail
      props.truckBack(ctx, lay.truck, 0, 1, { len: lay.bedLen });
      for (const e of birds.slice().sort((a, b) => b.P.S - a.P.S)) if (inBed(e.c) && (!grab || grab.e !== e)) RB.art.drawCreature(ctx, e.P, e.rag.getPose(), common.drawOpts(e.c));
      props.truckFront(ctx, lay.truck, 0, 1, { len: lay.bedLen });
      props.label(ctx, caged.length ? caged.length + ' in the truck' : 'Truck', lay.bedR - lay.bedLen / 2, -98, 12, pal.ink);
      props.feeder(ctx, lay.feeder, 0, S.feeder);
      if (S.feeder > 0) props.label(ctx, String(S.feeder), lay.feeder, -52, 12, pal.ink);
      lay.nests.forEach((nx, i) => {
        props.nest(ctx, nx, 0);
        const pair = ST.at(S, 'nest' + i);
        pair.forEach((c, k) => RB.art.drawFitted(ctx, ST.pheno(c), nx - 50 + k * 50, -110, 50, 60, Object.assign({ f: k ? -1 : 1 }, common.drawOpts(c))));
        props.nestFront(ctx, nx, 0);
        S.eggs.filter((e) => e.nest === i).forEach((e, k) => drawYardEgg(ctx, e, nx - 14 + k * 28, -60, k));
        if (pair.length === 2) { ctx.fillStyle = pal.coral; const b = Math.sin(t * 3) * 3; ctx.save(); ctx.translate(nx, -150 + b); ctx.beginPath(); ctx.arc(-5, -3, 6, 0, TAU); ctx.arc(5, -3, 6, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(-10.5, 0); ctx.lineTo(10.5, 0); ctx.lineTo(0, 12); ctx.closePath(); ctx.fill(); ctx.restore(); }
      });
      if (lay.inc !== null) drawIncubator(ctx, lay.inc);
      if (lay.dummy !== null) props.dummy(ctx, lay.dummy, 0, hit * Math.sin(t * 30));
      S.eggs.filter((e) => e.nest < 0).forEach((e, k) => drawYardEgg(ctx, e, lay.house + 140 + k * 22, -11, k + 3));
      props.bfcTruck(ctx, lay.box, 0, ST.at(S, 'crate').length); // whoever is in it rides out of sight
      drawHallBoard(ctx, lay.fame);
      // the flock
      const order = birds.slice().sort((a, b) => b.P.S - a.P.S);
      for (const e of order) if ((!grab || grab.e !== e) && !inBed(e.c)) { RB.art.drawShadow(ctx, e.rag.midX(), 1, e.P.TL * 0.55); RB.art.drawCreature(ctx, e.P, e.rag.getPose(), common.drawOpts(e.c)); }
      if (grab) { RB.art.drawShadow(ctx, grab.e.rag.midX(), 1, grab.e.P.TL * 0.4); RB.art.drawCreature(ctx, grab.e.P, grab.e.rag.getPose(), common.drawOpts(grab.e.c)); }
      for (const e of birds) if (e.c.person && e.rag.state === 'stand' && Math.sin(t * 0.7 + e.c.id) > 0.92) props.label(ctx, '...', e.rag.head.x, e.rag.head.y - e.P.HR * 2.2, 16, pal.ink);
      for (const e of birds) if (e.say) props.label(ctx, e.say.text, e.rag.head.x, e.rag.head.y - e.P.HR * 2.4, 17, e.say.text[0] === '♪' ? pal.plum : pal.ink);
      if (find) drawCurio(ctx, find.o, find.x);
      for (const e of birds) if (e.dizzy > 0 && (!grab || grab.e !== e)) drawDizzy(ctx, e);
      for (const p of parts) {
        ctx.globalAlpha = clamp(p.life, 0, 1);
        if (p.kind === 'heart') { ctx.fillStyle = pal.coral; ctx.beginPath(); ctx.arc(p.x - 3, p.y, 4, 0, TAU); ctx.arc(p.x + 3, p.y, 4, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(p.x - 7, p.y + 2); ctx.lineTo(p.x + 7, p.y + 2); ctx.lineTo(p.x, p.y + 10); ctx.closePath(); ctx.fill(); }
        else if (p.kind === 'feather') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.text || pal.paper; ctx.beginPath(); ctx.ellipse(0, 0, 7, 2.6, 0, 0, TAU); ctx.fill(); ctx.restore(); }
        else if (p.kind === 'word') props.label(ctx, p.text, p.x, p.y, p.size, p.col);
        else if (p.kind === 'star') { ctx.fillStyle = p.text; ctx.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 2.6 : 6.5, b = k * Math.PI / 5 + p.rot; ctx.lineTo(p.x + Math.cos(b) * r, p.y + Math.sin(b) * r); } ctx.closePath(); ctx.fill(); }
        else if (p.kind === 'dust') { ctx.fillStyle = p.text; ctx.beginPath(); ctx.arc(p.x, p.y, 11 * p.life + 3, 0, TAU); ctx.fill(); }
        else { ctx.fillStyle = pal.paper; ctx.beginPath(); ctx.arc(p.x, p.y, 9 * p.life + 3, 0, TAU); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
      if (impact) drawImpact(ctx, z); // over everything in the yard
      ctx.restore();
      if (sky.night > 0) { ctx.fillStyle = 'rgba(25,32,70,' + sky.night * 0.34 + ')'; ctx.fillRect(0, 0, v.w, v.h); }
      if (fur) { ctx.save(); ctx.translate(v.w / 2 - cam.x * z, gy); ctx.scale(z, z); furacaoDraw(ctx); ctx.restore(); } // Furacão shines through the dark
      if (flashT > 0) { ctx.fillStyle = 'rgba(235,244,255,' + Math.min(0.85, flashT * 1.4).toFixed(2) + ')'; ctx.fillRect(0, 0, v.w, v.h); } // lightning

      // ---- interface
      common.hud(S);
      common.drawGoal(S, 44);
      const wide = v.w > 640, bw = wide ? 92 : 42;
      const btns = [['Map', 'truck', pal.teal, () => RB.game.go('map')], ['House', 'glove', '#8a5a34', () => RB.game.go('house')], ['Sleep', 'moon', pal.plum, () => ui.confirm('Sleep?', 'Sleeping ends the day. Everyone eats from the feeder and eggs are laid. (Eggs hatch when you tap them, once they are ready.)', 'Sleep', doSleep, { fill: pal.plum })],
        ['Codex', 'book', pal.ink, () => RB.game.go('codex', { back: 'coop' })], ['', 'gear', pal.grey, () => common.settings(true)]];
      let bx = v.w - 8;
      for (let i = btns.length - 1; i >= 0; i--) {
        const b = btns[i], w = b[0] && wide ? bw : 42;
        bx -= w;
        if (ui.btn(bx, 6, w, 34, wide ? b[0] : '', { icon: b[1], fill: b[2], size: 13 })) { RB.audio.play('click'); b[3](); }
        bx -= 6;
      }
      RB.dev.button(S, v.w - 50, 46); // the dev menu, under the gear (sandbox, once unlocked)
      // feed bar
      const feeds = ST.owned(S).filter((id) => RB.items.ITEMS[id].kind === 'feed');
      const barY = v.h - 56, n = feeds.length, step = Math.min(52, (v.w - 96) / Math.max(1, n));
      ui.rect(0, v.h - 64, v.w, 64, 'rgba(35,49,74,0.82)'); ui.zone(0, v.h - 64, v.w, 64);
      ui.text('Coop ' + ST.atHome(S).length + '/' + ST.coopCap(S), v.w - 10, v.h - 28, { size: 12, align: 'right', color: pal.white });
      if (!n) ui.text('No feed left. Feed & Seed sells grain.', 12, v.h - 28, { size: 12, color: pal.white, bold: false, maxW: v.w - 100 });
      feeds.forEach((id, i) => {
        const x = 8 + i * step, on = selected === id;
        if (ui.btn(x, barY, step - 6, 46, '', { fill: on ? pal.mustard : pal.paper, flat: true })) { selected = on ? null : id; RB.audio.play('click'); }
        ui.itemIcon(id, x + (step - 6) / 2, barY + 20, 24);
        ui.text(ST.fmtCount(ST.count(S, id)), x + step - 10, barY + 42, { size: 11, align: 'right' });
      });
      if (selected) ui.text(RB.items.ITEMS[selected].name + ': tap a creature to feed it' + (selected === 'grain' ? ', or the feeder' : ''), v.w / 2, v.h - 72, { size: 12, align: 'center', color: sky.night > 0.5 ? pal.white : pal.ink, maxW: v.w - 16 });
    },
  };
})();
