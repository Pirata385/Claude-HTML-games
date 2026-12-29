import { CLOTHES } from './clothes.js';
// The colours of thread. One colour for each kind of garment: all shirts of somebody are alike (Mortal.dyes). Whoever shows a
// thing, in the bag, on a table or on the body, asks here what colour it has.
export const DYES = [['Undyed', [234, 224, 198]], ['Red', [184, 54, 48]], ['Blue', [62, 100, 176]], ['Green', [74, 134, 78]], ['Yellow', [228, 174, 62]], ['Violet', [126, 74, 158]], ['Teal', [52, 146, 146]], ['Black', [62, 58, 70]]].map(([n, c]) => ({ n, c }));
// What takes a colour, and the one it has as long as nobody has chosen.
export const TAKES = { blanket: [92, 126, 166], ...Object.fromEntries(Object.entries(CLOTHES).filter(([, q]) => q.c).map(([k, q]) => [k, q.c])) };
let mine = {}; export const useDyes = (o) => { mine = o || {}; };
// Which of the colours a thing has, or -1.
export const dyeOf = (id) => (TAKES[id] && DYES[mine[id]] ? mine[id] : -1);
export const colourOf = (id, d = dyeOf(id)) => (DYES[d] && TAKES[id] ? DYES[d].c : TAKES[id] || null);
export function cleanDyes(o) { const q = {}; if (o && typeof o === 'object') for (const k in TAKES) if (Number.isInteger(o[k]) && DYES[o[k]]) q[k] = o[k]; return q; }
