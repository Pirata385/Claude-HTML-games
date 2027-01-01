// What one wears besides armour: where on the body, how warm it is, what else it does, what it is made of, and its colour as long
// as nobody has chosen a thread. Everybody who has to do with clothes looks here.
export const WEAR = ['head', 'top', 'legs', 'feet', 'back'];
export const PLACES = { head: 'Head', top: 'Body', legs: 'Legs', feet: 'Feet', back: 'Shoulders', hand: 'Right hand', off: 'Left hand', body: 'Armour', band: 'Arm', charm: 'Charm', aide: 'At the side' };
// v: worth, on: where, warm: 0..1, shade: against the sun, tread: how much less breath running costs, need, at, lvl: how it is made
export const CLOTHES = {
  shirt: { n: 'Linen shirt', v: 24, on: 'top', warm: 0.05, need: { cloth: 2 }, at: 'loom', lvl: 3, c: [238, 228, 204] },
  tunic: { n: 'Woollen tunic', v: 32, on: 'top', warm: 0.12, need: { cloth: 2, wool: 1 }, at: 'loom', lvl: 2, c: [150, 104, 72] },
  waistcoat: { n: 'Waistcoat', v: 36, on: 'top', warm: 0.08, need: { cloth: 2, hide: 1 }, at: 'loom', lvl: 5, c: [112, 66, 58] },
  coat: { n: 'Long coat', v: 66, on: 'top', warm: 0.15, need: { cloth: 4 }, at: 'loom', lvl: 8, c: [70, 78, 104] },
  dress: { n: 'Festive dress', v: 58, on: 'top', warm: 0.1, need: { cloth: 4, feather: 3 }, at: 'loom', lvl: 9, c: [132, 80, 194] },
  trousers: { n: 'Trousers', v: 26, on: 'legs', warm: 0.1, need: { cloth: 2 }, at: 'loom', lvl: 2, c: [104, 86, 68] },
  skirt: { n: 'Long skirt', v: 28, on: 'legs', warm: 0.08, need: { cloth: 2 }, at: 'loom', lvl: 2, c: [128, 60, 66] },
  scarf: { n: 'Scarf', v: 14, on: 'back', warm: 0.1, need: { cloth: 1 }, at: 'loom', lvl: 1, c: [186, 66, 56] },
  hood: { n: 'Hood', v: 14, on: 'head', warm: 0.1, need: { cloth: 1 }, at: 'loom', lvl: 1, c: [92, 100, 78] },
  cloak: { n: 'Travelling cloak', v: 40, on: 'back', warm: 0.45, need: { cloth: 3, hide: 1 }, at: 'loom', lvl: 5, c: [86, 152, 74] },
  hat: { n: 'Felt hat', v: 15, on: 'head', warm: 0.05, shade: 1, need: { hide: 1, feather: 1 }, at: 'bench', lvl: 0 },
  straw_hat: { n: 'Straw hat', v: 9, on: 'head', shade: 1, need: { wheat: 3 }, at: 'bench', lvl: 0 },
  beret: { n: 'Beret', v: 17, on: 'head', warm: 0.07, need: { wool: 2 }, at: 'bench', lvl: 2, c: [172, 52, 54] },
  garland: { n: 'Flower garland', v: 12, on: 'head', need: { flax: 2, herb: 1 }, at: 'bench', lvl: 0 },
  boots: { n: 'Leather boots', v: 36, on: 'feet', warm: 0.1, tread: 0.12, need: { hide: 2, rope: 1 }, at: 'bench', lvl: 3 },
  sandals: { n: 'Sandals', v: 12, on: 'feet', tread: 0.06, need: { hide: 1 }, at: 'bench', lvl: 0 },
};
// How well dressed somebody is, 0..2: people notice, and listen a little better. gear: ids by place
export const neat = (gear) => Math.floor(WEAR.filter((s) => gear[s] && (CLOTHES[gear[s]] || /^k_/.test(gear[s]))).length / 2); // armour is nothing to be neat in
// What clothes do, in words.
export const saysOf = (C) => [`Worn ${{ head: 'on the head', top: 'on the body, under the armour', legs: 'on the legs', feet: 'on the feet', back: 'over the shoulders' }[C.on]}.`, C.warm ? `${C.warm >= 0.4 ? 'Keeps you warm' : 'Warms a little'}: ${Math.round(C.warm * 100)} of 100.` : '', C.shade ? 'In great heat, breath comes back faster in its shade.' : ''].filter(Boolean);
