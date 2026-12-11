'use strict';
// Save slots and the .rotb save file: six slots, what the title screen shows for each, and a slot
// taken out as a file and brought back (packed or not, old text backups and .rob files too), refusing
// damaged files; and the saves kept under the game's old name moving to the new one.
const test = require('node:test');
const assert = require('node:assert');
const RB = require('./load.js');
const { Rng } = RB.core;
const ST = RB.state, SV = RB.save, ROTB = RB.rotb;

function game(seed) {
  const S = ST.create(seed);
  const a = ST.addBird(S, RB.species.make('gamecock', new Rng(seed + 1), { sport: 0 }), { at: 'home', name: 'Sete Facas' });
  const b = ST.addBird(S, RB.species.make('duck', new Rng(seed + 2), { sport: 0 }), { at: 'home', name: 'Pato' });
  a.wins = 14; b.wins = 2; S.day = 14; S.money = 5230;
  return S;
}

test('six slots; each knows its day, money, creatures and its champion, the bird with the most wins', () => {
  assert.strictEqual(SV.SLOTS, 6);
  const S = game(3);
  for (let i = 0; i < SV.SLOTS; i++) SV.remove(i);
  assert.ok(SV.save(5, S));
  const m = SV.info(5);
  assert.ok(m.day === 14 && m.money === 5230 && m.birds === S.birds.length && !m.sandbox);
  assert.strictEqual(m.champ.name, 'Sete Facas'); assert.strictEqual(m.champ.wins, 14);
  const P = RB.pheno.express(RB.genome.deserialize(m.champ.g), { age: m.champ.age });
  assert.ok(P.hpMax > 0, 'the champion can be drawn from the slot alone');
  assert.strictEqual(SV.info(0), null);
  assert.strictEqual(SV.load(5).birds.length, S.birds.length);
  // a later save shows at once (the slot's summary is not kept stale)
  S.day = 15; SV.save(5, S); assert.strictEqual(SV.info(5).day, 15);
  SV.remove(5); assert.strictEqual(SV.info(5), null);
});

test('a .rotb file: a readable header, the save packed inside, and back again unchanged', async () => {
  const S = game(4); SV.save(1, S);
  const out = await SV.exportRotb(1);
  assert.strictEqual(out.name, 'ring-of-the-beakeds_slot-2_day-14.rotb');
  const lines = out.text.split('\n');
  assert.strictEqual(lines[0], ROTB.MAGIC); assert.strictEqual(ROTB.MAGIC, 'RING OF THE BEAKEDS · SAVE FILE');
  assert.ok(out.text.includes('format: 1') && out.text.includes('encoding: gzip+base64') && out.text.includes('game: Day 14 · $5230 · ' + S.birds.length + ' creatures'));
  assert.ok(out.text.includes('champion: Sete Facas (14 wins)') && /crc32: [0-9a-f]{8}/.test(out.text) && out.text.trimEnd().endsWith('--- end ---'));
  assert.ok(lines.every((l) => l.length <= 76 || l === ROTB.MAGIC), 'wrapped for e-mail and chat');
  const read = await SV.readRotb(out.text);
  assert.ok(!read.legacy && read.meta.day === 14 && read.meta.champ.name === 'Sete Facas');
  assert.ok(SV.storeRotb(4, read));
  const T = SV.load(4);
  assert.deepStrictEqual(ST.serialize(T), ST.serialize(SV.load(1)));
  // packed: smaller than the save itself
  assert.ok(out.text.length < JSON.stringify({ data: ST.serialize(S) }).length);
  // where the browser cannot pack, plain base64 still round-trips; Windows line ends are fine
  const plain = await ROTB.encode(JSON.stringify({ meta: SV.info(1), data: ST.serialize(S) }), SV.info(1), { pack: false });
  assert.ok(plain.includes('encoding: json+base64'));
  const back = await SV.readRotb(plain.replace(/\n/g, '\r\n'));
  assert.strictEqual(back.meta.money, 5230);
});

