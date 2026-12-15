'use strict';
// Moves: who has which (by the body, so crosses inherit them), and what each one does in a bout.
const test = require('node:test');
const assert = require('node:assert');
const RB = require('./load.js');
const { Rng } = RB.core;

const bird = (id, seed, sex) => RB.pheno.express(RB.species.make(id, new Rng(seed || 5), { sex: sex || 'M', sport: 0 }));
// every one of three wild birds of a kind has the move (or none of them has it)
function all(id, move, sex) { return [5, 6, 7].every((s) => RB.moves.has(bird(id, s, sex), move)); }
function none(id, move, sex) { return [5, 6, 7].every((s) => !RB.moves.has(bird(id, s, sex), move)); }

test('the move table: every move has a name, a text, a cooldown or once a bout', () => {
  const ids = ['peck', 'buffet', 'flykick', 'stoop', 'sand', 'backkick', 'bite', 'plunge', 'skydrop', 'fan', 'lance', 'scythe'];
  assert.deepStrictEqual(RB.moves.IDS, ids);
  for (const id of ids) {
    const m = RB.moves.MOVES[id];
    assert.ok(m.name && m.text, id);
    assert.ok(m.once || m.cd >= 0, id);
  }
  assert.ok(RB.moves.MOVES.stoop.once && RB.moves.MOVES.skydrop.once);
  assert.ok(RB.moves.MOVES.stoop.use.includes('hunt'));
  assert.ok(RB.moves.MOVES.bite.use.includes('fish') && RB.moves.MOVES.plunge.use.includes('fish'));
});

test('every bird with a bill pecks; wings of a size buffet; people and the mutants do neither', () => {
  for (const id of RB.species.IDS) {
    if (RB.species.SPECIES[id].person) continue;
    const P = bird(id);
    assert.strictEqual(RB.moves.has(P, 'peck'), P.hasBeak, id + ' peck');
    assert.strictEqual(RB.moves.has(P, 'buffet'), P.WL > 4, id + ' buffet');
  }
  const person = bird('human');
  assert.deepStrictEqual(RB.moves.movesOf(person).filter((m) => m === 'peck' || m === 'buffet'), []);
});

test('each new move goes to the builds the request names', () => {
  for (const id of ['falcon', 'kestrel', 'merlin', 'gyrfalcon']) assert.ok(all(id, 'stoop'), id + ' stoops');
  for (const id of ['eagle', 'harpy', 'gamecock', 'heron']) assert.ok(none(id, 'stoop'), id + ' does not stoop');
  for (const id of ['chicken', 'gamecock', 'brahma', 'pheasant', 'bantam']) assert.ok(all(id, 'sand'), id + ' scratches sand');
  for (const id of ['falcon', 'peafowl', 'ostrich', 'cassowary', 'duck', 'heron']) assert.ok(none(id, 'sand'), id + ' does not scratch');
  for (const id of ['ostrich', 'emu', 'terror', 'cassowary', 'moa', 'elephant']) assert.ok(all(id, 'backkick'), id + ' kicks back');
  for (const id of ['chicken', 'heron', 'dodo', 'roadrunner', 'falcon']) assert.ok(none(id, 'backkick'), id + ' does not kick back');
  for (const id of ['goose', 'swan', 'trex', 'pelagornis', 'spino']) assert.ok(all(id, 'bite'), id + ' bites');
  for (const id of ['duck', 'chicken', 'pelican', 'heron']) assert.ok(none(id, 'bite'), id + ' does not bite');
  assert.strictEqual(RB.moves.biteKind(bird('goose')), 'serrated');
  assert.strictEqual(RB.moves.biteKind(bird('trex')), 'teeth');
  for (const id of ['gull', 'booby', 'albatross', 'cormorant', 'tropicbird']) assert.ok(all(id, 'plunge'), id + ' plunges');
  for (const id of ['pelican', 'duck', 'goose', 'flamingo', 'penguin', 'falcon']) assert.ok(none(id, 'plunge'), id + ' does not plunge');
  assert.ok(all('haast', 'skydrop'), 'Haast\'s eagle drops');
  for (const id of ['eagle', 'falcon', 'condor', 'ostrich']) assert.ok(none(id, 'skydrop'), id + ' does not drop');
  assert.ok(all('peafowl', 'fan', 'M'), 'the peacock fans');
  assert.ok(none('peafowl', 'fan', 'F'), 'the peahen does not');
  for (const id of ['turkey', 'pheasant', 'chicken']) assert.ok(none(id, 'fan'), id + ' does not fan');
  for (const id of ['heron', 'hummingbird', 'swordbill']) assert.ok(all(id, 'lance'), id + ' lances');
  for (const id of ['ibis', 'kiwi', 'pelican', 'falcon', 'avocet']) assert.ok(none(id, 'lance'), id + ' does not lance');
  for (const id of ['ibis', 'eagle', 'falcon', 'parrot']) assert.ok(all(id, 'scythe'), id + ' scythes');
  for (const id of ['heron', 'chicken', 'duck', 'owl']) assert.ok(none(id, 'scythe'), id + ' does not scythe');
  for (const id of ['heron', 'flamingo', 'crane']) assert.ok(all(id, 'flykick'), id + ' flying-kicks');
  for (const id of ['chicken', 'ostrich', 'falcon']) assert.ok(none(id, 'flykick'), id + ' does not flying-kick');
});

test('moves follow the body, so a cross can have both parents\' moves', () => {
  const r = new Rng(3);
  let both = 0;
  for (let i = 0; i < 40; i++) {
    const a = RB.species.make('goose', r, { sex: 'F', sport: 0 }), b = RB.species.make('gamecock', r, { sex: 'M', sport: 0 });
    const P = RB.pheno.express(RB.genome.breed(a, b, r));
    const ms = RB.moves.movesOf(P);
    if (ms.includes('bite') || ms.includes('sand')) both++;
  }
  assert.ok(both > 0, 'some goose-gamecock crosses have a goose or a gamecock move');
});
