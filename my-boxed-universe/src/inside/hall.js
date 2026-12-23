// A plan set down in the world: a hollow in the rock far below its house. The world asks it how solid a point is, so
// feet, eyes, blades and falling things need not know that they are indoors.
import { KIT, spread, turned } from './kit.js';
import { HIGH, WALL, RISE, SLAB } from './plan.js';
const min = Math.min, max = Math.max, BIG = 9;
export class Hall {
  // at: [x, y, z] of the threshold of the street door in the world
  constructor(plan, at) {
    this.plan = plan; [this.x, this.y, this.z] = at; const P = plan; this.rooms = P.rooms; this.x0 = min(...P.rooms.map((q) => q.x0)) - 1.5; this.x1 = max(...P.rooms.map((q) => q.x1)) + 1.5; this.z0 = min(...P.rooms.map((q) => q.z0)) - 1.5; this.z1 = max(...P.rooms.map((q) => q.z1)) + 2; this.y0 = min(...P.floors) - 2; this.y1 = max(...P.rooms.map((q) => q.y + q.h)) + 2;
    this.air = P.rooms.map((q) => [q.x0, q.y, q.z0, q.x1, q.y + q.h, q.z1]); for (const d of P.doors) { const e = WALL / 2 + 0.12, w = d.w / 2; this.air.push(d.side === 'x' ? [d.x - e, d.y, d.z - w, d.x + e, d.y + HIGH, d.z + w] : [d.x - w, d.y, d.z - (d.street ? 0.3 : e), d.x + w, d.y + HIGH, d.street ? 0.35 : d.z + e]); }
    // Over the stairs the floor above is open.
    this.stairs = P.stairs; for (const s of P.stairs) this.air.push([s.x0, s.y0, min(s.z, s.z1), s.x1, s.top, max(s.z, s.z1)]); this.changed();
  }
  // Again whenever furniture was moved.
  changed() { this.v = (this.v || 0) + 1; this.things = this.plan.props.filter((p) => { const f = KIT[p.k]; return !f.flat && !f.hang && !f.ceil; }).map((p) => { const [a, b] = spread(p.k, p.turn); return [p.x - a, p.y - 0.05, p.z - b, p.x + a, p.y + (p.h || KIT[p.k].h), p.z + b]; }); }
  holds(x, y, z) { x -= this.x; y -= this.y; z -= this.z; return x > this.x0 && x < this.x1 && z > this.z0 && z < this.z1 && y > this.y0 && y < this.y1; }
  // Positive in walls, floors and furniture, negative in the air; undefined outside of the house.
  solid(x, y, z) {
    x -= this.x; y -= this.y; z -= this.z; if (x < this.x0 || x > this.x1 || z < this.z0 || z > this.z1 || y < this.y0 || y > this.y1) return undefined; let a = -BIG; for (const b of this.air) { const v = min(x - b[0], b[3] - x, y - b[1], b[4] - y, z - b[2], b[5] - z); if (v > a) a = v; } let d = -a; if (d >= 0) return d;
    for (const s of this.stairs) if (x > s.x0 - 0.4 && x < s.x1 + 0.4) { const u = (z - s.z) * s.dir; if (u > 0 && u < (s.y1 - s.y0) / RISE + 0.001) { const top = s.y0 + u * RISE, under = min(x - s.x0, s.x1 - x, top - y, y - s.y0 + 0.5); if (under > d) d = under; } } for (const b of this.things) { const v = min(x - b[0], b[3] - x, y - b[1], b[4] - y, z - b[2], b[5] - z); if (v > d) d = v; } return d;
  }
  // The room a point of the world lies in, or null.
  room(x, y, z) { x -= this.x; y -= this.y; z -= this.z; return this.rooms.find((q) => x > q.x0 - 0.2 && x < q.x1 + 0.2 && z > q.z0 - 0.2 && z < q.z1 + 0.2 && y > q.y - 0.6 && y < q.y + q.h) || null; }
  world(p, u = 0, v = 0, h = 0) { const [a, b] = turned(u, v, p.turn || 0); return [this.x + p.x + a, this.y + p.y + h, this.z + p.z + b]; }
  // Where somebody uses a thing: [x, y, z, yaw]; who sits or lies looks out from it, who works looks at it.
  spot(p) { const f = KIT[p.k], [x, y, z] = this.world(p, f.at[0], f.at[2], f.at[1]), t = p.turn * Math.PI / 2; return [x, y, z, ['sit', 'pew', 'sleep', 'sell'].includes(f.use) ? t : t + Math.PI]; }
  get lights() { return this.plan.props.filter((p) => KIT[p.k].light).map((p) => { const l = KIT[p.k].light, [x, y, z] = this.world(p, l[0], l[2], l[1]); return [x, y, z, l[3], p]; }); }
}
export { SLAB };
