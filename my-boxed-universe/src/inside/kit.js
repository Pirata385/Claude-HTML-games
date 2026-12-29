// Furniture: one list for the houses of the peoples and for the player's own. Sizes in metres, front towards +z.
//   w, d, h: width, depth, height. wall: stands with its back to a wall. flat: one walks over it. hang: hangs on a wall at
//   this height. ceil: hangs from the ceiling. use: what one does with it, at: where one stands or sits for that [x, y, z],
//   light: [x, y, z, reach]. For the player: n name, cat group, need what it costs. tint: takes a colour.
const K = {}, add = (id, w, d, h, o = {}) => { K[id] = { id, w, d, h, ...o }; };
// ---- to sleep and sit
add('BEDROLL', 0.9, 1.95, 0.12, { flat: 1, use: 'sleep', at: [0, 0.12, 0], n: 'Bedroll', cat: 'rest', need: { cloth: 1 }, tint: 1 });
add('BED', 1.1, 2.1, 0.5, { wall: 1, use: 'sleep', at: [0, 0.5, 0], n: 'Bed', cat: 'rest', need: { wood: 6, cloth: 2 }, tint: 1 });
add('BED2', 1.7, 2.15, 0.55, { wall: 1, use: 'sleep', at: [-0.4, 0.55, 0], n: 'Wide bed', cat: 'rest', need: { wood: 10, cloth: 4 }, tint: 1 });
add('CHAIR', 0.5, 0.5, 0.46, { use: 'sit', at: [0, 0.46, 0.05], n: 'Chair', cat: 'rest', need: { wood: 2 } });
add('STOOL', 0.42, 0.42, 0.42, { use: 'sit', at: [0, 0.42, 0], n: 'Stool', cat: 'rest', need: { wood: 1 } });
add('BENCH', 1.6, 0.42, 0.44, { use: 'sit', at: [0, 0.44, 0], n: 'Bench', cat: 'rest', need: { wood: 3 } });
add('ARMCHAIR', 0.9, 0.85, 0.48, { use: 'sit', at: [0, 0.48, 0.08], n: 'Armchair', cat: 'rest', need: { wood: 4, cloth: 2 }, tint: 1 });
// ---- tables and storage
add('TABLE', 1.5, 0.9, 0.78, { n: 'Table', cat: 'store', need: { wood: 4 } });
add('LONG', 3.2, 1, 0.78, { n: 'Long table', cat: 'store', need: { wood: 8 } });
add('DESK', 1.4, 0.7, 0.78, { wall: 1, use: 'write', at: [0, 0, 0.75], n: 'Desk', cat: 'store', need: { wood: 5 } });
add('CHEST', 1.2, 0.8, 0.68, { wall: 1, use: 'store', at: [0, 0, 0.8], n: 'Chest', cat: 'store', need: { wood: 6 } });
add('SHELF', 1.3, 0.42, 1.9, { wall: 1, n: 'Shelf', cat: 'store', need: { wood: 4 } });
add('BOOKS', 1.3, 0.42, 2.1, { wall: 1, use: 'read', at: [0, 0, 0.7], n: 'Bookcase', cat: 'store', need: { wood: 6, hide: 2 } });
add('WARDROBE', 1.2, 0.62, 2, { wall: 1, n: 'Wardrobe', cat: 'store', need: { wood: 8 } });
add('BARREL', 0.72, 0.72, 0.95, { n: 'Barrel', cat: 'store', need: { wood: 3 } }); add('CRATE', 0.8, 0.8, 0.8, { n: 'Crate', cat: 'store', need: { wood: 3 } }); add('SACKS', 0.95, 0.75, 0.6, { wall: 1, n: 'Sacks', cat: 'store', need: { cloth: 1, wheat: 2 } }); add('POTS', 0.85, 0.5, 0.6, { wall: 1, n: 'Pots', cat: 'store', need: { stone: 3 } });
// ---- work and warmth
add('HEARTH', 1.7, 0.75, 2.5, { wall: 1, use: 'cook', at: [0, 0, 1], light: [0, 0.75, 0.45, 11.5], n: 'Fireplace', cat: 'work', need: { stone: 14, wood: 2 } });
add('FIREPIT', 1.2, 1.2, 0.3, { use: 'cook', at: [0, 0, 1.15], light: [0, 0.8, 0, 10.5], n: 'Fire pit', cat: 'work', need: { stone: 6, wood: 2 } });
add('WORKBENCH', 1.9, 0.9, 0.9, { wall: 1, use: 'craft', at: [0, 0, 0.9], n: 'Workbench', cat: 'work', need: { wood: 8 } });
add('LOOM', 1.3, 0.85, 1.6, { wall: 1, use: 'weave', at: [0, 0, 0.9], n: 'Loom', cat: 'work', need: { wood: 7, stick: 3, rope: 2 } });
add('ANVIL', 0.95, 0.55, 0.85, { use: 'smith', at: [0, 0, 0.7], n: 'Anvil', cat: 'work', need: { iron: 3, wood: 2 } });
add('FURNACE', 1.5, 1.45, 1.75, { wall: 1, use: 'smelt', at: [0, 0, 1.2], light: [0, 0.5, 0.85, 9], n: 'Furnace', cat: 'work', need: { stone: 14, wood: 2 } });
add('COUNTER', 2.4, 0.7, 1, { use: 'sell', at: [0, 0, -0.75] }); add('MILLSTONE', 2, 2, 1, { use: 'grind', at: [0, 0, 1.4] });
// ---- light
add('CANDLES', 0.6, 0.36, 0.55, { light: [0, 0.75, 0, 7.5], n: 'Candles', cat: 'light', need: { stick: 2 }, flat: 1 });
add('LAMP', 0.4, 0.4, 1.7, { light: [0, 1.75, 0, 9], n: 'Standing lamp', cat: 'light', need: { iron: 1, stick: 2 } });
add('SCONCE', 0.2, 0.3, 0.6, { hang: 1.6, light: [0, 0.45, 0.4, 9], n: 'Wall torch', cat: 'light', need: { torch: 1 } });
add('CHANDELIER', 1.5, 1.5, 0.8, { ceil: 1, light: [0, -0.75, 0, 13], n: 'Chandelier', cat: 'light', need: { iron: 2, stick: 4 } });
add('BRAZIER', 0.95, 0.95, 1.05, { light: [0, 1.35, 0, 13], n: 'Brazier', cat: 'light', need: { iron: 2, wood: 2 } });
add('CRYSTAL', 0.95, 0.95, 1.6, { light: [0, 1.35, 0, 12.5], n: 'Glowing crystal', cat: 'light', need: { crystal: 3, stone: 3 }, tint: 1 });
// ---- what the Azhurans have at home: a round bed of furs and branches, wide enough for a tail
add('NEST', 1.95, 1.95, 0.42, { use: 'sleep', at: [0, 0.34, 0], n: 'Nest', cat: 'rest', need: { stick: 8, cloth: 3 }, tint: 1 });
// ---- to look at
add('RUG', 2.4, 1.6, 0.02, { flat: 1, n: 'Rug', cat: 'decor', need: { cloth: 2 }, tint: 1 }); add('RUG2', 3.6, 2.4, 0.02, { flat: 1, n: 'Large rug', cat: 'decor', need: { cloth: 4 }, tint: 1 });
add('TAPESTRY', 1.5, 0.08, 1.9, { hang: 0.9, n: 'Tapestry', cat: 'decor', need: { cloth: 3 }, tint: 1 }); add('PAINTING', 1, 0.08, 0.75, { hang: 1.35, n: 'Painting', cat: 'decor', need: { cloth: 1, wood: 1, herb: 2 }, tint: 1 }); add('PORTRAIT', 0.9, 0.08, 1.15, { hang: 1.25 }); /* of somebody who ruled here: see hang() in plan.js */ add('MIRROR', 0.6, 0.08, 1, { hang: 1.1, n: 'Mirror', cat: 'decor', need: { silver: 1, wood: 1 } });
add('TELESCOPE', 1, 1.1, 1.6, { n: 'Telescope', cat: 'decor', need: { iron: 2, wood: 3 } }); add('ANTLERS', 0.9, 0.4, 0.8, { hang: 1.7, n: 'Antlers', cat: 'decor', need: { horn: 1, wood: 1 } }); add('ARMS', 1.1, 0.12, 0.9, { hang: 1.35, n: 'Crossed blades', cat: 'decor', need: { iron: 2, wood: 1 } });
add('PLANT', 0.55, 0.55, 1.1, { n: 'Potted plant', cat: 'decor', need: { stone: 1, herb: 2 } }); add('STATUE', 1.2, 1.2, 2.2, { n: 'Statue', cat: 'decor', need: { stone: 20 } }); add('GLOBE', 0.7, 0.7, 1.2, { n: 'Box of the world', cat: 'decor', need: { wood: 2, gem: 1 } });
add('RACK', 1.5, 0.45, 1.8, { wall: 1, n: 'Weapon rack', cat: 'decor', need: { wood: 5 } }); add('STAND', 0.65, 0.6, 1.8, { wall: 1, n: 'Armour stand', cat: 'decor', need: { wood: 3, iron: 2 } });
// ---- places of power and prayer
add('THRONE', 1.4, 1.2, 0.7, { wall: 1, use: 'sit', at: [0, 0.7, 0.1], n: 'Throne', cat: 'rest', need: { wood: 12, gold: 2, cloth: 2 }, tint: 1 }); add('ALTAR', 2.6, 1.5, 1.02, { use: 'pray', at: [0, 0, 1.6], light: [0, 1.7, 0, 12] }); add('PEW', 2.6, 0.55, 0.46, { use: 'pew', at: [0, 0.46, 0.05] }); add('PILLAR', 0.9, 0.9, 9, {}); add('BARS', 2.4, 0.16, 3, {}); add('BANNER', 1.1, 0.1, 2.4, { hang: 1.8, tint: 1 });
// ---- the ages of steam and of electricity. era: when people know how to make it
add('SOFA', 2, 0.9, 0.5, { wall: 1, use: 'sit', at: [-0.45, 0.46, 0.08], n: 'Sofa', cat: 'rest', need: { wood: 5, cloth: 4 }, tint: 1, era: 5 }); add('STOVE', 0.75, 0.65, 0.95, { wall: 1, use: 'cook', at: [0, 0, 0.8], light: [0, 0.6, 0.6, 4], n: 'Iron stove', cat: 'work', need: { iron: 5 }, era: 5 }); add('FRIDGE', 0.75, 0.7, 1.8, { wall: 1, n: 'Refrigerator', cat: 'store', need: { steel: 2, iron: 2 }, era: 6 });
add('TOILET', 0.45, 0.7, 0.82, { wall: 1, use: 'sit', at: [0, 0.45, 0.08], n: 'Toilet', cat: 'rest', need: { stone: 6, iron: 1 }, era: 5 }); add('TUB', 0.8, 1.7, 0.62, { wall: 1, n: 'Bathtub', cat: 'rest', need: { iron: 5 }, era: 5 }); add('TV', 1.3, 0.45, 1.15, { wall: 1, use: 'watch', at: [0, 0, 1.1], light: [0, 0.8, 0.6, 5], n: 'Television', cat: 'decor', need: { steel: 1, crystal: 2, wood: 2 }, era: 6 });
add('BULB', 0.5, 0.5, 0.62, { ceil: 1, light: [0, -0.6, 0, 13.5], n: 'Electric lamp', cat: 'light', need: { iron: 1, crystal: 1 }, era: 5 }); add('CLOCK', 0.6, 0.36, 2.05, { wall: 1, n: 'Standing clock', cat: 'decor', need: { wood: 6, iron: 2 }, era: 5 }); add('CABINET', 0.9, 0.46, 1.35, { wall: 1, n: 'Filing cabinet', cat: 'store', need: { iron: 4 }, era: 5 }); add('DESK2', 1.4, 0.75, 0.78, { use: 'write', at: [0, 0, 0.8], n: 'Desk with a computer', cat: 'store', need: { wood: 4, steel: 1, crystal: 1 }, era: 6 });
add('BOARD', 2.4, 0.1, 1.2, { hang: 0.95, n: 'Blackboard', cat: 'decor', need: { wood: 3, stone: 2 }, era: 5 }); add('SCHOOLDESK', 1.1, 0.95, 0.76, { use: 'pew', at: [0, 0.44, -0.28] }); add('MACHINE', 2.2, 1.2, 1.6, { use: 'tend', at: [0, 0, 1] }); add('PRESS', 1.4, 1.4, 2.4, { use: 'tend', at: [0, 0, 1.1] }); add('TURBINE', 2.4, 4.4, 2.3, {}); add('CONSOLE', 2.2, 0.8, 1.25, { wall: 1, use: 'tend', at: [0, 0, 0.85], light: [0, 1.15, 0.5, 6] });
add('WARDBED', 1, 2.05, 0.6, { wall: 1, use: 'sleep', at: [0, 0.6, 0] }); add('LIFT', 2.6, 4.6, 1.8, {}); add('TYRES', 0.8, 0.8, 0.88, {}); add('TOOLS', 1.5, 0.1, 1, { hang: 1.1, n: 'Tools on the wall', cat: 'decor', need: { iron: 3, wood: 2 }, era: 5 }); add('TICKETS', 2.4, 0.8, 2.3, { use: 'sell', at: [0, 0, -0.75], light: [0, 1.9, 0, 6] }); add('SEATS', 2.4, 0.62, 0.45, { use: 'sit', at: [-0.3, 0.45, 0.05] }); add('VENDING', 0.9, 0.8, 1.85, { wall: 1, light: [0, 1.1, 0.75, 5] });
// ---- a man of straw, for those who learn to aim. at: where one stands to do it
add('DUMMY', 0.9, 0.6, 1.9, { use: 'drill', at: [0, 0, 4.2] });
// ---- in a workshop and a town hall: three boards for what is for sale, and the board where everything is pinned up
add('WARES', 1.7, 0.5, 1.8, { wall: 1, use: 'wares', at: [0, 0, 0.8] }); add('NOTICES', 2, 0.12, 1.3, { hang: 0.9, use: 'notice', at: [0, 0, 0.8] });
// ---- in the room of the couriers: letters and parcels in their holes, a saddle on its stand, and the map of the roads
add('PARCELS', 1.8, 0.46, 2.05, { wall: 1, use: 'sort', at: [0, 0, 0.8] }); add('SADDLE', 0.95, 0.65, 1.1, {}); add('ROUTES', 1.8, 0.1, 1.25, { hang: 1 });
export const KIT = K, KIT_IDS = Object.keys(K);
export const GROUPS = { rest: 'Rest', store: 'Tables and storage', work: 'Work', light: 'Light', decor: 'Decoration' };
// Quarter turns only: how much of the floor a thing covers, in its place.
export const spread = (id, turn, s = 1) => { const f = K[id], odd = turn & 1; return [(odd ? f.d : f.w) / 2 * s, (odd ? f.w : f.d) / 2 * s]; };
// From the thing's own axes into the room: turn 0 looks at +z, 1 at -x, 2 at -z, 3 at +x.
export const turned = (x, z, turn) => (turn === 0 ? [x, z] : turn === 1 ? [-z, x] : turn === 2 ? [-x, -z] : [z, -x]);
export const yawOf = (turn) => turn * Math.PI / 2;
