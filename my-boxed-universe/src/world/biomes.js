import { P } from '../plants/types.js';
const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
// tex = weights of the grass, rock and sand detail textures. trees = [type, share]. small = undergrowth.
const def = (name, tones, side, tex, density, trees, small, grass, tuft, extra = {}) => ({ name, tones: tones.map(rgb), side: rgb(side), tex, density, trees, small, grass, tuft: rgb(tuft), ...extra });
export const BIOMES = [
  def('Ocean', ['#c9a86a', '#b89a62', '#8f9a78'], '#7f6a4c', [0, 0, 1], 0, [], [[P.ROCK, 1]], 0, '#4f8a5a'),
  def('Beach', ['#ecd08c', '#e3c27a', '#f3dca0'], '#b98f56', [0, 0, 1], 0.08, [[P.PALM, 1]], [[P.ROCK, 0.6], [P.BUSH, 0.4]], 0.03, '#a8b257'),
  def('Grassland', ['#84a83f', '#719a3b', '#9ab84c'], '#8a6236', [1, 0, 0], 0.1, [[P.OAK, 0.6], [P.BIRCH, 0.4]], [[P.BUSH, 0.45], [P.ROCK, 0.2], [P.FLOWER, 0.24], [P.FLAX, 0.11]], 0.75, '#8fb648'),
  def('Forest', ['#5e9a3a', '#4d8a37', '#73ab41'], '#7a5634', [1, 0, 0], 0.72, [[P.OAK, 0.55], [P.PINE, 0.25], [P.BIRCH, 0.2]], [[P.BUSH, 0.36], [P.FERN, 0.3], [P.CREEPER, 0.16], [P.FLOWER, 0.06], [P.LOG, 0.05], [P.ROCK, 0.07]], 0.6, '#6fae40'),
  def('Autumn grove', ['#b08c36', '#9d7a30', '#c29a3e'], '#7a4f2c', [1, 0, 0], 0.66, [[P.MAPLE, 0.75], [P.BIRCH, 0.25]], [[P.BUSH, 0.5], [P.FERN, 0.28], [P.CREEPER, 0.08], [P.LOG, 0.05], [P.ROCK, 0.09]], 0.5, '#d0a040'),
  def('Jungle', ['#2f8a3f', '#25773a', '#46a046'], '#6a4a2c', [1, 0, 0], 0.92, [[P.KAPOK, 0.5], [P.PALM, 0.3], [P.OAK, 0.2]], [[P.FERN, 0.45], [P.BUSH, 0.22], [P.CREEPER, 0.28], [P.LOG, 0.05]], 0.85, '#3fae4c'),
  def('Savanna', ['#c9ac4e', '#b99a43', '#d9bd5e'], '#9a6a3a', [0.8, 0, 0.2], 0.14, [[P.ACACIA, 0.92], [P.DEAD, 0.08]], [[P.BUSH, 0.56], [P.ROCK, 0.34], [P.FLOWER, 0.04], [P.FLAX, 0.06]], 0.7, '#dcc062'),
  def('Desert', ['#e6b765', '#dca957', '#efc87a'], '#c07c42', [0, 0, 1], 0.07, [[P.CACTUS, 0.85], [P.DEAD, 0.15]], [[P.ROCK, 0.8], [P.BUSH, 0.2]], 0.02, '#b9a452'),
  def('Badlands', ['#c96f3c', '#b75d33', '#dc8a4c'], '#a24a2c', [0, 0.5, 0.5], 0.05, [[P.DEAD, 0.6], [P.CACTUS, 0.4]], [[P.ROCK, 1]], 0.05, '#c2954a'),
  def('Swamp', ['#5a7038', '#4a6034', '#6d8240'], '#4c3c28', [1, 0, 0], 0.5, [[P.WILLOW, 0.8], [P.DEAD, 0.2]], [[P.REED, 0.58], [P.FERN, 0.22], [P.CREEPER, 0.12], [P.LOG, 0.08]], 0.8, '#7c9444'),
  def('Taiga', ['#4c7f55', '#3f6f4c', '#5f9162'], '#6b523a', [1, 0, 0], 0.78, [[P.PINE, 0.7], [P.SPRUCE, 0.3]], [[P.BUSH, 0.36], [P.FERN, 0.3], [P.LOG, 0.07], [P.ROCK, 0.27]], 0.35, '#5c9560'),
  def('Tundra', ['#a3a877', '#92996d', '#b9bc8c'], '#7d6d58', [0.7, 0.3, 0], 0.06, [[P.SPRUCE, 0.6], [P.DEAD, 0.4]], [[P.ROCK, 0.7], [P.BUSH, 0.3]], 0.3, '#b4b577'),
  def('Snowfield', ['#edf0ee', '#dfe7ea', '#f8f7f0'], '#8f97a3', [0, 0, 0], 0.12, [[P.SPRUCE, 0.9], [P.CRYSTAL, 0.1]], [[P.ROCK, 1]], 0, '#dfe6e6'),
  def('Alpine', ['#80675a', '#715a50', '#927868'], '#5f4b45', [0, 1, 0], 0.05, [[P.SPRUCE, 0.7], [P.PINE, 0.3]], [[P.ROCK, 1]], 0.06, '#8f9a5a'),
  def('Ashland', ['#4a4348', '#3d373d', '#5a5054'], '#332c31', [0, 0.7, 0.3], 0.1, [[P.DEAD, 1]], [[P.ROCK, 1]], 0.02, '#6d5b56'),
  def('Gloam', ['#3aa79a', '#2f9490', '#55bda6'], '#4a3a63', [1, 0, 0], 0.5, [[P.SPIRE, 0.75], [P.SHROOM, 0.25]], [[P.CRYSTAL, 0.2], [P.FERN, 0.5], [P.CREEPER, 0.2], [P.FLOWER, 0.1]], 0.85, '#4fd0b8', { strange: true }),
  def('Glasswood', ['#c78fb4', '#b87ca8', '#d8a6c4'], '#6d4a78', [0.4, 0, 0.6], 0.4, [[P.CRYSTAL, 0.5], [P.SHROOM, 0.5]], [[P.CRYSTAL, 0.45], [P.BUSH, 0.25], [P.FLOWER, 0.3]], 0.4, '#e6a6cf', { strange: true }),
  def('Lava', ['#5a2418', '#4a1e18', '#6a2c1a'], '#3a2220', [0, 0.7, 0.3], 0, [], [[P.ROCK, 1]], 0, '#5a3a30', { glow: 1 }),
  def('Dust', ['#9a9490', '#87817e', '#aba5a0'], '#6e6866', [0, 0.45, 0.55], 0, [], [[P.ROCK, 1]], 0, '#8f8a86', { space: true }),
];
export const B = { OCEAN: 0, BEACH: 1, GRASS: 2, FOREST: 3, AUTUMN: 4, JUNGLE: 5, SAVANNA: 6, DESERT: 7, BADLANDS: 8, SWAMP: 9, TAIGA: 10, TUNDRA: 11, SNOW: 12, ALPINE: 13, ASH: 14, GLOAM: 15, GLASS: 16, LAVA: 17, DUST: 18 };
// Biome that suits a climate; used for land the player pulls out of the sea. t and w run from -1 to 1.
export const climateBiome = (t, w) => (t < -0.5 ? B.SNOW : t < -0.22 ? (w > -0.12 ? B.TAIGA : B.TUNDRA) : t < 0.36 ? (w > 0.02 ? B.FOREST : B.GRASS) : w < -0.2 ? B.DESERT : w < 0.18 ? B.SAVANNA : B.JUNGLE);
