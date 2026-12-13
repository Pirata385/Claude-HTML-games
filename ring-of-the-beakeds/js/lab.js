// lab.js — the rules of the genetics lab: a complete gene atlas, gene extraction into beakers,
// whole-genome copies (injected, they turn the receiver into a clone), injection into eggs and
// living creatures, CRISPR base edits, and rebuilding extinct birds from fossil fragments.
// No DOM (the lab scene draws all this).
(function () {
  'use strict';
  const RB = globalThis.RB;
  const GN = RB.genome;
  const FRAGMENTS = 4, REBUILD_COST = 600;
  // What the lab charges in a normal game (a sandbox game pays nothing): reading a creature's genome
  // once, each base changed at the CRISPR bench, and each injection (a clone costs more). Taking
  // genes out, copying a whole genome into a beaker and changing sex stay free.
  const SEQ_FEE = 40, EDIT_FEE = 15, INJECT_FEE = 50, CLONE_FEE = 250, AMALGAM_FEE = 150;
  const FEES = { sequence: SEQ_FEE, edit: EDIT_FEE, inject: INJECT_FEE, clone: CLONE_FEE, amalgam: AMALGAM_FEE };
  const feeOf = (S, what) => (S.sandbox ? 0 : FEES[what] || 0);
  // Pay for something: '' when paid (or free), or why not.
  function pay(S, what) {
    const f = feeOf(S, what);
    if (!f) return '';
    if (S.money < f) return 'That costs $' + f + '. You have $' + S.money + '.';
    S.money -= f; S.lab.spent = (S.lab.spent || 0) + f;
    return '';
  }
  // A creature's genome can be read once it has been sequenced (always, in a sandbox game).
  const sequenced = (S, c) => !!(S.sandbox || S.lab.seq[c.id]);

  // Every gene is mapped from the start: nothing has to be sequenced to learn what it does.
  const known = () => true;
  const knownCount = () => GN.N_GENES;
  const codingCount = () => GN.GENES.filter((g) => g.trait).length;
  function geneLabel(S, gi) {
    const g = GN.GENES[gi];
    return known(S, gi) ? g.name : 'Gene ' + (g.chr + 1) + '-' + (g.slot + 1);
  }
  // Learn up to n genes not yet in the atlas. Returns their names.
  function reveal(S, n, rng) {
    const unknown = [];
    for (let gi = 0; gi < GN.N_GENES; gi++) if (!known(S, gi)) unknown.push(gi);
    rng.shuffle(unknown);
    const out = [];
    for (const gi of unknown.slice(0, n)) { S.lab.atlas[gi] = true; out.push(GN.GENES[gi].name); }
    return out;
  }
  // Sequencing is no longer needed (the atlas is complete); kept so older saves and callers work.
  const COOKED = 'Its DNA is cooked through: there is nothing in it the lab can read, copy or change.';
  function sequence(S, c) { if (c.mutant) return COOKED; if (sequenced(S, c)) return ''; const why = pay(S, 'sequence'); if (why) return why; S.lab.seq[c.id] = true; return ''; }

  // Pull one copy of a gene into a beaker. Returns the vial, or a string saying why not.
  // The beaker remembers which copy it holds (A or B), and goes back into that copy when injected.
  // Beakers are free. Giving a sample leaves the donor worn out for the day, never hurt.
  function extract(S, c, gi, copy) {
    const which = copy === 'b' && !GN.isHemi(c.g, gi) ? 'b' : 'a';
    const vial = { id: S.nextId++, gi, copy: which, bases: GN.getGeneBases(c.g, gi, which), from: RB.state.kind(c) };
    S.lab.vials.push(vial);
    c.tired = true;
    return vial;
  }
  const vialSum = (v) => v.bases[0] + v.bases[1] + v.bases[2] + v.bases[3];

  // ---- whole-genome copies
  // Copy a creature's whole genome into one beaker. Injected, it turns the receiver into a clone
  // of the donor (keeping the receiver's age, training and name). The beaker is not used up, so a
  // favourite bird can be kept for ever, and any of its genes can be edited in the beaker.
  function copyGenome(S, c) {
    const vial = { id: S.nextId++, full: true, genome: GN.serialize(c.g), name: c.name, from: RB.state.kind(c), label: RB.state.label(c), key: RB.state.kindKey(c) };
    S.lab.vials.push(vial);
    c.tired = true;
    return vial;
  }
  // Turn a male into a female, or a female into a male: bird or person. Sex lives in the Z
  // chromosomes (a male has two, a female one Z and a W): a new female keeps her first Z, and a
  // new male gets a second copy of it. Like any lab work it leaves the creature worn out for the day.
  function changeSex(S, c) {
    const g = c.g, o = GN.Z_CHR * GN.CHR_LEN;
    if (g.sex === 'M') g.sex = 'F';
    else { for (let i = 0; i < GN.CHR_LEN; i++) g.b[o + i] = g.a[o + i]; g.sex = 'M'; }
    RB.state.dirty(c); c.tired = true; c.love = false;
    RB.state.note(S, c, 'became ' + (g.sex === 'F' ? 'female' : 'male') + ' at the lab'); RB.state.title(c, 'Changed sex at the lab');
    return g.sex;
  }
  // The other genes of the same trait (Muscle I, II and III work together).
  function related(gi) {
    const tr = GN.GENES[gi] && GN.GENES[gi].trait;
    return tr ? GN.TRAITS[tr].genes.filter((x) => x !== gi) : [];
  }
  // The genome in a whole-genome beaker (decoded once and kept until the beaker is edited).
  const decoded = new WeakMap();
  function vialGenome(v) {
    let g = decoded.get(v);
    if (!g) { g = GN.deserialize(v.genome); decoded.set(v, g); }
    return g;
  }
  // One copy of one gene in a whole-genome beaker, as something the CRISPR bench can edit.
  function genomeGene(v, gi, copy) {
    const g = vialGenome(v), c = copy === 'b' && !GN.isHemi(g, gi) ? 'b' : 'a';
    return { id: v.id, gi, copy: c, bases: GN.getGeneBases(g, gi, c), commit() { const gg = vialGenome(v); const o = gi * GN.GENE_LEN, s = c === 'b' ? gg.b : gg.a; for (let i = 0; i < 4; i++) s[o + i] = this.bases[i]; v.genome = GN.serialize(gg); } };
  }
  function removeVial(S, v) { const i = S.lab.vials.indexOf(v); if (i >= 0) S.lab.vials.splice(i, 1); }
  // Which copy of the receiver's gene a single-gene beaker is written into: 'a', 'b' or 'both'.
  // By default the copy it was taken from (older beakers, which did not say, go into A). A female
  // has only one copy of a Z gene, so B means her single copy there.
  function intoCopy(vial, target, into) {
    const c = into === 'both' || into === 'a' || into === 'b' ? into : vial.copy === 'b' ? 'b' : 'a';
    return c === 'b' && GN.isHemi(target.g, vial.gi) ? 'a' : c;
  }
  // Write a vial into its gene. target is a creature or an egg (both have .g).
  // An injection leaves a creature worn out for the day (a tonic perks it up), never hurt.
  // A single gene overwrites one copy (into: 'a' or 'b', by default the one it came from) or both,
  // and uses up its beaker. A whole genome turns the receiver into a clone of the donor and its
  // beaker is kept.
  function inject(S, vial, target, isEgg, into) {
    if (vial.full && vial.amalgam) {
      // an amalgam has no mother or father: it remembers the birds whose DNA went into it
      target.g = GN.clone(vialGenome(vial));
      target.amalgam = vial.amalgam.map((d) => ({ name: d.name, kind: d.kind }));
      if (isEgg) { target.mom = target.dad = 'Amalgam'; target.momKey = target.dadKey = null; }
      else {
        delete target.mom; delete target.dad; delete target.momKey; delete target.dadKey; delete target.ma; delete target.pa;
        if (target.person) { RB.state.soldPerson(S, target); target.person = null; }
        const P = RB.pheno.express(target.g);
        target.clothes = P.person ? target.clothes || RB.npc.clothes(new RB.core.Rng(target.id * 7919), null) : null;
        RB.state.note(S, target, 'became an amalgam of ' + vial.amalgam.length + ' ' + poolWord(vial.amalgam) + ' at the lab (' + vial.amalgam.map((d) => d.name).join(', ') + ')');
        RB.state.title(target, 'An amalgam of ' + vial.amalgam.length + ' ' + poolWord(vial.amalgam));
      }
    } else if (vial.full) {
      target.g = GN.clone(vialGenome(vial));
      target.mom = target.dad = vial.label; target.momKey = target.dadKey = vial.key;
      if (!isEgg) {
        // a netted person who becomes a bird is no longer that person: their house empties
        if (target.person) { RB.state.soldPerson(S, target); target.person = null; }
        const P = RB.pheno.express(target.g);
        target.clothes = P.person ? target.clothes || RB.npc.clothes(new RB.core.Rng(target.id * 7919), null) : null;
        RB.state.note(S, target, 'became a clone of ' + vial.name + ' at the lab'); RB.state.title(target, 'A clone of ' + vial.name);
      }
    } else {
      GN.setGeneBases(target.g, vial.gi, vial.bases, intoCopy(vial, target, into));
      removeVial(S, vial);
    }
    if (!isEgg) { target.inj = (target.inj || 0) + 1; target.tired = true; RB.state.dirty(target); }
  }
  // What an injection would do, without doing it: the creature (an egg is shown as the adult it
  // grows into) before and after, and the trait the gene belongs to.
  function preview(S, vial, target, isEgg, into) {
    const g2 = vial.full ? GN.clone(vialGenome(vial)) : GN.clone(target.g);
    if (!vial.full) GN.setGeneBases(g2, vial.gi, vial.bases, intoCopy(vial, target, into));
    const opts = isEgg ? {} : { age: RB.state.bodyAge(target), train: target.train, cond: target.cond };
    const before = RB.pheno.express(target.g, opts), after = RB.pheno.express(g2, opts);
    if (vial.full) return { before, after, g: g2, trait: null, full: true, amalgam: !!vial.amalgam, tooOld: !isEgg && target.age >= after.lifespan };
    const gene = GN.GENES[vial.gi], def = gene.trait ? GN.TRAITS[gene.trait] : null;
    let trait = null;
    if (def && def.switch) trait = { label: def.label, from: GN.switchOn(target.g, def.id) ? 'on' : 'off', to: GN.switchOn(g2, def.id) ? 'on' : 'off', known: known(S, vial.gi) };
    else if (def) trait = { label: def.label, from: GN.traitValue(target.g, def.id), to: GN.traitValue(g2, def.id), known: known(S, vial.gi) };
    return { before, after, g: g2, trait, into: intoCopy(vial, target, into) };
  }
  // CRISPR: set one base of a vial. A fumbled edit scrambles another base instead.
  function edit(vial, i, base) { vial.bases[i] = base; }
  function offTarget(vial, i, rng) {
    let j; do { j = rng.int(0, 3); } while (j === i);
    vial.bases[j] = (vial.bases[j] + rng.int(1, 3)) % 4;
    return j;
  }
  const guide = (rng, n) => { const out = []; for (let i = 0; i < n; i++) out.push(rng.int(0, 3)); return out; };


  // ---- the amalgam chamber
  // Several creatures (birds, and people too) go into one sealed chamber, as many as you like; it reads
  // them all and pools their DNA in a single beaker.
  // The pooled genome is dealt out from all of them: each gene's two copies come from two different
  // birds, shared out as evenly as it goes, so every bird gives about the same share. Any oddity one of
  // them shows (two heads, teeth, extra legs, a glow...) comes through, and a shaped bill comes whole
  // from one bird. Injected, the beaker turns a creature (or an egg) into an amalgam of them all; like a
  // whole genome, the beaker is kept.
  const CHAMBER_MIN = 2;
  // Is it a person: one netted in a village, or one made at the lab (a creature, or a donor as amalgamate keeps it).
  const personish = (x) => !!(x.person || (x.g && x.age !== undefined && RB.state.pheno(x).person));
  // 'birds' for a pool of birds, 'creatures' once a person went in.
  const poolWord = (list) => (list && list.some(personish) ? 'creatures' : 'birds');
  function mixGenomes(gs, rng) {
    const N = gs.length, out = GN.blank(rng.pick(gs).sex);
    const deal = [];
    for (let i = 0; i < GN.N_GENES * 2; i++) deal.push(i % N);
    rng.shuffle(deal);
    const take = (g, gi) => GN.getGeneBases(g, gi, GN.isHemi(g, gi) || rng.chance(0.5) ? 'a' : 'b');
    for (let gi = 0; gi < GN.N_GENES; gi++) {
      const da = deal[gi * 2];
      let db = deal[gi * 2 + 1];
      if (db === da && N > 1) db = (da + 1 + rng.int(0, N - 2)) % N; // two different birds for the two copies
      GN.setGeneBases(out, gi, take(gs[da], gi), 'a');
      GN.setGeneBases(out, gi, take(gs[db], gi), 'b');
    }
    // what any of them shows, the amalgam shows too: both copies from a bird that has it
    for (const def of GN.TRAIT_LIST) {
      if (!def.switch && !def.shape) continue;
      const gi = def.genes[0];
      const has = gs.filter((g) => (def.shape ? GN.billShape(g) !== 'plain' : GN.switchOn(g, def.id)));
      if (!has.length) continue;
      const g = rng.pick(has), a = GN.getGeneBases(g, gi, 'a'), b = GN.isHemi(g, gi) ? a : GN.getGeneBases(g, gi, 'b');
      GN.setGeneBases(out, gi, a, 'a'); GN.setGeneBases(out, gi, b, 'b');
    }
    return out;
  }
  // Why these creatures cannot go in ('' if they can).
  function chamberCheck(list) {
    if (list.some((c) => c.mutant)) return COOKED;
    if (list.length < CHAMBER_MIN) return 'Put at least ' + CHAMBER_MIN + ' creatures in the chamber.';
    return '';
  }
  const listNames = (a) => (a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
  // Run the chamber: pay, read every bird and pool their DNA in one beaker. Returns the beaker, or why not.
  // The birds are worn out for the day (never hurt).
  function amalgamate(S, list, rng) {
    const why = chamberCheck(list) || pay(S, 'amalgam');
    if (why) return why;
    const g = mixGenomes(list.map((c) => c.g), rng);
    const donors = list.map((c) => Object.assign({ id: c.id, name: c.name, kind: RB.state.kind(c) }, personish(c) ? { person: true } : {}));
    const what = poolWord(donors);
    const vial = { id: S.nextId++, full: true, amalgam: donors, genome: GN.serialize(g), from: 'Amalgam of ' + list.length + ' ' + what,
      name: list.length <= 3 ? 'Amalgam of ' + listNames(donors.map((d) => d.name)) : 'Amalgam of ' + list.length + ' ' + what };
    S.lab.vials.push(vial);
    S.lab.amalgams = (S.lab.amalgams || 0) + 1;
    for (const c of list) c.tired = true;
    return vial;
  }

  // ---- the design studio (sandbox games): every trait on a slider, a switch or a pick list. These set
  // the genes behind a trait so that it reads as asked, the same in both copies.
  const PICKS = { pattern: RB.pheno.PATTERNS, combType: RB.pheno.COMBS };
  const PICK_AT = [0.09, 0.27, 0.5, 0.73, 0.91]; // the middle of each of the five buckets (phenotype.js)
  const SHAPES = ['plain', 'spoon', 'down', 'up', 'crossed', 'casque', 'skimmer', 'sword', 'jaws', 'snout'];
  const sumBases = (s) => { s = Math.max(0, Math.min(12, Math.round(s))); const q = Math.floor(s / 4), r = s % 4; return [0, 1, 2, 3].map((i) => q + (i < r ? 1 : 0)); };
  const posBases = (v) => { const n = Math.round(Math.max(0, Math.min(1, v)) * 255); return [(n >> 6) & 3, (n >> 4) & 3, (n >> 2) & 3, n & 3]; };
  // How a control shows a trait: 'slide' (0..1), 'switch' (on/off), 'pick' (one of a list) or 'shape'.
  const studioKind = (def) => (def.shape ? 'shape' : def.switch ? 'switch' : PICKS[def.id] ? 'pick' : 'slide');
  // A trait as its control shows it: 0..1 for a slider, true/false for a switch, an index for a pick, a name for the bill.
  function studioGet(g, id) {
    const def = GN.TRAITS[id], k = studioKind(def);
    if (k === 'shape') return GN.billShape(g);
    if (k === 'switch') return GN.switchOn(g, id);
    const v = GN.trait01(g, id);
    if (k === 'pick') return v < 0.18 ? 0 : v < 0.36 ? 1 : v < 0.64 ? 2 : v < 0.82 ? 3 : 4;
    return v;
  }
  // Set a trait from its control. Changes g; returns g.
  function studioSet(g, id, val) {
    const def = GN.TRAITS[id], k = studioKind(def), both = (gi, b) => { GN.setGeneBases(g, gi, b, 'a'); GN.setGeneBases(g, gi, b, 'b'); };
    if (k === 'shape') { both(def.genes[0], val && val !== 'plain' ? GN.shapeBases(val) : [0, 0, 0, 0]); return g; }
    if (k === 'switch') { both(def.genes[0], val ? (def.code || [3, 3, 3, 3]) : [1, 1, 1, 1]); return g; }
    const v = k === 'pick' ? PICK_AT[Math.max(0, Math.min(4, val | 0))] : Math.max(0, Math.min(1, val));
    if (def.pos) { // colour genes read their bases in order; the hue's second gene only fine-tunes it
      const pv = def.sep ? Math.min(v, 0.996) : v; // the hue goes round: the end of its slider is not back at red
      def.genes.forEach((gi, i) => both(gi, def.sep && i > 0 ? posBases(0.5) : posBases(pv)));
      return g;
    }
    // counted genes: start every copy at the nearest sum, then nudge single copies while that gets closer
    const slots = [];
    for (const gi of def.genes) { slots.push([gi, 'a']); if (!GN.isHemi(g, gi)) slots.push([gi, 'b']); }
    const lvl = slots.map(() => Math.round(v * 12)), put = (i, n) => GN.setGeneBases(g, slots[i][0], sumBases(n), slots[i][1]);
    slots.forEach((_, i) => put(i, lvl[i]));
    let err = Math.abs(GN.trait01(g, id) - v);
    for (let it = 0; it < 30 && err > 1e-3; it++) {
      let best = null;
      for (let i = 0; i < slots.length; i++) for (const d of [-1, 1]) {
        const n = lvl[i] + d;
        if (n < 0 || n > 12) continue;
        put(i, n); const e = Math.abs(GN.trait01(g, id) - v); put(i, lvl[i]);
        if (e < err - 1e-9 && (!best || e < best.e)) best = { i, n, e };
      }
      if (!best) break;
      lvl[best.i] = best.n; put(best.i, best.n); err = best.e;
    }
    return g;
  }
  // Make a genome male or female (the lab's own sex change, on a bare genome).
  function studioSex(g, sex) {
    if (g.sex === sex) return g;
    const o = GN.Z_CHR * GN.CHR_LEN;
    if (sex === 'M') for (let i = 0; i < GN.CHR_LEN; i++) g.b[o + i] = g.a[o + i];
    g.sex = sex;
    return g;
  }
  // Write a studio design into a creature for good (sandbox games only).
  function studioApply(S, c, g) {
    if (!S.sandbox) return 'The design studio is for sandbox games.';
    if (c.mutant) return COOKED;
    c.g = GN.clone(g);
    const P = RB.pheno.express(c.g);
    if (c.person && !P.person) { RB.state.soldPerson(S, c); c.person = null; }
    c.clothes = P.person ? c.clothes || RB.npc.clothes(new RB.core.Rng(c.id * 7919), null) : null;
    if (!c.person) c.momKey = c.dadKey = null; // named after what it is now, not after the kinds of its parents
    RB.state.dirty(c);
    RB.state.note(S, c, 'was redesigned in the lab\'s design studio');
    return '';
  }

  // ---- the Guide tab: how genes work, and what every kind of gene does
  const GUIDE_INTRO = [
    ['Two copies', 'Every gene comes in two copies: A from one parent and B from the other. A female has a single copy of the genes on the Z chromosome (the last row; marked "on Z" below), so whatever that copy says is what she gets, and a male passes his Z genes to his daughters.'],
    ['Four bases', 'Each copy is four bases (A C G T, worth 0 1 2 3). Most genes just add their bases up, so ACGT and TGCA mean the same; colour genes read them in order as one number, so any change of base changes the colour.'],
    ['Copies together', 'The two copies are blended. Each copy also carries its own dominance, so a cross can take a body part wholly after one parent or land between the two. A dominant gene (marked dom) shows with one strong copy.'],
    ['I, II, III', 'Big traits are spread over two or three genes (Muscle I, II and III). The first is the major gene and counts most; they light up green together on the chromosome map.'],
    ['Switches', 'Oddities are switches: a copy is ON when its bases add up to 9 or more. Most switches are recessive and need both copies ON; Melanism is dominant and needs one copy at 10+. Twin head needs both its genes switched on. The Back sail is fussier still: both copies must read TATA exactly.'],
    ['Bill shapes', 'The Bill shape gene is read letter by letter: a copy ending in TA spells a shape, chosen by its first two letters (spoon, sickle, awl, crossed tips, helmet, skimmer, needle, toothy jaws, long snout; see its entry below). Both copies must spell the same shape. Edit both copies of it at the CRISPR bench to give any bird a spoonbill\'s bill, or a tyrannosaur\'s jaws.'],
    ['In the lab', 'Extract copy A or B into a beaker, edit its bases at the CRISPR bench, and inject it into copy A, copy B or both of another creature or an egg. Junk DNA does nothing at all.'],
  ];
  const GROUP_NAMES = { body: 'Body', head: 'Head and neck', beak: 'Beak', legs: 'Legs and feet', wings: 'Wings and tail', crest: 'Comb and crest', colour: 'Colours', vigour: 'Strength and health', mind: 'Mind', life: 'Life', odd: 'Oddities (switches)' };
  const GROUP_ORDER = ['body', 'head', 'beak', 'legs', 'wings', 'crest', 'colour', 'vigour', 'mind', 'life', 'odd'];
  const GENE_GUIDE = {
    size: 'Overall scale of the whole body. Weight grows with roughly its cube: big birds have far more health and hit a little harder, and fight in heavier weight classes; it also deepens the voice.',
    bodyLen: 'Length of the torso. A longer body is heavier and has a little more health.',
    bodyDepth: 'How deep and round the body is. Deeper means heavier with more health, but slower to run and to jump.',
    posture: 'How the body is carried: low points it flat like a duck, high stands it upright like a penguin or a gamecock. Looks, mostly: it moves where the legs meet the body.',
    chest: 'How full and rounded the breast is. Looks only.',
    neckLen: 'Length of the neck. A long neck reaches further with the beak, so it strikes from further away.',
    neckThick: 'Thickness of the neck. A thick neck (helped by muscle) holds the head steadier; a thin one lets it wobble about.',
    neckCurve: 'How much the neck bends into an S. Looks only.',
    headSize: 'Size of the head. The beak grows with the head, so a big head carries a bigger beak, and is a bigger target.',
    eyeSize: 'Size of the eyes. Big eyes see in the dark: in the arena where the lights go out they still hit what they aim at, and dodge.',
    beakLen: 'Length of the beak: more reach, and a sharper peck up to about twice the usual length. Below a stub there is no beak at all and pecks barely hurt.',
    beakDepth: 'How deep and heavy the beak is. A heavier beak adds a little to every peck.',
    beakHook: 'A hooked tip, like a hawk\'s. The single biggest boost to peck damage.',
    beakFlat: 'A flat bill, like a duck\'s. It blunts pecks a lot.',
    pouch: 'A throat pouch under the beak, like a pelican\'s. Looks only.',
    legLen: 'Length of the legs: a longer stride (faster), longer kicks and higher jumps. Very long legs are harder to balance.',
    shin: 'How the leg is split between thigh and shin. Changes the look of the stride.',
    legThick: 'Thickness of the legs. Sturdier legs keep their balance better, and add a little weight.',
    footSize: 'Size of the feet. Big feet grip the ground (quicker to get going) and keep their balance.',
    talon: 'Claws on the toes. They make kicks much sharper and grip the ground.',
    spur: 'Spurs on the back of the legs. They make kicks sharper. Males grow them fully, hens about a third.',
    web: 'Webbing between the toes (dominant). With half or more, wild birds of the kind walk into water and swim; below that they stay on land.',
    wingSize: 'Size of the wings: wing buffets in a fight, flapping hops, and flight if the wings are big enough for the weight (flyers can take off when you come near).',
    wingPoint: 'Wing shape, from round to pointed. Looks only.',
    tailLen: 'Length of the tail; hens grow shorter tails. Long tails score at the sideshow Pageant.',
    tailFan: 'How wide the tail spreads, up to a peacock fan; hens fan less. Scores at the Pageant.',
    tailUp: 'How the tail is held, from drooping to cocked high. Looks only.',
    comb: 'Size of the comb; hens grow smaller combs. Scores at the Pageant.',
    combType: 'Shape of the comb: casque, knob, single, rose or pea.',
    wattle: 'Wattles hanging under the beak; hens grow smaller ones.',
    crest: 'A crest of feathers on the head. Scores at the Pageant.',
    bareHead: 'A bare-skinned head and neck, like a vulture\'s or a cassowary\'s.',
    hue: 'The main colour of the plumage, all round the colour wheel. Read as a number, so any change of base shifts the colour; the second gene fine-tunes it.',
    sat: 'How vivid the plumage is, from dull to bright. Vivid birds score at the Pageant.',
    lit: 'How light the plumage is, from near black to pale.',
    hueWing: 'Shifts the wings\' colour away from the body\'s.',
    litWing: 'Makes the wings darker or lighter than the body.',
    hueTail: 'Shifts the tail\'s colour away from the body\'s.',
    litTail: 'Makes the tail darker or lighter than the body.',
    hueHead: 'Shifts the head\'s colour away from the body\'s.',
    litHead: 'Makes the head darker or lighter than the body.',
    beakTone: 'Colour of the beak, from black and slate grey through yellow and orange to red. Looks only.',
    legTone: 'Colour of the legs and feet, from black and slate grey through yellow and orange to pink. Looks only.',
    combHue: 'Colour of the comb, wattles and any bare skin.',
    pattern: 'The feather pattern: pied, barred, solid, speckled or laced. Any pattern but solid scores at the Pageant.',
    patContrast: 'How strongly the feather pattern stands out against the main colour, from barely there to bold.',
    belly: 'How much of the underside is pale, from none to a white belly under the main colour.',
    sheen: 'A metallic, iridescent sheen (dominant). Scores at the Pageant.',
    eyeTone: 'Colour of the eyes, from black through brown and amber to yellow. Looks only.',
    muscle: 'Raw strength: Power in the ring (how hard every strike lands), plus running speed, jumping and getting going. Training Strength adds up to 15%.',
    bone: 'Bone density: heavier and much harder to hurt (more health), with heavier wing buffets, but a little worse at jumping.',
    lungs: 'Wind: Stamina, how long it keeps fighting before it has to back off and rest. Training Wind adds up to 15%.',
    reflex: 'Reflexes: quicker steps and strikes, so more Speed and more attacks, and better dodging. Training Reflexes adds up to 15%.',
    hide: 'A tough hide: more health, so Toughness, without the weight of bone. Training Toughness at the dummy adds up to 35% more health.',
    aggression: 'Fury: how eagerly it closes in and how often it strikes. Males get a little more.',
    courage: 'Guts: morale. Brave birds shrug off hits, and very brave ones never run away. Training Nerve adds to it.',
    focus: 'Half of Wits: aims for the head more often, obeys your shouted commands, and sees better in the dark.',
    cunning: 'Half of Wits: dodges strikes and backs off at the right moment.',
    lifespan: 'How many days it lives before it retires (about 9 to 22). Out in the wild, a freed bird dies the night after its last day; on your islands, two days after.',
    fertility: 'The chance of an egg when it nests (the two parents are averaged).',
    growth: 'How fast a chick grows up: the faster, the fewer days until it is an adult.',
    appetite: 'How much it would like to eat. Every creature is full on one grain a day, so for now it changes nothing you can see.',
    voicePitch: 'How high or low its call is (size also deepens it).',
    voiceRasp: 'How rough or clear its call sounds, from a clean whistle to a hoarse croak.',
    voiceLen: 'How long its call lasts, from a short chirp to a long drawn-out cry.',
    armLen: 'Length of the arms, if it has the Arms switch on. Longer arms punch from further away.',
    billShape: 'The shape of the bill, read letter by letter. A copy spells a shape when it ends in TA, and its first two letters say which: ACTA a spoon (spoonbill; pecks 25% weaker), AGTA a sickle curved down (ibis), ATTA an awl curved up (avocet), CATA crossed tips (crossbill), CCTA a helmet on top (hornbill; 10% harder), CGTA a lower half longer than the upper (skimmer), CTTA a needle longer than the bird (swordbill; 20% harder, and much longer), GATA toothy reptile jaws (tyrannosaur; 45% harder) and GCTA a long toothy snout (spinosaur; 30% harder). Recessive: the bill takes a shape only when both copies spell the same one, so a spoonbill crossed with a hen has a plain bill, and a quarter of their grandchildren a spoon again. Junk almost never spells one by chance.',
    sail: 'A tall sail of skin on long spines along the back, coloured like a comb (spinosaur). Recessive, and fussy: both copies must read TATA, letter for letter. Looks only, and very striking.',
    teeth: 'Teeth in the beak: every peck hurts 25% more.',
    arms: 'Arms with hands: it punches (sharper with talons). With Bare skin and no beak to speak of, it is a person.',
    bare: 'Bare skin instead of feathers. With Arms and almost no beak, it is a person.',
    twoHeadsA: 'Twin head, part one. With Twin head II also on, it grows a second head and its pecks hurt 25% more.',
    twoHeadsB: 'Twin head, part two. With Twin head I also on, it grows a second head and its pecks hurt 25% more.',
    glow: 'It glows softly, day and night. Looks only, and rather striking.',
    tailBone: 'A bony tail like a dinosaur\'s, where a feathered tail would be.',
    gigas: 'Gigantism: half as big again as its genes would make it, with all the weight, health and power that brings.',
    nana: 'Dwarfism: about two thirds of the size its genes would make it, much lighter and with less health.',
    knee: 'Knees that bend forward instead of back. Looks only.',
    cyclops: 'A single eye in the middle of the face. Looks only.',
    earTuft: 'Feather tufts like an owl\'s ears. Looks only.',
    legsExtra: 'Four legs: 15% faster and much steadier on its feet.',
    fluff: 'Feathers growing down over the feet. Looks only.',
    hackle: 'A silver-white cape of long hackle feathers over the neck and shoulders, with dark streaks, on whatever colour the body is (the Brahma\'s look). Recessive, and fussy: both copies must read GCGC, letter for letter. Looks only.',
    melanic: 'Melanism (dominant): one strong copy turns the whole bird black with a sheen, over whatever the colour genes say.',
    leucistic: 'Leucism (recessive): with both copies on, the bird comes out white.',
  };
  const MODE_NAMES = { add: 'blends', dom: 'dominant', rec: 'recessive' };
  // The bill shapes in words, and the bases that spell each (genome.js: SHAPE_CODES; a copy ends in TA).
  const SHAPE_WORDS = { plain: 'a plain bill', spoon: 'a spoon (spoonbill)', down: 'a sickle curved down (ibis)', up: 'an awl curved up (avocet)', crossed: 'crossed tips (crossbill)',
    casque: 'a helmet on top (hornbill)', skimmer: 'a long lower half (skimmer)', sword: 'a needle longer than the bird (swordbill)', jaws: 'toothy reptile jaws (tyrannosaur)', snout: 'a long toothy snout (spinosaur)' };
  const shapeSpell = (sh) => GN.SHAPE_CODES.indexOf(sh) >= 0 ? GN.shapeBases(sh).map((b) => GN.BASES[b]).join('') : '';
  // One entry per kind of gene: its name, its genes, how it is inherited and what it does.
  function guideEntries() {
    const out = [];
    for (const grp of GROUP_ORDER) {
      for (const def of GN.TRAIT_LIST.filter((d) => d.group === grp)) {
        const z = def.genes.map((gi, k) => (GN.GENES[gi].chr === GN.Z_CHR ? ['I', 'II', 'III'][k] : null)).filter(Boolean);
        const onZ = !z.length ? '' : def.n === 1 ? ' · on Z' : ' · ' + (z.length > 1 ? 'genes ' : 'gene ') + z.join(' and ') + ' on Z';
        const how = def.shape ? 'shape gene · recessive' : def.code ? 'recessive switch, both copies ' + def.code.map((b) => GN.BASES[b]).join('') : def.switch ? (def.mode === 'dom' ? 'dominant switch, one copy at ' + def.thr + '+' : 'recessive switch, both copies at ' + def.thr + '+')
          : (def.n > 1 ? def.n + ' genes' : '1 gene') + ' · ' + MODE_NAMES[def.mode] + (def.pos ? ' · read in order' : '');
        out.push({ id: def.id, group: grp, groupName: GROUP_NAMES[grp], label: def.label, genes: def.genes.slice(), how: how + onZ, onZ: z.length > 0, text: GENE_GUIDE[def.id] || '' });
      }
    }
    return out;
  }
  const guideOf = (gi) => { const tr = GN.GENES[gi] && GN.GENES[gi].trait; return tr ? guideEntries().find((e) => e.id === tr) : null; };
  // What one copy of a gene (its four bases) means for its trait, in words, for the sequencer.
  const HUES = ['red', 'orange', 'yellow', 'lime', 'green', 'teal', 'cyan', 'blue', 'indigo', 'violet', 'magenta', 'pink'];
  function describe(S, gi, bases) {
    const g = GN.GENES[gi];
    if (!g.trait) return 'Does nothing anyone can find.';
    if (!known(S, gi)) return 'Unknown. Sequence more animals to learn what it does.';
    const def = GN.TRAITS[g.trait], sum = bases[0] + bases[1] + bases[2] + bases[3];
    const letters = bases.map((b) => GN.BASES[b]).join('');
    if (def.shape) {
      const sh = bases[2] === 3 && bases[3] === 0 ? GN.SHAPE_CODES[bases[0] * 4 + bases[1]] : '';
      return sh ? 'Bill shape copy: spells ' + SHAPE_WORDS[sh] + ' (' + letters + '; both copies must spell the same).' : 'Bill shape copy: spells nothing (' + letters + '). A copy spells a shape when it ends in TA.';
    }
    if (def.code) {
      const on = def.code.every((b, i) => bases[i] === b), want = def.code.map((b) => GN.BASES[b]).join('');
      return on ? def.label + ' copy: ON (' + want + '; needs both copies).' : def.label + ' copy: off (' + letters + '). It must read ' + want + ', in both copies.';
    }
    if (def.switch) {
      const need = def.mode === 'dom' ? 'one copy is enough' : 'needs both copies';
      return sum >= def.thr ? 'Switch copy: ON (' + need + ').' : 'Switch copy: off. ' + def.thr + '+ turns it on (' + need + ').';
    }
    if (g.pos) {
      const n = bases[0] * 64 + bases[1] * 16 + bases[2] * 4 + bases[3];
      if (def.id === 'hue' && g.k === 0) return 'Plumage hue: ' + HUES[Math.floor(n / 256 * 12) % 12] + ' (' + n + '/255, first letter weighs most)';
      return def.label + ': ' + n + '/255 (colour gene: the first letter weighs most)';
    }
    return def.label + ': ' + (sum <= 3 ? 'very low' : sum <= 5 ? 'low' : sum <= 7 ? 'middling' : sum <= 9 ? 'high' : 'very high') + ' (' + sum + '/12)';
  }

  // ---- fossils
  // in a sandbox game every fossil is always complete: rebuild as many as you like, for free
  const fragments = (S, set) => (S.sandbox ? FRAGMENTS : S.lab.fossils[set] || 0);
  function addFragment(S, set) { S.lab.fossils[set] = (S.lab.fossils[set] || 0) + 1; }
  // Four fragments and a fee give an egg of the lost species.
  function rebuild(S, set) {
    if (fragments(S, set) < FRAGMENTS) return 'You need ' + FRAGMENTS + ' fragments.';
    if (!S.sandbox) {
      if (S.money < REBUILD_COST) return 'Rebuilding costs $' + REBUILD_COST + '.';
      S.money -= REBUILD_COST; S.lab.fossils[set] -= FRAGMENTS;
    }
    const g = RB.species.make(set, S._rng, { sport: 0.1 });
    const name = RB.species.nameOf(RB.species.SPECIES[set], g.sex);
    RB.state.layEgg(S, { id: S.nextId++, g, nest: -1, mom: RB.species.generic(set), dad: RB.species.generic(set), momKey: set, dadKey: set, col: '#e8dcc0', spot: '#8a7a5a', fossil: true });
    return '';
  }
  // ---- mysterious bones: not old enough to be fossils. Reading their DNA (BONES_FEE) brings back
  // whatever bird they came from, as a whole-genome beaker for the Beakers tab (inject it into an egg or a
  // creature to bring the bird back): any living kind, nothing prehistoric, nobody's legend.
  const BONES_FEE = 250;
  const boneKinds = () => RB.species.IDS.filter((id) => { const s = RB.species.SPECIES[id]; return !s.extinct && !s.person && !s.legend; });
  // Returns { id, name, vial } of the kind read, or { err }.
  function readBones(S) {
    if (!RB.state.count(S, 'bones')) return { err: 'No mysterious bones. They turn up when you dig, and under the dust at the Bone Quarry.' };
    if (!S.sandbox && S.money < BONES_FEE) return { err: 'Reading the DNA in bones costs $' + BONES_FEE + '.' };
    if (!S.sandbox) S.money -= BONES_FEE;
    RB.state.take(S, 'bones');
    const id = S._rng.pick(boneKinds()), g = RB.species.make(id, S._rng, { sport: 0.05 }), gen = RB.species.generic(id);
    const name = RB.species.nameOf(RB.species.SPECIES[id], g.sex);
    const vial = { id: S.nextId++, full: true, genome: GN.serialize(g), name, from: 'mysterious bones', label: gen, key: id };
    S.lab.vials.push(vial);
    return { id, name, vial };
  }
  function powerOn(S) {
    if (S.lab.power) return true;
    if (!RB.state.take(S, 'fuse', 3)) return false;
    S.lab.power = true;
    return true;
  }

  RB.lab = { BONES_FEE, boneKinds, readBones, COOKED, CHAMBER_MIN, poolWord, AMALGAM_FEE, mixGenomes, chamberCheck, amalgamate, PICKS, SHAPES, studioKind, studioGet, studioSet, studioSex, studioApply, EDIT_FEE, INJECT_FEE, CLONE_FEE, FEES, feeOf, pay, sequenced, SHAPE_WORDS, shapeSpell, changeSex, related, intoCopy, GUIDE_INTRO, GENE_GUIDE, GROUP_NAMES, GROUP_ORDER, guideEntries, guideOf, FRAGMENTS, REBUILD_COST, SEQ_FEE, known, knownCount, codingCount, geneLabel, reveal, sequence, extract, vialSum, copyGenome, vialGenome, genomeGene, removeVial, inject, preview, edit, offTarget, guide, describe, fragments, addFragment, rebuild, powerOn };
})();
