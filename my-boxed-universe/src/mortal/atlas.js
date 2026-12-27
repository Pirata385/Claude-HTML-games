export const PINS = 20;
const fin = Number.isFinite;
export const cleanPins = (l) => (Array.isArray(l) ? l : []).filter((q) => q && fin(q.x) && fin(q.z)).slice(0, PINS).map((q) => ({ x: q.x, z: q.z, n: typeof q.n === 'string' ? q.n.slice(0, 40) : '', c: Number.isInteger(q.c) && q.c >= 0 && q.c < 6 ? q.c : 0 }));