test('old text backups still import; damaged, foreign and newer files are refused with a reason', async () => {
  const S = game(5); SV.save(2, S);
  const raw = JSON.stringify({ meta: SV.info(2), data: ST.serialize(S) });
  const legacy = btoa(unescape(encodeURIComponent(raw)));
  const r = await SV.readRotb(legacy);
  assert.ok(r.legacy && r.meta.day === 14);
  const good = (await SV.exportRotb(2)).text;
  const reject = async (txt, re) => { await assert.rejects(SV.readRotb(txt), (e) => { assert.match(e.message, re); return true; }); };
  await reject('', /empty/);
  await reject('hello there', /not a Ring of The Beakeds save/);
  await reject(good.replace('format: 1', 'format: 9'), /newer version/);
  await reject(good.replace(/crc32: [0-9a-f]{8}/, 'crc32: 00000000'), /damaged/);
  await reject(good.split('---\n')[0] + '---\n', /cut short/);
  // a flipped character in the packed body
  const lines = good.split('\n'), k = lines.indexOf('---') + 3;
  lines[k] = lines[k].slice(0, 10) + (lines[k][10] === 'A' ? 'B' : 'A') + lines[k].slice(11);
  await reject(lines.join('\n'), /damaged/);
  // a file that holds something else entirely
  const other = await ROTB.encode(JSON.stringify({ hello: 'world' }), null);
  await reject(other, /no Ring of The Beakeds save/);
});

test('a .rob file from before the rename (RING OF BEAKERS in its header) still imports', async () => {
  const S = game(6); SV.save(3, S);
  const out = (await SV.exportRotb(3)).text;
  const old = out.replace(ROTB.MAGIC, ROTB.OLD_MAGIC);
  assert.ok(old.startsWith('RING OF BEAKERS · SAVE FILE\n'));
  const r = await SV.readRotb(old);
  assert.ok(!r.legacy && r.meta.day === 14 && r.meta.champ.name === 'Sete Facas');
});

// save.js on its own, with a browser's localStorage as it would be on a phone that played before the rename
function freshSave(items) {
  const vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
  const map = new Map(Object.entries(items));
  const localStorage = {
    get length() { return map.size; },
    key: (i) => Array.from(map.keys())[i] ?? null,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
  };
  const ctx = { RB: { state: RB.state, genome: RB.genome }, window: { localStorage }, JSON, Map, Date, Math };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'save.js'), 'utf8'), ctx);
  return { SV: ctx.RB.save, map };
}

test('saves kept under the old name (ringOfBeakers.) move to the new one (ringOfTheBeakeds.) and still load', () => {
  const S = game(7), slot = JSON.stringify({ meta: { day: 14, money: 5230, birds: S.birds.length }, data: ST.serialize(S) });
  const { SV: sv, map } = freshSave({ 'ringOfBeakers.slot2': slot, 'ringOfBeakers.settings': '{"look":2}', 'someoneElse.slot2': 'theirs' });
  assert.ok(map.has('ringOfTheBeakeds.slot2') && map.has('ringOfTheBeakeds.settings'));
  assert.ok(!map.has('ringOfBeakers.slot2') && !map.has('ringOfBeakers.settings'), 'moved, not copied');
  assert.strictEqual(map.get('someoneElse.slot2'), 'theirs', 'other keys are left alone');
  assert.ok(sv.used(2));
  assert.strictEqual(sv.load(2).birds.length, S.birds.length);
  // a key already under the new name is not overwritten by an old one
  const { map: m2 } = freshSave({ 'ringOfBeakers.slot1': 'old', 'ringOfTheBeakeds.slot1': 'new' });
  assert.strictEqual(m2.get('ringOfTheBeakeds.slot1'), 'new'); assert.ok(!m2.has('ringOfBeakers.slot1'));
});

test('the CRC-32 is the standard one', () => {
  assert.strictEqual(ROTB.crc32(new TextEncoder().encode('The quick brown fox jumps over the lazy dog')), '414fa339');
  assert.strictEqual(ROTB.crc32(new Uint8Array(0)), '00000000');
});
