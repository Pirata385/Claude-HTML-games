// Wildmire — the day/night cycle and weather. One cycle = dawn, day, dusk, night.
(function (WM) {
  'use strict';
  const U = WM.U;
  const LEN = 480; // seconds per full cycle
  WM.CYCLE_LEN = LEN;

  function Cycle(seed) {
    this.seed = seed >>> 0;
    this.t = LEN * 0.12; // start in the morning
    this._day = -1; this._storm = null;
  }
  const P = Cycle.prototype;
  P.step = function (dt) { this.t += dt; };
  P.phase = function () { return (this.t % LEN) / LEN; };
  P.day = function () { return Math.floor(this.t / LEN); };
  // 0 = darkest night, 1 = full day
  P.light = function () {
    const p = this.phase();
    if (p < 0.08) return U.lerp(0.25, 1, U.sstep(p / 0.08));
    if (p < 0.5) return 1;
    if (p < 0.62) return U.lerp(1, 0.12, U.sstep((p - 0.5) / 0.12));
    if (p < 0.92) return 0.12;
    return U.lerp(0.12, 0.25, (p - 0.92) / 0.08);
  };
  // how "dusky" the sky is (warm colours at dawn and dusk)
  P.dusk = function () {
    const p = this.phase();
    const a = Math.max(0, 1 - Math.abs(p - 0.56) / 0.07), b = Math.max(0, 1 - Math.abs(p - 0.02) / 0.06), c = Math.max(0, 1 - Math.abs(p - 0.98) / 0.04);
    return Math.min(1, Math.max(a, b, c));
  };
  P.name = function () {
    const p = this.phase();
    return p < 0.08 || p >= 0.92 ? 'dawn' : p < 0.5 ? 'day' : p < 0.62 ? 'dusk' : 'night';
  };
  P.storm = function () {
    const d = this.day();
    if (d !== this._day) {
      this._day = d;
      const rng = WM.RNG(this.seed + d * 7919);
      this._storm = rng.chance(d === 0 ? 0.0 : 0.6) ? { start: rng.range(0.15, 0.8), len: rng.range(0.07, 0.16), power: rng.range(0.6, 1) } : null;
      this._drizzle = rng.range(0, 0.25);
    }
    return this._storm;
  };
  // 0..1 rain / weather intensity right now
  P.rain = function () {
    const s = this.storm(), p = this.phase();
    let r = this._drizzle * (0.5 + 0.5 * Math.sin(this.t * 0.01));
    if (s) {
      const e = s.start + s.len;
      if (p > s.start - 0.03 && p < e + 0.03) {
        const k = p < s.start ? (p - (s.start - 0.03)) / 0.03 : p > e ? 1 - (p - e) / 0.03 : 1;
        r = Math.max(r, U.sstep(U.clamp(k, 0, 1)) * s.power);
      }
    }
    return r;
  };
  P.stormy = function () { return this.rain() > 0.45; };
  // Is it the time this activity pattern sleeps?
  P.isRest = function (activity) {
    const p = this.phase();
    if (activity === 'day') return p > 0.64 && p < 0.95;
    if (activity === 'night') return p > 0.1 && p < 0.48;
    return (p > 0.2 && p < 0.42) || (p > 0.7 && p < 0.86); // dusk-active rests at noon and midnight
  };
  // Seconds until this activity pattern wakes up.
  P.untilWake = function (activity) {
    const p = this.phase();
    const wake = activity === 'day' ? 0.95 : activity === 'night' ? 0.48 : (p > 0.2 && p < 0.42 ? 0.42 : 0.86);
    let d = wake - p;
    if (d < 0) d += 1;
    return d * LEN;
  };

  WM.Cycle = Cycle;
})(globalThis.WM = globalThis.WM || {});
