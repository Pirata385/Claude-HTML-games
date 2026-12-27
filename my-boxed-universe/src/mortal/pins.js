// The marks a player sets on the map, and the place the compass is asked to point to.
const fin = Number.isFinite;
export const PINS = 20;
export const INKS = [[255, 214, 92], [255, 122, 96], [128, 214, 120], [120, 196, 255], [214, 150, 255], [246, 240, 226]];
export const cleanPins = (l) => (Array.isArray(l) ? l : []).filter((q) => q && fin(q.x) && fin(q.z)).slice(0, PINS).map((q) => ({ x: q.x, z: q.z, n: typeof q.n === 'string' ? q.n.slice(0, 40) : '', c: Number.isInteger(q.c) && q.c >= 0 && q.c < INKS.length ? q.c : 0 }));
export const cleanCourse = (q) => (q && fin(q.x) && fin(q.z) && typeof q.n === 'string' ? { x: q.x, z: q.z, n: q.n.slice(0, 60) } : null);
// The first name that no mark has yet.
export const freshName = (pins) => { for (let i = 1; ; i++) { const n = `Waypoint ${i}`; if (!pins.some((q) => q.n === n)) return n; } };
