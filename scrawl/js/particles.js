// Scrawl — free-flying pixels: debris, blood, sparks and magic motes.
// Stored as parallel typed arrays. A particle with a material settles into the world
// as that material when it lands; one without just disappears.
(function () {
  'use strict';
  const G = window.G;
  G.GRAVITY = 620;
  const P = (G.PF = { COLLIDE: 1, GLOW: 2, BLEND: 4, DRAG: 8, NOCAM: 16 });

  class Particles {
    constructor(cap) {
      this.cap = cap || 9000;
      this.n = 0;
      const c = this.cap;
      this.x = new Float32Array(c); this.y = new Float32Array(c);
      this.vx = new Float32Array(c); this.vy = new Float32Array(c);
      this.col = new Uint32Array(c); this.mat = new Uint8Array(c);
      this.life = new Float32Array(c); this.grav = new Float32Array(c);
      this.flags = new Uint8Array(c);
      this.lightR = 0;
    }
    spawn(x, y, vx, vy, col, mat, life, grav, flags) {
      let i = this.n;
      if (i >= this.cap) i = (Math.random() * this.cap) | 0;
      else this.n++;
      this.x[i] = x; this.y[i] = y; this.vx[i] = vx; this.vy[i] = vy;
      this.col[i] = col; this.mat[i] = mat || 0; this.life[i] = life === undefined ? 3 : life;
      this.grav[i] = grav === undefined ? 1 : grav;
      this.flags[i] = flags === undefined ? P.COLLIDE : flags;
      return i;
    }
    kill(i) {
      const j = --this.n;
      if (i === j) return;
      this.x[i] = this.x[j]; this.y[i] = this.y[j]; this.vx[i] = this.vx[j]; this.vy[i] = this.vy[j];
      this.col[i] = this.col[j]; this.mat[i] = this.mat[j]; this.life[i] = this.life[j];
      this.grav[i] = this.grav[j]; this.flags[i] = this.flags[j];
    }
    clear() { this.n = 0; }
    update(dt, world, timeScaleAt) {
      const g = G.GRAVITY;
      for (let i = 0; i < this.n; i++) {
        let ldt = dt;
        if (timeScaleAt) ldt *= timeScaleAt(this.x[i], this.y[i]);
        this.life[i] -= ldt;
        if (this.life[i] <= 0) { this.kill(i); i--; continue; }
        const f = this.flags[i];
        this.vy[i] += g * this.grav[i] * ldt;
        if (f & P.DRAG) { const k = Math.max(0, 1 - 3 * ldt); this.vx[i] *= k; this.vy[i] *= k; }
        const dx = this.vx[i] * ldt, dy = this.vy[i] * ldt;
        if (!(f & P.COLLIDE)) { this.x[i] += dx; this.y[i] += dy; continue; }
        const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
        const sx = dx / steps, sy = dy / steps;
        let px = this.x[i], py = this.y[i], dead = false;
        for (let s = 0; s < steps; s++) {
          const nx = px + sx, ny = py + sy;
          const m = world.get(Math.floor(nx), Math.floor(ny));
          if (m !== 0 && (G.STAND[m] || G.isLiquid(m))) {
            const pm = this.mat[i];
            if (pm) {
              const lx = Math.floor(px), ly = Math.floor(py);
              const here = world.get(lx, ly);
              if (here === 0 || G.isGas(here)) world.set(lx, ly, pm);
            }
            dead = true;
            break;
          }
          px = nx; py = ny;
        }
        if (dead) { this.kill(i); i--; continue; }
        this.x[i] = px; this.y[i] = py;
      }
    }
    // Writes particles into the frame buffer; glowing ones also light the light map.
    draw(buf, vw, vh, camX, camY, light) {
      for (let i = 0; i < this.n; i++) {
        const sx = Math.floor(this.x[i] - camX), sy = Math.floor(this.y[i] - camY);
        if (sx < 0 || sy < 0 || sx >= vw || sy >= vh) continue;
        const k = sy * vw + sx;
        const c = this.col[i];
        const f = this.flags[i];
        buf[k] = f & P.BLEND ? G.mix32(buf[k], c, 0.55) : c;
        if (f & P.GLOW && light) light.addPoint(sx, sy, c, 0.5);
      }
    }
  }
  G.Particles = Particles;
})();
