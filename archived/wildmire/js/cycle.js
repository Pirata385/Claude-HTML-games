// Wildmire — the day/night cycle and weather.
// One cycle is 24 minutes: 12 minutes of daylight (dawn → day → dusk) and 12 minutes of night.
// Phase 0..0.5 is the light half, 0.5..1 the dark half.
(function (WM) {
  'use strict';
  const U = WM.U;
  const DAY = 720, NIGHT = 720;
  const LEN = DAY + NIGHT;      // seconds per full cycle
  const HALF = DAY / LEN;       // where night begins (0.5)
  WM.CYCLE_LEN = LEN;
  // Metabolism (hunger, growth, breeding, lifespan) runs on its own clock so the ecosystem keeps a lively pace
  // while days are long: one "bio day" of 12 minutes.
  WM.BIO_DAY = 720;

  // phase landmarks
  const DAWN_END = 0.04, DUSK_START = 0.44, PREDAWN = 0.96;

  function Cycle(seed) {
    this.seed = seed >>> 0;
    this.t = LEN * 0.06; // start in the early morning
    this._day = -1; this._storm = null;
  }
  const P = Cycle.prototype;
  P.step = function (dt) { this.t += dt; };
  P.phase = function () { return (this.t % LEN) / LEN; };
  P.day = function () { return Math.floor(this.t / LEN); };
  // 0 = darkest night, 1 = full day
  P.light = function () {
    const p = this.phase();
    if (p < DAWN_END) return U.lerp(0.3, 1, U.sstep(p / DAWN_END));
    if (p < DUSK_START) return 1;
    if (p < HALF) return U.lerp(1, 0.12, U.sstep((p - DUSK_START) / (HALF - DUSK_START)));
    if (p < PREDAWN) return 0.12;
    return U.lerp(0.12, 0.3, (p - PREDAWN) / (1 - PREDAWN));
  };
  // how "dusky" the sky is (warm colours at dawn and dusk)
  P.dusk = function () {
    const p = this.phase();
    const a = Math.max(0, 1 - Math.abs(p - 0.48) / 0.04), b = Math.max(0, 1 - Math.abs(p - 0.015) / 0.03), c = Math.max(0, 1 - Math.abs(p - 0.99) / 0.03);
    return Math.min(1, Math.max(a, b, c));
  };
  P.name = function () {
    const p = this.phase();
    return p < DAWN_END ? 'dawn' : p < DUSK_START ? 'day' : p < HALF ? 'dusk' : 'night';
  };
  P.isNight = function () { return this.phase() >= HALF; };
  P.storm = function () {
    const d = this.day();
    if (d !== this._day) {
      this._day = d;
      const rng = WM.RNG(this.seed + d * 7919);
      // storms last 40–100 s; a day can have none
      this._storm = rng.chance(d === 0 ? 0.0 : 0.6) ? { start: rng.range(0.08, 0.88), len: rng.range(0.03, 0.07), power: rng.range(0.6, 1) } : null;
      this._drizzle = rng.range(0, 0.25);
    }
    return this._storm;
  };
  // 0..1 rain / weather intensity right now
  P.rain = function () {
    const s = this.storm(), p = this.phase();
    let r = this._drizzle * (0.5 + 0.5 * Math.sin(this.t * 0.004));
    if (s) {
      const e = s.start + s.len, f = 0.012;
      if (p > s.start - f && p < e + f) {
        const k = p < s.start ? (p - (s.start - f)) / f : p > e ? 1 - (p - e) / f : 1;
        r = Math.max(r, U.sstep(U.clamp(k, 0, 1)) * s.power);
      }
    }
    return r;
  };
  P.stormy = function () { return this.rain() > 0.45; };
  // Rest windows for each activity pattern, as phase intervals.
  const REST = {
    day: [[HALF + 0.01, 0.985]],                 // diurnal: sleeps through the night
    night: [[DAWN_END, HALF - 0.025]],           // nocturnal: sleeps through the day
    dusk: [[0.13, 0.36], [0.62, 0.86]],          // crepuscular: rests at midday and midnight
  };
  P.isRest = function (activity) {
    const p = this.phase();
    for (const [a, b] of REST[activity] || REST.dusk) if (p > a && p < b) return true;
    return false;
  };
  // Seconds until this activity pattern wakes up (0 if it is awake now).
  P.untilWake = function (activity) {
    const p = this.phase();
    for (const [a, b] of REST[activity] || REST.dusk) if (p > a && p < b) return (b - p) * LEN;
    return 0;
  };

  WM.Cycle = Cycle;
})(globalThis.WM = globalThis.WM || {});
