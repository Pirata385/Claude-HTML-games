// Things that lie on the ground to be picked up: what a broken tree leaves. Whoever walks over them takes them.
// { k: item, n: how many, x, y, z, yaw }
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), fin = Number.isFinite;
export const MOST = 48, SHAPE = { wood: 'LOG', stick: 'STICKS' };
export const logsOf = (tall, dead, skill = 0) => ({ wood: dead ? 2 : clamp(Math.round(2 + tall * 0.6 + skill * 0.1), 2, 14), stick: clamp(Math.round(2 + tall * 0.25), 2, 6) });
// Pieces along a trunk of this length that lies at x, z in the direction yaw.
export function scatter(x, z, yaw, long, logs, rnd = Math.random) {
  const o = [], c = Math.cos(yaw), s = Math.sin(yaw), put = (k, all, parts) => { let left = all; for (let i = 0; i < parts && left > 0; i++) { const n = i === parts - 1 ? left : Math.max(1, Math.round(all / parts)), t = ((i + 0.5) / parts - 0.5) * Math.min(long, 9), side = (rnd() - 0.5) * 1.6; left -= Math.min(n, left); o.push({ k, n: Math.min(n, left + n), x: x + s * t + c * side, z: z - c * t + s * side, y: 0, yaw: yaw + (rnd() - 0.5) * 1.2 }); } };
  put('wood', logs.wood, clamp(Math.round(logs.wood / 3), 1, 4)); put('stick', logs.stick, clamp(Math.round(logs.stick / 2), 1, 3)); return o;
}
// give(k, n) returns how many found room. Returns what was taken: [[k, n]]
export function gather(list, at, give, r = 1.35) { const got = []; for (let i = list.length - 1; i >= 0; i--) { const q = list[i]; if (Math.hypot(q.x - at.x, q.z - at.z) > r || Math.abs(q.y - at.y) > 1.9) continue; const n = give(q.k, q.n); if (n > 0) got.push([q.k, n]); if (n >= q.n) list.splice(i, 1); else q.n -= n; } return got; }
export const cleanDrops = (l) => (Array.isArray(l) ? l : []).filter((q) => q && SHAPE[q.k] && q.n >= 1 && fin(q.x) && fin(q.y) && fin(q.z)).slice(-MOST).map((q) => ({ k: q.k, n: Math.min(99, Math.floor(q.n)), x: q.x, y: q.y, z: q.z, yaw: fin(q.yaw) ? q.yaw : 0 }));
