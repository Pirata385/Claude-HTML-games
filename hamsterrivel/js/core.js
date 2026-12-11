// Hamsterrível — core: namespace, constants, seeded RNG and small math helpers.
// Logic files touch no DOM at load so they can be unit-tested in Node via vm.
(function (root) {
  'use strict';
  const HR = root.HR = root.HR || {};

  HR.VERSION = 1;
  HR.C = {
    TILE: 16,
    HZ: 60,
    DT: 1 / 60,
    G: 900,            // gravity, art px / s²
    RUN: 110,          // top run speed
    JUMP: 345,         // jump take-off speed (full jump ≈ 66 px)
    JUMP_CUT: 0.62,    // letting go early keeps this much of the rising speed…
    JUMP_MIN_HOLD: 0.09, // …but never before this: a quick tap still clears a hamster-sized obstacle
    ACC_GROUND: 1400,
    ACC_AIR: 800,
    FRICTION: 1500,
    MAX_FALL: 620,
    COYOTE: 0.09,
    JUMP_BUFFER: 0.12,
    VIEW_H: 330,       // target view height in art px (sharpness setting changes it)
    MAX_PLAYERS: 8,
  };

  // mulberry32: small, fast, good enough for gameplay; returns floats in [0, 1).
  HR.rng = function (seed) {
    let a = (seed >>> 0) || 0x9e3779b9;
    const f = function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.int = (n) => Math.floor(f() * n);
    f.range = (a0, b0) => a0 + f() * (b0 - a0);
    f.pick = (arr) => arr[Math.floor(f() * arr.length)];
    f.chance = (p) => f() < p;
    return f;
  };

  // FNV-1a string hash -> uint32
  HR.hash = function (str) {
    let h = 0x811c9dc5;
    str = String(str);
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  };

  HR.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  HR.lerp = (a, b, t) => a + (b - a) * t;
  HR.sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
  HR.dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
  HR.approach = (v, target, step) => (v < target ? Math.min(v + step, target) : Math.max(v - step, target));
  HR.rectsOverlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  HR.circleRect = (cx, cy, r, x, y, w, h) => {
    const nx = HR.clamp(cx, x, x + w), ny = HR.clamp(cy, y, y + h);
    return HR.dist2(cx, cy, nx, ny) < r * r;
  };

  let nextId = 1;
  HR.uid = () => nextId++;
  HR.resetUid = (v) => { nextId = v || 1; };

  // Room codes avoid ambiguous characters (0/O, 1/I/L).
  const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  HR.makeCode = function (rnd) {
    rnd = rnd || Math.random;
    let s = '';
    for (let i = 0; i < 6; i++) s += CODE_CHARS[Math.floor(rnd() * CODE_CHARS.length)];
    return s;
  };
  HR.cleanCode = (s) => String(s || '').toUpperCase().replace(/[^ABCDEFGHJKMNPQRSTUVWXYZ23456789]/g, '').slice(0, 6);

  HR.deepCopy = (o) => JSON.parse(JSON.stringify(o));

  // Tiny pub/sub used by UI and audio to react to sim events.
  const subs = {};
  HR.on = (name, fn) => { (subs[name] = subs[name] || []).push(fn); };
  HR.emit = (name, data) => { const l = subs[name]; if (l) for (const fn of l) fn(data); };
})(typeof window !== 'undefined' ? window : globalThis);
