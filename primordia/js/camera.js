// One zoom value z from 0 to 4 spans every scale; each band has its own physical metres per pixel.
//   0–1  astronomical: star system (0–0.5), then the globe grows (0.5–1)
//   1–2  planetary map, from the whole planet to a single cell
//   2–3  organisms: 2 m per pixel down to 5 nm per pixel (a bacterium is ~60 px near the bottom)
//   3–4  molecules: 40 down to 4 picometres per pixel
(function (root) {
  const PR = root.PR = root.PR || {};
  const { W, H } = PR.planet;
  const FADE = 0.06;

  class Camera {
    constructor() { this.z = 0.75; this.lon = 0; this.lat = 10; this.ox = 0; this.oy = 0; this.mx = 0; this.my = 0; this.spin = 0; }
    get band() { return this.z < 1 ? 0 : this.z < 2 ? 1 : this.z < 3 ? 2 : 3; }
    // weights of each band for cross-fading near boundaries
    blend() {
      const z = this.z, out = [];
      for (const b of [1, 2, 3]) if (Math.abs(z - b) < FADE) return { a: b - 1, b, t: (z - (b - FADE)) / (2 * FADE) };
      return { a: Math.min(3, Math.floor(z)), b: -1, t: 0 };
    }
    globeRadius(fb) {
      const z = Math.min(1 + FADE, Math.max(0.5, this.z));
      const t = (z - 0.5) / 0.5;
      return fb.h * 0.09 * Math.pow(0.62 / 0.09, t) * (this.z > 1 ? 1 + (this.z - 1) * 4 : 1);
    }
    ppc(fb) { // map pixels per cell
      const z = PR.clamp(this.z, 1 - FADE, 2 + FADE), p0 = fb.w / W * 1.0;
      return p0 * Math.pow(420 / p0, z - 1);
    }
    mpp() { const z = PR.clamp(this.z, 2 - FADE, 3 + FADE); return 2 * Math.pow(2.5e-9, z - 2); } // organisms: 2 m to 5 nm per pixel
    pmpp() { const z = PR.clamp(this.z, 3 - FADE, 4); return 40 * Math.pow(0.1, z - 3); } // molecules (pm per px)
    cell() {
      const x = Math.floor(((this.lon + 180) / 360) * W), y = PR.clamp(Math.floor(((90 - this.lat) / 180) * H), 0, H - 1);
      return y * W + (((x % W) + W) % W);
    }
    // physical size of one screen pixel (metres) for the scale bar
    metresPerPixel(world, fb) {
      const R = world.planet.radiusM;
      if (this.z < 0.5) return world.planet.au * 1.496e11 / (Math.min(fb.w, fb.h) * 0.38 * (1 + this.z * 2 * 8));
      if (this.z < 1) return R / this.globeRadius(fb);
      if (this.z < 2) return (2 * Math.PI * R / W) / this.ppc(fb);
      if (this.z < 3) return this.mpp();
      return this.pmpp() * 1e-12;
    }
    setFromCell(i) {
      this.lon = ((i % W) + 0.5) * 360 / W - 180;
      this.lat = 90 - (Math.floor(i / W) + 0.5) * 180 / H;
    }
  }

  function formatLength(m) {
    const u = [[1.496e11, 'AU'], [1e3, 'km'], [1, 'm'], [1e-2, 'cm'], [1e-3, 'mm'], [1e-6, 'µm'], [1e-9, 'nm'], [1e-12, 'pm']];
    for (const [s, n] of u) if (m >= s * 0.999) { const v = m / s; return (v >= 100 ? Math.round(v) : v >= 10 ? v.toFixed(0) : v.toFixed(1)) + ' ' + n; }
    return m.toExponential(1) + ' m';
  }

  PR.Camera = Camera; PR.formatLength = formatLength;
})(typeof window !== 'undefined' ? window : globalThis);
