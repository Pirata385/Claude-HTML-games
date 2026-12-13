// scenes/lab.js — the genetics lab. Sequence a creature to see its fourteen chromosome pairs (every gene
// is mapped), pull a gene into a (free) beaker, edit its bases at the CRISPR bench (a timing game on a
// ring of bases), inject it into another creature or an egg, and rebuild extinct birds from fossils.
// In a normal game sequencing, each edit and each injection cost money (lab.js: FEES); a sandbox is free.
(function () {
  'use strict';
  const RB = globalThis.RB;
  const { Rng, TAU, clamp } = RB.core;
  const ui = RB.ui, pal = RB.pal, ST = RB.state, common = RB.common, L = RB.lab, GN = RB.genome, IT = RB.items;
  const BASE_COL = ['#e76f51', '#2a9d8f', '#e9b44c', '#6d4c7d'], BASES = 'ACGT';

  let S, tab, subject, gene, t, base, dtLast = 0.016;
  const caged = () => ST.at(S, 'cage');
  const TAB_NAMES = { 0: 'Genome', 1: 'Beakers', 4: 'Chamber', 5: 'Studio', 2: 'Fossils', 3: 'Guide' };
  function tiles(bases, x, y, s, gap) {
    for (let i = 0; i < 4; i++) { ui.rect(x + i * (s + gap), y, s, s, BASE_COL[bases[i]], Math.min(4, s / 4)); if (s >= 14) ui.text(BASES[bases[i]], x + i * (s + gap) + s / 2, y + s / 2 + 0.5, { size: s * 0.6, color: pal.white, align: 'center', base: 'middle' }); }
  }

  // The fourteen chromosome pairs as a grid of genes, each tile showing its two copies. Coding genes
  // are pale, junk DNA darker, the selected gene dark, and the other genes of its trait glow green.
  // Tapping a tile picks that gene.
  function genomeGrid(g, x0, y0, w, h, sel, onPick) {
    const cw = w / GN.N_CHR, chH = Math.min(cw * 0.62 + 4, 34, (h - 14) / GN.GENES_PER_CHR), ts = Math.min((cw - 5) / 4 - 1, (chH - 5) / 2);
    const rel = sel >= 0 ? new Set(L.related(sel)) : null, ctx = ui.ctx, pulse = 0.75 + 0.25 * Math.sin(t * 3);
    for (let c = 0; c < GN.N_CHR; c++) {
      ui.text(c === GN.Z_CHR ? 'Z' : String(c + 1), x0 + c * cw + cw / 2, y0 + 10, { size: 10, align: 'center', color: pal.grey });
      for (let sl = 0; sl < GN.GENES_PER_CHR; sl++) {
        const gi = c * GN.GENES_PER_CHR + sl, x = x0 + c * cw + 1, y = y0 + 14 + sl * chH, junk = !GN.GENES[gi].trait;
        if (rel && rel.has(gi)) { // a soft green glow round its partners
          ctx.save(); ctx.shadowColor = 'rgba(72, 196, 96, ' + (0.9 * pulse).toFixed(2) + ')'; ctx.shadowBlur = 12; ctx.strokeStyle = 'rgba(88, 200, 108, ' + pulse.toFixed(2) + ')'; ctx.lineWidth = 2.5;
          ui.rr(ctx, x - 1, y - 1, cw, chH, 5); ctx.stroke(); ctx.restore();
        }
        ui.rect(x, y, cw - 2, chH - 2, gi === sel ? pal.ink : rel && rel.has(gi) ? '#e6f5e2' : junk ? '#ddd6c6' : pal.paper, 4);
        tiles(GN.getGeneBases(g, gi, 'a'), x + 2.5, y + 2, ts, 1);
        if (!GN.isHemi(g, gi)) tiles(GN.getGeneBases(g, gi, 'b'), x + 2.5, y + 3 + ts, ts, 1);
        if (ui.tapIn(x, y, cw - 2, chH - 2)) { onPick(gi); RB.audio.play('tick'); }
      }
    }
  }
  function genome(b) {
    const list = caged();
    if (!list.length) { ui.para('Bring creatures in the truck to study them.', b.x + 4, b.y + 6, b.w, { size: 13 }); return; }
    if (!subject || !list.includes(subject)) { subject = list[0]; gene = -1; }
    // who is on the table, a whole-genome copy of them, and a change of sex
    const cbw = b.w > 520 ? 170 : 116, sbw = b.w > 520 ? 132 : 96;
    list.forEach((c, i) => {
      const x = b.x + i * 52;
      if (x + 48 > b.x + b.w - cbw - sbw - 14) return;
      ui.rect(x, b.y, 48, 48, c === subject ? pal.mustard : pal.soft, 10);
      common.portrait(c, x + 3, b.y + 3, 42, 42, { fill: pal.paper });
      if (ui.tapIn(x, b.y, 48, 48)) { subject = c; gene = -1; RB.audio.play('click'); }
    });
    if (ui.btn(b.x + b.w - cbw, b.y + 2, cbw, 44, b.w > 520 ? 'Copy whole genome' : 'Copy genome', { icon: 'dna', fill: pal.plum, size: 12, disabled: !L.sequenced(S, subject) || !!subject.mutant })) {
      L.copyGenome(S, subject); RB.audio.play('zap');
      ui.toast('All of ' + subject.name + '\'s genes are in one beaker. ' + subject.name + ' is worn out for today, not hurt.', pal.plum);
    }
    const male = subject.g.sex === 'M';
    if (ui.btn(b.x + b.w - cbw - sbw - 6, b.y + 2, sbw, 44, b.w > 520 ? (male ? 'Make female' : 'Make male') : (male ? 'To female' : 'To male'), { icon: 'heart', fill: male ? '#d98cab' : '#3d6fa5', size: 12, disabled: !!subject.mutant })) {
      const c = subject;
      ui.confirm('Change ' + c.name + '\'s sex?', c.name + ' is ' + (male ? 'male' : 'female') + '. The lab can make ' + (c.person ? (male ? 'him a woman' : 'her a man') : (male ? 'it a female' : 'it a male')) + ' for good: ' + (male ? 'one Z chromosome becomes a W' : 'the Z chromosome is doubled') + '. It is free, and leaves ' + c.name + ' worn out for today.', 'Change', () => {
        const sex = L.changeSex(S, c); RB.audio.play('zap'); gene = -1; RB.game.save();
        ui.toast(c.name + ' is now ' + (sex === 'F' ? 'female' : 'male') + ': a ' + ST.kind(c).toLowerCase() + '.', pal.plum);
      }, { fill: pal.plum });
    }
    const y0 = b.y + 56, g = subject.g, wide = b.w > 520, detailH = 94;
    if (subject.mutant) { ui.para(subject.name + ': ' + L.COOKED + ' (Whatever made it walk again, it is not in its genes.)', b.x + 4, y0 + 6, b.w - 8, { size: 13 }); return; }
    if (!L.sequenced(S, subject)) { // a creature's genome has to be read first (once)
      ui.para(subject.name + '\'s genome has not been read yet. Sequencing reads all of it, once, for $' + L.feeOf(S, 'sequence') + '. Then you can study its genes, take them out and copy them.', b.x + 4, y0 + 6, b.w - 8, { size: 13 });
      if (ui.btn(b.x + 4, y0 + 70, 240, 44, 'Sequence · $' + L.feeOf(S, 'sequence'), { icon: 'dna', fill: pal.teal, disabled: S.money < L.feeOf(S, 'sequence') })) {
        const why = L.sequence(S, subject);
        if (why) ui.toast(why, pal.coral); else { RB.audio.play('zap'); ui.toast(subject.name + '\'s genome is read.', pal.teal); RB.game.save(); }
      }
      return;
    }
    genomeGrid(g, b.x, y0, b.w, b.h - 56 - detailH - 6, gene, (gi) => { gene = gi; });
    // the chosen gene
    const dy = b.y + b.h - detailH;
    ui.rect(b.x, dy, b.w, detailH, pal.paper, 10);
    if (gene < 0) { ui.para('Every gene is mapped. Tap one: each has two copies, one from each parent (females have a single copy of Z genes). Darker tiles are junk DNA.', b.x + 8, dy + 6, b.w - 16, { size: 12 }); return; }
    const hemi = GN.isHemi(g, gene);
    const partners = L.related(gene);
    ui.text(L.geneLabel(S, gene) + '  ·  ' + GN.GENES[gene].mode + (hemi ? ' · one copy' : '') + (partners.length ? '  ·  works with ' + partners.map((x) => L.geneLabel(S, x)).join(', ') + ' (green)' : ''), b.x + 8, dy + 18, { size: 14, maxW: b.w - (GN.GENES[gene].trait ? 52 : 16) });
    if (GN.GENES[gene].trait && ui.btn(b.x + b.w - 38, dy + 4, 32, 24, '?', { fill: pal.teal, size: 15, flat: true, r: 8 })) { guideJump = GN.GENES[gene].trait; tab = 3; RB.audio.play('click'); }
    ui.text('A: ' + L.describe(S, gene, GN.getGeneBases(g, gene, 'a')), b.x + 8, dy + 36, { size: 11, bold: false, maxW: (wide ? b.w - 260 : b.w - 16) });
    if (!hemi) ui.text('B: ' + L.describe(S, gene, GN.getGeneBases(g, gene, 'b')), b.x + 8, dy + 51, { size: 11, bold: false, maxW: (wide ? b.w - 260 : b.w - 16) });
    const bx = wide ? b.x + b.w - 244 : b.x + 8, by = wide ? dy + 26 : dy + 58, bw = wide ? 118 : (b.w - 22) / 2;
    const take = (copy) => { L.extract(S, subject, gene, copy); RB.audio.play('zap'); ui.toast('Extracted into a beaker. ' + subject.name + ' is worn out for today, not hurt.', pal.teal); };
    if (ui.btn(bx, by, bw, wide ? 40 : 30, 'Extract A', { icon: 'beaker', size: 12 })) take('a');
    if (ui.btn(bx + bw + 6, by, bw, wide ? 40 : 30, 'Extract B', { icon: 'beaker', size: 12, disabled: hemi })) take('b');
  }

  function beakers(b) {
    const vials = S.lab.vials;
    ui.text((S.sandbox ? 'Sandbox: everything in the lab is free.' : 'Beakers are free; each edit costs $' + L.EDIT_FEE + ', each injection $' + L.INJECT_FEE + ' (a clone or an amalgam $' + L.CLONE_FEE + ').') + ' Whole genomes stay in their beaker after an injection.', b.x + 4, b.y + 14, { size: 12, bold: false, maxW: b.w - 8 });
    if (!vials.length) { ui.para('No beakers yet. In the Genome tab, tap a gene and extract a copy, or copy a creature\'s whole genome. The Chamber pools the DNA of several birds into one beaker.', b.x + 4, b.y + 30, b.w - 8, { size: 13 }); return; }
    const narrow = b.w < 520, bw = narrow ? 60 : 76, gap = 6, tx = narrow ? 64 : 116, tw = b.w - tx - 3 * bw - 3 * gap - 16;
    ui.list('vials', b.x, b.y + 24, b.w, b.h - 24, vials.length, 66, (i, x, y, w) => {
      const v = vials[i];
      ui.rect(x, y + 2, w - 6, 60, v.full ? '#f1e6f4' : pal.paper, 10);
      if (v.full) {
        common.portrait({ P: RB.pheno.express(L.vialGenome(v)) }, x + 6, y + 6, narrow ? 52 : 100, 52, { fill: pal.paper });
        ui.text(v.amalgam ? v.name : 'Whole genome: ' + v.name, x + tx, y + 24, { size: 13, maxW: tw });
        ui.text(v.amalgam ? 'pooled DNA of ' + v.amalgam.length + ' ' + L.poolWord(v.amalgam) + ' · inject to make an amalgam' : v.from + ' · all ' + GN.N_GENES + ' genes · inject to make a clone', x + tx, y + 42, { size: 10, bold: false, maxW: tw });
      } else {
        if (narrow) tiles(v.bases, x + 6, y + 18, 12, 1); else tiles(v.bases, x + 8, y + 12, 22, 3);
        ui.text(L.geneLabel(S, v.gi) + '  ·  copy ' + (v.copy === 'b' ? 'B' : 'A'), x + tx, y + 24, { size: 13, maxW: tw });
        ui.text('from a ' + v.from.toLowerCase() + ' · ' + L.describe(S, v.gi, v.bases), x + tx, y + 42, { size: 10, bold: false, maxW: tw });
      }
      const bx0 = x + w - 6 - 3 * bw - 2 * gap;
      if (ui.btn(bx0, y + 13, bw, 38, 'Edit', { icon: narrow ? 'dna' : null, fill: pal.plum, size: 12 })) { if (v.full) genomeEditor(v); else editWindow(singleGene(v)); }
      if (ui.btn(bx0 + bw + gap, y + 13, bw, 38, 'Inject', { fill: pal.coral, size: 12 })) injectPick(v);
      if (ui.btn(bx0 + 2 * (bw + gap), y + 13, bw, 38, narrow ? '' : 'Delete', { icon: 'trash', fill: pal.grey, size: 12 })) {
        ui.confirm('Throw this beaker away?', (v.full ? 'The copy of ' + v.name + '\'s genome' : L.geneLabel(S, v.gi)) + ' goes down the sink.', 'Throw away', () => { L.removeVial(S, v); RB.audio.play('poof'); RB.game.save(); });
      }
    });
  }
  // Pick who gets the beaker. A single gene goes into one copy of the receiver's gene, A or B (the
  // copy it was taken from, unless you pick the other), or into both.
  const INTO = [['a', 'Copy A'], ['b', 'Copy B'], ['both', 'Both']];
  function injectPick(v) {
    const targets = caged().filter((c) => !c.mutant).map((c) => ({ c })).concat(S.eggs.map((e) => ({ e }))); // the vault's mutants are cooked through
    let into = v.copy === 'b' ? 'b' : 'a';
    ui.open({ draw() {
      const top = v.full ? 18 : 62;
      const box = ui.window(v.amalgam ? 'Make an amalgam' : v.full ? 'Clone ' + v.name : 'Inject ' + L.geneLabel(S, v.gi), 380, Math.min(ui.view.h - 16, 102 + top + Math.max(1, targets.length) * 62), {});
      if (!box) return;
      if (v.amalgam) ui.text('The receiver becomes an amalgam of the ' + v.amalgam.length + ' ' + L.poolWord(v.amalgam) + ', but keeps its own age. Pick one to preview.', box.x, box.y + 10, { size: 11, bold: false, maxW: box.w });
      else if (v.full) ui.text('The receiver becomes a clone of ' + v.name + ', but keeps its own age. Pick one to preview.', box.x, box.y + 10, { size: 11, bold: false, maxW: box.w });
      else {
        const what = { a: 'Only copy A of the receiver\'s gene is overwritten', b: 'Only copy B of the receiver\'s gene is overwritten', both: 'Both copies of the receiver\'s gene are overwritten' }[into];
        ui.text(what + (into === 'both' ? '.' : '; the other copy stays as it is.') + ' This beaker came from copy ' + (v.copy === 'b' ? 'B' : 'A') + '.', box.x, box.y + 10, { size: 11, bold: false, maxW: box.w });
        const bw = (box.w - 12) / 3;
        INTO.forEach(([id, label], i) => {
          if (ui.btn(box.x + i * (bw + 6), box.y + 20, bw, 30, label, { fill: into === id ? pal.ink : pal.soft, color: into === id ? pal.white : pal.ink, size: 12, flat: true })) { into = id; RB.audio.play('click'); }
        });
        if (GN.GENES[v.gi].chr === GN.Z_CHR) ui.text('A Z gene: a female has a single copy of it, and either button writes that copy.', box.x, box.y + 60, { size: 10, bold: false, color: pal.grey, maxW: box.w });
      }
      if (!targets.length) ui.text('Nobody in the cage, and no eggs at home.', box.x, box.y + top + 22, { size: 13 });
      ui.list('inj', box.x, box.y + top, box.w, box.h - top, targets.length, 62, (i, x, y, w) => {
        const tg = targets[i];
        ui.rect(x, y + 2, w - 6, 56, pal.soft, 10);
        if (tg.c) common.portrait(tg.c, x + 4, y + 6, 48, 48, { fill: pal.paper }); else RB.art.drawEgg(ui.ctx, x + 28, y + 30, 18, tg.e.col, tg.e.spot, tg.e.id);
        ui.text(tg.c ? tg.c.name : (tg.e.amalgam ? 'Amalgam egg' : 'Egg (' + tg.e.dad + ' × ' + tg.e.mom + ')'), x + 60, y + 26, { size: 13, maxW: w - 150 });
        ui.text(tg.c ? ST.kind(tg.c) : ST.eggReady(S, tg.e) ? 'ready to hatch' : 'ready in ' + Math.ceil(ST.eggLeft(S, tg.e)) + ' h', x + 60, y + 42, { size: 11, bold: false });
        if (ui.btn(x + w - 90, y + 12, 78, 36, 'Preview', { icon: 'eye', fill: pal.plum, size: 12 })) previewWindow(v, tg, into);
      });
    } });
  }
  // Two creatures side by side at the same scale, feet on the same ground, so a change of size or
  // proportion shows as it is.
  function drawPair(A, B, x, y, w, h, gap, opts) {
    const ctx = ui.ctx, t = ui.time;
    const poseA = RB.pose.animPose(A, { x: 0, y: 0, f: 1, time: t }), poseB = RB.pose.animPose(B, { x: 0, y: 0, f: 1, time: t });
    const ba = RB.pose.bounds(A, poseA), bb = RB.pose.bounds(B, poseB);
    const sc = Math.min((w - 12) / Math.max(ba.x1 - ba.x0, bb.x1 - bb.x0), (h - 14) / Math.max(-Math.min(ba.y0, bb.y0), 1));
    [[A, poseA, ba, x, pal.soft], [B, poseB, bb, x + w + gap, '#efe2f3']].forEach(([P, pose, b, bx, fill]) => {
      ui.rect(bx, y, w, h, fill, 10);
      ctx.save(); ui.rr(ctx, bx, y, w, h, 10); ctx.clip();
      ctx.fillStyle = 'rgba(35,49,74,0.12)'; ctx.fillRect(bx, y + h - 8, w, 8);
      ctx.translate(bx + w / 2 - (b.x0 + b.x1) / 2 * sc, y + h - 8); ctx.scale(sc, sc);
      RB.art.drawCreature(ctx, P, pose, opts || {});
      ctx.restore();
    });
  }
  // Before and after: the creature as it is and as it would be with this gene, its numbers and
  // what changes. Nothing happens until you press Inject.
  const STATS = [['power', 'Power'], ['speed', 'Speed'], ['tough', 'Toughness'], ['stamina', 'Stamina'], ['guts', 'Guts'], ['wits', 'Wits'], ['fury', 'Fury']];
  function previewWindow(v, tg, into) {
    const isEgg = !tg.c, target = tg.c || tg.e, pv = L.preview(S, v, target, isEgg, into), A = pv.before, B = pv.after;
    const fmt = (x) => (typeof x === 'string' ? x : Math.abs(x) >= 10 ? x.toFixed(0) : x.toFixed(2));
    const lines = [];
    if (pv.full) {
      if (pv.amalgam) lines.push(['The pooled DNA of ' + v.amalgam.length + ' ' + L.poolWord(v.amalgam) + ': an amalgam, at ' + (isEgg ? 'the egg\'s' : tg.c.name + '\'s') + ' age.', pal.plum]);
      else lines.push(['Whole genome of ' + v.name + ' (' + v.from + '): a clone, at ' + (isEgg ? 'the egg\'s' : tg.c.name + '\'s') + ' age.', pal.plum]);
      if (pv.tooOld) lines.push(['Too old for this body: ' + tg.c.name + ' would be retired at once.', pal.coral]);
      if (!isEgg && tg.c.person) lines.push([tg.c.name + ' stops being a person. Their house will stand empty.', pal.coral]);
    } else {
      const one = GN.isHemi(target.g, v.gi);
      lines.push([one ? 'Into its single copy of this Z gene.' : pv.into === 'both' ? 'Into both copies of the gene.' : 'Into copy ' + pv.into.toUpperCase() + ' only; copy ' + (pv.into === 'a' ? 'B' : 'A') + ' stays as it is.', pal.plum]);
      if (!pv.trait) lines.push(['This gene does nothing anyone can see.', pal.grey]);
      else {
        const name = pv.trait.known ? pv.trait.label : 'An unknown trait';
        lines.push([name + ': ' + fmt(pv.trait.from) + ' → ' + fmt(pv.trait.to), pv.trait.from === pv.trait.to || Math.abs(pv.trait.to - pv.trait.from) < 1e-3 ? pal.grey : pal.ink]);
      }
    }
    lines.push(['Weight: ' + common.fmtKg(A.weightKg) + ' → ' + common.fmtKg(B.weightKg) + (B.weightClass !== A.weightClass ? ' (' + RB.pheno.WEIGHT_CLASSES[B.weightClass][0] + 'weight)' : ''), B.weightClass !== A.weightClass ? pal.plum : pal.ink]);
    if (B.species.name !== A.species.name) lines.push(['Would look like: ' + B.species.name, pal.plum]);
    for (const o of B.odd) if (!A.odd.includes(o)) lines.push(['Gains ' + o, pal.teal]);
    for (const o of A.odd) if (!B.odd.includes(o)) lines.push(['Loses ' + o, pal.coral]);
    if (A.css.body !== B.css.body || A.css.wing !== B.css.wing || A.css.tail !== B.css.tail) lines.push(['Its colours change.', pal.ink]);
    ui.open({ draw() {
      const box = ui.window('Preview: ' + (isEgg ? 'the egg' : tg.c.name), 440, 520, {});
      if (!box) return;
      const H = box.h, ph = clamp(H - 30 - (7 * 15 + 12) - lines.length * 15 - 28 - 52, 56, 190), pw = (box.w - 36) / 2;
      const opts = isEgg ? {} : common.drawOpts(tg.c);
      drawPair(A, B, box.x, box.y, pw, ph, 36, opts);
      ui.icon('right', box.x + box.w / 2, box.y + ph / 2, 22, pal.plum);
      let y = box.y + ph + 14;
      ui.text(isEgg ? 'Hatches as' : 'Now', box.x + pw / 2, y, { size: 12, align: 'center' });
      ui.text(pv.amalgam ? 'The amalgam' : pv.full ? 'The clone' : isEgg ? 'With this gene' : 'After the injection', box.x + pw + 36 + pw / 2, y, { size: 12, align: 'center', color: pal.plum });
      y += 8;
      // the numbers: now, a bar for after, after, and the change
      for (const st of STATS) {
        const a = A.rate[st[0]], b = B.rate[st[0]], d = b - a, cap = Math.max((A.rateCap || {})[st[0]] || 100, (B.rateCap || {})[st[0]] || 100);
        ui.text(st[1], box.x, y + 11, { size: 11, bold: false });
        ui.text(String(a), box.x + 104, y + 11, { size: 11, align: 'right', color: pal.grey });
        ui.bar(box.x + 112, y + 4, box.w - 112 - 84, 8, b / cap, d > 0 ? pal.teal : d < 0 ? pal.coral : pal.grey);
        ui.text(String(b), box.x + box.w - 44, y + 11, { size: 11, align: 'right' });
        if (d) ui.text((d > 0 ? '+' : '') + d, box.x + box.w, y + 11, { size: 11, align: 'right', color: d > 0 ? pal.teal : pal.coral });
        y += 15;
      }
      y += 4;
      for (const ln of lines) { ui.text(ln[0], box.x, y + 11, { size: 11, color: ln[1], maxW: box.w }); y += 15; }
      ui.text(isEgg ? 'The egg takes the ' + (pv.full ? 'genome' : 'gene') + ' and hatches as usual.' : tg.c.name + ' will be worn out for today, but not hurt.' + (pv.full ? ' The beaker is kept.' : ''), box.x, y + 13, { size: 11, bold: false, color: pal.grey, maxW: box.w });
      const by = box.y + box.h - 42, half = (box.w - 8) / 2;
      if (ui.btn(box.x, by, half, 40, 'Back', { fill: pal.grey, key: 'Escape' })) { ui.close(); return; }
      const fee = L.feeOf(S, pv.full ? 'clone' : 'inject');
      if (ui.btn(box.x + half + 8, by, half, 40, (pv.amalgam ? 'Make it' : pv.full ? 'Make the clone' : 'Inject') + (fee ? ' · $' + fee : ''), { icon: 'beaker', fill: pal.coral, key: 'Enter', disabled: S.money < fee })) {
        const why = L.pay(S, pv.full ? 'clone' : 'inject');
        if (why) { ui.toast(why, pal.coral); return; }
        L.inject(S, v, target, isEgg, into);
        common.award(S, 'inject'); if (pv.amalgam) common.award(S, 'amalgam'); else if (pv.full) common.award(S, 'clone'); common.checkAch(S); RB.audio.play('poof');
        ui.closeAll();
        ui.toast(isEgg ? 'The egg glows for a moment.' : tg.c.name + (pv.amalgam ? ' shudders, and is now ' + (/^[aeiou]/i.test(ST.kind(tg.c)) ? 'an ' : 'a ') + ST.kind(tg.c).toLowerCase() + '.' : ' shudders, and changes.'), pal.plum);
        RB.game.save();
      }
    } });
  }
  // Something the CRISPR bench can edit: four bases of one gene, written back by commit().
  const singleGene = (v) => ({ id: v.id, gi: v.gi, bases: v.bases, commit() {} });
  // Edit a gene inside a whole-genome beaker: pick it on the chromosome grid, pick a copy.
  function genomeEditor(v) {
    let sel = -1, copy = 'a';
    ui.open({ draw() {
      const box = ui.window('Genome of ' + v.name, 720, 560, {});
      if (!box) return;
      const g = L.vialGenome(v), detailH = 86;
      genomeGrid(g, box.x, box.y, box.w, box.h - detailH - 6, sel, (gi) => { sel = gi; copy = 'a'; });
      const dy = box.y + box.h - detailH;
      ui.rect(box.x, dy, box.w, detailH, pal.paper, 10);
      if (sel < 0) { ui.para('Tap any gene in this copy of ' + v.name + '\'s genome to edit it. The changes go into every clone made from it.', box.x + 8, dy + 6, box.w - 16, { size: 12 }); return; }
      const hemi = GN.isHemi(g, sel);
      if (hemi) copy = 'a';
      ui.text(L.geneLabel(S, sel), box.x + 8, dy + 18, { size: 14, maxW: box.w - 200 });
      ui.text(L.describe(S, sel, GN.getGeneBases(g, sel, copy)), box.x + 8, dy + 36, { size: 11, bold: false, maxW: box.w - 16 });
      const bw = Math.min(90, (box.w - 24) / 3), by = dy + 46;
      if (ui.btn(box.x + 8, by, bw, 32, 'Copy A', { fill: copy === 'a' ? pal.ink : pal.soft, color: copy === 'a' ? pal.white : pal.ink, size: 12, flat: true })) copy = 'a';
      if (ui.btn(box.x + 14 + bw, by, bw, 32, 'Copy B', { fill: copy === 'b' ? pal.ink : pal.soft, color: copy === 'b' ? pal.white : pal.ink, size: 12, flat: true, disabled: hemi })) copy = 'b';
      if (ui.btn(box.x + box.w - bw - 8, by, bw, 32, 'Edit', { icon: 'dna', fill: pal.plum, size: 12 })) editWindow(L.genomeGene(v, sel, copy));
    } });
  }
  // Choose which base to change and to what, then play the cut.
  // With the mini-game switched off (Settings), an edit applies at once and the bench stays open.
  const miniGame = () => RB.game.settings.crispr !== false;
  function editNow(v, pos, to) {
    const why = L.pay(S, 'edit');
    if (why) { ui.toast(why, pal.coral); return; }
    L.edit(v, pos, to); if (v.commit) v.commit();
    common.award(S, 'crispr'); RB.audio.play('good'); RB.game.save();
  }
  function editWindow(v) {
    let pos = 0, to = (v.bases[0] + 1) % 4;
    ui.open({ draw() {
      const box = ui.window('CRISPR bench', 340, 330, {});
      if (!box) return;
      ui.text(L.geneLabel(S, v.gi), box.x, box.y + 12, { size: 14, maxW: box.w });
      ui.text('Now: ' + L.describe(S, v.gi, v.bases), box.x, box.y + 30, { size: 11, bold: false, maxW: box.w });
      const s = 44, x0 = box.x + (box.w - (s * 4 + 30)) / 2;
      for (let i = 0; i < 4; i++) {
        const x = x0 + i * (s + 10), y = box.y + 44;
        if (i === pos) ui.rect(x - 4, y - 4, s + 8, s + 8, pal.ink, 10);
        ui.rect(x, y, s, s, BASE_COL[v.bases[i]], 8); ui.text(BASES[v.bases[i]], x + s / 2, y + s / 2 + 1, { size: 24, color: pal.white, align: 'center', base: 'middle' });
        if (ui.tapIn(x, y, s, s)) { pos = i; to = (v.bases[i] + 1) % 4; }
      }
      ui.text('Change base ' + (pos + 1) + ' to:', box.x, box.y + 118, { size: 12 });
      for (let k = 0; k < 4; k++) {
        const x = x0 + k * (s + 10), y = box.y + 126, same = k === v.bases[pos];
        ui.rect(x, y, s, 36, same ? pal.soft : BASE_COL[k], 8); ui.text(BASES[k], x + s / 2, y + 19, { size: 18, color: same ? pal.grey : pal.white, align: 'center', base: 'middle' });
        if (k === to && !same) { ui.ctx.strokeStyle = pal.ink; ui.ctx.lineWidth = 3; ui.rr(ui.ctx, x - 2, y - 2, s + 4, 40, 9); ui.ctx.stroke(); }
        if (!same && ui.tapIn(x, y, s, 36)) to = k;
      }
      const after = v.bases.slice(); after[pos] = to;
      ui.text('After: ' + L.describe(S, v.gi, after), box.x, box.y + 184, { size: 11, bold: false, maxW: box.w });
      const ef = L.feeOf(S, 'edit');
      ui.text('A is worth 0, C 1, G 2, T 3; in colour genes the first letter weighs most. ' + (ef ? 'Each cut costs $' + ef + '.' : 'Cuts are free.'), box.x, box.y + 202, { size: 10, bold: false, maxW: box.w, color: pal.grey });
      const game = miniGame();
      ui.text(game ? 'Each cut is a small mini-game. You can switch it off in Settings.' : 'Mini-game off (Settings): edits apply at once.', box.x, box.y + 218, { size: 10, bold: false, maxW: box.w, color: pal.plum });
      if (ui.btn(box.x, box.y + box.h - 46, box.w, 44, (game ? 'Cut' : 'Edit') + (ef ? ' · $' + ef : ''), { icon: 'dna', fill: pal.plum, disabled: to === v.bases[pos] || S.money < ef })) {
        if (game) { const why = L.pay(S, 'edit'); if (why) ui.toast(why, pal.coral); else { ui.close(); cutGame(v, pos, to); } } // paid when the cut starts
        else { editNow(v, pos, to); to = (v.bases[pos] + 1) % 4; ui.toast('Base ' + (pos + 1) + ' is now ' + BASES[v.bases[pos]] + '.', pal.teal); }
      }
    } });
  }
  // The cut: a ring of bases turns under the blade. Cut when the next letter of the guide is
  // under it. Five good cuts make the edit; three bad ones scramble another base instead.
  function cutGame(v, pos, to) {
    const r = new Rng((Date.now() ^ v.id * 7919) >>> 0), N = 12, need = 5;
    const guide = L.guide(r, need), ring = [];
    for (let i = 0; i < N; i++) ring.push(r.int(0, 3));
    const ensure = (base) => { if (ring.filter((x) => x === base).length < 2) { ring[r.int(0, N - 1)] = base; ring[r.int(0, N - 1)] = base; } };
    ensure(guide[0]);
    let ang = 0, idx = 0, strikes = 0, flash = 0, good = true, done = 0;
    const under = () => { const a = ((-Math.PI / 2 - ang) % TAU + TAU) % TAU; return Math.floor(a / (TAU / N) + 0.5) % N; };
    ui.open({ draw(u, dt) {
      const v2 = ui.view, box = ui.window('Cut on the guide', 340, Math.min(v2.h - 16, 470), { close: false });
      const ctx = ui.ctx, cx = box.x + box.w / 2, R = Math.min(105, (box.h - 190) / 2), cy = box.y + 62 + R;
      flash = Math.max(0, flash - dt * 4);
      if (!done) ang += dt * (1.5 + idx * 0.28);
      // the guide
      for (let i = 0; i < need; i++) {
        const x = cx - (need * 30) / 2 + i * 30;
        ui.rect(x, box.y, 26, 26, i < idx ? pal.soft : BASE_COL[guide[i]], 6); ui.text(BASES[guide[i]], x + 13, box.y + 14, { size: 15, color: i < idx ? pal.grey : pal.white, align: 'center', base: 'middle' });
        if (i === idx && !done) { ctx.strokeStyle = pal.ink; ctx.lineWidth = 3; ui.rr(ctx, x - 2, box.y - 2, 30, 30, 7); ctx.stroke(); }
      }
      // the ring and the blade
      ctx.strokeStyle = pal.soft; ctx.lineWidth = 34; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();
      const u0 = under();
      for (let i = 0; i < N; i++) {
        const a = ang + i * TAU / N, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
        ctx.fillStyle = BASE_COL[ring[i]]; ctx.beginPath(); ctx.arc(x, y, i === u0 ? 17 : 14, 0, TAU); ctx.fill();
        ui.text(BASES[ring[i]], x, y + 1, { size: 14, color: pal.white, align: 'center', base: 'middle' });
      }
      ctx.fillStyle = flash > 0 ? (good ? pal.teal : pal.coral) : pal.ink;
      ctx.beginPath(); ctx.moveTo(cx - 12, cy - R - 34); ctx.lineTo(cx + 12, cy - R - 34); ctx.lineTo(cx, cy - R - 16); ctx.closePath(); ctx.fill();
      ui.icon('beaker', cx, cy, 44, pal.teal);
      for (let i = 0; i < 3; i++) ui.icon('close', cx - 24 + i * 24, cy + R + 34, 12, i < strikes ? pal.coral : pal.soft);
      const by = box.y + box.h - 52;
      if (done) {
        ui.text(done > 0 ? 'A clean edit.' : 'The blade slipped: another base changed.', cx, by - 8, { size: 13, align: 'center', color: done > 0 ? pal.teal : pal.coral });
        if (ui.btn(box.x, by, box.w, 48, 'OK', { key: 'Enter' })) { ui.close(); RB.game.save(); }
        return;
      }
      if (ui.btn(box.x, by, box.w, 48, 'CUT', { fill: pal.coral, key: 'Space', size: 18 }) || ui.tapIn(cx - R - 20, cy - R - 20, R * 2 + 40, R * 2 + 40)) {
        flash = 1;
        if (ring[u0] === guide[idx]) {
          good = true; idx++; RB.audio.play('good'); ring[u0] = r.int(0, 3);
          if (idx >= need) { done = 1; L.edit(v, pos, to); v.commit(); common.award(S, 'crispr'); RB.audio.play('win'); } else ensure(guide[idx]);
        } else { good = false; strikes++; RB.audio.play('bad'); if (strikes >= 3) { done = -1; L.offTarget(v, pos, r); v.commit(); } }
      }
    } });
  }

  function fossils(b0) {
    // mysterious bones first: the DNA of some bird of today, read and brought back as an egg
    const nb = ST.count(S, 'bones'), byh = 64;
    ui.rect(b0.x, b0.y, b0.w - 6, byh - 6, pal.paper, 10);
    ui.icon('skull', b0.x + 28, b0.y + 29, 26, nb ? '#b9a98a' : pal.grey);
    ui.text('Mysterious bones' + (S.sandbox ? ' · endless' : ' x' + nb), b0.x + 60, b0.y + 22, { size: 14, maxW: b0.w - 190 });
    ui.text('Not fossils: read the DNA and bring back whatever bird they were' + (S.sandbox ? '.' : ' ($' + L.BONES_FEE + ').'), b0.x + 60, b0.y + 40, { size: 11, bold: false, maxW: b0.w - 190 });
    if (ui.btn(b0.x + b0.w - 120, b0.y + 9, 108, 38, 'Read DNA', { size: 13, fill: pal.teal, disabled: !nb || (!S.sandbox && S.money < L.BONES_FEE) })) {
      const res = L.readBones(S);
      if (res.err) ui.toast(res.err, pal.coral);
      else { common.award(S, 'bones'); RB.audio.play('zap'); ui.message('Back from the bones', 'The DNA belongs to ' + (/^[aeiou]/i.test(res.name) ? 'an ' : 'a ') + res.name.toLowerCase() + '.\n\nAn egg with the extracted DNA has gone to your yard: the bird those bones once were, alive again.', null, { head: pal.teal }); ui.toast('An egg with the extracted DNA is now in your yard.', pal.teal); RB.game.save(); }
    }
    const b = { x: b0.x, y: b0.y + byh, w: b0.w, h: b0.h - byh };
    const sets = Object.keys(IT.FOSSILS);
    ui.para(S.sandbox ? 'Sandbox: every fossil is complete. Rebuild any of them as often as you like, free: each one is an egg sent to your coop.' : 'Fossil fragments turn up on the islands out at sea and under the dust at the Bone Quarry. Four of a kind and $' + L.REBUILD_COST + ' rebuild the animal as an egg, sent to your coop.', b.x + 4, b.y, b.w - 8, { size: 12 });
    ui.list('fossils', b.x, b.y + 40, b.w, b.h - 40, sets.length, 60, (i, x, y, w) => {
      const id = sets[i], n = L.fragments(S, id);
      ui.rect(x, y + 2, w - 6, 54, pal.paper, 10);
      ui.icon('skull', x + 28, y + 29, 26, n ? pal.ink : pal.grey);
      ui.text(IT.FOSSILS[id], x + 60, y + 24, { size: 14 });
      for (let k = 0; k < L.FRAGMENTS; k++) ui.rect(x + 60 + k * 20, y + 34, 16, 10, k < n ? pal.plum : pal.soft, 4);
      if (S.sandbox) ui.text('∞', x + 146, y + 44, { size: 13 });
      else if (n > L.FRAGMENTS) ui.text('+' + (n - L.FRAGMENTS), x + 146, y + 44, { size: 11 });
      if (ui.btn(x + w - 100, y + 10, 88, 38, 'Rebuild', { size: 13, fill: pal.plum, disabled: n < L.FRAGMENTS || (!S.sandbox && S.money < L.REBUILD_COST) })) {
        const msg = L.rebuild(S, id);
        if (msg) ui.toast(msg, pal.coral); else { common.award(S, 'fossil'); RB.audio.play('zap'); ui.message('It lives', 'An egg is on its way to your coop. It hatches in two mornings.', null, { head: pal.plum }); RB.game.save(); }
      }
    });
  }

  // ---- the Guide: how genes work, then every kind of gene and what it does, grouped by body part.
  // Built into lines for the width it is shown at; the Genome tab's info button jumps to an entry.
  const GROW = 18;
  let guideCache = null, guideJump = null, guideMark = null;
  function guideRows(w) {
    if (guideCache && guideCache.w === w) return guideCache;
    const rows = [], at = {}, wrap = (txt) => ui.wrap(txt, w - 24, 12, false);
    rows.push({ head: 'How genes work' });
    for (const [t, txt] of L.GUIDE_INTRO) { rows.push({ title: t }); for (const ln of wrap(txt)) rows.push({ line: ln }); rows.push({}); }
    let grp = null;
    for (const e of L.guideEntries()) {
      if (e.group !== grp) { grp = e.group; rows.push({ head: e.groupName }); }
      at[e.id] = rows.length;
      rows.push({ title: e.label, how: e.how, id: e.id });
      for (const ln of wrap(e.text)) rows.push({ line: ln, id: e.id });
      rows.push({});
    }
    guideCache = { w, rows, at };
    return guideCache;
  }
  function guideTab(b) {
    ui.text('What every kind of gene does. In the Genome tab, the ? button on a gene jumps to it here.', b.x + 4, b.y + 14, { size: 12, bold: false, maxW: b.w - 8 });
    const lw = b.w, G = guideRows(lw), id = 'guide' + lw, top = b.y + 24;
    if (guideJump) { // scroll so that entry is at the top, and mark it for a moment
      ui.scroll[id] = { y: Math.max(0, (G.at[guideJump] - 1) * GROW), grab: null };
      guideMark = { id: guideJump, until: t + 2.5 }; guideJump = null;
    }
    if (guideMark && t > guideMark.until) guideMark = null;
    ui.rect(b.x, top, b.w, b.h - 24, pal.paper, 10);
    ui.list(id, b.x, top + 4, lw, b.h - 32, G.rows.length, GROW, (i, x, y, w) => {
      const r = G.rows[i];
      if (guideMark && r.id === guideMark.id) ui.rect(x + 4, y, w - 14, GROW, '#d8efe9', 0);
      if (r.head) ui.text(r.head, x + 10, y + 15, { size: 14, color: pal.plum });
      else if (r.title) {
        ui.text(r.title, x + 12, y + 14, { size: 13, maxW: w * 0.5 });
        if (r.how) ui.text(r.how, x + w - 14, y + 14, { size: 10, bold: false, color: pal.teal, align: 'right', maxW: w * 0.5 - 20 });
      } else if (r.line) ui.text(r.line, x + 12, y + 13, { size: 12, bold: false });
    });
  }

  // ---- the amalgam chamber (lab.js: amalgamate). Birds from the truck go into a tall glass chamber and
  // walk about in it, with the same physics as the yard. Seal it and it scans them (a green line sweeping
  // down and up), lifts them in its field while their DNA streams up a pipe into the flask on top, then
  // sets them down: one beaker holding all of them, ready to inject.
  const DT = RB.fight.DT;
  const CH_T = { seal: 0.7, scan: 2.6, pool: 3.2, open: 1.3 };
  let ch = null;
  function chamberReset() {
    if (ch) for (const e of ch.birds) e.rag.remove();
    const w = new RB.physics.World();
    const floor = w.box(-9000, 0, 9000, 900), lw = w.box(-9000, -9000, -200, 900), rw = w.box(200, -9000, 9000, 900), top = w.box(-9000, -12000, 9000, -400);
    ch = { w, floor, lw, rw, top, birds: [], W: 400, H: 220, aspect: 1.6, z: 0, phase: 'idle', pt: 0, acc: 0, vial: null, bits: [], fill: 0, cols: [], rng: new Rng((Date.now() ^ 0x5eed) >>> 0), scanY: 0 };
  }
  function shiftRag(rag, dx, dy) {
    for (const p of rag.parts) { p.x += dx; p.ox += dx; p.y += dy; p.oy += dy; }
    for (const leg of rag.legs) { if (leg.sw) { leg.sw.x0 += dx; leg.sw.x1 += dx; } if (leg.from) { leg.from.x += dx; leg.from.y += dy; } }
  }
  // The chamber grows with the biggest bird in it, and is as wide as the room on screen allows.
  function chamberSize() {
    let h = 30, len = 0;
    for (const e of ch.birds) { h = Math.max(h, e.h); len += e.w; }
    ch.H = Math.max(80, h * 1.45); ch.W = Math.max(ch.H * ch.aspect, len * 1.4 + 40); ch.H = Math.max(ch.H, ch.W / ch.aspect); // it fills the glass
    ch.lw.x1 = -ch.W / 2; ch.rw.x0 = ch.W / 2; ch.top.y1 = -ch.H;
  }
  function chamberAdd(c) {
    if (c.mutant) { ui.toast(c.name + ': ' + L.COOKED, pal.coral); RB.audio.play('error'); return; }
    const P = ST.pheno(c), b = RB.pose.bounds(P, RB.pose.animPose(P, { x: 0, y: 0, f: 1, time: 0 }));
    const e = { c, P, h: -b.y0, w: b.x1 - b.x0, t: ch.rng.range(0.6, 1.8), vx: 0 };
    ch.birds.push(e); chamberSize();
    const x = clamp(ch.rng.range(-0.35, 0.35) * ch.W, -ch.W / 2 + e.w, ch.W / 2 - e.w);
    e.rag = new RB.creature.Rag(ch.w, P, x, 0, ch.rng.chance(0.5) ? 1 : -1);
    shiftRag(e.rag, 0, -Math.min(ch.H * 0.5, ch.H - e.h - 4)); e.rag.knockdown(0.5); // dropped in through the hatch
    RB.audio.play('poof');
  }
  function chamberDrop(e) { e.rag.remove(); ch.birds.splice(ch.birds.indexOf(e), 1); chamberSize(); RB.audio.play('click'); }
  const inChamber = (c) => ch.birds.some((e) => e.c === c);
  function chamberRun() {
    const list = ch.birds.map((e) => e.c), why = L.chamberCheck(list);
    if (why) { ui.toast(why, pal.coral); return; }
    const vial = L.amalgamate(S, list, S._rng);
    if (typeof vial === 'string') { ui.toast(vial, pal.coral); return; }
    ch.vial = vial; ch.phase = 'seal'; ch.pt = 0; ch.fill = 0; ch.bits = []; ch.cols = ch.birds.map((e) => e.P.css.body);
    RB.audio.play('zap'); RB.game.save();
  }
  function chamberThink(e, dt) {
    const rag = e.rag;
    if (ch.phase !== 'idle' && ch.phase !== 'done') { rag.vxDes = 0; return; }
    if (rag.state !== 'stand') { rag.vxDes = 0; return; }
    e.t -= dt;
    if (e.t <= 0) { e.t = ch.rng.range(0.8, 2.8); e.vx = ch.rng.chance(0.3) ? 0 : e.h * ch.rng.range(0.5, 1.2) * (ch.rng.chance(0.5) ? 1 : -1); }
    const lim = ch.W / 2 - e.w * 0.6, x = rag.midX();
    if ((x > lim && e.vx > 0) || (x < -lim && e.vx < 0)) e.vx = -e.vx;
    rag.vxDes = e.vx;
  }
  function chamberUpdate(dt) {
    if (!ch) return;
    for (const e of ch.birds.slice()) {
      if (!caged().includes(e.c)) { chamberDrop(e); continue; }
      if (e.P !== ST.pheno(e.c)) { chamberDrop(e); chamberAdd(e.c); continue; } // changed (an injection, say): in again as it is now
      chamberThink(e, dt);
    }
    // the run: seal, scan, pool (they float while their DNA streams up), open
    if (ch.phase !== 'idle' && ch.phase !== 'done') {
      ch.pt += dt;
      const P = ch.phase;
      if (P === 'scan') { ch.scanY = (Math.sin((ch.pt / CH_T.scan) * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5); if (Math.floor(ch.pt * 3) !== Math.floor((ch.pt - dt) * 3)) RB.audio.play('tick'); }
      if (P === 'pool') {
        ch.birds.forEach((e, i) => {
          if (ch.rng.chance(dt * 12)) ch.bits.push({ x: e.rag.midX(), y: e.rag.midY(), t: 0, d: ch.rng.range(0.7, 1.1), col: ch.cols[i], ph: ch.rng.range(0, TAU), side: ch.rng.range(-1, 1) });
        });
      }
      if (ch.pt >= CH_T[P]) {
        ch.pt = 0;
        if (P === 'seal') ch.phase = 'scan';
        else if (P === 'scan') { ch.phase = 'pool'; for (const e of ch.birds) e.rag.knockdown(1e6); RB.audio.play('zap'); }
        else if (P === 'pool') { ch.phase = 'open'; for (const e of ch.birds) { e.rag.state = 'down'; e.rag.stateT = 0; e.rag.downDur = 0.7; } RB.audio.play('good'); }
        else if (P === 'open') { ch.phase = 'done'; RB.audio.play('win'); common.checkAch(S); chamberResult(ch.vial); }
      }
    }
    for (const b of ch.bits) b.t += dt / b.d;
    const n0 = ch.bits.length;
    ch.bits = ch.bits.filter((b) => b.t < 1);
    ch.fill = Math.min(1, ch.fill + (n0 - ch.bits.length) * 0.006);
    if (ch.phase === 'open' || ch.phase === 'done') ch.fill = Math.max(ch.fill, Math.min(1, ch.fill + dt * 0.8));
    // the physics, in fixed steps; in the field they hang in mid-air, bobbing
    ch.acc = Math.min(ch.acc + dt, 0.1);
    while (ch.acc >= DT) {
      for (const e of ch.birds) e.rag.control(DT);
      if (ch.phase === 'pool') {
        ch.birds.forEach((e, i) => {
          const hy = -ch.H * 0.42 + Math.sin(t * 2 + i * 1.7) * ch.H * 0.04 + e.h * 0.2, my = e.rag.midY();
          for (const p of e.rag.parts) { if (!p.im) continue; p.vy += (-ch.w.g + (hy - my) * 9 - p.vy * 3) * DT; p.vx -= p.vx * 2 * DT; }
        });
      }
      ch.w.step(DT);
      for (const e of ch.birds) e.rag.post();
      for (const e of ch.birds) { const m = e.w * 0.5 + 2, x = e.rag.midX(); if (x < -ch.W / 2 + m) shiftRag(e.rag, -ch.W / 2 + m - x, 0); else if (x > ch.W / 2 - m) shiftRag(e.rag, ch.W / 2 - m - x, 0); }
      ch.acc -= DT;
    }
  }
  // What came out: the beaker, the creature its genome makes, and where to go from here.
  function chamberResult(vial) {
    const P = RB.pheno.express(L.vialGenome(vial));
    ui.open({ draw() {
      const box = ui.window('The pooled beaker', 400, 330, {});
      if (!box) return;
      ui.rect(box.x, box.y, 130, 150, '#efe2f3', 12);
      common.portrait({ P }, box.x + 6, box.y + 6, 118, 138, { fill: '#efe2f3' });
      const tx = box.x + 142, tw = box.w - 142;
      ui.text(vial.name, tx, box.y + 18, { size: 14, maxW: tw });
      ui.para('The DNA of ' + vial.amalgam.length + ' ' + L.poolWord(vial.amalgam) + ', dealt out evenly in one genome: ' + vial.amalgam.map((d) => d.name + ' (' + d.kind.toLowerCase() + ')').join(', ') + '.', tx, box.y + 24, tw, { size: 11, bold: false });
      ui.text('Looks like: ' + P.species.name + ' · ' + common.fmtKg(P.weightKg), tx, box.y + 128, { size: 11, color: pal.plum, maxW: tw });
      if (P.odd.length) ui.text('With: ' + P.odd.join(', '), tx, box.y + 144, { size: 11, color: pal.teal, maxW: tw });
      ui.para('It is in your beakers. Inject it into a creature or an egg to make an amalgam' + (L.feeOf(S, 'clone') ? ' ($' + L.feeOf(S, 'clone') + ', like a clone)' : '') + '. The beaker is kept, so you can make more than one. Everyone who went in is worn out for today, not hurt.', box.x, box.y + 162, box.w, { size: 11, bold: false, color: pal.grey });
      const by = box.y + box.h - 44, half = (box.w - 8) / 2;
      if (ui.btn(box.x, by, half, 42, 'Keep it', { fill: pal.grey, key: 'Escape' })) { ui.close(); return; }
      if (ui.btn(box.x + half + 8, by, half, 42, 'Inject...', { icon: 'beaker', fill: pal.coral, key: 'Enter' })) { ui.close(); injectPick(vial); }
    } });
  }
  function chamberTab(b) {
    if (!ch) chamberReset();
    const list = caged(), busy = ch.phase !== 'idle' && ch.phase !== 'done', narrow = b.w < 520;
    // the truck: tap a creature to put it in (or take it out). Birds and people, as many as you like;
    // when the truck holds more than the strip shows, arrows page through them.
    if (!list.length) ui.text('Bring birds (or people) in the truck to put them in the chamber.', b.x + 4, b.y + 28, { size: 13, maxW: b.w - 8 });
    const room = b.w - (narrow ? 64 : 120), ctx0 = ui.ctx, per = Math.max(1, Math.floor((room + 4) / 50));
    const paged = list.length > per, slots = paged ? Math.max(1, Math.floor((room - 64 + 4) / 50)) : per, pages = Math.ceil(list.length / slots);
    ch.page = clamp(ch.page || 0, 0, pages - 1);
    const sx0 = b.x + (paged ? 32 : 0);
    if (paged) {
      if (ui.btn(b.x, b.y + 8, 28, 30, '', { icon: 'left', fill: pal.soft, iconCol: pal.ink, flat: true, disabled: ch.page <= 0 })) ch.page--;
      if (ui.btn(sx0 + slots * 50, b.y + 8, 28, 30, '', { icon: 'right', fill: pal.soft, iconCol: pal.ink, flat: true, disabled: ch.page >= pages - 1 })) ch.page++;
    }
    list.slice(ch.page * slots, ch.page * slots + slots).forEach((c, i) => {
      const x = sx0 + i * 50;
      const on = inChamber(c);
      ui.rect(x, b.y, 46, 46, on ? pal.teal : pal.soft, 10);
      common.portrait(c, x + 3, b.y + 3, 40, 40, { fill: pal.paper });
      if (on) { ctx0.fillStyle = pal.teal; ctx0.beginPath(); ctx0.arc(x + 40, b.y + 6, 8, 0, TAU); ctx0.fill(); ui.icon('check', x + 40, b.y + 6, 10, pal.white); }
      if (!busy && ui.tapIn(x, b.y, 46, 46)) {
        if (on) chamberDrop(ch.birds.find((e) => e.c === c));
        else chamberAdd(c);
      }
    });
    ui.text(String(ch.birds.length), b.x + b.w - 4, b.y + 22, { size: 15, align: 'right', color: pal.ink });
    ui.text('in the chamber', b.x + b.w - 4, b.y + 38, { size: 10, align: 'right', bold: false, color: pal.grey });
    // the room: dark machinery, the flask on top, the glass chamber
    const a = { x: b.x, y: b.y + 54, w: b.w, h: b.h - 54 - 56 }, ctx = ui.ctx;
    ui.rect(a.x, a.y, a.w, a.h, '#22303f', 12);
    // the glass is at most about three times as wide as it is tall: machinery fills the sides
    const fh = clamp(a.h * 0.24, 50, 96), th = a.h - fh - 14, tw = Math.min(a.w - 28, th * 3), tk = { x: a.x + (a.w - tw) / 2, y: a.y + fh + 6, w: tw, h: th };
    for (const side of [-1, 1]) { // gauges and coils either side of the glass
      const sw = (a.w - tw) / 2 - 22;
      if (sw < 30) continue;
      const sx = side < 0 ? a.x + 12 : tk.x + tk.w + 10;
      ui.rect(sx, tk.y + 8, sw, tk.h - 16, '#2b3a4b', 8);
      const gx = sx + sw / 2, gr = Math.min(sw * 0.32, 22, (tk.h - 16) * 0.17);
      for (let k = 0; k < 2; k++) {
        const gy = tk.y + 8 + (tk.h - 16) * (0.28 + k * 0.42);
        ctx.fillStyle = '#e8efe9'; ctx.beginPath(); ctx.arc(gx, gy, gr, 0, TAU); ctx.fill();
        const busyNow = ch.phase !== 'idle' && ch.phase !== 'done', ang = Math.PI * 0.75 + (busyNow ? 1.2 + Math.sin(t * (5 + k * 3) + side) * 0.35 : 0.25 + k * 0.2) * Math.PI;
        ctx.strokeStyle = pal.coral; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + Math.cos(ang) * gr * 0.8, gy + Math.sin(ang) * gr * 0.8); ctx.stroke();
      }
      ctx.fillStyle = '#566577'; ctx.fillRect(side < 0 ? sx + sw - 2 : sx - 12, tk.y + tk.h * 0.5 - 4, 14, 8); // a pipe into the glass
    }
    ch.aspect = Math.max(0.6, (tk.w - 16) / Math.max(40, tk.h - 18)); chamberSize();
    const zT = Math.min((tk.w - 16) / ch.W, (tk.h - 18) / ch.H);
    ch.z = ch.z ? ch.z + (zT - ch.z) * Math.min(1, dtLast * 6) : zT;
    const z = ch.z, ox = tk.x + tk.w / 2, oy = tk.y + tk.h - 10;
    const toS = (wx, wy) => [ox + wx * z, oy + wy * z];
    // pipes and the flask
    const fx = tk.x + tk.w / 2, fy = a.y + fh * 0.55, fr = fh * 0.36;
    ctx.fillStyle = '#566577'; ctx.fillRect(fx - 5, fy + fr * 0.6, 10, tk.y - fy - fr * 0.6 + 4);
    ctx.fillStyle = '#3a4757'; ctx.fillRect(tk.x - 6, tk.y - 8, tk.w + 12, 12);
    // the flask: a round glass bulb with a neck, filling with the colours of every bird in it
    ctx.save(); ctx.beginPath(); ctx.arc(fx, fy, fr, 0, TAU); ctx.rect(fx - fr * 0.28, fy - fr * 1.45, fr * 0.56, fr); ctx.fillStyle = 'rgba(210,235,240,0.18)'; ctx.fill(); ctx.clip();
    if (ch.fill > 0 && ch.cols.length) {
      const top = fy + fr - ch.fill * fr * 2.1, n = ch.cols.length, bh = (fy + fr - top) / n;
      for (let i = 0; i < n; i++) { ctx.fillStyle = ch.cols[i]; ctx.beginPath(); const y0 = top + i * bh; ctx.moveTo(fx - fr * 1.2, y0 + Math.sin(t * 3 + i) * 3); for (let k = 0; k <= 12; k++) ctx.lineTo(fx - fr * 1.2 + k * fr * 0.2, y0 + Math.sin(t * 3 + i + k * 0.6) * 3); ctx.lineTo(fx + fr * 1.2, fy + fr + 4); ctx.lineTo(fx - fr * 1.2, fy + fr + 4); ctx.fill(); }
      if (ch.phase === 'done') { ctx.fillStyle = 'rgba(255,255,255,' + (0.25 + 0.15 * Math.sin(t * 4)) + ')'; ctx.fillRect(fx - fr, fy - fr * 1.5, fr * 2, fr * 3); }
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(230,245,250,0.85)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(fx, fy, fr, -Math.PI / 2 + 0.36, Math.PI * 1.5 - 0.36); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(fx - fr * 0.28, fy - fr * 0.94); ctx.lineTo(fx - fr * 0.28, fy - fr * 1.45); ctx.moveTo(fx + fr * 0.28, fy - fr * 0.94); ctx.lineTo(fx + fr * 0.28, fy - fr * 1.45); ctx.stroke();
    if (ch.vial && ch.phase === 'done') ui.text(narrow ? 'Pooled!' : 'Pooled: ' + ch.vial.name, fx + fr + 10, fy + 4, { size: 12, color: pal.mustard, maxW: a.x + a.w - fx - fr - 18 });
    // lights on the machinery
    const lamp = busy ? (ch.phase === 'scan' ? '#7cf2a4' : ch.phase === 'pool' ? '#e48ad8' : '#f2c14e') : ch.birds.length >= L.CHAMBER_MIN ? '#7cf2a4' : '#e76f51';
    for (let i = 0; i < 3; i++) { const on = busy ? Math.floor(t * 6 + i) % 3 === 0 : i === 0; ctx.fillStyle = on ? lamp : '#3a4757'; ctx.beginPath(); ctx.arc(a.x + 18 + i * 14, a.y + 16, 4.5, 0, TAU); ctx.fill(); }
    // the glass
    ui.rect(tk.x, tk.y, tk.w, tk.h, '#2c4152', 10);
    ctx.save(); ui.rr(ctx, tk.x, tk.y, tk.w, tk.h, 10); ctx.clip();
    ctx.fillStyle = ch.phase === 'pool' ? 'rgba(228,138,216,' + (0.16 + 0.06 * Math.sin(t * 8)) + ')' : 'rgba(150,220,235,0.12)'; ctx.fillRect(tk.x, tk.y, tk.w, tk.h);
    // floor grate
    ctx.fillStyle = '#4b5c6e'; ctx.fillRect(tk.x, oy, tk.w, tk.y + tk.h - oy);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1; for (let x = tk.x + 6; x < tk.x + tk.w; x += 14) { ctx.beginPath(); ctx.moveTo(x, oy + 2); ctx.lineTo(x, tk.y + tk.h); ctx.stroke(); }
    // the birds
    ctx.save(); ctx.translate(ox, oy); ctx.scale(z, z);
    for (const e of ch.birds) {
      RB.art.drawShadow(ctx, e.rag.midX(), 1, e.P.TL * 0.5);
      RB.art.drawCreature(ctx, e.P, e.rag.getPose(), common.drawOpts(e.c));
      const glow = ch.phase === 'scan' ? Math.max(0, 1 - Math.abs(e.rag.midY() - (-ch.H * (1 - ch.scanY))) / (e.h + 20)) : ch.phase === 'pool' ? 0.45 + 0.2 * Math.sin(t * 9) : 0;
      if (glow > 0.02) { ctx.globalAlpha = glow * 0.6; RB.art.drawCreature(ctx, e.P, e.rag.getPose(), { sil: ch.phase === 'scan' ? '#7cf2a4' : '#f3b6ec' }); ctx.globalAlpha = 1; }
    }
    // DNA streaming up from each bird to the pipe: little rungs of a twisting ladder
    for (const bt of ch.bits) {
      const k = bt.t, ex = 0, ey = -ch.H - 4, cx = (bt.x + ex) / 2 + bt.side * ch.W * 0.12, cy = Math.min(bt.y, ey) - ch.H * 0.1;
      const x = (1 - k) * (1 - k) * bt.x + 2 * (1 - k) * k * cx + k * k * ex, y = (1 - k) * (1 - k) * bt.y + 2 * (1 - k) * k * cy + k * k * ey;
      const r = 5 / z, s = Math.sin(t * 9 + bt.ph) * r;
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.2 / z; ctx.beginPath(); ctx.moveTo(x - s, y - r * 0.4); ctx.lineTo(x + s, y + r * 0.4); ctx.stroke();
      ctx.fillStyle = bt.col; ctx.beginPath(); ctx.arc(x - s, y - r * 0.4, 2.4 / z, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x + s, y + r * 0.4, 2.4 / z, 0, TAU); ctx.fill();
    }
    ctx.restore();
    // the scanning line
    if (ch.phase === 'scan') {
      const [, sy] = toS(0, -ch.H * (1 - ch.scanY));
      const gr = ctx.createLinearGradient(0, sy - 14, 0, sy + 14); gr.addColorStop(0, 'rgba(124,242,164,0)'); gr.addColorStop(0.5, 'rgba(124,242,164,0.55)'); gr.addColorStop(1, 'rgba(124,242,164,0)');
      ctx.fillStyle = gr; ctx.fillRect(tk.x, sy - 14, tk.w, 28); ctx.fillStyle = '#b8ffd0'; ctx.fillRect(tk.x, sy - 1, tk.w, 2);
    }
    // glass shine
    ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.beginPath(); ctx.moveTo(tk.x + tk.w * 0.08, tk.y); ctx.lineTo(tk.x + tk.w * 0.16, tk.y); ctx.lineTo(tk.x + tk.w * 0.06, tk.y + tk.h); ctx.lineTo(tk.x - tk.w * 0.02, tk.y + tk.h); ctx.fill();
    // the lid: two doors slide shut over the hatch while it runs
    const shut = ch.phase === 'seal' ? ch.pt / CH_T.seal : ch.phase === 'open' ? 1 - ch.pt / CH_T.open : busy ? 1 : 0;
    ctx.fillStyle = '#8193a6'; const dw = tk.w / 2 * clamp(shut, 0, 1); ctx.fillRect(tk.x, tk.y, dw, 7); ctx.fillRect(tk.x + tk.w - dw, tk.y, dw, 7);
    ctx.restore();
    ctx.strokeStyle = 'rgba(230,245,250,0.55)'; ctx.lineWidth = 2; ui.rr(ctx, tk.x, tk.y, tk.w, tk.h, 10); ctx.stroke();
    // tap a bird in the chamber to take it out
    if (!busy && ui.active()) for (const tp of RB.input.taps) {
      if (tp.used || tp.x < tk.x || tp.x > tk.x + tk.w || tp.y < tk.y || tp.y > tk.y + tk.h) continue;
      const wx = (tp.x - ox) / z, wy = (tp.y - oy) / z;
      const hit = ch.birds.find((e) => Math.abs(wx - e.rag.midX()) < e.w * 0.6 && wy > -e.h - 8 && wy < 8);
      if (hit) { tp.used = true; chamberDrop(hit); }
    }
    // the run
    const by = b.y + b.h - 50, fee = L.feeOf(S, 'amalgam'), bw = Math.min(narrow ? 190 : 260, b.w * 0.55);
    const msg = busy ? { seal: 'Sealing the chamber...', scan: 'Scanning ' + ch.birds.length + ' ' + L.poolWord(ch.birds.map((e) => e.c)) + '...', pool: 'Pooling their DNA...', open: 'Done. Opening up...' }[ch.phase]
      : ch.birds.length < L.CHAMBER_MIN ? 'Tap birds or people above to put them in (at least ' + L.CHAMBER_MIN + ', as many as you like). Tap one inside to take it out.' : 'Their DNA goes into one beaker: inject it to make an amalgam.';
    ui.para(msg, b.x + 2, by + 2, b.w - bw - 14, { size: 11 });
    if (ui.btn(b.x + b.w - bw, by, bw, 46, (narrow ? 'Pool DNA' : 'Scan & pool DNA') + (fee ? ' · $' + fee : ''), { icon: 'dna', fill: pal.plum, size: 13, disabled: busy || ch.birds.length < L.CHAMBER_MIN || S.money < fee })) chamberRun();
  }

  // ---- the design studio (sandbox games only; lab.js: studioSet). Every trait on a slider, a switch or
  // a pick list, grouped by body part, with the creature redrawn as you go and its numbers beside it.
  // Start from a creature in the truck or from any kind, then apply the design to that creature, keep
  // it in a beaker, or have it as a new bird in the truck.
  let sd = null, sdSamples = null;
  const SD_GROUP = { body: 'Body', head: 'Head', beak: 'Beak', legs: 'Legs', wings: 'Wings', crest: 'Comb', colour: 'Colour', vigour: 'Strength', mind: 'Mind', life: 'Life', odd: 'Oddities' };
  const SHAPE_NAME = { plain: 'Plain', spoon: 'Spoon', down: 'Sickle', up: 'Awl', crossed: 'Crossed', casque: 'Helmet', skimmer: 'Skimmer', sword: 'Needle', jaws: 'Toothy jaws', snout: 'Long snout' };
  const PICK_NAME = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function studioPick(c) { if (c && c.mutant) { ui.toast(c.name + ': ' + L.COOKED, pal.coral); return; } sd = { c, g: GN.clone(c.g), base: GN.clone(c.g), P: null, grp: sd ? sd.grp : 'body' }; }
  function studioFrom(id) {
    const g = RB.species.make(id, new Rng((S.nextId * 7919 + RB.core.hashStr(id)) >>> 0), { sex: sd ? sd.g.sex : 'M', sport: 0 });
    sd = { c: null, g, base: GN.clone(g), P: null, grp: sd ? sd.grp : 'body', from: id };
  }
  const studioP = () => sd.P || (sd.P = RB.pheno.express(sd.g, sd.c ? { train: sd.c.train } : {}));
  const studioBaseP = () => sd.BP || (sd.BP = RB.pheno.express(sd.base, sd.c ? { train: sd.c.train } : {}));
  // The design, and the creature as it was as a pale shadow behind it at the same scale, so that a
  // change of size or shape shows as it is.
  function studioArt(P, B, r, opts) {
    const ctx = ui.ctx, tm = ui.time;
    const pa = RB.pose.animPose(P, { x: 0, y: 0, f: 1, time: tm }), pb = RB.pose.animPose(B, { x: 0, y: 0, f: 1, time: tm });
    const ba = RB.pose.bounds(P, pa), bb = RB.pose.bounds(B, pb);
    const same = Math.abs(ba.y0 - bb.y0) < -bb.y0 * 0.03 && Math.abs((ba.x1 - ba.x0) - (bb.x1 - bb.x0)) < (bb.x1 - bb.x0) * 0.03;
    const x0 = same ? ba.x0 : Math.min(ba.x0, bb.x0), x1 = same ? ba.x1 : Math.max(ba.x1, bb.x1), top = Math.max(1, -(same ? ba.y0 : Math.min(ba.y0, bb.y0)));
    const sc = Math.min((r.w - 16) / Math.max(1, x1 - x0), (r.h - 36) / top); // a clear strip along the top for the legend
    ui.rect(r.x, r.y, r.w, r.h, '#efe2f3', 10);
    ctx.save(); ui.rr(ctx, r.x, r.y, r.w, r.h, 10); ctx.clip();
    ctx.fillStyle = 'rgba(35,49,74,0.12)'; ctx.fillRect(r.x, r.y + r.h - 8, r.w, 8);
    ctx.translate(r.x + r.w / 2 - (x0 + x1) / 2 * sc, r.y + r.h - 8); ctx.scale(sc, sc);
    if (!same) { ctx.globalAlpha = 0.22; RB.art.drawCreature(ctx, B, pb, { sil: '#6d4c7d' }); ctx.globalAlpha = 1; }
    RB.art.drawCreature(ctx, P, pa, opts);
    ctx.restore();
    if (!same) ui.text('shadow: as it was', r.x + 8, r.y + 15, { size: 9, bold: false, color: pal.grey, maxW: r.w - 16 }); // in the strip above the creature
  }
  const sdDirty = () => { sd.P = null; };
  function sdValue(def) {
    const v = GN.traitValue(sd.g, def.id);
    if (def.id === 'lifespan') return Math.round(v) + ' days';
    if (def.id === 'fertility') return Math.round(v * 100) + '%';
    if (def.curve === 'g') return '×' + v.toFixed(2);
    return Math.round(GN.trait01(sd.g, def.id) * 100) + '%';
  }
  // A slider: returns the new value while it is dragged (or tapped), else null.
  function slider(x, y, w, v, track) {
    const ctx = ui.ctx, h = 10;
    if (track === 'hue') {
      const gr = ctx.createLinearGradient(x, 0, x + w, 0);
      for (let i = 0; i <= 12; i++) gr.addColorStop(i / 12, 'hsl(' + i * 30 + ',72%,55%)');
      ctx.fillStyle = gr; ui.rr(ctx, x, y - h / 2, w, h, 5); ctx.fill();
    } else if (track === 'lit') {
      const gr = ctx.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, '#1d2230'); gr.addColorStop(1, '#f4f1ea');
      ctx.fillStyle = gr; ui.rr(ctx, x, y - h / 2, w, h, 5); ctx.fill();
    } else { ui.rect(x, y - h / 2, w, h, pal.soft, 5); ui.rect(x, y - h / 2, Math.max(h, w * v), h, track || pal.teal, 5); }
    const kx = x + w * clamp(v, 0, 1);
    ctx.fillStyle = pal.white; ctx.beginPath(); ctx.arc(kx, y, 9, 0, TAU); ctx.fill(); ctx.strokeStyle = pal.ink; ctx.lineWidth = 2; ctx.stroke();
    const p = ui.downIn(x - 12, y - 16, w + 24, 32);
    if (p) { p.owner = 'slider'; return clamp((p.x - x) / w, 0, 1); }
    return null;
  }
  // < value > : step through a list.
  function cycler(x, y, w, label, onStep) {
    if (ui.btn(x, y, 30, 28, '', { icon: 'left', fill: pal.soft, iconCol: pal.ink, flat: true })) onStep(-1);
    ui.rect(x + 34, y, w - 68, 28, pal.white, 8);
    ui.text(label, x + w / 2, y + 18, { size: 12, align: 'center', maxW: w - 74 });
    if (ui.btn(x + w - 30, y, 30, 28, '', { icon: 'right', fill: pal.soft, iconCol: pal.ink, flat: true })) onStep(1);
  }
  function studioRow(def, x, y, w) {
    const k = L.studioKind(def), lw = Math.min(128, w * 0.36), cx = x + lw, cw = w - lw - 62, my = y + 18;
    ui.text(def.label, x + 8, my + 4, { size: 12, bold: false, maxW: lw - 12 });
    if (k === 'slide') {
      const v = L.studioGet(sd.g, def.id), nv = slider(cx + 6, my, cw - 12, v, def.id === 'hue' ? 'hue' : def.id === 'lit' ? 'lit' : def.group === 'colour' ? pal.mustard : def.group === 'vigour' || def.group === 'mind' ? pal.coral : pal.teal);
      if (nv !== null && Math.abs(nv - v) > 0.003) { L.studioSet(sd.g, def.id, nv); sdDirty(); }
      if (def.id === 'hue') { ui.ctx.fillStyle = studioP().css.body; ui.ctx.beginPath(); ui.ctx.arc(x + w - 30, my, 10, 0, TAU); ui.ctx.fill(); }
      else ui.text(sdValue(def), x + w - 8, my + 4, { size: 11, align: 'right' });
    } else if (k === 'switch') {
      const on = L.studioGet(sd.g, def.id);
      if (ui.btn(cx + 6, y + 4, Math.min(110, cw), 28, on ? 'On' : 'Off', { fill: on ? pal.teal : pal.soft, color: on ? pal.white : pal.ink, size: 12, flat: true })) { L.studioSet(sd.g, def.id, !on); sdDirty(); RB.audio.play('click'); }
      if (on && def.id.startsWith('twoHeads')) ui.text(L.studioGet(sd.g, 'twoHeadsA') && L.studioGet(sd.g, 'twoHeadsB') ? 'two heads' : 'needs both', x + w - 8, my + 4, { size: 10, align: 'right', bold: false, color: pal.grey });
    } else if (k === 'pick') {
      const opts = L.PICKS[def.id], i = L.studioGet(sd.g, def.id);
      cycler(cx + 6, y + 4, cw + 50, PICK_NAME(opts[i]), (d) => { L.studioSet(sd.g, def.id, (i + d + opts.length) % opts.length); sdDirty(); RB.audio.play('tick'); });
    } else {
      const sh = L.studioGet(sd.g, def.id), i = L.SHAPES.indexOf(sh);
      cycler(cx + 6, y + 4, cw + 50, SHAPE_NAME[sh] || sh, (d) => { L.studioSet(sd.g, def.id, L.SHAPES[(i + d + L.SHAPES.length) % L.SHAPES.length]); sdDirty(); RB.audio.play('tick'); });
    }
  }
  function studioKinds() {
    const ids = RB.species.IDS.filter((id) => id !== 'human');
    sdSamples = sdSamples || {};
    ui.open({ draw() {
      const box = ui.window('Start from a kind', 420, Math.min(ui.view.h - 16, 560), {});
      if (!box) return;
      ui.text('A fresh bird of that kind, to design from. Your current design is set aside.', box.x, box.y + 10, { size: 11, bold: false, maxW: box.w });
      const cols = box.w > 360 ? 2 : 1, cw = box.w / cols;
      ui.list('sdkinds', box.x, box.y + 20, box.w, box.h - 20, Math.ceil(ids.length / cols), 56, (r, x, y) => {
        for (let k = 0; k < cols; k++) {
          const id = ids[r * cols + k];
          if (!id) continue;
          const xx = x + k * cw;
          if (!sdSamples[id]) sdSamples[id] = RB.pheno.express(RB.species.make(id, new Rng(RB.core.hashStr(id)), { sex: 'M', sport: 0 }));
          ui.rect(xx, y + 2, cw - 8, 50, pal.soft, 10);
          common.portrait({ P: sdSamples[id] }, xx + 4, y + 5, 44, 44, { fill: pal.paper });
          ui.text(RB.species.generic(id), xx + 56, y + 32, { size: 13, maxW: cw - 68 });
          if (ui.tapIn(xx, y + 2, cw - 8, 50)) { studioFrom(id); RB.audio.play('click'); ui.close(); }
        }
      });
    } });
  }
  function studioTab(b) {
    const list = caged().filter((c) => !c.mutant), narrow = b.w < 620; // the vault's mutants are cooked through
    if (sd && sd.c && !list.includes(sd.c)) sd = null;
    if (!sd) { if (list.length) studioPick(list[0]); else studioFrom('chicken'); }
    // who: a creature in the truck, or a fresh bird of any kind
    const kbw = narrow ? 110 : 160;
    list.forEach((c, i) => {
      const x = b.x + i * 50;
      if (x + 46 > b.x + b.w - kbw - 8) return;
      ui.rect(x, b.y, 46, 46, c === sd.c ? pal.mustard : pal.soft, 10);
      common.portrait(c, x + 3, b.y + 3, 40, 40, { fill: pal.paper });
      if (ui.tapIn(x, b.y, 46, 46)) { studioPick(c); RB.audio.play('click'); }
    });
    if (!list.length) ui.text('Designing from a kind (bring creatures in the truck to redesign them).', b.x + 4, b.y + 28, { size: 11, bold: false, maxW: b.w - kbw - 16 });
    if (ui.btn(b.x + b.w - kbw, b.y + 2, kbw, 42, narrow ? 'From a kind' : 'Start from a kind', { icon: 'bird', fill: pal.teal, size: 12 })) studioKinds();
    const y0 = b.y + 54, H = b.h - 54, P = studioP();
    const pv = narrow ? { x: b.x, y: y0, w: b.w, h: clamp(H * 0.4, 200, 300) } : { x: b.x, y: y0, w: Math.round(b.w * 0.42), h: H };
    const cp = narrow ? { x: b.x, y: pv.y + pv.h + 8, w: b.w, h: H - pv.h - 8 } : { x: pv.x + pv.w + 10, y: y0, w: b.w - pv.w - 10, h: H };
    // ---- the creature as designed, and its numbers
    ui.rect(pv.x, pv.y, pv.w, pv.h, pal.paper, 12);
    const compact = narrow || pv.h < 400; // a short screen: the creature beside its numbers, one row of buttons
    const btnH = compact ? 34 : 38, btnRows = compact ? 1 : 2, foot = btnRows * (btnH + 6) + 4;
    const art = compact ? { x: pv.x + 6, y: pv.y + 6, w: pv.w * 0.46, h: pv.h - foot - 12 } : { x: pv.x + 8, y: pv.y + 8, w: pv.w - 16, h: Math.max(120, pv.h * 0.36) };
    studioArt(P, studioBaseP(), art, sd.c ? common.drawOpts(sd.c) : {});
    const sx = compact ? art.x + art.w + 10 : pv.x + 12, sw = compact ? pv.x + pv.w - sx - 8 : pv.w - 24;
    let yy = compact ? pv.y + 22 : art.y + art.h + 20;
    // sex: two buttons beside the numbers, clear of the drawing: at the end of the name line when the
    // name leaves room for them, else on a line of their own under the weight
    const sexW = 34, sexX = sx + sw - 2 * sexW - 4, name = (sd.c ? sd.c.name + ': ' : '') + P.species.name;
    const sexRow = ui.width(name, 13) > sexX - sx - 6;
    const mk = (sex, ix, x, y) => { const on = sd.g.sex === sex; if (ui.btn(x + ix * (sexW + 4), y, sexW, 22, '', { icon: sex === 'M' ? 'male' : 'female', fill: on ? (sex === 'M' ? '#3d6fa5' : '#d98cab') : pal.soft, iconCol: on ? pal.white : pal.grey, flat: true })) { L.studioSex(sd.g, sex); sdDirty(); RB.audio.play('click'); } };
    ui.text(name, sx, yy, { size: 13, maxW: sexRow ? sw : sexX - sx - 6 });
    if (!sexRow) { mk('M', 0, sexX, yy - 16); mk('F', 1, sexX, yy - 16); }
    yy += 16;
    ui.text(common.fmtKg(P.weightKg) + ' · ' + RB.pheno.WEIGHT_CLASSES[P.weightClass][0] + 'weight' + (P.odd.length ? ' · ' + P.odd.join(', ') : ''), sx, yy, { size: 10, bold: false, color: pal.plum, maxW: sw });
    if (sexRow) { ui.text('Sex', sx, yy + 22, { size: 10, bold: false }); mk('M', 0, sx + 64, yy + 6); mk('F', 1, sx + 64, yy + 6); yy += 28; }
    yy += 8;
    const rowH = compact ? Math.min(17, (pv.y + pv.h - foot - yy - 4) / STATS.length) : 19;
    for (const st of STATS) {
      const v = P.rate[st[0]], cap = (P.rateCap || {})[st[0]] || 100;
      ui.text(st[1], sx, yy + rowH * 0.75, { size: 10, bold: false });
      ui.bar(sx + 64, yy + rowH * 0.3, sw - 64 - 30, 7, v / cap, pal.teal);
      ui.text(String(v), sx + sw, yy + rowH * 0.75, { size: 10, align: 'right' });
      yy += rowH;
    }
    // what to do with it
    const bx = pv.x + 8, bw4 = compact ? (pv.w - 16 - 18) / 4 : (pv.w - 16 - 6) / 2, short = bw4 < 110, by = pv.y + pv.h - foot + 2;
    const btns = [
      [sd.c && !short ? 'Apply to ' + sd.c.name : 'Apply', 'check', pal.coral, !sd.c, () => {
        const why = L.studioApply(S, sd.c, sd.g);
        if (why) { ui.toast(why, pal.coral); return; }
        sd.base = GN.clone(sd.g); sd.BP = null; common.checkAch(S); RB.game.save(); RB.audio.play('poof');
        ui.toast(sd.c.name + ' shudders, and changes: ' + ST.kind(sd.c).toLowerCase() + '.', pal.plum);
      }],
      [short ? 'Beaker' : 'Save as beaker', 'beaker', pal.plum, false, () => {
        S.lab.vials.push({ id: S.nextId++, full: true, genome: GN.serialize(sd.g), name: (sd.c ? sd.c.name + '\'s design' : 'A ' + P.species.name.toLowerCase() + ' design'), from: P.species.name, label: P.species.name, key: P.species.id });
        RB.game.save(); RB.audio.play('zap'); ui.toast('The design is in a beaker: inject it from the Beakers room.', pal.plum);
      }],
      [short ? 'New' : 'New bird', 'plus', pal.teal, false, () => {
        const c = ST.addBird(S, GN.clone(sd.g), { at: 'cage', origin: 'bought', bond: 0.6 });
        if (P.person) c.clothes = RB.npc.clothes(new Rng(c.id * 7919), null); // a person, made in the studio: dressed
        common.discover(S, c); common.checkAch(S); RB.game.save(); RB.audio.play('found');
        ui.toast(c.name + ', ' + ST.kind(c).toLowerCase() + ', is in your truck.', pal.teal); studioPick(c);
      }],
      ['Reset', 'swap', pal.grey, false, () => { sd.g = GN.clone(sd.base); sdDirty(); RB.audio.play('click'); }],
    ];
    btns.forEach(([label, icon, fill, off, fn], i) => {
      const x = compact ? bx + i * (bw4 + 6) : bx + (i % 2) * (bw4 + 6), y = compact ? by : by + Math.floor(i / 2) * (btnH + 6);
      if (ui.btn(x, y, bw4, btnH, label, { icon: short ? null : icon, fill, size: 12, disabled: off })) fn();
    });
    // ---- the controls: a body part at a time
    let cx = cp.x, cy = cp.y;
    for (const grp of L.GROUP_ORDER) {
      const label = SD_GROUP[grp], w = ui.width(label, 12) + 20;
      if (cx + w > cp.x + cp.w) { cx = cp.x; cy += 32; }
      if (ui.btn(cx, cy, w, 28, label, { fill: sd.grp === grp ? pal.ink : pal.paper, color: sd.grp === grp ? pal.white : pal.ink, size: 12, flat: true })) { sd.grp = grp; RB.audio.play('click'); }
      cx += w + 5;
    }
    cy += 34;
    const defs = GN.TRAIT_LIST.filter((d) => d.group === sd.grp);
    ui.rect(cp.x, cy, cp.w, cp.y + cp.h - cy, pal.paper, 10);
    ui.list('studio-' + sd.grp, cp.x, cy + 2, cp.w, cp.y + cp.h - cy - 4, defs.length, 38, (i, x, y, w) => studioRow(defs[i], x, y, w - 6));
  }
  // ---- a word with whoever runs the lab: they can fit an isotope tray to your electronic incubator
  // (state.js: fitIsoTray). With a glowing isotope in it, whatever hatches in there comes out mutated.
  function talkWindow(boss) {
    ui.open({ draw() {
      const box = ui.window('Talk to ' + boss.name, 420, 380, {});
      if (!box) return;
      const ctx = ui.ctx, inc = ST.incLevel(S), fitted = ST.isoTray(S), price = S.sandbox ? 0 : ST.ISOTRAY_PRICE;
      common.portrait({ P: RB.pheno.express(boss.g) }, box.x, box.y, 80, 90, { fill: '#efe2f3', draw: { clothes: boss.clothes } });
      const say = fitted
        ? 'Your incubator has my isotope tray. Drop a glowing isotope in it and every egg inside hatches... different. The hotter, the stranger. It cools a quarter a night. The Night Market sells isotopes, and birds dig them up now and then.'
        : inc
          ? 'An electronic incubator! I could fit it with an isotope tray: a lead box with a little window. Put a glowing isotope in and the eggs in there soak it up, and the chicks hatch with mutations. ' + (price ? '$' + price + ' for parts and labour.' : 'For you, free.')
          : 'If you ever buy an electronic incubator at Feed & Seed, come back: I can fit it with an isotope tray, and your chicks will hatch with mutations.';
      ui.para(boss.name + ': "' + RB.npc.chirp(boss) + say + '"', box.x + 92, box.y, box.w - 92, { size: 13 });
      // the tray, as a picture
      const tx = box.x + 40, ty = box.y + 150;
      ctx.fillStyle = '#59636b'; ctx.fillRect(tx - 26, ty - 18, 52, 46); ctx.fillStyle = '#434b52'; ctx.fillRect(tx - 26, ty - 18, 52, 8);
      ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(tx, ty + 8, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1f2a33'; for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 3; ctx.beginPath(); ctx.moveTo(tx, ty + 8); ctx.arc(tx, ty + 8, 12, a - 0.5, a + 0.5); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(tx, ty + 8, 4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#1f2a33'; ctx.beginPath(); ctx.arc(tx, ty + 8, 2.4, 0, Math.PI * 2); ctx.fill();
      const by = box.y + box.h - 44;
      if (fitted) ui.text('Fitted. Tap the incubator in your yard to use it.', box.x + box.w / 2, by - 12, { size: 12, align: 'center', color: pal.teal });
      const label = fitted ? 'Isotope tray fitted' : !inc ? 'You need an electronic incubator' : 'Fit the isotope tray' + (price ? ' ($' + price + ')' : '');
      if (ui.btn(box.x, by, box.w, 40, label, { icon: 'atom', fill: '#5d8f2f', disabled: fitted || !inc || S.money < price })) {
        const msg = ST.fitIsoTray(S);
        if (msg) { ui.toast(msg, pal.coral); RB.audio.play('error'); }
        else { RB.audio.play('buy'); RB.game.save(); ui.toast('The isotope tray is fitted to your incubator.', '#5d8f2f'); }
      }
    } });
  }
  RB.scenes.lab = {
    enter() { S = RB.game.S; tab = 0; subject = null; gene = -1; t = 0; ch = null; sd = null; RB.audio.setTune('lab'); base = RB.game.world.npcs.find((n) => n.site === 'lab') || null; },
    update(dt) { t += dt; dtLast = dt; if (tab === 4) chamberUpdate(dt); },
    debug() { return { editWindow, singleGene, injectPick, chamber: () => ch, chamberAdd: (c) => { if (!ch) chamberReset(); chamberAdd(c); }, chamberRun, studio: () => sd, studioPick, studioFrom, setTab: (i) => { tab = i; }, pick: (c, gi) => { subject = c; gene = gi; }, guideJump: (id) => { guideJump = id; tab = 3; } }; },
    draw(ctx) {
      const v = ui.view;
      ctx.fillStyle = '#e4efec'; ctx.fillRect(0, 0, v.w, v.h);
      ui.rect(0, 0, v.w, 56, pal.ink);
      // whoever runs the lab (tap to net them)
      const boss = base ? RB.npc.current(S, base) : null;
      if (boss) { common.portrait({ P: RB.pheno.express(boss.g) }, 8, 6, 44, 44, { fill: pal.paper, draw: { clothes: boss.clothes } }); common.keeperTap(S, base, 8, 6, 44, 44, () => RB.game.go('map')); }
      else ui.icon('beaker', 28, 28, 30, pal.teal);
      ui.text('The Lab', 60, 24, { size: 16, color: pal.white });
      const talkW = boss ? (v.w < 460 ? 56 : 80) : 0;
      ui.text((boss ? boss.name + ' · ' : '') + (S.lab.power ? 'All ' + GN.N_GENES + ' genes mapped' : 'No power'), 60, 42, { size: 11, color: pal.sand, bold: false, maxW: v.w - 180 - talkW });
      ui.money(S.money, v.w - 104 - talkW, 33, { size: 14, color: pal.white, align: 'right' });
      if (boss && ui.btn(v.w - 98 - talkW, 8, talkW - 4, 40, 'Talk', { icon: v.w < 460 ? undefined : 'person', fill: pal.teal, size: 13 })) { RB.audio.play('click'); talkWindow(boss); }
      if (ui.btn(v.w - 96, 8, 88, 40, 'Leave', { icon: 'left', fill: pal.coral, size: 13, key: 'Escape' })) { RB.game.save(); RB.game.go('map'); }
      const bw = Math.min(v.w - 16, 700), b = { x: (v.w - bw) / 2, y: 64, w: bw, h: v.h - 72 };
      if (!S.lab.power) {
        const n = ST.count(S, 'fuse');
        ui.panel(b.x, b.y, b.w, 190, {});
        ui.text('The generator is dead', b.x + 14, b.y + 28, { size: 17 });
        ui.para((boss ? boss.name : 'Prof. Bequer') + ': "' + (boss ? RB.npc.chirp(boss) : '') + 'Three fuses and we are in business. There is one buried by the red cross outside. Net & Spade can order them, and people have dug them up all over."', b.x + 14, b.y + 38, b.w - 28, { size: 12 });
        for (let i = 0; i < 3; i++) ui.icon('fuse', b.x + 34 + i * 44, b.y + 120, 34, i < n ? pal.mustard : pal.soft);
        if (ui.btn(b.x + 160, b.y + 100, 170, 42, 'Fit the fuses', { disabled: n < 3 })) { L.powerOn(S); RB.audio.play('zap'); common.checkAch(S); RB.game.save(); }
        return;
      }
      // the rooms (the design studio only in a sandbox game)
      const ids = S.sandbox ? [0, 1, 4, 5, 2, 3] : [0, 1, 4, 2, 3], n = ids.length, tw = Math.min(120, (b.w - 6 * (n - 1)) / n);
      if (tab === 5 && !S.sandbox) tab = 0;
      ids.forEach((id, i) => { if (ui.btn(b.x + i * (tw + 6), b.y, tw, 32, TAB_NAMES[id], { fill: tab === id ? pal.ink : pal.paper, color: tab === id ? pal.white : pal.ink, size: tw < 70 ? 10 : tw < 90 ? 11 : 12, flat: true })) { tab = id; RB.audio.play('click'); } });
      const c = { x: b.x, y: b.y + 40, w: b.w, h: b.h - 40 };
      if (tab === 0) genome(c); else if (tab === 1) beakers(c); else if (tab === 4) chamberTab(c); else if (tab === 5) studioTab(c); else if (tab === 2) fossils(c); else guideTab(c);
    },
  };
})();
