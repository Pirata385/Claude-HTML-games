// state.js — the save: money, day, creatures, eggs, inventory, upgrades, and the rules that move
// it forward (feeding, training, nesting, sleeping). No DOM; scenes only call into this.
(function () {
  'use strict';
  const RB = globalThis.RB;
  const { Rng, clamp, hashStr } = RB.core;
  const GN = RB.genome;

  const BIRD_NAMES = [
    'Pepper', 'Biscuit', 'Farofa', 'Pimenta', 'Trovao', 'Pipoca', 'Fuba', 'Quindim', 'Pacoca', 'Cuscuz', 'Jilo', 'Faisca', 'Brasa', 'Ticao', 'Banze', 'Fuzue', 'Muvuca',
    'Xodo', 'Caju', 'Dende', 'Mandioca', 'Rapadura', 'Canjica', 'Tapioca', 'Moqueca', 'Sabia', 'Zangado', 'Relampago', 'Ventania', 'Capitao', 'Baronesa', 'Duque',
    'Marques', 'Comadre', 'Valente', 'Mimoso', 'Furacao', 'Chuvisco', 'Garoa', 'Poeira', 'Carvao', 'Ferrugem', 'Canela', 'Cravo', 'Mostarda', 'Pequi', 'Jabuti',
    'Tucupi', 'Feijao', 'Torresmo', 'Bolacha', 'Cocada', 'Brigadeiro', 'Goiabada', 'Catuaba', 'Bambu', 'Graveto', 'Pedrita', 'Pamonha', 'Curau', 'Mungunza', 'Acaraje',
    'Vatapa', 'Baiao', 'Xaxado', 'Forro', 'Frevo', 'Samba', 'Chorinho', 'Maracatu', 'Pirulito', 'Chiclete', 'Pacoquinha', 'Jujuba', 'Bombom', 'Sonho', 'Pastel',
    'Coxinha', 'Esfiha', 'Empada', 'Pudim', 'Mingau', 'Angu', 'Polenta', 'Pinhao', 'Jabuticaba', 'Pitanga', 'Acerola', 'Cupuacu', 'Graviola', 'Manga', 'Maracuja',
    'Guarana', 'Carambola', 'Tamarindo', 'Abacaxi', 'Melancia', 'Azeitona', 'Batuta', 'Bigode', 'Careca', 'Cabecao', 'Tampinha', 'Tico', 'Teco', 'Bidu', 'Toto',
    'Fumaca', 'Neblina', 'Granizo', 'Trovoada', 'Tempestade', 'Raio', 'Cometa', 'Foguete', 'Turbo', 'Corisco', 'Lampiao', 'Sargento', 'Almirante', 'Doutor', 'Professor',
    'Princesa', 'Rainha', 'Imperador', 'Sultao', 'Pirata', 'Bandido', 'Cangaceiro', 'Vaqueiro', 'Boiadeiro', 'Sanfona', 'Pandeiro', 'Cuica', 'Tamborim', 'Berimbau',
    'Viola', 'Gaita', 'Apito', 'Biruta', 'Pipa', 'Peteca', 'Piao', 'Ioio', 'Bolinha', 'Pingo', 'Floco', 'Algodao', 'Pluma', 'Penacho', 'Topete', 'Esporao', 'Bicudo',
    'Tinoco', 'Mane', 'Juvenal', 'Tonico', 'Genoveva', 'Clotilde', 'Gertrudes', 'Filomena', 'Esmeralda', 'Perola', 'Rubi', 'Safira', 'Topazio', 'Jade', 'Opala', 'Ambar',
    'Cobre', 'Bronze', 'Prata', 'Diamante', 'Nugget', 'Waffles', 'Pancake', 'Muffin', 'Noodle', 'Pickles', 'Dumpling', 'Peanut', 'Pretzel', 'Sprout', 'Turnip', 'Radish',
    'Clover', 'Thistle', 'Bramble', 'Rusty', 'Sparky', 'Ziggy', 'Rocket', 'Thunder', 'Blizzard', 'Gizmo', 'Gumbo', 'Tater', 'Chickpea', 'Meringue', 'Custard', 'Truffle',
    'Paprika', 'Saffron', 'Nutmeg', 'Ginger', 'Juniper', 'Basil', 'Sage', 'Admiral', 'Duchess', 'Baron', 'Marmalade', 'Crumpet', 'Toffee', 'Sprinkles', 'Dynamo',
    'Tornado', 'Pistachio'];

  // opts: { sandbox: everything unlocked from the start (every upgrade and tool, the lab powered,
  //   no debt, the open sea) }
  function create(seed, opts) {
    const S = {
      v: 1, seed: seed >>> 0, rs: (seed ^ 0x51ab) >>> 0, day: 1, time: 6, money: 150, debt: 15000, heat: 0, heatPeople: 0, heatDays: 0, nextId: 1,
      birds: [], eggs: [], roost: [], released: [], markers: {}, visited: {}, isles: [], netted: {}, unlocked: {}, fame: [], bills: 1, rematch: [],
      inv: { shovel: 10, grain: 8 }, equip: {}, up: { cage: 0, engine: 0, tires: 0, coop: 0, nest: 0, incubator: 0, eincub: 0, isotray: 0, dummy: 0, boat: 0, boatcabin: 0, boathold: 0, boatspeed: 0 },
      feeder: 0, pos: null, dug: {}, marksDug: {}, wildGone: null, npc: {}, league: {}, bets: {}, mapV: MAP_V,
      lab: { power: false, fuses: 0, atlas: {}, vials: [], fossils: {}, seq: {}, feesV: 1 },
      codex: { species: {}, ach: {} }, bfc: { stamps: 0, sold: 0 },
      stats: { fights: 0, wins: 0, caught: 0, dug: 0, bred: 0, sold: 0, earned: 0, kidnapped: 0 },
      goal: 0, won: false, fieldV: 2,
    };
    S._rng = new Rng(S.rs);
    const r = S._rng;
    addBird(S, RB.species.make('chicken', r, { sex: 'M', sport: 0 }), { name: 'Capitao', bond: 0.5, origin: 'start' });
    addBird(S, RB.species.make('chicken', r, { sex: 'F', sport: 0 }), { name: 'Farofa', bond: 0.5, origin: 'start' });
    S.codex.species.chicken = true;
    RB.field.starterFalcon(S); // a trained falcon in the truck, and the glove to fly it from
    if (opts && opts.sandbox) {
      S.sandbox = true; S.debt = 0; S.money = 5000;
      for (const id of Object.keys(RB.items.UPGRADES)) S.up[id] = RB.items.UPGRADES[id].prices.length;
      for (const id of ['detector', 'launcher', 'lantern', 'silverglove', 'goldshovel']) S.equip[id] = true;
      S.lab.power = true; S.inv.bignet = 5; S.inv.seed = 5;
    }
    return S;
  }
  // The open sea: unlocked by beating the Grand Ring and paying off the debt (or from the start in
  // a sandbox game). The boat comes with the truck, so the mainland's lakes are open from the start;
  // an older save that bought the old speedboat kit (S.up.boat) keeps the sea it had.
  const openSea = (S) => !!S.sandbox || (!!S.won && S.debt <= 0) || !!(S.up && S.up.boat);
  const hasBoat = () => true;
  // an upgrade for sale now? The boat's wait for the open sea
  const upgradeOpen = (S, id) => { const u = RB.items.UPGRADES[id]; return !!u && (!u.open || openSea(S)); };
  // The boat's upgrades (Biu's Garage, once the sea is open): its fishing cabin (birds), its hold
  // (fish) and its speed on the water, by level.
  const CABIN = [1, 2, 3, 6], HOLD = [50, 100, 250, 500], BOAT_SPEED = [1, 2, 2.25, 2.5];
  const cabinCap = (S) => CABIN[Math.min(CABIN.length - 1, S.up.boatcabin || 0)];
  const holdCap = (S) => HOLD[Math.min(HOLD.length - 1, S.up.boathold || 0)];
  const boatSpeed = (S) => BOAT_SPEED[Math.min(BOAT_SPEED.length - 1, S.up.boatspeed || 0)];
  // the fish you are carrying (all of them ride in the hold), and the room left for more
  const fishCount = (S) => { let n = 0; for (const id of Object.keys(S.inv)) { const it = RB.items.ITEMS[id]; if (it && it.kind === 'fish') n += S.inv[id] || 0; } return n; };
  const holdRoom = (S) => Math.max(0, holdCap(S) - fishCount(S));

  function freeName(S, r) {
    const used = new Set(S.birds.concat(S.roost || []).map((b) => b.name));
    for (let i = 0; i < 30; i++) { const n = r.pick(BIRD_NAMES); if (!used.has(n)) return n; }
    return r.pick(BIRD_NAMES) + ' ' + (2 + r.int(0, 97));
  }

  // o: { name, age, bond, origin, at, person (npc id), clothes, mom, dad (species labels of the parents),
  //      ma, pa (who the parents were: { id, name, sex }) }
  // A new creature, not yet anywhere (addBird puts it in your flock).
  function makeBird(S, genome, o) {
    o = o || {};
    const c = { id: S.nextId++, name: o.name || freeName(S, S._rng), g: genome, age: 0, bond: o.bond === undefined ? 0.1 : o.bond, at: o.at || 'home', origin: o.origin || 'wild',
      train: { muscle: 0, lungs: 0, reflex: 0, courage: 0, tough: 0 }, cond: 1, hp: 1, rest: 0, tired: false, fed: false, hungry: 0, bouts: 0, trained: false, wins: 0, losses: 0,
      hat: null, gear: null, buff: null, love: false, person: o.person || null, clothes: o.clothes || null, mom: o.mom || null, dad: o.dad || null, momKey: o.momKey || null, dadKey: o.dadKey || null, ma: o.ma || null, pa: o.pa || null, inj: 0 };
    c.age = o.age === undefined ? pheno(c).growDays + 1 : o.age;
    c._P = null;
    return c;
  }
  function addBird(S, genome, o) { const c = makeBird(S, genome, o); S.birds.push(c); return c; }
  // Who a parent was, as a young bird remembers it.
  const parentOf = (c) => ({ id: c.id, name: c.name, sex: c.g.sex });
  // A bird's family, for its card: each parent as { who, kind, c (the bird, if you still have it), e (its
  // Hall of Fame entry, if it has one) }, and the young it has had that are still with you or on your islands.
  function family(S, c) {
    const all = S.birds.concat(S.roost || [], ...(S.isles || []).map((i) => i.birds)), find = (id) => all.find((b) => b.id === id) || null;
    const one = (who, kind) => (who || kind ? { who: who || null, kind: kind || null, c: who ? find(who.id) : null, e: who ? fameOf(S, who.id) : null } : null);
    const young = all.filter((b) => (b.ma && b.ma.id === c.id) || (b.pa && b.pa.id === c.id));
    return { mother: one(c.ma, c.mom), father: one(c.pa, c.dad), young };
  }

  // The tonic of eternal vigor (c.eternal): 1 in a normal game, the bird never dies (unless it goes to
  // BFC) and can breed for ever, but still retires from the ring and the sideshow; 2 in a sandbox
  // game, no limits at all: it never retires and its body never grows old.
  // The age its body shows: a sandbox eternal stays in its prime however old it gets.
  function bodyAge(c) {
    if (c.eternal !== 2) return c.age;
    const prime = Math.floor(Math.round(GN.traitValue(c.g, 'lifespan')) * 0.8);
    return Math.min(c.age, prime);
  }
  // Phenotype of a creature, cached until something that shapes it changes.
  function pheno(c) {
    const age = bodyAge(c), key = age + '|' + c.train.muscle + '/' + c.train.lungs + '/' + c.train.reflex + '/' + c.train.courage + '/' + (c.train.tough || 0) + '|' + c.cond + (c.blessed ? '|b' : '') + (c.edit ? '|' + JSON.stringify(c.edit) : '');
    if (!c._P || c._Pk !== key) { c._P = RB.pheno.override(RB.pheno.express(c.g, { age, train: c.train, cond: c.cond, blessed: !!c.blessed }), c.edit); if (c.mutant) RB.pheno.mutant(c._P, c.mutant); c._Pk = key; } // c.edit: numbers set by hand (sandbox)
    return c._P;
  }
  const dirty = (c) => { c._P = null; };

  // ---- kinds as keys: a species id, 'human', or for a cross 'a*b'. Young of two parents of the same
  // kind are of that kind; young of two different kinds are a mixed kind that its own young carry on.
  // A cross is known by the two kinds that make up most of it (each parent counts for half), never
  // more, so keys and names stay short however many generations mix. (They used to be joined whole,
  // 'dad*mom', doubling every generation: after twenty on an island a single bird carried hundreds of
  // thousands of letters and the save grew too big for the browser to keep.)
  function keyWeights(key) {
    const parts = String(key || '').split('*').filter(Boolean), w = new Map();
    for (const p of parts) w.set(p, (w.get(p) || 0) + 1 / parts.length);
    return w;
  }
  function topKinds(w) {
    const order = [...w.keys()];
    return order.sort((a, b) => w.get(b) - w.get(a) || order.indexOf(a) - order.indexOf(b)).slice(0, 2).join('*');
  }
  // A key in its short form (older saves can hold very long ones).
  function normKey(key) {
    if (!key) return key;
    const parts = String(key).split('*');
    if (parts.length <= 2) return parts.length === 2 && parts[0] === parts[1] ? parts[0] : key;
    const w = new Map(), first = [];
    for (const p of parts) { if (!w.has(p)) first.push(p); w.set(p, (w.get(p) || 0) + 1); }
    return topKinds(new Map(first.map((p) => [p, w.get(p)])));
  }
  // The kind of the young of a dad of one kind and a mom of another.
  function crossKey(dadKey, momKey) {
    if (!dadKey || !momKey) return normKey(dadKey || momKey);
    if (dadKey === momKey) return normKey(dadKey);
    const w = new Map();
    for (const k of [normKey(dadKey), normKey(momKey)]) for (const [id, x] of keyWeights(k)) w.set(id, (w.get(id) || 0) + x * 0.5);
    return topKinds(w);
  }
  // What to call a kind: a species' own name (by sex, if given), or a cross named after its two kinds.
  function keyName(key, sex) {
    const nm = (id, sx) => (RB.species.SPECIES[id] ? (sx ? RB.species.nameOf(RB.species.SPECIES[id], sx) : RB.species.generic(id)) : id.charAt(0).toUpperCase() + id.slice(1));
    const ids = String(normKey(key) || '').split('*').filter(Boolean);
    if (!ids.length) return '';
    return ids.length === 1 ? nm(ids[0], sex) : RB.species.blendNames(nm(ids[0]), nm(ids[1]));
  }
  function kindKey(c) {
    if (c.person) return 'human';
    if (c.momKey && c.dadKey) return crossKey(c.dadKey, c.momKey);
    return pheno(c).species.id;
  }
  const isCross = (c) => !!(c.momKey && c.dadKey && c.momKey !== c.dadKey);
  // A sex-neutral name for a kind, used to name crosses after both parents.
  const mutantName = (c) => (RB.pheno.MUTANTS[c.mutant] || {}).name || 'Mutant';
  function label(c) {
    if (c.person) return c.kindName || 'Person';
    if (c.mutant) return mutantName(c);
    const k = c.momKey && c.dadKey ? kindKey(c) : c.momKey;
    return k ? keyName(k) : RB.species.generic(pheno(c).species.id);
  }
  // What to call its kind on its card: crosses are named after their kinds.
  function kind(c) {
    if (c.person) return c.kindName || 'Person'; // a person, or the Coronel's sort of person: a rooster-man
    if (c.mutant) return mutantName(c); // the BFC vault's roast chicken or nugget bucket
    const k = c.momKey && c.dadKey ? kindKey(c) : c.momKey;
    if (k) return keyName(k, c.g.sex);
    if (c.amalgam) return pheno(c).species.name + ' amalgam'; // made in the lab's chamber from several creatures: named after what it looks most like
    return pheno(c).species.name;
  }
  // Older saves: shorten every kind key, and name the parents' kinds again from them.
  const NAME_MAX = 24;
  const shortName = (s) => (typeof s === 'string' && s.length > NAME_MAX ? s.slice(0, NAME_MAX - 1) + '…' : s);
  function fixKinds(o) {
    if (!o) return;
    for (const k of ['momKey', 'dadKey', 'key']) if (typeof o[k] === 'string') o[k] = normKey(o[k]);
    if (o.momKey) o.mom = keyName(o.momKey); else o.mom = shortName(o.mom);
    if (o.dadKey) o.dad = keyName(o.dadKey); else o.dad = shortName(o.dad);
    if (o.key) o.label = keyName(o.key); else if (o.label) o.label = shortName(o.label);
    if (o.cross) fixKinds(o.cross);
    if (o.bird) fixKinds(o.bird);
  }
  const isAdult = (c) => pheno(c).grow >= 1;
  // Past its lifespan a bird does not die: it retires. A retired bird no longer fights, nests,
  // trains or goes to the sideshow; Sunset Roost will look after it, or BFC will take it.
  // A sandbox bird with eternal vigor never retires.
  const isRetired = (c) => !c.person && c.eternal !== 2 && c.age >= pheno(c).lifespan;
  // Can still raise young: not retired, or kept going by eternal vigor.
  const canBreed = (c) => !c.mutant && (!isRetired(c) || !!c.eternal); // the vault's mutants are cooked: they never breed

  const byId = (S, id) => S.birds.find((b) => b.id === id) || null;
  const at = (S, where) => S.birds.filter((b) => b.at === where);
  // the yard's birds (and the nests' and the BFC truck's): not the truck's cage, nor the birds of prey
  // in the truck's hawk box ('hawk') or the house's cages ('house'), nor the fishers in the boat's
  // fishing cabin ('fish') or the house's fishing room ('pool'), which have places of their own
  const atHome = (S) => S.birds.filter((b) => b.at !== 'cage' && b.at !== 'hawk' && b.at !== 'house' && b.at !== 'fish' && b.at !== 'pool');
  // Birds of prey have places of their own: the truck's hawk box (HAWK_BOX of them: the only ones that
  // hunt) and the cages in the house (HOUSE_CAGES; the first is kept for the bird that is yours for
  // good, c.keep, Flecha). c.house is the cage a bird has in the house.
  const HAWK_BOX = 3, HOUSE_CAGES = 4;
  // The fishing birds' room in the house: a tiled pool with FISH_ROOM places, as the birds of prey have their cages.
  const FISH_ROOM = 4;
  const bound = (c) => !!(c && c.keep);
  const boundWhy = (c) => c.name + ' is yours for good: she never leaves you.';
  function freeCage(S, c) {
    if (c.keep) return 0;
    const used = new Set(at(S, 'house').filter((b) => b !== c).map((b) => b.house));
    for (let k = 1; k < HOUSE_CAGES; k++) if (!used.has(k)) return k;
    return -1;
  }
  const cageCap = () => Infinity; // the truck has no limit
  const coopCap = (S) => RB.items.COOP[S.up.coop];
  const nestCount = (S) => 1 + S.up.nest;
  // In a sandbox game every useful item and every cosmetic is endless: tools, feed, gear, hats and
  // lab supplies (not relics, which are only worth selling, and not bundles like the grain sack).
  const ENDLESS_KINDS = ['tool', 'feed', 'gear', 'hat', 'face', 'neck', 'back', 'feet', 'tail', 'body', 'lab'];
  const endless = (S, item) => { const it = RB.items.ITEMS[item]; return !!S.sandbox && !!it && ENDLESS_KINDS.includes(it.kind) && !it.gives; };
  const count = (S, item) => (endless(S, item) ? Infinity : S.inv[item] || 0);
  // the items you have, as ids: what is in the bag, and in a sandbox every endless one
  function owned(S) {
    const ids = Object.keys(S.inv).filter((id) => RB.items.ITEMS[id] && count(S, id) > 0);
    if (S.sandbox) for (const id of Object.keys(RB.items.ITEMS)) if (endless(S, id) && !ids.includes(id)) ids.push(id);
    return ids;
  }
  const fmtCount = (n) => (n === Infinity ? '∞' : String(n));
  function give(S, item, n) { if (endless(S, item)) return; S.inv[item] = (S.inv[item] || 0) + (n === undefined ? 1 : n); }
  function take(S, item, n) { n = n === undefined ? 1 : n; if (endless(S, item)) return true; if (count(S, item) < n) return false; S.inv[item] -= n; if (S.inv[item] <= 0) delete S.inv[item]; return true; }
  // ---- what a creature wears: a hat, something on the face, the neck, the back, the feet and the
  // tail, a full-body suit (all for show), and one piece of fighting kit. c.hat and c.gear as before;
  // the rest in c.acc.
  const slotOf = (id) => (RB.items.ITEMS[id] || {}).kind;
  function wornIn(c, slot) { return slot === 'hat' ? c.hat || null : slot === 'gear' ? c.gear || null : (c.acc && c.acc[slot]) || null; }
  function setSlot(c, slot, id) {
    if (slot === 'hat') c.hat = id || null; else if (slot === 'gear') c.gear = id || null;
    else { c.acc = c.acc || {}; if (id) c.acc[slot] = id; else delete c.acc[slot]; }
  }
  // Put something on (whatever was in that place goes back in the bag). Returns '' or why not.
  function wear(S, c, id) {
    const slot = slotOf(id);
    if (!RB.items.SLOTS.includes(slot)) return 'That is not something to wear.';
    if (slot === 'body' && c.mutant) return c.mutant === 'roast' ? 'It is a roast chicken already.' : 'Nothing fits over a bucket.';
    if (!take(S, id)) return 'You have none left.';
    const old = wornIn(c, slot);
    if (old) give(S, old);
    setSlot(c, slot, id);
    return '';
  }
  function unwear(S, c, slot) { const old = wornIn(c, slot); if (old) { give(S, old); setSlot(c, slot, null); } return old; }
  const outfit = (c) => RB.items.SLOTS.map((sl) => wornIn(c, sl)).filter(Boolean);
  // Pieces won through feats: hand over any earned and not yet given. Returns the item ids given.
  function grantUnlocks(S) {
    S.unlocked = S.unlocked || {};
    const got = [];
    for (const ach of Object.keys(RB.items.UNLOCKS)) {
      if (!S.codex.ach[ach] || S.unlocked[ach]) continue;
      S.unlocked[ach] = true; give(S, RB.items.UNLOCKS[ach]); got.push(RB.items.UNLOCKS[ach]);
    }
    return got;
  }
  // ---- habits: about half the birds settle into a quirk of their own once they are grown (the rest
  // just get on with being birds). Fixed for each bird; purely how it behaves in the yard.
  const QUIRKS = { circles: 'walks in circles', chaser: 'chases the others about', starer: 'stares at things for ages', singer: 'sings at odd hours', grudge: 'has it in for one bird' };
  const QUIRK_IDS = Object.keys(QUIRKS);
  function quirkOf(S, c) {
    if (!c || c.person || c.visitor || !isAdult(c)) return null;
    if (c.quirk !== undefined) return c.quirk;
    const h = hashStr(S.seed + ':q:' + c.id);
    return h % 100 < 48 ? QUIRK_IDS[Math.floor(h / 100) % QUIRK_IDS.length] : null;
  }
  // The one bird a grudge-bearer picks on, of those around it: always the same one while it is there.
  function grudgeTarget(c, list) {
    const others = list.filter((o) => o !== c && !o.person && !o.visitor);
    if (!others.length) return null;
    const k = (o) => hashStr(c.id + '>' + o.id);
    return others.reduce((best, o) => (k(o) < k(best) ? o : best));
  }

  // ---- Shades, the legend: a Brahma rooster in round mirror shades and suede sneakers (species.js:
  // brahma). On about one day in thirty he is out somewhere on the mainland, never on an island, awake
  // day and night; net him and he is yours, shades, sneakers and all. Once you have netted him he never
  // turns up again. And whenever your champion at the Grand Ring retires or leaves you, he is the one
  // who walks in and claims the title (economy.bossOf); while he holds it, he is too busy to roam.
  const LEGEND_ODDS = 1 / 30, LEGEND_SEED = 0x5ade5, LEGEND_NAME = 'Shades', LEGEND_ACC = { face: 'roundshades', feet: 'suedes' };
  function legendGenome(S) { return RB.species.make('brahma', new Rng((S.seed ^ LEGEND_SEED) >>> 0), { sex: 'M', sport: 0, variation: 0.25 }); }
  const legendCaught = (S) => !!(S.legend && S.legend.caught);
  const legendHoldsGrand = (S) => { const lg = S.league && S.league.grand; return !legendCaught(S) && !!(lg && lg.gen && !lg.boss); };
  // Where he is today on the mainland ({ x, y }), or null if he is not out.
  function legendToday(S, world) {
    if (legendCaught(S) || legendHoldsGrand(S) || !world) return null;
    if (S.legendForce && S.legendForce.day === S.day) return { x: S.legendForce.x, y: S.legendForce.y }; // called out by the dev menu
    const r = new Rng((S.seed ^ Math.imul(S.day + 1, 2246822519) ^ LEGEND_SEED) >>> 0);
    if (!r.chance(LEGEND_ODDS)) return null;
    for (let k = 0; k < 60; k++) {
      const x = r.range(600, RB.world.W - 600), y = r.range(600, RB.world.H - 600), b = RB.world.biomeAt(world, x, y);
      if (b && b !== 'water' && RB.world.inMain(x, y) && !RB.world.nearestSite(world, x, y, 300)) return { x, y };
    }
    return null;
  }
  // Netted: he joins you, as himself.
  function catchLegend(S) {
    const g = legendGenome(S), c = addBird(S, g, { at: 'cage', name: LEGEND_NAME, bond: 0.05, origin: 'wild', momKey: 'brahma', dadKey: 'brahma', mom: 'Brahma', dad: 'Brahma' });
    c.age = Math.max(c.age, pheno(c).growDays + 3); c.train = { muscle: 0.2, reflex: 0.2, lungs: 0.2, courage: 0.2, tough: 0.2 }; c.legend = 'shades';
    c.acc = Object.assign({}, LEGEND_ACC); c._P = null;
    S.legend = { caught: S.day, id: c.id };
    note(S, c, 'was netted out on the mainland: the legend, shades, sneakers and all'); title(c, 'The legend');
    return c;
  }

  // ---- Furacão, the rooster of the night: on a rare night (about one in sixteen) he comes to your yard,
  // stands there on one leg, blesses your weakest bird and is gone in a clap of thunder. The blessing
  // is for good: full training, a stronger, quicker, tougher, braver body (phenotype.js), the thunder
  // strike in bouts and a quicker second wind (fight.js), and a crackle about it. Only birds old
  // enough to fight, never people, and never one he has blessed already. Once a night at most.
  const FURACAO_ODDS = 1 / 16, FURACAO_SEED = 0xf0ac40;
  const furacaoCandidates = (S) => S.birds.filter((c) => !c.person && !c.blessed && c.at !== 'cage' && c.at !== 'crate' && c.at !== 'hawk' && c.at !== 'house' && c.at !== 'fish' && c.at !== 'pool' && isAdult(c));
  function furacaoTonight(S) {
    if (S.furacao && S.furacao.day === S.day) return false; // he came already tonight
    if (!furacaoCandidates(S).length) return false;
    return new Rng((S.seed ^ Math.imul(S.day + 1, 3266489917) ^ FURACAO_SEED) >>> 0).chance(FURACAO_ODDS);
  }
  // The weakest bird he would bless: the lowest numbers on the even scale.
  function furacaoPick(S) { const list = furacaoCandidates(S); return list.length ? list.reduce((a, b) => (statScore(pheno(b)) < statScore(pheno(a)) ? b : a)) : null; }
  function bless(S, c) {
    c.blessed = S.day; c.train = { muscle: TRAIN_MAX, lungs: TRAIN_MAX, reflex: TRAIN_MAX, courage: TRAIN_MAX, tough: TRAIN_MAX }; c.bond = Math.min(1, c.bond + 0.2);
    c.hp = 1; c.tired = false; c.rest = 0; c._P = null;
    note(S, c, 'was blessed by Furacão, the rooster of the night, who stood on one leg in the yard and vanished in a clap of thunder'); title(c, 'Blessed by Furacão');
    S.furacao = { day: S.day, blessed: c.id, n: ((S.furacao && S.furacao.n) || 0) + 1 };
  }
  // Furacão himself (from the photo the player sent): a tall, upright game rooster, cream all over and
  // speckled black, with a small red pea comb, a red face, little wattles, a short drooping tail and
  // long pale legs. (His golden aura is drawn when he comes: coop.js.)
  function furacaoGenome(S) {
    const t = Object.assign({}, RB.species.SPECIES.gamecock.t, { size: 1.25, posture: 0.72, legLen: 1.5, legThick: 1.15, neckLen: 1.3, bodyDepth: 0.95, hue: 0.1, sat: 0.18, lit: 0.86, hueHead: 0, litHead: 0, hueWing: 0, litWing: -0.03, hueTail: 0, litTail: -0.05,
      pattern: 0.7, patContrast: 1, belly: 0, sheen: 0, comb: 0.45, combType: 0.95, combHue: 0, wattle: 0.25, tailLen: 0.85, tailFan: 0.45, tailUp: 0.3, legTone: 0.5, beakTone: 0.5, eyeTone: 0.75, spur: 1, muscle: 1.4, reflex: 1.4, courage: 1 });
    return RB.genome.fromTargets(t, [], new Rng((S.seed ^ FURACAO_SEED) >>> 0), { sex: 'M', variation: 0 });
  }

  // ---- arena champions: an arena you have won is held by the bird that won it. When that bird
  // retires, or leaves you (sold, sent to BFC, set free, traded, or dead of old age on an island),
  // the title stands empty; a day later a new champion claims it, and you can fight them for it.
  function championAt(S, id) {
    for (const c of S.birds) if (c.id === id) return c;
    for (const c of S.roost || []) if (c.id === id) return c;
    for (const isle of S.isles || []) for (const c of isle.birds) if (c.id === id) return c;
    return null;
  }
  function championsNight(S, lines) {
    for (const id of Object.keys(S.league || {})) {
      const lg = S.league[id], A = RB.economy.ARENA[id];
      if (!A || !lg.boss) continue;
      if (lg.champ === undefined) { // won before champions were kept: the bird wearing the title, if any
        const holder = everyone(S).map((e) => e[0]).find((c) => (c.titles || []).includes('Champion of ' + A.name));
        if (!holder) continue;
        lg.champ = holder.id; lg.champName = holder.name;
      }
      if (lg.vacant === undefined) {
        const c = championAt(S, lg.champ);
        if (c && !isRetired(c) && c.at !== 'roost') continue;
        lg.vacant = c ? S.day : S.day - 1; // retired this morning, or gone during the day
        lines.push((c ? c.name + ' has retired' : (lg.champName || 'Your champion') + ' is no longer yours') + ': nobody holds the title at ' + A.name + ' now.' + (c ? ' Someone will claim it tomorrow.' : ''));
      }
      if (S.day >= lg.vacant + 1) {
        lg.boss = false; lg.ever = true; lg.gen = (lg.gen || 0) + 1;
        delete lg.champ; delete lg.vacant;
        const b = RB.economy.bossOf(S, A);
        lines.push(b.legend ? b.bird + ', the legendary Brahma in mirror shades and suede sneakers, walked into the ' + A.name + ' on his own and claimed the title. Beat him there to take it back.' : A.name + ' has a new champion: ' + b.trainer + ' and ' + b.bird + '. Beat them there to take the title back.');
      }
    }
  }

  // ---- the Hall of Fame: the birds that mattered. Notes are kept on each bird as things happen
  // (note, title); fameCheck looks over the flock and keeps a snapshot of every bird that has earned a
  // place (champions, record holders, curious stories, retired fighters), so they stay in the Hall
  // after they are gone: sold, set free, sent to BFC, or long retired.
  const NOTE_MAX = 8, FAME_MAX = 60;
  function note(S, c, text) { if (!c || c.person || c.visitor) return; c.log = (c.log || []).concat([{ d: S.day, t: text }]).slice(-NOTE_MAX); }
  function title(c, t) { if (!c || c.person || c.visitor) return; c.titles = c.titles || []; if (!c.titles.includes(t)) c.titles.push(t); }
  const fameOf = (S, id) => (S.fame || []).find((e) => e.id === id) || null;
  // A bird of the Hall leaves you: say how, so the Hall remembers.
  function fameLeave(S, c, why) { const e = fameOf(S, c.id); if (e) { e.status = why + ' on day ' + S.day; e.gone = true; } }
  function snapshot(S, c, where) {
    const P = pheno(c);
    return { id: c.id, name: c.name, kind: kind(c), sex: c.g.sex, g: GN.serialize(c.g), mutant: c.mutant || null, age: c.age, kg: +P.weightKg.toFixed(2), wins: c.wins, losses: c.losses,
      speed: P.rate.speed, power: P.rate.power, tough: P.rate.tough, score: Math.round(statScore(P)), great: outstanding(P), shows: c.shows || 0, showWins: c.showWins || 0,
      origin: c.origin, mom: c.mom, dad: c.dad, gen: c.gen || 0, taken: c.taken || 0, retired: isRetired(c), quirk: quirkOf(S, c),
      hat: c.hat || null, acc: c.acc ? Object.assign({}, c.acc) : null, odd: P.odd.slice(), log: (c.log || []).slice(), status: where, gone: false, day: S.day };
  }
  // Where one of your creatures is now, in words.
  function whereOf(S, c) {
    if (S.birds.includes(c)) return c.at === 'cage' ? 'In the truck.' : c.at === 'hawk' ? 'In the truck\'s hawk box.' : c.at === 'fish' ? 'In the boat\'s fishing cabin.' : c.at === 'pool' ? 'In the fishing room in the house.' : c.at === 'house' ? 'In a cage in the house.' : c.at.startsWith('nest') ? 'Nesting at home.' : c.at === 'crate' ? 'In the BFC truck, which drives off tonight.' : 'In your yard.';
    if ((S.roost || []).includes(c)) return 'Retired at Sunset Roost.';
    const isle = (S.isles || []).find((i) => i.birds.includes(c));
    return isle ? 'Living on ' + isle.name + '.' : '';
  }
  // Every bird you have now, and where it is.
  function everyone(S) {
    const out = [];
    for (const c of S.birds) if (!c.person) out.push([c, c.at === 'cage' ? 'In the truck' : c.at === 'hawk' ? 'In the hawk box' : c.at === 'fish' ? 'In the fishing cabin' : c.at === 'pool' ? 'In the fishing room' : c.at === 'house' ? 'In the house' : c.at.startsWith('nest') ? 'Nesting at home' : c.at === 'crate' ? 'In the BFC truck' : 'In your yard']);
    for (const c of S.roost || []) out.push([c, 'Retired at Sunset Roost']);
    for (const isle of S.isles || []) for (const c of isle.birds) if (!c.person) out.push([c, 'Living on ' + isle.name]);
    return out;
  }
  const RECORDS = [['wins', 'Record: most wins', 5], ['showWins', 'Record: most sideshow wins', 3], ['kg', 'Record: heaviest', 8], ['age', 'Record: oldest', 12], ['speed', 'Record: fastest', 60]];
  // A bird's all-round fighting numbers, 0..100.
  const STAT_KEYS = ['power', 'speed', 'tough', 'stamina', 'guts', 'wits', 'fury'];
  const statScore = (P) => STAT_KEYS.reduce((sum, k) => sum + P.base[k], 0) / STAT_KEYS.length; // on the even scale (phenotype.js), the same for every class
  // What is ordinary for a kind: the spread of those numbers over forty of its wild members.
  const NORMS = new Map();
  function kindNorm(id) {
    let n = NORMS.get(id);
    if (!n) {
      const r = new Rng(hashStr('norm:' + id)), v = [];
      for (let i = 0; i < 40; i++) v.push(statScore(RB.pheno.express(RB.species.make(id, r, { sport: 0 }))));
      const mean = v.reduce((a, b) => a + b, 0) / v.length, sd = Math.sqrt(v.reduce((a, b) => a + (b - mean) * (b - mean), 0) / v.length);
      n = { mean, sd }; NORMS.set(id, n);
    }
    return n;
  }
  // Outstanding numbers: about one in twenty of its kind, and never a weakling.
  function outstanding(P) {
    const id = P.species && P.species.id;
    if (!id || !RB.species.SPECIES[id] || P.person) return false;
    const n = kindNorm(id);
    return statScore(P) >= Math.max(45, n.mean + 1.7 * Math.max(2, n.sd));
  }
  // Born on one of your islands and never taken off it: that bird lives its life out there, not here.
  const islandOnly = (e) => e.gen > 0 && !e.taken;
  // Caught by you: out in the wild, or taken off one of your islands.
  const caught = (e) => e.origin === 'wild' || (e.gen > 0 && !!e.taken);
  // Only birds you put to use earn a place: fought in the ring, went to the sideshow, or were caught
  // with outstanding numbers. An island-born bird counts only once you have taken it home, and then
  // like any other.
  const fameEligible = (e) => !islandOnly(e) && (e.wins + e.losses > 0 || (e.shows || 0) > 0 || (caught(e) && !!e.great));
  // The Hall's tabs, and which a title belongs to. The Retired tab holds the retired birds that stood
  // out: a title of any tab but Stories.
  const FAME_TABS = [['all', 'All'], ['champions', 'Champions'], ['fighters', 'Fighters'], ['records', 'Records'], ['sideshow', 'Sideshow'], ['talents', 'Talents'], ['retired', 'Retired'], ['stories', 'Stories']];
  const fameTabOf = (title) => (/^Champion of/.test(title) ? 'champions' : /^(Veteran|Ring legend)/.test(title) ? 'fighters' : /^Record:/.test(title) ? 'records' :
    /^Sideshow/.test(title) ? 'sideshow' : / talent$/.test(title) ? 'talents' : /^Retired /.test(title) ? 'retired' : 'stories');
  const standout = (e) => e.titles.some((t) => fameTabOf(t) !== 'stories');
  const fameIn = (e, tab) => tab === 'all' || (tab === 'retired' ? !!e.retired && standout(e) : e.titles.some((t) => fameTabOf(t) === tab));
  const OLD_TITLES = /^(Island dynasty|Retired at Sunset Roost)/; // places no longer given
  function fameCheck(S) {
    S.fame = S.fame || [];
    const here = everyone(S), snaps = new Map();
    for (const [c, where] of here) {
      if (c.person) continue;
      const snap = snapshot(S, c, where);
      if (!fameEligible(snap)) { const old = fameOf(S, c.id); if (old) S.fame.splice(S.fame.indexOf(old), 1); continue; }
      const P = pheno(c), t = (c.titles || []).filter((x) => !OLD_TITLES.test(x));
      if (c.wins >= 25) t.push('Ring legend (25+ wins)'); else if (c.wins >= 10) t.push('Veteran (10+ wins)');
      if ((c.showWins || 0) >= 10) t.push('Sideshow legend (10+ wins)'); else if ((c.showWins || 0) >= 3) t.push('Sideshow star (3+ wins)');
      if (snap.great && caught(snap)) t.push(c.origin === 'wild' ? 'Wild talent' : 'Island talent');
      if (snap.retired) { // grew old in your care, after making a name
        if (t.some((x) => /^Champion of/.test(x))) t.push('Retired champion');
        else if (c.wins >= 3) t.push('Retired fighter');
        if ((c.showWins || 0) >= 3) t.push('Retired sideshow star');
      }
      if (P.twoHeads) t.push('Two heads'); if (P.odd.length >= 3) t.push('A walking mutation');
      if (c.origin === 'born' && isCross(c)) t.push('Child of two very different kinds');
      snap.titles = [...new Set(t)];
      snaps.set(c.id, snap);
      const e = fameOf(S, c.id);
      if (e) { const since = e.since; Object.assign(e, snap); e.since = since; } else if (snap.titles.length) { snap.since = S.day; S.fame.push(snap); }
    }
    // entries kept from before: drop any that would not get in today, and titles no longer given
    for (const e of S.fame.slice()) {
      if (snaps.has(e.id)) continue;
      if (!fameEligible(e)) { S.fame.splice(S.fame.indexOf(e), 1); continue; }
      e.titles = e.titles.filter((x) => !OLD_TITLES.test(x));
      if (!e.gone) { e.gone = true; e.status = 'No longer with you (last seen on day ' + e.day + ')'; }
    }
    // records, among every bird the Hall has held and every bird you have now
    for (const e of S.fame) e.titles = e.titles.filter((x) => !x.startsWith('Record:'));
    const pool = S.fame.concat([...snaps.values()].filter((sn) => !fameOf(S, sn.id)));
    for (const [key, name, min] of RECORDS) {
      let best = null;
      for (const e of pool) if (e[key] >= min && (!best || e[key] > best[key])) best = e;
      if (!best) continue;
      let e = fameOf(S, best.id);
      if (!e) { e = best; e.since = S.day; S.fame.push(e); }
      e.titles.push(name);
    }
    // a full Hall lets the least remembered of those long gone fade out
    while (S.fame.length > FAME_MAX) {
      const gone = S.fame.filter((e) => e.gone).sort((a, b) => a.titles.length - b.titles.length || a.wins - b.wins)[0];
      if (!gone) break;
      S.fame.splice(S.fame.indexOf(gone), 1);
    }
    return S.fame;
  }
  // How a Hall entry ranks: champions first, then by titles and wins.
  const fameRank = (e) => e.titles.filter((x) => x.startsWith('Champion')).length * 100 + e.titles.length * 10 + e.wins;
  // A short life story, from what the Hall kept.
  function fameBio(e) {
    const it = e.sex === 'F' ? 'She' : 'He', bits = [];
    const parents = e.mom && e.dad ? ' to a ' + e.dad.toLowerCase() + ' and a ' + e.mom.toLowerCase() : '';
    bits.push(e.origin === 'start' ? (e.name === RB.field.STARTER ? 'The falcon Aunt Dalva left you.' : 'One of the two chickens Aunt Dalva left you.') : e.origin === 'born' ? (e.gen ? 'Born on one of your islands, generation ' + e.gen + parents + (e.taken > 0 ? ', and brought home on day ' + e.taken : '') + '.' : 'Hatched in your coop' + parents + '.') :
      e.origin === 'wild' ? 'Caught out in the wild.' : e.origin === 'bought' ? 'Bought from a neighbour.' : 'Came to you by a road of its own.');
    if (e.wins || e.losses) bits.push(it + ' fought ' + (e.wins + e.losses) + ' bout' + (e.wins + e.losses === 1 ? '' : 's') + ': ' + e.wins + ' won, ' + e.losses + ' lost.');
    else bits.push(it + ' never fought in the ring.');
    if (e.shows) bits.push(it + ' entered ' + e.shows + ' sideshow contest' + (e.shows === 1 ? '' : 's') + ' and won ' + (e.showWins || 0) + '.');
    if (caught(e) && e.great) bits.push((e.origin === 'wild' ? 'Caught' : 'Taken off the island') + ' with numbers few of its kind ever have: ' + e.score + ' all round.');
    for (const l of e.log || []) bits.push('Day ' + l.d + ': ' + l.t + '.');
    if (e.odd && e.odd.length) bits.push('Notable for: ' + e.odd.join(', ') + '.');
    if (e.quirk) bits.push(it + ' ' + QUIRKS[e.quirk] + '.');
    bits.push(e.status + '.');
    return bits.join(' ');
  }

  // Fast travel to an island: once you have landed on it, or any island at all in a sandbox game.
  const canSail = (S, is) => !!S.sandbox || !!(S.visited && S.visited[is.id]);
  function removeBird(S, c) { const i = S.birds.indexOf(c); if (i >= 0) S.birds.splice(i, 1); }
  // a creature as plain data for the save, and back
  function serBird(c) { const b = {}; for (const k of Object.keys(c)) if (k[0] !== '_') b[k] = c[k]; b.g = GN.serialize(c.g); return b; }
  function deBird(b) { const c = JSON.parse(JSON.stringify(b)); c.g = GN.deserialize(b.g); c._P = null; return c; }

  // Move a creature: 'home', 'cage', 'crate' (the BFC truck parked in the yard), 'nestN', for a bird
  // of prey 'hawk' (the truck's hawk box) or 'house' (a cage in the house), or for a fisher 'fish'
  // (the boat's fishing cabin) or 'pool' (the fishing room in the house). Returns '' or why not.
  function move(S, c, to) {
    if (c.at === to) return '';
    if (to === 'cage') { /* the truck takes everyone */ }
    else if (to === 'home') { if (c.at !== 'home' && !c.at.startsWith('nest') && c.at !== 'crate' && atHome(S).length >= coopCap(S)) return 'The coop is full.'; }
    else if (to === 'hawk' || to === 'house') {
      if (!RB.field.isRaptor(c)) return 'Only a bird of prey goes there.';
      if (to === 'hawk' && at(S, 'hawk').length >= HAWK_BOX) return 'The hawk box holds ' + HAWK_BOX + ' birds of prey.';
      if (to === 'house') { const k = freeCage(S, c); if (k < 0) return 'The house\'s cages are all taken (one of the ' + HOUSE_CAGES + ' is kept for ' + RB.field.STARTER + ').'; c.house = k; }
    }
    else if (to === 'fish' || to === 'pool') {
      if (c.person || !RB.angling.isFisher(pheno(c))) return c.name + ' is no fisher.';
      if (to === 'fish' && at(S, 'fish').length >= cabinCap(S)) return 'The fishing cabin holds ' + cabinCap(S) + (cabinCap(S) === 1 ? ' bird.' : ' birds.');
      if (to === 'pool' && at(S, 'pool').length >= FISH_ROOM) return 'The fishing room in the house has room for ' + FISH_ROOM + ' birds.';
    }
    else if (to === 'crate' && bound(c)) return boundWhy(c);
    else if (to.startsWith('nest')) {
      if (c.mutant) return c.name + ' is cooked through: it will never nest.';
      if (!canBreed(c)) return c.name + ' is retired: no more nesting.';
      if (!isAdult(c)) return c.name + ' is too young to nest.';
      const there = at(S, to);
      if (there.length >= 2) return 'That nest is full.';
      if (there.length === 1 && there[0].g.sex === c.g.sex) return 'A nest needs a male and a female.';
    }
    c.at = to;
    return '';
  }

  // Trust (c.bond, 0..1) is built, not bought: training, fighting, hunting, fishing and showing
  // together raise it; food does not, except worms, a little and only so far each day (WORM_TRUST
  // each, WORM_TRUST_DAY at most). A night gone hungry loses some.
  const WORM_TRUST = 0.03, WORM_TRUST_DAY = 0.06, HUNGRY_TRUST = 0.02;
  function trust(c, n) { c.bond = Math.max(0, Math.min(1, +((c.bond || 0) + n).toFixed(4))); return c.bond; }
  // how much more trust worms can give a bird today
  const wormTrustLeft = (S, c) => (c.wormDay === S.day ? Math.max(0, WORM_TRUST_DAY - (c.wormBond || 0)) : WORM_TRUST_DAY);

  // Hand-feed an item. Returns a short message, or null if nothing happened.
  // Eating anything is a full day's meal: one grain is enough for any creature.
  function eat(c) { c.fed = true; c.hungry = 0; }
  function feed(S, c, item) {
    if (item === 'grain' && c.fed) return c.name + ' is full already.';
    if (item === 'vigor' && c.person) return 'People will not touch it. It smells of feathers.';
    if (item === 'vigor' && c.eternal) return c.name + ' already has eternal vigor.';
    if (!take(S, item)) return null;
    const P = pheno(c), r = S._rng;
    eat(c);
    if (item === 'grain') return c.name + ' pecks it up and is full.';
    if (item === 'worm') {
      const n = Math.min(WORM_TRUST, wormTrustLeft(S, c));
      if (c.wormDay !== S.day) { c.wormDay = S.day; c.wormBond = 0; }
      c.wormBond = +(c.wormBond + n).toFixed(4); trust(c, n);
      return n > 0 ? c.name + ' loves worms, and trusts you a little more.' : c.name + ' gobbles it up. (Worms will not win it over any further today: trust is built by working together.)';
    }
    if (item === 'chili') { c.buff = 'chili'; return c.name + ' is fired up for the next bout.'; }
    if (item === 'tonic') {
      const was = c.tired || c.rest > 0, first = c.tonicDay !== S.day; c.tired = false; c.rest = 0;
      if (first) { c.tonicDay = S.day; c.trained = false; } // two more training sessions today (once a day)
      const more = first ? ' Two more training sessions today.' : ' (No more extra training today: one tonic a day does that.)';
      return (was ? c.name + ' is full of beans again and can fight today.' : c.name + ' was not tired, but enjoys it.') + more;
    }
    if (item === 'gromash') { if (P.grow < 1) { c.age++; dirty(c); return c.name + ' shoots up overnight. Well, right now.'; } return c.name + ' enjoys it, but is done growing.'; }
    if (item === 'loveseed') { c.love = true; return c.name + ' is feeling romantic.'; }
    if (item === 'mushroom') { GN.mutate(c.g, r, 4); dirty(c); return c.name + ' feels... different.'; }
    if (item === 'isotope') { GN.mutate(c.g, r, 14); if (r.chance(0.3)) GN.sport(c.g, r, 1); dirty(c); return c.name + ' hums faintly.'; }
    if (item === 'elixir') { c.age = Math.max(P.growDays, c.age - 3); dirty(c); return c.name + ' looks younger.'; }
    if (item === 'vigor') {
      const was = isRetired(c);
      c.eternal = S.sandbox ? 2 : 1; dirty(c);
      note(S, c, 'drank the tonic of eternal vigor'); title(c, 'Eternal vigor');
      if (S.sandbox) return c.name + ' will never grow old or die: it can fight, show and breed for ever.' + (was ? ' Back in its prime!' : '');
      return c.name + ' will never die, and can raise young for ever.' + (was ? ' It can nest again, though its fighting days are over.' : ' Once it retires it still cannot fight or go to the sideshow.');
    }
    return null;
  }

  // Toughness ('tough', taking hits from the dummy) builds health: the bird's Toughness number. Saves
  // from before it have no 'tough' in c.train, read as 0.
  const TRAIN = ['muscle', 'reflex', 'lungs', 'courage', 'tough'];
  // Training: each kind goes up to TRAIN_MAX (35%), TRAIN_STEP a session (half again as much in
  // training weights). One session a day; a tonic adds two more that day, once a day.
  const TRAIN_MAX = 0.35, TRAIN_STEP = 0.03;
  const sessionsToday = (S, c) => 1 + (c.tonicDay === S.day ? 2 : 0);
  const sessionsLeft = (S, c) => Math.max(0, sessionsToday(S, c) - (c.trainedN || 0));
  function train(S, c, stat) {
    if (isRetired(c)) return c.name + ' is retired: no more training.';
    if (!sessionsLeft(S, c)) return c.name + ' has trained enough for today.' + (c.tonicDay === S.day ? '' : ' A tonic would give it two more sessions.');
    if (!isAdult(c)) return c.name + ' is too young to train.';
    if ((c.train[stat] || 0) >= TRAIN_MAX) return c.name + ' cannot improve that any further.';
    c.trainedN = (c.trainedN || 0) + 1;
    c.trained = !sessionsLeft(S, c);
    c.train[stat] = Math.min(TRAIN_MAX, +((c.train[stat] || 0) + trainStep(c)).toFixed(3));
    trust(c, 0.03); dirty(c);
    return '';
  }

  // Chance that a pair in a nest lays tonight. Any two creatures can have young together; very
  // different ones (a hummingbird and an ostrich, a hen and a person) just manage a little less often.
  function layChance(mom, dad) {
    const dist = GN.distance(mom.g, dad.g), fert = (pheno(mom).t.fertility + pheno(dad).t.fertility) / 2;
    return clamp(fert * (1.15 - 0.8 * dist) * (mom.love || dad.love ? 1.5 : 1), 0.45, 0.97);
  }

  // ---- the BFC contract: the van calls at your islands too. Every night, birds on the islands you put
  // on the contract that are at least the age you set go to BFC, paid like the BFC truck in the yard (people stay
  // put: the contract is for birds). Unless you say otherwise, the last grown male and the last grown
  // female of an island are left, so the colony goes on.
  const CONTRACT_AGE = [1, 99];
  function contract(S) { return (S.bfcDeal = S.bfcDeal || { on: false, minAge: 12, keepPair: true, isles: {} }); }
  function contractNight(S, lines) {
    const k = S.bfcDeal;
    if (!k || !k.on) return;
    for (const isle of S.isles || []) {
      if (!k.isles[isle.id]) continue;
      const ripe = isle.birds.filter((c) => !c.person && c.age >= k.minAge).sort((a, b) => b.age - a.age); // the oldest first
      let n = 0, pay = 0;
      for (const c of ripe) {
        if (k.keepPair && isAdult(c) && isle.birds.filter((o) => !o.person && o.g.sex === c.g.sex && isAdult(o)).length <= 1) continue; // the last of its sex stays
        const price = RB.economy.bfcPrice(S, c, true);
        isle.birds.splice(isle.birds.indexOf(c), 1);
        fameLeave(S, c, 'Went off in the BFC van from ' + isle.name);
        S.money += price; S.stats.earned += price; S.bfc.sold++; S.bfc.stamps++; S.stats.sold++;
        n++; pay += price;
      }
      if (n) lines.push('The BFC van called at ' + isle.name + ' and took ' + n + ' bird' + (n === 1 ? '' : 's') + ' aged ' + k.minAge + ' days or more. $' + pay + '.');
    }
    if (S.bfc.stamps >= 10) { S.bfc.stamps -= 10; give(S, 'bucket'); lines.push('Your BFC card is full: a free bucket hat!'); }
  }

  // Night falls. Returns { lines: [...] } describing what happened.
  function sleep(S) {
    const r = S._rng, lines = [];
    // the BFC truck in the yard drives off with whoever is in it, and is back by morning (unless nobody is
    // running BFC: the Coronel netted, nobody in his place)
    const bfcShut = !!(RB.npc && RB.npc.vacancy(S, { id: 'k_bfc' }));
    if (bfcShut && at(S, 'crate').length) lines.push('Nobody came to drive the BFC truck: nobody is running BFC. Whoever is in it waits.');
    for (const c of bfcShut ? [] : at(S, 'crate')) {
      const price = RB.economy.bfcPrice(S, c, true);
      S.money += price; S.stats.earned += price; S.bfc.sold++; S.bfc.stamps++; S.stats.sold++;
      if (c.person) soldPerson(S, c); else fameLeave(S, c, 'Went off in the BFC truck');
      removeBird(S, c);
      lines.push('The BFC truck drove off with ' + c.name + '. $' + price + '.');
    }
    if (S.bfc.stamps >= 10) { S.bfc.stamps -= 10; give(S, 'bucket'); lines.push('Your BFC card is full: a free bucket hat!'); }
    // feeding
    for (const c of S.birds.slice()) {
      if (!c.fed && S.feeder >= 1) { S.feeder--; eat(c); }
      if (c.fed) { c.hungry = 0; if (c.cond < 1) { c.cond = Math.min(1, c.cond + 0.25); dirty(c); } }
      else {
        c.hungry++; c.cond = Math.max(0.4, c.cond - 0.2); dirty(c); trust(c, -HUNGRY_TRUST);
        if (c.hungry >= 3 && !c.person && !bound(c)) { removeBird(S, c); lines.push(c.name + ' went hungry three nights and ran off.'); }
        else lines.push(c.name + ' went to sleep hungry.');
      }
    }
    // nests
    for (let n = 0; n < nestCount(S); n++) {
      const pair = at(S, 'nest' + n);
      if (pair.length !== 2 || pair[0].g.sex === pair[1].g.sex || !pair.every(canBreed)) continue;
      const mom = pair[0].g.sex === 'F' ? pair[0] : pair[1], dad = mom === pair[0] ? pair[1] : pair[0];
      if (S.eggs.filter((e) => e.nest === n).length >= 2) { lines.push('Nest ' + (n + 1) + ' has no room for another egg.'); continue; }
      const p = layChance(mom, dad);
      mom.love = false; dad.love = false;
      if (r.chance(p)) {
        const g = GN.breed(mom.g, dad.g, r);
        const Pm = pheno(mom), Pd = pheno(dad);
        layEgg(S, { id: S.nextId++, g, nest: n, mom: label(mom), dad: label(dad), momKey: kindKey(mom), dadKey: kindKey(dad), ma: parentOf(mom), pa: parentOf(dad), col: Pm.css.belly, spot: Pd.css.body });
        lines.push(mom.name + ' laid an egg.');
      } else lines.push(mom.name + ' and ' + dad.name + ' did not manage an egg' + (p < 0.4 ? ' (they are very different animals).' : '.'));
    }
    S.day++; S.time = 6;
    // eggs whose time has come wait to be tapped and helped out of the shell (coop: the hatching window)
    for (const e of readyEggs(S)) lines.push('An egg ' + eggWhere(e) + ' is ready to hatch: tap it in the yard.');
    if (S.incRad > 0) S.incRad = Math.max(0, +(S.incRad - 0.25).toFixed(2)); // the incubator's isotopes cool off
    // a day older
    for (const c of S.birds.slice()) {
      c.fed = false; c.bouts = 0; c.trained = false; c.trainedN = 0; c.tired = false;
      if (c.rest > 0) c.rest--;
      // wounds do not heal on their own: that is the vet's job
      if (c.person) continue;
      if (c.hatched === S.day) continue; // hatched this morning: not a day old yet
      if (isRetired(c)) continue; // retired birds stop counting the days
      const was = pheno(c).stage;
      c.age++; dirty(c);
      const P = pheno(c);
      if (c.age >= P.lifespan && c.eternal !== 2) { // (a sandbox eternal goes on counting its days, but never retires)
        if (c.at.startsWith('nest')) c.at = 'home';
        lines.push(c.name + ' is too old for the ring now and has retired. Sunset Roost will take them in, or BFC will.');
        note(S, c, 'retired after ' + c.age + ' days, with ' + c.wins + ' win' + (c.wins === 1 ? '' : 's'));
      }
      else if (was !== 'adult' && P.stage === 'adult') lines.push(c.name + ' is all grown up.');
      else if (was !== 'elder' && P.stage === 'elder') lines.push(c.name + ' is getting old.');
    }
    // Dona Nina feeds the residents of Sunset Roost and tends their wounds
    for (const c of S.roost || []) { c.fed = true; c.hungry = 0; c.tired = false; c.rest = 0; c.bouts = 0; c.love = false; if (c.hp < 1) c.hp = Math.min(1, c.hp + 0.25); if (c.cond < 1) { c.cond = Math.min(1, c.cond + 0.25); dirty(c); } }
    // your islands: the colonies there live their own lives
    for (const isle of S.isles || []) { const ln = colonyNight(S, isle, r); if (ln) lines.push(ln); }
    if (!bfcShut) contractNight(S, lines); // the BFC van calls at the islands on your contract
    wildNight(S, lines); // the birds you set free grow old out there too
    championsNight(S, lines);
    // the heat dies down: back to nothing after one night for each person netted (three at most)
    if (S.heat > 0) {
      const n = Math.max(1, S.heatDays || 1);
      S.heat = n <= 1 ? 0 : Math.round(S.heat * (n - 1) / n);
      S.heatDays = n - 1;
    }
    if (S.heat <= 0) { S.heat = 0; S.heatPeople = 0; S.heatDays = 0; }
    // ordinary holes fill back in overnight (treasure marks stay dug)
    for (const k of Object.keys(S.dug)) if (S.dug[k] < S.day) delete S.dug[k];
    // a house left empty gets a new owner after three nights
    for (const id of Object.keys(S.npc)) {
      const st = RB.npc.info(S, id);
      if (st.soldOff && !st.sub && S.day - st.soldDay >= 3) {
        st.soldOff = false; st.gone = false; st.gen = (st.gen || 0) + 1; st.rel = 0; st.n = 0; st.sold = {}; st.credit = 0;
        lines.push(id === 'sheriff' ? 'A new sheriff has come to town.' : 'Someone new has moved into an empty house.');
      }
    }
    if (RB.stable) RB.stable.night(S, lines); // the neighbours' arena birds live their own lives
    fameCheck(S);
    S.rs = r.s;
    return { lines };
  }

  // A netted person who went to BFC: gone for good, and their house stands empty for a while.
  function soldPerson(S, c) {
    const st = RB.npc.info(S, c.person);
    st.gone = true; st.soldOff = true; st.soldDay = S.day;
  }

  // ---- the heat: netting a person makes you wanted. The heat clears in one night per person netted
  // since it was last at zero, and never takes more than HEAT_DAYS nights.
  const HEAT_DAYS = 3;
  function caughtPerson(S, add) {
    S.heat = clamp(S.heat + add, 0, 100);
    S.heatPeople = (S.heatPeople || 0) + 1;
    S.heatDays = Math.min(HEAT_DAYS, S.heatPeople);
  }

  // ---- training: what a session would add, so the dummy can say so before you choose
  const trainStep = (c) => TRAIN_STEP * (c.gear === 'anklets' ? 1.5 : 1); // training weights: half again as much
  // { gain (to the training bonus, 0 when maxed), from, to, rates: [[rate, +n], ...] }
  function trainPreview(c, stat) {
    const from = c.train[stat] || 0, to = Math.min(TRAIN_MAX, +(from + trainStep(c)).toFixed(3));
    const opts = { age: bodyAge(c), cond: c.cond };
    const mx = (P) => (c.mutant ? RB.pheno.mutant(P, c.mutant) : P);
    const A = mx(RB.pheno.express(c.g, Object.assign({ train: c.train }, opts)));
    const B = mx(RB.pheno.express(c.g, Object.assign({ train: Object.assign({}, c.train, { [stat]: to }) }, opts)));
    // which numbers this kind of training moves at all (some steps are too small to show yet)
    const Z = mx(RB.pheno.express(c.g, Object.assign({ train: Object.assign({}, c.train, { [stat]: TRAIN_MAX }) }, opts)));
    const Y = mx(RB.pheno.express(c.g, Object.assign({ train: Object.assign({}, c.train, { [stat]: 0 }) }, opts)));
    const rates = [], affects = [];
    for (const k of Object.keys(A.rate)) {
      if (B.rate[k] !== A.rate[k]) rates.push([k, B.rate[k] - A.rate[k]]);
      if (Z.rate[k] !== Y.rate[k]) affects.push(k);
    }
    return { gain: +(to - from).toFixed(3), from, to, rates, affects };
  }

  // ---- boss prizes: beating the first boss earns the silver glove (Old Tibúrcio hands it over), the
  // second the golden shovel
  const BOSS_PRIZES = { backyard: 'silverglove', county: 'goldshovel' };
  // Hand over any prize earned and not yet given (also catches up saves from before the prizes).
  // Returns the item ids given.
  function bossPrizes(S) {
    const got = [];
    for (const arena of Object.keys(BOSS_PRIZES)) {
      const id = BOSS_PRIZES[arena];
      if (S.league[arena] && S.league[arena].boss && !S.equip[id]) { S.equip[id] = true; got.push(id); }
    }
    return got;
  }
  // Shovels: the golden shovel digs GOLD_DIGS holes a day, then ordinary shovels take over.
  const GOLD_DIGS = 10;
  const goldLeft = (S) => (S.equip.goldshovel ? GOLD_DIGS - (S.goldDug && S.goldDug.day === S.day ? S.goldDug.n : 0) : 0);
  const digsLeft = (S) => goldLeft(S) + count(S, 'shovel');
  // Use one dig. Returns 'gold', 'shovel', or '' when there is nothing to dig with.
  function useDig(S) {
    if (goldLeft(S) > 0) { if (!S.goldDug || S.goldDug.day !== S.day) S.goldDug = { day: S.day, n: 0 }; S.goldDug.n++; return 'gold'; }
    return take(S, 'shovel') ? 'shovel' : '';
  }
  // Throw a net (only heavy nets are left). Returns '' if none.
  function useNet(S, id) { return take(S, id || 'bignet') ? id || 'bignet' : ''; }
  // What a heavy net holds: people, the legend, and Heavy-, Titan- and Colossalweight birds (field.js
  // HEAVY; Heavy and Titan are the only classes both a net and a bird of prey can take); anything
  // lighter slips through the gaps.
  const netHolds = (P, o) => !!(P.person || (o && o.legend) || P.weightClass >= RB.field.HEAVY);
  // Saves from before the nets went out: plain nets are bought back at what they cost, the silver net
  // becomes the silver glove (bossPrizes), and the glove and a trained falcon arrive.
  function fieldUpdate(S) {
    if ((S.fieldV || 0) >= 2) return;
    if (S.fieldV === 1) { // saves from before birds of prey had places and hoods of their own
      const f = S.birds.find((c) => c.origin === 'start' && c.name === RB.field.STARTER && RB.field.isRaptor(c));
      if (f) { // yours for good, in the hawk box, fully drilled in all four hunter numbers
        f.keep = true; f.house = 0; if (f.at === 'cage' || f.at === 'home') f.at = 'hawk';
        const M = RB.field.FAL_MAX; f.fal = { fly: M, stamina: M, agility: M, burst: M };
      }
      let hoods = S.inv.falconhood || 0; delete S.inv.falconhood; // the shop's hoods: bought back (every bird of prey has its own now)
      for (const c of S.birds) if (c.hat === 'falconhood') { c.hat = null; hoods++; }
      S.money += hoods * 80;
      S.fieldV = 2;
      return;
    }
    if (S.inv.net) { S.money += S.inv.net * 30; delete S.inv.net; }
    delete S.equip.silvernet;
    if (!S.birds.some((c) => c.origin === 'start' && c.name === RB.field.STARTER)) RB.field.starterFalcon(S, 'cage');
    S.equip[RB.field.GLOVE] = true;
    if (S.sandbox) S.up.glove = RB.items.UPGRADES.glove.prices.length;
    S.fieldV = 1;
    fieldUpdate(S);
  }

  // ---- birds set free: their genes go back into the wild
  // Each one is remembered where it was let go (the most recent RELEASED_MAX); from the next day
  // on, a few wild animals born near there carry some of its genes (see world.population).
  const RELEASED_MAX = 30;
  // The bird itself goes on living out there under its own name, near where it was let go: net it
  // again and it is the same bird (name, age, record, training, hat). Returns the record, or null.
  function setFree(S, c, x, y) {
    if (bound(c)) return null; // (she never leaves you)
    removeBird(S, c);
    if (c.person) return null;
    S.released = S.released || [];
    fameLeave(S, c, 'Set free');
    const bird = serBird(c); delete bird.g; delete bird.at;
    const rec = { g: GN.serialize(c.g), x: Math.round(x), y: Math.round(y), day: S.day, name: c.name, key: kindKey(c), label: label(c), bird };
    S.released.push(rec);
    // only so many are remembered: the dead go first, then the longest gone
    while (S.released.length > RELEASED_MAX) { const d = S.released.findIndex((e) => e.dead); S.released.splice(d >= 0 ? d : 0, 1); }
    return rec;
  }
  // How old a freed bird is today: it goes on counting the days out there.
  const wildAge = (S, rec) => (rec.bird ? rec.bird.age || 0 : 0) + Math.max(0, S.day - rec.day);
  const wildLife = (rec) => Math.round(GN.traitValue(recGenome(rec), 'lifespan'));
  // Still out there: alive, and remembered (birds freed before they kept their names have no age to count).
  const wildAlive = (rec) => !rec.dead;
  // Each night: a freed bird past its last day dies of old age out in the wild. Its genes stay in the
  // wild around there for a while (its young carry them), but the bird itself is gone.
  function wildNight(S, lines) {
    for (const rec of S.released || []) {
      if (rec.dead || !rec.bird || rec.bird.eternal) continue; // eternal vigor: it lives on out there for ever
      if (wildAge(S, rec) <= wildLife(rec)) continue;
      rec.dead = S.day;
      const fe = fameOf(S, rec.bird.id);
      if (fe) fe.status = 'Set free on day ' + rec.day + ', and died of old age in the wild on day ' + S.day;
      lines.push(rec.name + ', whom you set free on day ' + rec.day + ', died of old age out in the wild.');
    }
  }
  // Net a bird you once set free: it comes back as it was, a little older and a little less sure of you.
  function recapture(S, rec) {
    const i = (S.released || []).indexOf(rec);
    if (i >= 0) S.released.splice(i, 1);
    if (!rec.bird) return addBird(S, GN.deserialize(rec.g), { at: 'cage', name: rec.name, bond: 0.1, origin: 'wild' }); // freed before birds kept their names
    const c = JSON.parse(JSON.stringify(rec.bird));
    c.g = GN.deserialize(rec.g); c._P = null;
    if (c.eternal === 2) c.age += Math.max(0, S.day - rec.day); // never retires: the days just add up
    else if (c.age < pheno(c).lifespan) c.age = Math.min(pheno(c).lifespan, c.age + Math.max(0, S.day - rec.day));
    Object.assign(c, { at: 'cage', fed: false, hungry: 0, tired: false, rest: 0, bouts: 0, love: false, bond: Math.max(0, (c.bond || 0) - 0.15) });
    note(S, c, 'came back to you after ' + Math.max(0, S.day - rec.day) + ' days in the wild'); title(c, 'Came back from the wild');
    const fe = fameOf(S, c.id); if (fe) fe.gone = false;
    c._P = null;
    S.birds.push(c);
    return c;
  }
  // The released genes the wild draws on today: only those let go before today, decoded.
  const gened = new Map();
  function recGenome(e) {
    let g = gened.get(e.g);
    if (!g) { g = GN.deserialize(e.g); gened.set(e.g, g); }
    return g;
  }
  function genePool(S) {
    return (S.released || []).filter((e) => e.day < S.day).map((e) => Object.assign({}, e, { g: recGenome(e) }));
  }

  // ---- breeding islands: an island of your own out at sea, claimed (an empty one) or raised from
  // the water, where the birds you leave live on their own. Every night the pairs there may raise
  // young, the old ones pass away in time, and generation follows generation. Odd mushrooms and
  // isotopes left there make the place radioactive: young born while it is hot come out mutated
  // and deformed. The radiation fades slowly.
  const CLAIM_COST = 500, RAISE_COST = 2500, RAISE_R = 1300, CLEAN_COST = 300, ISLE_EXTRA = 6;
  const ISLE_ODD = ['teeth', 'arms', 'twoHeads', 'glow', 'tailBone', 'gigas', 'nana', 'cyclops', 'legsExtra', 'earTuft', 'fluff', 'bare'];
  const DOSE = { mushroom: 0.08, isotope: 0.3 };
  const isleOf = (S, id) => (S.isles || []).find((i) => i.id === id) || null;
  // how many birds an island can feed: more on a bigger island
  const isleCap = (isle) => clamp(Math.round(isle.R * isle.R / 90000), 8, 40) + ISLE_EXTRA;
  function newIsle(S, o) { const isle = Object.assign({ birds: [], rad: 0, gen: 0, since: S.day, born: 0, died: 0, odd: 0 }, o); S.isles.push(isle); S.visited[isle.id] = 1; return isle; }
  // Claim an island nobody lives on. is: an island from RB.sea. Returns the isle, or why not.
  function claimIsle(S, is) {
    if (isleOf(S, is.id)) return 'It is yours already.';
    if (is.made || is.sites.length) return 'People live there: only an empty island can be claimed.';
    if (S.money < CLAIM_COST) return 'Claiming it costs $' + CLAIM_COST + '.';
    S.money -= CLAIM_COST;
    return newIsle(S, { id: is.id, name: is.name, made: false, x: is.x, y: is.y, R: is.R, land: is.main });
  }
  // Raise a new island centred on (x, y) in open water. land: what it is made of (a biome id).
  function raiseIsle(S, world, x, y, land) {
    if (S.money < RAISE_COST) return 'Raising an island costs $' + RAISE_COST + '.';
    const why = RB.sea.raiseSpot(world, x, y, RAISE_R);
    if (why) return why;
    S.money -= RAISE_COST;
    const id = 'u' + S.nextId++, seed = (S.seed ^ hashStr(id)) >>> 0;
    return newIsle(S, { id, name: RB.sea.word(new Rng(seed)) + ' Isle', made: true, x: Math.round(x), y: Math.round(y), R: RAISE_R, land, seed });
  }
  // Leave a creature on the island (a bird, or a person you netted: they live there just the same),
  // or take one back into the truck. Return '' or why not.
  function toIsle(S, isle, c) {
    if (bound(c)) return boundWhy(c);
    if (isle.birds.length >= isleCap(isle)) return 'The island is full.';
    removeBird(S, c);
    c.at = 'isle'; c.isle = isle.id; c.gen = c.gen || 0; c.fed = true; c.hungry = 0; c.love = false;
    isle.birds.push(c);
    return '';
  }
  function fromIsle(S, isle, c) {
    const i = isle.birds.indexOf(c);
    if (i < 0) return '';
    isle.birds.splice(i, 1);
    c.at = 'cage'; delete c.isle;
    if (c.gen > 0 && !c.taken) c.taken = S.day; // born out there: from now on it is one you caught
    S.birds.push(c);
    return '';
  }
  // Leave an odd mushroom or an isotope there: the place gets radioactive.
  function dose(S, isle, item) {
    if (!DOSE[item]) return 'That does nothing out there.';
    if (!take(S, item)) return 'You have no ' + RB.items.ITEMS[item].name.toLowerCase() + '.';
    isle.rad = Math.min(1, +(isle.rad + DOSE[item]).toFixed(3));
    return '';
  }
  function cleanIsle(S, isle) {
    if (S.money < CLEAN_COST) return 'A clean-up costs $' + CLEAN_COST + '.';
    S.money -= CLEAN_COST; isle.rad = 0;
    return '';
  }
  // What radiation does to a young bird's genes: the hotter, the stranger.
  function mutateYoung(g, rad, r) {
    if (rad <= 0) return;
    GN.mutate(g, r, Math.round(rad * 14));
    if (r.chance(rad * 0.6)) GN.sport(g, r, r.int(1, 3));
    if (r.chance(rad * 0.45)) {
      const id = r.pick(ISLE_ODD);
      for (const sw of id === 'twoHeads' ? ['twoHeadsA', 'twoHeadsB'] : [id]) for (const gi of GN.TRAITS[sw].genes) GN.setGeneBases(g, gi, [3, 3, 3, 3], 'both');
    }
  }
  // One night on an island. Returns a line for the morning report, or null.
  function colonyNight(S, isle, r) {
    let born = 0, died = 0, odd = 0;
    for (const c of isle.birds.slice()) {
      if (c.hatched === S.day) continue;
      c.age++; dirty(c);
      if (!c.eternal && c.age >= pheno(c).lifespan + 2) { isle.birds.splice(isle.birds.indexOf(c), 1); died++; if (c.person) soldPerson(S, c); else fameLeave(S, c, 'Passed away of old age on ' + isle.name); } // out here the old pass away
    }
    const adults = isle.birds.filter((c) => isAdult(c) && !c.mutant && (c.age < pheno(c).lifespan || c.eternal)); // the vault's mutants never breed
    const males = r.shuffle(adults.filter((c) => c.g.sex === 'M')), females = r.shuffle(adults.filter((c) => c.g.sex === 'F'));
    for (let i = 0; i < Math.min(males.length, females.length) && isle.birds.length < isleCap(isle); i++) {
      const mom = females[i], dad = males[i];
      if (!r.chance(layChance(mom, dad) * 0.7)) continue;
      const g = GN.breed(mom.g, dad.g, r, { mutRate: 0.003 + isle.rad * 0.02 });
      mutateYoung(g, isle.rad, r);
      const chick = makeBird(S, g, { age: 0, bond: 0.05, origin: 'born', at: 'isle', mom: label(mom), dad: label(dad), momKey: kindKey(mom), dadKey: kindKey(dad), ma: parentOf(mom), pa: parentOf(dad) });
      chick.isle = isle.id; chick.hatched = S.day; chick.fed = true; chick.gen = Math.max(mom.gen || 0, dad.gen || 0) + 1;
      isle.birds.push(chick); isle.gen = Math.max(isle.gen, chick.gen); born++;
      if (pheno(chick).odd.length) odd++;
    }
    isle.rad = Math.max(0, +(isle.rad - 0.02).toFixed(3));
    isle.born = (isle.born || 0) + born; isle.died = (isle.died || 0) + died; isle.odd = (isle.odd || 0) + odd;
    if (!born && !died) return null;
    return isle.name + ': ' + (born ? born + ' chick' + (born > 1 ? 's' : '') + ' hatched (generation ' + isle.gen + ')' : 'no chicks') + (died ? ', ' + died + ' old bird' + (died > 1 ? 's' : '') + ' passed away' : '') + '.' + (odd ? ' ' + odd + ' of the young came out strange.' : '');
  }

  // Camp at one of your islands for n nights in a row: each counts as a night at home (the coop
  // ages, eggs hatch, the colonies breed), and the birds at home and in the truck are fed from the
  // grain in your bag each night. Returns { lines, fromBag, short } (short: nights grain ran out).
  const STAY_MAX = 30;
  function stay(S, n) {
    n = clamp(Math.round(n), 1, STAY_MAX);
    const before = (S.isles || []).map((i) => ({ i, n: i.birds.length, born: i.born || 0, died: i.died || 0, odd: i.odd || 0 }));
    const names = new Set((S.isles || []).map((i) => i.name + ':'));
    const days = [];
    let fromBag = 0, short = 0;
    for (let d = 0; d < n; d++) {
      const need = S.birds.filter((c) => !c.fed).length - S.feeder;
      if (need > 0) { const k = Math.min(need, count(S, 'grain')); if (k) { take(S, 'grain', k); S.feeder += k; fromBag += k; } if (k < need) short++; }
      for (const l of sleep(S).lines) if (![...names].some((nm) => l.startsWith(nm))) days.push('Day ' + S.day + ': ' + l);
    }
    const lines = [];
    for (const b of before) {
      const i = b.i, born = (i.born || 0) - b.born, died = (i.died || 0) - b.died, odd = (i.odd || 0) - b.odd;
      lines.push(i.name + ': ' + (born ? born + ' hatched' : 'nobody hatched') + (died ? ', ' + died + ' passed away' : '') + (odd ? ', ' + odd + ' came out strange' : '') + '. Now ' + i.birds.length + ' living there' + (i.gen ? ', generation ' + i.gen : '') + '.');
    }
    if (fromBag) lines.push('Your birds ate ' + fromBag + ' grain from your bag.');
    if (short) lines.push('The grain ran out on ' + short + ' night' + (short > 1 ? 's' : '') + '.');
    return { lines: lines.concat(days), fromBag, short };
  }

  // ---- people in charge. Anyone minding a place can be netted, indoors too: their place stays
  // shut while they are away, or you can put someone else in charge, a person you netted or even a
  // bird, which wakes up sentient and carries on the trade. (st.sub holds whoever you put there.)
  // Net whoever minds a place, given the person from world.npcs. Returns the creature now in the truck.
  function netKeeper(S, base) {
    const st = RB.npc.info(S, base.id);
    if (st.sub) { // whoever you put in charge comes back just as they were
      const c = deBird(st.sub); st.sub = null;
      delete c.keeps; c.at = 'cage'; c.fed = false; S.birds.push(c);
      if (c.person) S.stats.kidnapped++;
      return c;
    }
    const cur = RB.npc.current(S, base);
    st.gone = true;
    S.stats.kidnapped++; S.netted = S.netted || {}; S.netted[base.id] = 1;
    const c = addBird(S, GN.clone(cur.g), { at: 'cage', name: cur.name, person: base.id, clothes: cur.clothes ? Object.assign({}, cur.clothes) : null, bond: 0, origin: 'wild' });
    if (cur.kindName) c.kindName = cur.kindName;
    return c;
  }
  // Put a creature from the truck in charge of a place whose person is away (or gone for good).
  // Their own person put back simply goes home. Returns '' or why not.
  function installKeeper(S, base, c) {
    const st = RB.npc.info(S, base.id);
    if (st.sub) return 'Someone already runs this place.';
    if (!st.gone && !st.soldOff) return base.name + ' still runs this place.';
    if (bound(c)) return boundWhy(c);
    removeBird(S, c);
    if (c.person === base.id && !st.soldOff) { st.gone = false; return ''; }
    c.at = 'keeper'; c.keeps = base.id; c.fed = true; c.hungry = 0; c.love = false; c.tired = false;
    if (!c.person) { note(S, c, 'took over ' + base.name + '\'s place, woke up sentient and started talking'); title(c, 'A bird that ran a business'); }
    fameLeave(S, c, 'Running ' + base.name + '\'s old place');
    st.sub = serBird(c); st.subDay = S.day;
    st.rel = 10; st.n = 0; st.sold = {}; st.credit = 0;
    return '';
  }
  // A netted person let go: they go home and take their place back; whoever you had put in charge
  // there comes back to the truck (returned). Does not take them out of the flock: the caller does.
  function releasePerson(S, c, relLoss) {
    const st = RB.npc.info(S, c.person);
    st.gone = false; st.rel = Math.max(-100, st.rel - (relLoss || 0));
    if (!st.sub) return null;
    const back = deBird(st.sub); st.sub = null;
    delete back.keeps; back.at = 'cage'; S.birds.push(back);
    return back;
  }
  // The people of the mainland (not the islands out at sea), and whether you have netted them all.
  const mainlanders = (world) => world.npcs.filter((n) => { const s = world.site[n.site]; return s && !s.island; });
  const nettedCount = (S, world) => mainlanders(world).filter((n) => S.netted && S.netted[n.id]).length;
  const nettedAll = (S, world) => { const m = mainlanders(world); return m.length > 0 && nettedCount(S, world) === m.length; };
  // How many places on the mainland a bird runs now (a sentient bird you put in charge, not a person).
  const birdTown = (S, world) => mainlanders(world).filter((n) => { const st = S.npc && S.npc[n.id]; return !!(st && st.sub && !st.sub.person); }).length;

  // ---- Sunset Roost: a home for retired birds, looked after by Dona Nina
  // Check a retired bird in (it leaves your flock and lives at the roost). Returns '' or why not.
  function checkIn(S, c) {
    if (c.person) return 'Dona Nina looks after birds, not people.';
    if (!isRetired(c)) return c.name + ' is not retired yet.';
    if (bound(c)) return boundWhy(c);
    removeBird(S, c);
    c.at = 'roost'; c.since = S.day; c.fed = true; c.hungry = 0; c.love = false; c.tired = false; c.rest = 0;
    note(S, c, 'moved into Sunset Roost');
    S.roost.push(c);
    return '';
  }
  // Take a resident back: it rides home in the truck.
  function checkOut(S, c) {
    const i = S.roost.indexOf(c);
    if (i < 0) return '';
    S.roost.splice(i, 1);
    c.at = 'cage'; delete c.since;
    S.birds.push(c);
    return '';
  }

  // ---- saving
  function serialize(S) {
    const o = {};
    for (const k of Object.keys(S)) if (k[0] !== '_') o[k] = S[k];
    o.rs = S._rng.s;
    o.birds = S.birds.map(serBird);
    o.roost = S.roost.map(serBird);
    o.isles = (S.isles || []).map((i) => Object.assign({}, i, { birds: i.birds.map(serBird) }));
    o.eggs = S.eggs.map((e) => Object.assign({}, e, { g: GN.serialize(e.g) }));
    if (S.stables) o.stables = RB.stable.save(S); // the neighbours' birds
    o.lab = Object.assign({}, S.lab);
    return JSON.parse(JSON.stringify(o));
  }
  // The mainland grew (world.js): what a save from before remembers of the old map moves with the
  // land. The truck and the birds you let go move with the ground they were on (the town moved as one,
  // everything else spread out), your islands out at sea keep their distance from the coast, a treasure
  // mark you dug up stays dug where it lies now, and today's ordinary holes and catches are let go.
  const MAP_V = 2;
  function growMap(S) {
    if ((S.mapV || 1) >= MAP_V) return;
    const WD = RB.world, mv = (o) => { if (o && typeof o.x === 'number' && typeof o.y === 'number') { const p = WD.fromOld(o.x, o.y); o.x = Math.round(p.x); o.y = Math.round(p.y); } };
    mv(S.pos); mv(S.legendForce);
    for (const rec of S.released) mv(rec);
    for (const isle of S.isles) { const p = WD.toNew(isle.x, isle.y); isle.x = Math.round(p.x); isle.y = Math.round(p.y); }
    const world = WD.generate(S.seed), dug = {}, cell = (v) => Math.floor(v / WD.CELL);
    // treasure marks already dug (the oldest saves kept them in S.dug), found by their old cells
    const was = S.marksDug || {}, older = S.marksDug ? {} : S.dug || {};
    for (const m of world.marks) { const k = cell(m.ox) + ',' + cell(m.oy); if (was[k] || older[k]) dug[m.cx + ',' + m.cy] = was[k] || true; }
    S.marksDug = dug; S.dug = {}; S.wildGone = null;
    S.mapV = MAP_V;
  }
  function deserialize(o) {
    const S = JSON.parse(JSON.stringify(o));
    S._rng = new Rng(S.rs);
    for (const c of S.birds) { c.g = GN.deserialize(c.g); c._P = null; }
    S.roost = S.roost || []; // saves from before Sunset Roost opened
    S.released = S.released || [];
    S.up.boat = S.up.boat || 0; // the old speedboat kit: kept, it keeps the sea open
    for (const k of ['boatcabin', 'boathold', 'boatspeed']) S.up[k] = S.up[k] || 0; // the boat's upgrades came later
    S.up.eincub = S.up.eincub || 0; // the electronic incubator came later
    S.markers = S.markers || {}; S.visited = S.visited || {}; // the map's markers, and islands landed on
    S.isles = S.isles || []; // breeding islands
    growMap(S);
    // everyone ever netted (for the mainland sweep); older saves rebuild it from what they know
    if (!S.netted) {
      S.netted = {};
      for (const id of Object.keys(S.npc || {})) { const st = S.npc[id]; if (st && (st.gone || st.soldOff || st.gen)) S.netted[id] = 1; }
    }
    for (const isle of S.isles) for (const c of isle.birds) { c.g = GN.deserialize(c.g); c._P = null; }
    if (S.stables) S.stables = RB.stable.load(S.stables); // (saves from before the neighbours kept birds set them up when first needed)
    for (const c of S.birds.concat(...S.isles.map((i) => i.birds))) if (c.person) S.netted[c.person] = 1;
    fieldUpdate(S); // saves from before the nets went out
    bossPrizes(S); // saves from before the boss prizes
    S.fame = S.fame || []; // the Hall of Fame
    // island-born birds you already took home, before the save marked them; and the Hall's older entries
    for (const c of S.birds.concat(S.roost)) if (c.gen > 0 && !c.taken) c.taken = S.day;
    for (const e of S.fame) {
      if (e.gen > 0 && e.taken === undefined) e.taken = /^(Living on|Passed away of old age on)/.test(e.status || '') ? 0 : e.day || 1;
      if (e.retired === undefined) e.retired = (e.titles || []).some((t) => /^Retired/.test(t)) || /^Retired/.test(e.status || '');
    }
    grantUnlocks(S); // feats won before their prizes existed
    // the lab charges again for reading genomes: everyone you already had was read when it was free
    if (S.lab && !S.lab.feesV) { S.lab.feesV = 1; for (const c of S.birds.concat(S.roost, ...S.isles.map((i) => i.birds))) S.lab.seq[c.id] = true; }
    // a sandbox bird on eternal vigor used to 'retire' again every night: keep only a retirement it
    // really had, before it drank the tonic, in its story and in the Hall's
    const oneRetirement = (log) => { const k = log.findIndex((n) => /^drank the tonic of eternal vigor/.test(n.t)); return k < 0 ? log : log.filter((n, i) => i <= k || !/^retired after /.test(n.t)); };
    for (const c of S.birds.concat(S.roost, ...S.isles.map((i) => i.birds))) if (c.eternal === 2 && c.log) c.log = oneRetirement(c.log);
    for (const e of S.fame) if (e.log) e.log = oneRetirement(e.log);
    for (const c of S.roost) { c.g = GN.deserialize(c.g); c._P = null; }
    for (const e of S.eggs) e.g = GN.deserialize(e.g);
    S.up.isotray = S.up.isotray || 0; // the incubator's isotope tray came later
    for (const e of S.eggs) if (e.need === undefined) { // eggs from before every egg kept a clock: ready when they were due
      e.need = eggHours(e.g);
      if (e.ready === undefined) e.ready = (e.hatch || S.day + 1) * 24 + 6;
      e.spd = eggSpeed(S, e); delete e.hatch;
    }
    // kind keys that grew over the generations (see crossKey), and the names made from them
    for (const o of S.birds.concat(S.roost, S.eggs, S.released, (S.lab && S.lab.vials) || [], ...S.isles.map((i) => i.birds))) fixKinds(o);
    for (const e of S.fame) { e.kind = shortName(e.kind); e.mom = shortName(e.mom); e.dad = shortName(e.dad); }
    for (const st of Object.values(S.npc || {})) if (st && st.sub) fixKinds(st.sub);
    // the tyrannosaurs you already had grow the toothy jaws they have now (genome.js: billShape)
    if (!S.bills) {
      const gi = GN.TRAITS.billShape.genes[0], jaws = GN.shapeBases('jaws');
      const rex = (o) => (o.momKey ? o.momKey === 'trex' && o.dadKey === 'trex' : !o.person && o.g && RB.species.classify(o.g).id === 'trex');
      for (const c of S.birds.concat(S.roost, ...S.isles.map((i) => i.birds))) if (rex(c)) { GN.setGeneBases(c.g, gi, jaws, 'both'); c._P = null; }
      for (const e of S.eggs) if (e.momKey === 'trex' && e.dadKey === 'trex') GN.setGeneBases(e.g, gi, jaws, 'both');
      S.bills = 1;
    }
    // the bosses you had beaten before the title screen kept them (for its rematches)
    if (!S.rematch) S.rematch = pastRematches(S);
    return S;
  }

  // ---- rematches: each arena boss you have beaten, and the bird that beat it, as they were then.
  // The title screen (The Belt) stages them now and then behind its curtains. One per arena, the latest.
  const birdRec = (c) => ({ name: c.name, mutant: c.mutant || null, g: GN.serialize(c.g), age: bodyAge(c), cond: c.cond, train: Object.assign({}, c.train), blessed: !!c.blessed, edit: c.edit || null, hat: c.hat || null, clothes: c.clothes || null, acc: c.acc || null });
  // A rematch's two birds, fit to fight: { a: { P, name, hat, clothes, acc }, b: {...} }.
  function rematchBirds(r) {
    const c = r.champ, b = r.boss;
    const P = RB.pheno.override(RB.pheno.express(GN.deserialize(c.g), { age: c.age, train: c.train, cond: c.cond, blessed: !!c.blessed }), c.edit);
    if (c.mutant) RB.pheno.mutant(P, c.mutant);
    const Q = RB.pheno.express(GN.deserialize(b.g), { train: b.train });
    return { a: { P, name: c.name, hat: c.hat, clothes: c.clothes, acc: c.acc }, b: { P: Q, name: b.name, trainer: b.trainer, acc: b.acc, legend: b.legend } };
  }
  function rematchOf(S, arena, c, boss) {
    const g = boss.g || (boss.legend ? legendGenome(S) : null);
    if (!g || !c || !c.g) return null;
    const train = boss.legend ? { muscle: 0.3, reflex: 0.3, lungs: 0.3, courage: 0.3, tough: 0.3 } : RB.economy.bossTrain(RB.economy.bossOf(S, arena));
    return { arena: arena.id, where: arena.name, day: S.day, champ: birdRec(c), boss: { name: boss.name, trainer: boss.trainer || '', g: GN.serialize(g), train, legend: !!boss.legend, acc: boss.acc || null } };
  }
  function noteRematch(S, arena, c, boss) {
    const r = rematchOf(S, arena, c, boss);
    if (!r) return null;
    S.rematch = (S.rematch || []).filter((x) => x.arena !== arena.id).concat([r]);
    return r;
  }
  // An older save: every title still held, by a bird still in the coop, against the boss it beat.
  function pastRematches(S) {
    const out = [];
    try {
      for (const arena of RB.economy.ARENAS) {
        const lg = S.league && S.league[arena.id];
        if (!lg || !lg.boss) continue;
        const c = S.birds.find((b) => b.id === lg.champ);
        const r = c && rematchOf(S, arena, c, RB.economy.makeBoss(S, arena));
        if (r) out.push(r);
      }
    } catch (e) { /* the rest of the save matters more */ }
    return out;
  }

  const article = (s) => (/^[aeiou]/i.test(s) ? 'an ' : 'a ') + s;
  // ---- hatching. One egg into the coop: { chick, line }, or null while the coop is full.
  function hatchEgg(S, e) {
    if (atHome(S).length >= coopCap(S)) return null;
    S.eggs.splice(S.eggs.indexOf(e), 1);
    if (e.rad > 0) mutateYoung(e.g, e.rad, new Rng((S.seed ^ Math.imul(e.id, 2654435761) ^ S.day) >>> 0)); // the isotope tray's work
    const chick = addBird(S, e.g, { age: 0, bond: 0.35, origin: 'born', mom: e.mom, dad: e.dad, momKey: e.momKey, dadKey: e.dadKey, ma: e.ma, pa: e.pa });
    chick.hatched = S.day;
    if (e.fossil) { note(S, chick, 'hatched from an egg rebuilt from fossil fragments'); title(chick, 'Back from extinction'); }
    if (e.mystery) note(S, chick, 'hatched from a mystery egg your birds turned up in the yard');
    if (e.nest === 'inc') note(S, chick, 'hatched in the electronic incubator');
    if (e.rad > 0) { note(S, chick, 'hatched in an incubator hot with isotopes'); title(chick, 'Hatched glowing'); }
    if (e.amalgam) { // an egg the lab's amalgam went into: no parents, the birds it was made from
      chick.amalgam = e.amalgam; delete chick.mom; delete chick.dad; delete chick.momKey; delete chick.dadKey;
      const w = RB.lab.poolWord(e.amalgam);
      note(S, chick, 'hatched from an egg made into an amalgam of ' + e.amalgam.length + ' ' + w + ' at the lab'); title(chick, 'An amalgam of ' + e.amalgam.length + ' ' + w);
    }
    S.stats.bred++;
    const what = chick.name + ', ' + article(kind(chick).toLowerCase()) + ' chick';
    return { chick, line: e.mystery ? 'The mystery egg hatched: ' + what + '!' : e.nest === 'inc' ? 'An egg hatched in the incubator: ' + what + '.' : 'An egg hatched: ' + what + '.' };
  }
  // ---- eggs and their clocks. How long an egg takes depends on what will hatch: the weight class the
  // chick will grow into. At a nest's pace a Gnat or Fly egg takes a day (ready the next
  // day), a Feather or Light one three, a Middle or Heavy one three to four by weight, a Titan or
  // Colossal one five. The nest heat lamp takes a day off a nest egg (never below one); the electronic
  // incubator runs 1.5 times as fast, then 2, 4 and 8 times with its upgrades. An egg's clock counts
  // its work (need: hours at a nest's pace) and when it will be done (ready: on the clock), kept at the
  // pace of where it sits (spd); moving it, or upgrading the incubator, keeps the work done so far.
  // A ready egg does not hatch on its own: tap it and help the chick out (coop: the hatching window).
  const HATCH_HOURS = [24, 24, 72, 72, 72, 96, 120, 120];
  function eggHours(g) {
    const P = RB.pheno.express(g), wc = P.weightClass, W = RB.pheno.WEIGHT_CLASSES;
    if (wc === 4 || wc === 5) { const lo = W[3][1], hi = W[5][1]; return Math.round(72 + 24 * clamp(Math.log(P.weightKg / lo) / Math.log(hi / lo), 0, 1)); } // Middle to Heavy: 72 to 96
    return HATCH_HOURS[wc];
  }
  // The electronic incubator: bought, then three upgrades. Room for 2, 4, 6, then 10 eggs; 1.5, 2, 4, then 8 times a nest's pace.
  const INC_CAP = [0, 2, 4, 6, 10], INC_SPEED = [1, 1.5, 2, 4, 8];
  const incLevel = (S) => (S.up && S.up.eincub) || 0;
  const incCap = (S) => INC_CAP[Math.min(INC_CAP.length - 1, incLevel(S))];
  const incSpeed = (S) => INC_SPEED[Math.min(INC_SPEED.length - 1, incLevel(S))];
  const inIncubator = (S) => S.eggs.filter((e) => e.nest === 'inc');
  const hourNow = (S) => S.day * 24 + S.time; // the clock, in hours since the start (the small hours after midnight are still the same day)
  const eggSpeed = (S, e) => (e.nest === 'inc' ? incSpeed(S) : 1);
  // Keep an egg's clock at the pace of where it is now (moved, or the incubator upgraded).
  function eggSync(S, e) {
    const sp = eggSpeed(S, e);
    if (e.spd === sp) return e;
    const now = hourNow(S), work = Math.max(0, e.ready - now) * (e.spd || 1);
    e.ready = now + work / sp; e.spd = sp;
    return e;
  }
  const eggLeft = (S, e) => Math.max(0, eggSync(S, e).ready - hourNow(S)); // hours of the clock until it is ready
  const eggReady = (S, e) => eggLeft(S, e) <= 0;
  const eggProgress = (S, e) => clamp(1 - eggLeft(S, e) * e.spd / (e.need || 1), 0, 1);
  const eggWhere = (e) => (e.nest === 'inc' ? 'in the incubator' : e.nest >= 0 ? 'in nest ' + (e.nest + 1) : 'in the basket');
  // A new egg: its clock starts now. Returns it (in S.eggs).
  function layEgg(S, e) {
    e.need = eggHours(e.g);
    if (S.up.incubator && e.nest >= 0) e.need = Math.max(24, e.need - 24); // the nest heat lamp
    e.spd = eggSpeed(S, e); e.ready = hourNow(S) + e.need / e.spd;
    delete e.hatch;
    S.eggs.push(e);
    return e;
  }
  // Eggs that have come ready since the last call (each told once).
  function readyEggs(S) { return S.eggs.filter((e) => !e.told && eggReady(S, e) && (e.told = true)); }
  // Put an egg in. Returns '' or why not.
  function incubate(S, e) {
    if (!incLevel(S)) return 'You have no incubator yet. Feed & Seed sells one.';
    if (e.nest === 'inc') return 'That egg is already in the incubator.';
    if (inIncubator(S).length >= incCap(S)) return 'The incubator is full (' + incCap(S) + ' eggs).';
    eggSync(S, e); e.nest = 'inc'; eggSync(S, e);
    if (S.incRad > 0) e.rad = Math.max(e.rad || 0, S.incRad); // still hot from the isotopes
    return '';
  }

  // ---- the isotope tray (Prof. Bequer fits it to the electronic incubator): a glowing isotope in the
  // tray makes the incubator hot for a few days, and every egg in it while it is hot hatches mutated
  // (like the young of a radioactive island: the hotter, the stranger). It cools a quarter a night.
  const ISOTRAY_PRICE = 1800, ISO_DOSE = 0.5;
  const isoTray = (S) => !!(S.up && S.up.isotray);
  function fitIsoTray(S) {
    if (isoTray(S)) return 'The isotope tray is already fitted.';
    if (!incLevel(S)) return 'There is no incubator to fit it to yet: Feed & Seed sells one.';
    if (!S.sandbox) { if (S.money < ISOTRAY_PRICE) return 'Fitting it costs $' + ISOTRAY_PRICE + '.'; S.money -= ISOTRAY_PRICE; }
    S.up.isotray = 1;
    return '';
  }
  function dropIsotope(S) {
    if (!isoTray(S)) return 'The incubator has no isotope tray.';
    if (!take(S, 'isotope')) return 'You have no glowing isotope. The Night Market sells them.';
    S.incRad = Math.min(1, +((S.incRad || 0) + ISO_DOSE).toFixed(2));
    for (const e of inIncubator(S)) e.rad = Math.max(e.rad || 0, S.incRad);
    return '';
  }

  // ---- odd things your birds turn up in the yard (the coop shows them). Tap one and it turns out to be
  // something: an item, a piece of clothing, a little money, or now and then an egg nobody can place.
  // [item, weight, least, most]
  const CURIO_ITEMS = [['grain', 6, 4, 12], ['worm', 4, 2, 5], ['seed', 3, 1, 3], ['chili', 2, 1, 1], ['tonic', 2, 1, 1], ['loveseed', 1.5, 1, 1], ['gromash', 1.5, 1, 1],
    ['mushroom', 1.5, 1, 1], ['bignet', 1, 1, 1], ['beaker', 1, 1, 1], ['enzyme', 1, 1, 1], ['cap', 2, 1, 3], ['shard', 1.5, 1, 1], ['oldspur', 0.6, 1, 1], ['isotope', 0.3, 1, 1], ['idol', 0.25, 1, 1], ['elixir', 0.08, 1, 1]];
  const WEARABLE = ['hat', 'face', 'neck', 'back', 'feet', 'tail'];
  const MYSTERY_TIER = { 1: 6, 2: 4, 3: 2.5, 4: 1.2, 5: 0.6 };
  // An egg of some bird or other (anything but a person or a legend; the rarer the kind, the rarer the egg),
  // into the basket by the house. Nobody knows what is inside until it hatches.
  function mysteryEgg(S, r) {
    r = r || S._rng;
    const SP = RB.species.SPECIES, ids = RB.species.IDS.filter((id) => id !== 'human' && !SP[id].legend);
    const id = r.weighted(ids, (k) => MYSTERY_TIER[SP[k].tier] || 1), g = RB.species.make(id, r, { sport: 0.2 }), name = RB.species.generic(id);
    const e = layEgg(S, { id: S.nextId++, g, nest: -1, mom: name, dad: name, momKey: id, dadKey: id, col: '#ece4f4', spot: '#7a5ea8', mystery: true });
    return e;
  }
  // What the find turns out to be, given to you at once. Returns { kind: 'item'|'clothes'|'money'|'egg', id, n, amount, egg, text }.
  function curioPrize(S, r, kindWanted) {
    r = r || S._rng;
    const IT = RB.items.ITEMS;
    const clothes = Object.keys(IT).filter((id) => WEARABLE.includes(IT[id].kind) && IT[id].price > 0 && !IT[id].ach && !endless(S, id));
    const items = CURIO_ITEMS.filter((q) => !endless(S, q[0]));
    let kind = kindWanted || r.weighted([['item', 34], ['clothes', 24], ['money', 30], ['egg', 12]], (q) => q[1])[0];
    if ((kind === 'clothes' && !clothes.length) || (kind === 'item' && !items.length)) kind = r.chance(0.7) ? 'money' : 'egg'; // a sandbox has all of those already
    if (kind === 'clothes') {
      const fresh = clothes.filter((id) => !count(S, id)), id = r.pick(fresh.length ? fresh : clothes);
      give(S, id);
      return { kind, id, n: 1, text: article(IT[id].name.toLowerCase()) };
    }
    if (kind === 'money') {
      const n = r.chance(0.08) ? r.int(150, 400) : r.int(12, 90);
      S.money += n; S.stats.earned += n;
      return { kind, amount: n, text: '$' + n };
    }
    if (kind === 'egg') {
      const egg = mysteryEgg(S, r), inc = !incubate(S, egg);
      return { kind, egg, inc, text: 'a mystery egg' };
    }
    const q = r.weighted(items, (x) => x[1]), n = r.int(q[2], q[3]);
    give(S, q[0], n);
    return { kind: 'item', id: q[0], n, text: n > 1 ? n + ' × ' + IT[q[0]].name.toLowerCase() : article(IT[q[0]].name.toLowerCase()) };
  }
  // A wild bird that wandered into the yard and lost to one of yours: keep it (in the coop, or the truck
  // when the coop is full).
  function keepVisitor(S, g, winner) {
    const at = atHome(S).length < coopCap(S) ? 'home' : 'cage';
    const c = addBird(S, g, { at, bond: 0.12, origin: 'wild' });
    S.stats.caught++;
    note(S, c, 'wandered into your yard' + (winner ? ' and lost a fight to ' + winner.name : '') + ', and stayed');
    if (winner) note(S, winner, 'saw off a wild ' + label(c).toLowerCase() + ' that wandered into the yard');
    return c;
  }

  // ---- the BFC vault. Net the Coronel, go through his pockets for his keys, let yourself into BFC and
  // go down to the basement: a sealed metal door with a keypad. The code is written inside his hat
  // (tap the hat on his card). Behind the door, a lab where two cooked chickens got up and walked: the
  // mutant roast chicken and the mutant nugget bucket (phenotype.js: mutant). Each comes with you once,
  // and there are no others: they never breed, and the lab cannot read their DNA.
  const VAULT_KINDS = ['roast', 'nuggets'], VAULT_NAMES = { roast: 'Sunday Roast', nuggets: 'Nuggets' };
  const vault = (S) => (S.vault = S.vault || { keys: false, open: false, roast: 0, nuggets: 0 });
  const vaultCode = (S) => String(1000 + (hashStr('bfc-vault:' + S.seed) % 9000)); // four digits, never starting with 0
  const isColonel = (c) => !!(c && c.person === 'k_bfc');
  // Go through the netted Coronel's pockets. Returns '' (his keys are yours) or why not.
  function pickPockets(S, c) {
    if (!isColonel(c)) return 'Only the Coronel carries the BFC keys.';
    const V = vault(S);
    if (V.keys) return 'His pockets are empty: you have his keys already.';
    V.keys = true;
    note(S, c, 'had his pockets gone through, and his BFC keys taken');
    return '';
  }
  // The keypad on the sealed door. Returns '' (it opens), 'keys' (you cannot get down there) or 'wrong'.
  function tryVaultCode(S, code) {
    const V = vault(S);
    if (!V.keys) return 'keys';
    if (String(code) !== vaultCode(S)) return 'wrong';
    V.open = true;
    return '';
  }
  // What each was before it was cooked: a chicken of this game's own (the same one every time).
  const mutantGenome = (S, kind) => RB.species.make('chicken', new Rng((S.seed ^ hashStr('mutant:' + kind)) >>> 0), { sex: kind === 'roast' ? 'M' : 'F', sport: 0 });
  // Take one of the two mutants into the truck. Returns the creature, or why not.
  function takeMutant(S, kind) {
    const V = vault(S);
    if (!V.open) return 'The door is sealed.';
    if (!VAULT_KINDS.includes(kind)) return 'There is nothing like that in here.';
    if (V[kind]) return 'It is gone: you took it already.';
    const c = addBird(S, mutantGenome(S, kind), { at: 'cage', name: VAULT_NAMES[kind], bond: 0.05, origin: 'vault' });
    c.mutant = kind; dirty(c);
    V[kind] = c.id;
    note(S, c, 'was found in a secret lab behind the sealed door of the BFC basement'); title(c, 'From the BFC vault');
    return c;
  }

  // Time passes out on the map, in the yard and at Sunset Roost. Only a sandbox game may skip hours
  // (the clock's Wait buttons).
  // The clock: the day (6:00 to 19:00, thirteen hours) lasts DAY_SECONDS of real time, and so does
  // the night (19:00 to 6:00, eleven hours), on a 24-hour clock: about 28 s to an hour by day, 33 s
  // by night. It runs at the same pace everywhere, in every game (a sandbox game can only skip ahead,
  // with the clock in the corner: common.passTime).
  const DAY_SECONDS = 360, NIGHT_SECONDS = 360;
  const isNightTime = (h) => h >= 19 || h < 6;
  const hourSeconds = (h) => (isNightTime(h) ? NIGHT_SECONDS / 11 : DAY_SECONDS / 13);
  const HOUR_SECONDS = Math.round(DAY_SECONDS / 13); // (for the help text: about this long to an hour)
  const canSkipTime = (S) => !!S.sandbox;
  const timeRate = (S) => 1 / hourSeconds(S.time); // hours of the clock per second, now
  RB.state = { HAWK_BOX, HOUSE_CAGES, FISH_ROOM, bound, boundWhy, freeCage, DAY_SECONDS, NIGHT_SECONDS, hourSeconds, isNightTime, netHolds, fieldUpdate, WORM_TRUST, WORM_TRUST_DAY, HUNGRY_TRUST, trust, wormTrustLeft, HOUR_SECONDS, canSkipTime, timeRate, create, VAULT_KINDS, VAULT_NAMES, vault, vaultCode, isColonel, pickPockets, tryVaultCode, mutantGenome, takeMutant, hatchEgg, INC_CAP, INC_SPEED, incLevel, incCap, incSpeed, inIncubator, hourNow, incubate, HATCH_HOURS, eggHours, eggSync, eggLeft, eggReady, eggProgress, eggWhere, layEgg, readyEggs, ISOTRAY_PRICE, ISO_DOSE, isoTray, fitIsoTray, dropIsotope, CURIO_ITEMS, mysteryEgg, curioPrize, keepVisitor, addBird, removeBird, pheno, bodyAge, canBreed, dirty, kind, isAdult, isRetired, checkIn, checkOut, BOSS_PRIZES, bossPrizes, GOLD_DIGS, goldLeft, digsLeft, useDig, useNet,
    MAP_V, growMap, RELEASED_MAX, setFree, recapture, genePool, HEAT_DAYS, caughtPerson, trainPreview, TRAIN_MAX, TRAIN_STEP, sessionsLeft, sessionsToday, family, parentOf, whereOf, contract, contractNight, CONTRACT_AGE, openSea, hasBoat, upgradeOpen, CABIN, HOLD, BOAT_SPEED, cabinCap, holdCap, boatSpeed, fishCount, holdRoom, makeBird,
    wildAge, wildLife, wildAlive, wildNight, note, title, fameOf, fameLeave, fameCheck, fameRank, fameBio, RECORDS, statScore, outstanding, fameEligible, caught, FAME_TABS, fameTabOf, fameIn, QUIRKS, quirkOf, grudgeTarget, slotOf, wornIn, wear, unwear, outfit, grantUnlocks, ENDLESS_KINDS, endless, owned, fmtCount, canSail, serBird, deBird, STAY_MAX, stay, netKeeper, installKeeper, releasePerson, mainlanders, nettedCount, nettedAll, birdTown, FURACAO_ODDS, furacaoTonight, furacaoPick, furacaoCandidates, bless, furacaoGenome, LEGEND_NAME, LEGEND_ACC, LEGEND_ODDS, legendGenome, legendCaught, legendHoldsGrand, legendToday, catchLegend, ISLE_EXTRA,
    CLAIM_COST, RAISE_COST, RAISE_R, CLEAN_COST, DOSE, isleOf, isleCap, claimIsle, raiseIsle, toIsle, fromIsle, dose, cleanIsle, colonyNight, byId, at, atHome, cageCap, coopCap, nestCount, count, give, take, move, feed, train, TRAIN,
    layChance, sleep, serialize, deserialize, noteRematch, pastRematches, rematchBirds, crossKey, normKey, keyName, fixKinds, freeName, BIRD_NAMES, eat, soldPerson, kindKey, isCross, label };
})();
