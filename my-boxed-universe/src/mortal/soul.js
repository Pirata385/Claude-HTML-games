// The person inside the avatar: a bag, skills, magic, friends and tasks, like any mortal, but nothing can hurt it.
// Kept with the look of the avatar, so in an endless box it goes along from world to world.
import { Mortal, cleanMortal } from './self.js';
import { enterWorld, leaveWorld } from './gate.js';
import { booksIn, pack } from '../books/own.js';
const NOWHERE = 1e9; // belongs to no town
export function soulOf(saved, here) {
  let d = cleanMortal(saved); if (d) { const was = saved.here || null; if (was !== here) { if (was) d = leaveWorld(d, was); d = here ? enterWorld(d, here) : d; } }
  const m = d ? new Mortal(d) : new Mortal({ name: 'A god in a body', age: 25, bag: [['torch', 3], ['bread', 2]], quick: ['torch', 'bread'] }); m.divine = true; m.uid = 1; m.gifts = []; m.key = 'god'; m.town = NOWHERE; m.here = here; m.hp = m.maxHp; m.food = m.breath = 100; m.age = 25; return m;
}
export const keepSoul = (m) => { const texts = pack(booksIn(null, m.bag, ...m.pets.map((p) => p.load))); return { ...m.serialize(), here: m.here, ...(texts.length ? { texts } : {}) }; };
