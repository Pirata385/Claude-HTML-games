// Building kinds shared by the renderer and the rules that choose them.
const names = 'TENT HUT LONG TIMBER BRICK DUNE MUD ADOBE DOME VILLA LEAN STILT STILT2 CURVE TIERED FIRE WELL STORE MARKET FORGE MILL STONES TEMPLE CHURCH FORT CASTLE HALL IDOL DOCK PALISADE RAMPART TOWER SITE RUIN BRIDGE WHEAT GREENS HAY BANNER CAMP CART BOAT SHIP PEN SCAFFOLD PALEGATE ARCH'.split(' ');
export const K = Object.fromEntries(names.map((n, i) => [n, i])), KIND_COUNT = names.length, KIND_NAMES = names;
const HOMES = { timber: [K.TENT, K.HUT, K.LONG, K.TIMBER, K.BRICK], adobe: [K.DUNE, K.MUD, K.ADOBE, K.DOME, K.VILLA], reed: [K.LEAN, K.STILT, K.STILT2, K.CURVE, K.TIERED] };
const THATCH = [206, 170, 98], SHINGLE = [128, 92, 70], TILE = [186, 88, 60], SLATE = [96, 108, 126], HIDE = [176, 138, 104], JADE = [70, 128, 112], BLUE = [66, 118, 158];
const ROOFS = { timber: [[HIDE, [196, 164, 128]], [THATCH, [190, 150, 84]], [THATCH, SHINGLE], [SHINGLE, TILE, [150, 74, 56]], [TILE, SLATE]], adobe: [[[122, 88, 74], [206, 182, 146]], [[206, 162, 110]], [[206, 162, 110]], [BLUE, [208, 178, 120], [86, 142, 146]], [TILE, [204, 112, 70]]], reed: [[THATCH], [THATCH, [170, 150, 80]], [[178, 140, 76], THATCH], [[150, 92, 60], [120, 100, 66]], [JADE, [64, 84, 112], [150, 62, 50]]] };
// How tall a kind is, for the way it rises while being built.
export const HIGH = { [K.CASTLE]: 18, [K.CHURCH]: 18, [K.MILL]: 12, [K.FORT]: 11, [K.HALL]: 10, [K.TOWER]: 11 };
// Kind and roof colour of a building from its purpose, era and the style of the people.
export function look(b, style, roll) {
  const l = Math.min(4, b.l || 0), roof = (n) => { const r = ROOFS[style][n]; return r[Math.floor(roll * 7.99) % r.length]; }; if (b.t === 'home') return [HOMES[style][l], roof(l)];
  const k = { fire: K.FIRE, well: K.WELL, store: K.STORE, market: K.MARKET, forge: K.FORGE, mill: K.MILL, hall: K.HALL, idol: K.IDOL, dock: K.DOCK, shrine: l < 2 ? K.STONES : l < 3 ? K.TEMPLE : K.CHURCH, keep: l < 3 ? K.FORT : K.CASTLE }[b.t]; return [k === undefined ? K.SITE : k, style === 'timber' && l > 2 ? (roll < 0.5 ? SLATE : TILE) : roof(Math.max(1, l))];
}
