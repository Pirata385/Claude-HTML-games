// The modelled creatures, by era. These are the facts the world simulation needs; bodies live in genomes.js.
// group: usual herd. big: metres, how tall it looks from afar. walk, run: m/s. fang: how dangerous it is (0 = harmless).
import { B } from '../world/biomes.js';
import { GENOMES } from './genomes.js';
import { RULING } from '../life/elements.js';
import { BODIES as DRAGONS, coatsOf, dragonGenome, wyrmFacts } from './dragons.js';
import { stock } from './sealife.js';
const { BEACH, GRASS, FOREST, AUTUMN, JUNGLE, SAVANNA, DESERT, BADLANDS, SWAMP, TAIGA, TUNDRA, SNOW, ALPINE, ASH, GLOAM, GLASS, OCEAN } = B, WOODS = [FOREST, AUTUMN, TAIGA, GLOAM], OPEN = [GRASS, SAVANNA], SEA = [OCEAN], COLD = [TUNDRA, SNOW, TAIGA];
const S = {}, add = (id, name, era, realm, home, group, diet, big, walk, run, fang, extra = {}) => { S[id] = { id, name, plural: `${name}s`, era, realm, home, group, diet, big, walk, run, fang, ...extra }; };
// ---- today
add('rabbit', 'Rabbit', 'Today', 'land', [GRASS, FOREST, AUTUMN, TUNDRA, GLASS], 6, 'plant', 0.35, 0.7, 6, 0);
add('deer', 'Red deer', 'Today', 'land', [...WOODS, GRASS], 7, 'plant', 1.9, 1.1, 9, 0, { plural: 'Red deer' });
add('wolf', 'Wolf', 'Today', 'land', [...WOODS, TUNDRA], 5, 'meat', 1, 1.4, 9, 2, { plural: 'Wolves' });
add('fox', 'Fox', 'Today', 'land', [GRASS, AUTUMN, FOREST, TUNDRA], 2, 'meat', 0.6, 1.1, 8, 1, { plural: 'Foxes' });
add('bear', 'Brown bear', 'Today', 'land', [TAIGA, FOREST, ALPINE, AUTUMN], 2, 'both', 1.6, 1, 7, 4);
add('boar', 'Wild boar', 'Today', 'land', [FOREST, AUTUMN, SWAMP, JUNGLE], 6, 'both', 0.95, 1, 7, 1);
add('horse', 'Wild horse', 'Today', 'land', OPEN, 8, 'plant', 2, 1.5, 12, 0);
add('ibex', 'Ibex', 'Today', 'land', [ALPINE, TUNDRA, BADLANDS], 6, 'plant', 1.3, 1, 7, 0, { plural: 'Ibexes' });
add('elephant', 'Elephant', 'Today', 'land', [SAVANNA, JUNGLE], 6, 'plant', 3.4, 1.2, 6, 3, { browse: true });
add('lion', 'Lion', 'Today', 'land', [SAVANNA, DESERT, GRASS], 5, 'meat', 1.2, 1.2, 11, 4);
add('zebra', 'Zebra', 'Today', 'land', [SAVANNA], 10, 'plant', 1.8, 1.4, 11, 0);
add('giraffe', 'Giraffe', 'Today', 'land', [SAVANNA], 4, 'plant', 5, 1.4, 9, 0, { browse: true });
add('camel', 'Camel', 'Today', 'land', [DESERT, BADLANDS], 6, 'plant', 2.3, 1.3, 8, 0);
add('crocodile', 'Crocodile', 'Today', 'land', [SWAMP, JUNGLE], 3, 'meat', 0.7, 0.7, 4, 3);
add('tortoise', 'Giant tortoise', 'Today', 'land', [BEACH, DESERT, GLASS, SAVANNA], 3, 'plant', 0.9, 0.3, 0.5, 0, { shield: 0.85 });
add('penguin', 'Penguin', 'Today', 'land', [SNOW, TUNDRA], 14, 'fish', 0.9, 0.5, 1.6, 0);
add('gull', 'Gull', 'Today', 'air', [BEACH, OCEAN], 8, 'fish', 0.8, 5, 8, 0);
add('eagle', 'Eagle', 'Today', 'air', [ALPINE, TAIGA, BADLANDS, TUNDRA], 2, 'meat', 1.2, 7, 14, 1);
add('fish', 'Silver shoal', 'Today', 'sea', SEA, 14, 'plant', 0.6, 1.2, 4, 0, { plural: 'Silver shoals' });
add('shark', 'Shark', 'Today', 'sea', SEA, 2, 'meat', 1.4, 1.6, 7, 4);
add('dolphin', 'Dolphin', 'Today', 'sea', SEA, 6, 'fish', 1.2, 2.4, 8, 0);
add('whale', 'Humpback whale', 'Today', 'sea', SEA, 2, 'fish', 4, 1.6, 4, 0, { deep: 4 });
// ---- ice age
add('mammoth', 'Woolly mammoth', 'Ice Age', 'land', COLD, 6, 'plant', 3.6, 1.2, 6, 3);
add('smilodon', 'Smilodon', 'Ice Age', 'land', [GRASS, TAIGA, TUNDRA], 3, 'meat', 1.25, 1.2, 10, 5);
add('rhino', 'Woolly rhino', 'Ice Age', 'land', [TUNDRA, TAIGA, GRASS], 4, 'plant', 2, 1, 8, 3);
add('megaloceros', 'Megaloceros', 'Ice Age', 'land', [TAIGA, TUNDRA, FOREST], 6, 'plant', 3, 1.2, 9, 1, { plural: 'Megaloceroses' });
add('megatherium', 'Megatherium', 'Ice Age', 'land', [SAVANNA, JUNGLE, AUTUMN], 2, 'plant', 3.4, 0.8, 2.6, 2, { browse: true });
add('glyptodon', 'Glyptodon', 'Ice Age', 'land', [GRASS, SAVANNA, SWAMP], 3, 'plant', 1.5, 0.6, 1.6, 1, { shield: 0.8 });
add('terrorbird', 'Terror bird', 'Ice Age', 'land', [GRASS, SAVANNA, BADLANDS], 3, 'meat', 2.3, 1.4, 12, 4);
// ---- dinosaurs and their neighbours
add('trex', 'Tyrannosaurus', 'Cretaceous', 'land', [FOREST, BADLANDS, JUNGLE, ASH], 1, 'meat', 4.4, 1.7, 8, 9, { plural: 'Tyrannosaurs' });
add('triceratops', 'Triceratops', 'Cretaceous', 'land', [GRASS, FOREST, SWAMP, GLASS], 6, 'plant', 3, 1.1, 6, 4, { plural: 'Triceratops', shield: 0.25 });
add('raptor', 'Velociraptor', 'Cretaceous', 'land', [BADLANDS, DESERT, SAVANNA, ASH], 6, 'meat', 1, 1.6, 12, 3);
add('ankylosaurus', 'Ankylosaurus', 'Cretaceous', 'land', [BADLANDS, FOREST, SAVANNA], 3, 'plant', 1.9, 0.8, 3, 3, { plural: 'Ankylosaurs', shield: 0.8 });
add('parasaurolophus', 'Parasaurolophus', 'Cretaceous', 'land', [SWAMP, FOREST, JUNGLE], 8, 'plant', 3.4, 1.4, 8, 0, { plural: 'Parasaurolophuses' });
add('spinosaurus', 'Spinosaurus', 'Cretaceous', 'land', [SWAMP, BEACH, JUNGLE], 1, 'fish', 4.6, 1.4, 6, 7, { plural: 'Spinosaurs' });
add('pteranodon', 'Pteranodon', 'Cretaceous', 'air', [BEACH, OCEAN, BADLANDS], 5, 'fish', 2.6, 8, 13, 0);
add('mosasaur', 'Mosasaur', 'Cretaceous', 'sea', SEA, 1, 'meat', 3, 2, 8, 8, { deep: 3 });
add('stegosaurus', 'Stegosaurus', 'Jurassic', 'land', [FOREST, AUTUMN, GRASS, GLOAM], 4, 'plant', 3.6, 1, 3.4, 3, { plural: 'Stegosaurs', shield: 0.3 });
add('brachiosaurus', 'Brachiosaurus', 'Jurassic', 'land', [JUNGLE, FOREST, SAVANNA, GLASS], 3, 'plant', 11, 1.5, 4, 4, { plural: 'Brachiosaurs', browse: true });
add('plesiosaur', 'Plesiosaur', 'Jurassic', 'sea', SEA, 3, 'fish', 2.4, 1.6, 5, 1, { deep: 1.5 });
add('ichthyosaur', 'Ichthyosaur', 'Triassic', 'sea', SEA, 5, 'fish', 1.4, 2.2, 8, 1);
// ---- before the dinosaurs
add('dimetrodon', 'Dimetrodon', 'Permian', 'land', [DESERT, BADLANDS, SWAMP, ASH], 3, 'meat', 1.7, 0.8, 4, 4);
add('arthropleura', 'Arthropleura', 'Carboniferous', 'land', [SWAMP, JUNGLE, GLOAM], 2, 'plant', 0.7, 0.6, 1.4, 1, { plural: 'Arthropleuras', shield: 0.3 });
add('meganeura', 'Meganeura', 'Carboniferous', 'air', [SWAMP, JUNGLE, GLOAM], 5, 'meat', 0.7, 3.5, 7, 0, { plural: 'Meganeuras', low: true });
add('dunkleosteus', 'Dunkleosteus', 'Devonian', 'sea', SEA, 1, 'meat', 2.2, 1.5, 5, 7, { plural: 'Dunkleosteus' });
add('trilobite', 'Trilobite', 'Cambrian', 'sea', SEA, 12, 'plant', 0.35, 0.2, 0.5, 0, { floor: true, shield: 0.3 });
add('anomalocaris', 'Anomalocaris', 'Cambrian', 'sea', SEA, 3, 'meat', 0.9, 1, 3, 1, { plural: 'Anomalocaris' });
// ---- kept by people, never wild
add('cow', 'Cow', 'Today', 'land', [], 4, 'plant', 1.6, 0.8, 5, 0, { tame: true }); add('sheep', 'Sheep', 'Today', 'land', [], 6, 'plant', 1, 0.7, 4, 0, { tame: true, plural: 'Sheep' }); add('chicken', 'Chicken', 'Today', 'land', [], 5, 'plant', 0.45, 0.5, 3, 0, { tame: true });
// ---- dragons: rare, one or two of a kind. land, wings: how fast on the ground and in the air.
const LEGEND = { drake: [[FOREST, BADLANDS, AUTUMN, TAIGA], 'meat', 7], wyvern: [[ALPINE, SNOW, TUNDRA], 'meat', 8], dragon: [[ASH, ALPINE, BADLANDS], 'meat', 14], lung: [[JUNGLE, BEACH, GLASS], 'both', 10], hydra: [[SWAMP, JUNGLE], 'meat', 13], basilisk: [[DESERT, SWAMP, SAVANNA], 'meat', 15], serpent: [[OCEAN], 'meat', 14] };
for (const [id, [home, diet, fang]] of Object.entries(LEGEND)) { const D = DRAGONS[id]; const g = dragonGenome(id); add(id, D.name, 'Legend', D.water ? 'sea' : 'land', home, 1, diet, D.big, D.water ? 3.4 : 1.8, D.water ? D.water * 0.6 : D.land, fang, { shield: 0.4, ...(D.water ? { deep: 4.5 } : {}), ...wyrmFacts(g) }); GENOMES[id] = g; }
// ---- the life of the water: in every box, without being counted (sealife.js, life/waters.js)
stock(S, GENOMES);
// The body of somebody who may wear one of several coats: a = { spec, coat }. Coats are made when they are first seen.
export function skinId(a) { const D = DRAGONS[a.spec]; if (!D || !(D.coats[a.coat] || (RULING.includes(a.coat) && a.spec !== 'hydra')) || a.coat === coatsOf(a.spec)[0]) return a.spec; const id = `${a.spec}~${a.coat}`; if (!GENOMES[id]) Object.defineProperty(GENOMES, id, { value: dragonGenome(a.spec, a.coat), enumerable: false, configurable: true }); return id; }
// What has a fleece, and what is left when it is off: thinner, and paler where the sun has not been. Made when first seen.
export const BARE = { sheep: { fat: 0.86, col: [236, 214, 196] } };
const bareId = (id) => { const k = `${id}~shorn`, q = BARE[id], g = GENOMES[id]; if (!GENOMES[k]) Object.defineProperty(GENOMES, k, { value: { ...g, spine: g.spine.map(([z, y, w, h]) => [z, y, w * q.fat, h * q.fat]), col: { ...g.col, back: q.col, side: q.col, belly: q.col.map((v) => v * 0.95), neck: q.col }, parts: g.parts.filter((p) => p.k !== 'wool') }, enumerable: false, configurable: true }); return k; };
// Which body somebody wears.
export const skinOf = (a) => (S[a.spec].dragon ? a.skin || (a.skin = skinId(a)) : a.shorn && BARE[a.spec] ? bareId(a.spec) : a.spec);
export const SPECIES = S;
export const ERA_ORDER = ['Cambrian', 'Devonian', 'Carboniferous', 'Permian', 'Triassic', 'Jurassic', 'Cretaceous', 'Ice Age', 'Today', 'Legend'];
// Which creatures a new box may hold.
export const BEASTS = { all: { name: 'Everything', eras: ERA_ORDER, natives: true }, today: { name: 'Today', eras: ['Today'] }, ice: { name: 'Ice Age', eras: ['Ice Age', 'Today'], skip: ['elephant', 'lion', 'zebra', 'giraffe', 'camel', 'crocodile'] }, dinosaurs: { name: 'Dinosaurs', eras: ['Triassic', 'Jurassic', 'Cretaceous'] }, ancient: { name: 'Before dinosaurs', eras: ['Cambrian', 'Devonian', 'Carboniferous', 'Permian'] }, native: { name: 'Only natives', eras: [], natives: true }, none: { name: 'None', eras: [] } };
export const wild = (beasts) => { const b = BEASTS[beasts] || BEASTS.all; return Object.values(S).filter((s) => !s.tame && !s.dragon && !s.teem && b.eras.includes(s.era) && !(b.skip || []).includes(s.id)); };
// Creatures bred for one world join the list while its box is open. q: { f: facts, g: genome }, see orders.js.
export const enroll = (list) => { for (const { f, g } of list) { S[f.id] = f; GENOMES[f.id] = g; } };
export const dismiss = () => { for (const k of Object.keys(S)) if (S[k].era === 'Native' || S[k].era === 'Made') { delete S[k]; delete GENOMES[k]; } };
