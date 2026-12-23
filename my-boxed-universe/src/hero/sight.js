// What the eyes rest on when the camera looks over the shoulder. In a narrow place its line may end at a wall beside or
// behind the body: then the eyes themselves look, straight along the same direction.
export const CLOSE = 1.2, ASKEW = 0.6; // metres ahead of the eyes, and how far off the line for every metre ahead
// Does this point lie the way the eyes look?
export function straight(q, eye, d) { const v = [q.x - eye[0], q.y - eye[1], q.z - eye[2]], f = v[0] * d[0] + v[1] * d[1] + v[2] * d[2]; return f >= CLOSE && Math.hypot(v[0] - d[0] * f, v[1] - d[1] * f, v[2] - d[2] * f) <= f * ASKEW; }
// hit: what the camera's line met, or null. eye: where the head is, cam: the camera, d: its direction.
export function ahead(w, hit, eye, cam, d, far, vex = 1) {
  if (!hit || !eye || straight(hit, eye, d)) return hit;
  const g = w.pick(eye[0], eye[1] * vex, eye[2], d[0], d[1], d[2], far, vex, true); if (!g) return null; return { ...g, t: Math.max(0.5, (g.x - cam[0]) * d[0] + (g.y * vex - cam[1]) * d[1] + (g.z - cam[2]) * d[2]) };
}
// Where a line in the plan goes into a solid part of a building and out of it again, or null. o: as foot.js gives it.
export function through(o, x, z, dx, dz) {
  const X = x - o.x, Z = z - o.z; if (o.r !== undefined) { const a = dx * dx + dz * dz || 1e-9, b = (X * dx + Z * dz) / a, q = b * b - (X * X + Z * Z - o.r * o.r) / a; return q < 0 ? null : [-b - Math.sqrt(q), -b + Math.sqrt(q)]; }
  const u = X * o.c + Z * o.s, v = -X * o.s + Z * o.c, du = dx * o.c + dz * o.s, dv = -dx * o.s + dz * o.c; let t0 = -1e9, t1 = 1e9; for (const [p, d, h] of [[u, du, o.hx], [v, dv, o.hz]]) { if (Math.abs(d) < 1e-9) { if (Math.abs(p) > h) return null; continue; } const a = (-h - p) / d, b = (h - p) / d; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); } return t0 <= t1 ? [t0, t1] : null;
}
