// Uneven ground for bodies to stand on, and a ruler: how deep a body sinks into it and how far its feet hang above it.
// All heights are in metres of the body, seen from the spot where it stands (0, 0).
export const GROUNDS = {
  flat: () => 0, uphill: (x, z) => z * 0.45, downhill: (x, z) => z * -0.45, steep: (x, z) => z * 0.7, sideways: (x) => x * 0.4, askew: (x, z) => z * 0.35 - x * 0.3,
};
// Hills and hollows whose size follows the body: long: metres from its tail to its snout.
export const waves = (long) => ({ crest: (x, z) => 0.18 * long * (Math.exp(-((z / (0.28 * long)) ** 2)) - 1), hollow: (x, z) => 0.18 * long * (1 - Math.exp(-((z / (0.28 * long)) ** 2))), ripples: (x, z) => 0.035 * long * (Math.sin(z / long * 14) + Math.sin(x / long * 11 + 1) - Math.sin(1)), brow: (x, z) => (z > 0 ? 0 : z * 0.5), foot: (x, z) => (z > 0 ? z * 0.5 : 0) });
export const land = (f) => ({ at: f });
const apply = (M, b, p, e) => { const o = b * 12 + e * 4; return M[o] * p[0] + M[o + 1] * p[1] + M[o + 2] * p[2] + M[o + 3]; };
// { deep, gap }: the deepest corner of trunk, neck, head and tail below the ground, beyond what it does on a floor; the worst foot.
// M: bone matrices on this ground, F: the same pose on a floor.
export function ruler(body, M, F, f) {
  const { skin, rig } = body, soft = new Set([...rig.wings.flatMap((w) => [w.a, w.e, w.f2, w.f3]), ...rig.legs.flatMap((l) => [l.u, l.l, l.f]), ...rig.fins.map((q) => q.b), ...rig.trunk]); let deep = 0, where = -1, gap = 0, sunk = 0;
  for (let i = 0; i < skin.count; i++) { const a = skin.b[i * 4], b = skin.b[i * 4 + 1], w = skin.b[i * 4 + 2] / 255; if (soft.has(a) || soft.has(b)) continue; const p = [skin.p[i * 3], skin.p[i * 3 + 1], skin.p[i * 3 + 2]], v = (Q) => [0, 1, 2].map((e) => apply(Q, a, p, e) * w + apply(Q, b, p, e) * (1 - w)), q = v(M), flat = Math.min(0, v(F)[1]), d = f(q[0], q[2]) + flat - q[1]; if (d > deep) { deep = d; where = a; } }
  for (const L of rig.legs) { if (L.arm || L.free) continue; const t = [L.x, L.P[3][1], L.P[3][0]], q = [0, 1, 2].map((e) => apply(M, L.f, t, e)), up = apply(F, L.f, t, 1), d = q[1] - f(q[0], q[2]) - up; gap = Math.max(gap, d); sunk = Math.max(sunk, -d); } return { deep, where, gap, sunk };
}
