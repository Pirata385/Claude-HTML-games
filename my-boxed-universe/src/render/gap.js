// A gap in the clouds: from (x, z) the way of a thunder that tore the sky in two. The clouds stand aside and drift back.
import { smooth } from '../core/noise.js';
const WIDE = 260, LONG = 1600, OPEN = 105;
export class Gap {
  constructor(x, z, dx, dz) { const l = Math.hypot(dx, dz) || 1; this.x = x; this.z = z; this.dx = dx / l; this.dz = dz / l; this.t = 0; this.life = 55; }
  get over() { return this.t > this.life; }
  // How far it stands open, 0 to 1: fast at first, closing slowly.
  get open() { const u = Math.min(1, this.t / 2.6); return (1 - (1 - u) ** 3) * (1 - smooth(this.life * 0.55, this.life, this.t)); }
  // Where a cloud that belongs to this place is just now.
  push(x, z) {
    const X = x - this.x, Z = z - this.z, along = X * this.dx + Z * this.dz, side = -X * this.dz + Z * this.dx, s = Math.abs(side); if (along < -160 || along > LONG || s > WIDE) return [x, z];
    const k = this.open * smooth(-160, 20, along) * (1 - smooth(LONG * 0.8, LONG, along)); if (k < 0.002) return [x, z]; const to = OPEN + s * (1 - OPEN / WIDE), e = (s + (to - s) * k - s) * (side < 0 ? -1 : 1); return [x - this.dz * e, z + this.dx * e];
  }
}
