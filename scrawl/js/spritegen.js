// Scrawl — procedural pixel-art painter and body templates.
// Parts are painted from signed distance functions: lit from the top-left, quantised to a
// four-tone ramp with ordered dithering, outlined in the darkest tone, with optional noise,
// stripes, spots, cracks and holes. Templates assemble painted parts into full designs
// (bipeds, quadrupeds, hexapods, flyers, blobs, serpents...) for presets, "Randomize",
// enemies and bosses.
(function () {
  'use strict';
  const G = window.G;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16 - 0.5);

  // ---------- colour ramps ----------
  function hsl2px(h, s, l) {
    h = ((h % 360) + 360) % 360; s = G.clamp(s, 0, 1); l = G.clamp(l, 0, 1);
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (h < 60) [r, g, b] = [c, x, 0]; else if (h < 120) [r, g, b] = [x, c, 0]; else if (h < 180) [r, g, b] = [0, c, x];
    else if (h < 240) [r, g, b] = [0, x, c]; else if (h < 300) [r, g, b] = [x, 0, c]; else [r, g, b] = [c, 0, x];
    return (0xff000000 | (Math.round((r + m) * 255) << 16) | (Math.round((g + m) * 255) << 8) | Math.round((b + m) * 255)) >>> 0;
  }
  G.hsl2px = hsl2px;
  // [outline, dark, mid, light, highlight], shadows lean cool and lights lean warm.
  function ramp(h, s, l) {
    return [hsl2px(h + 25, s * 0.7, l * 0.28), hsl2px(h + 12, s * 0.95, l * 0.62), hsl2px(h, s, l), hsl2px(h - 10, s * 0.9, l + (1 - l) * 0.32), hsl2px(h - 20, s * 0.7, l + (1 - l) * 0.62)];
  }
  G.ramp = ramp;

  // ---------- signed distance helpers ----------
  const sd = (G.SD = {
    ellipse: (cx, cy, rx, ry) => (x, y) => (Math.hypot((x - cx) / rx, (y - cy) / ry) - 1) * Math.min(rx, ry),
    circle: (cx, cy, r) => (x, y) => Math.hypot(x - cx, y - cy) - r,
    capsule: (ax, ay, bx, by, ra, rb) => (x, y) => {
      const vx = bx - ax, vy = by - ay;
      const t = G.clamp(((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1), 0, 1);
      return Math.hypot(x - ax - vx * t, y - ay - vy * t) - G.lerp(ra, rb === undefined ? ra : rb, t);
    },
    box: (cx, cy, hw, hh, r) => (x, y) => {
      const dx = Math.abs(x - cx) - hw + (r || 0), dy = Math.abs(y - cy) - hh + (r || 0);
      return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - (r || 0);
    },
    union: (...fs) => (x, y) => { let m = 1e9; for (const f of fs) { const v = f(x, y); if (v < m) m = v; } return m; },
    smooth: (k, ...fs) => (x, y) => {
      let a = fs[0](x, y);
      for (let i = 1; i < fs.length; i++) { const b = fs[i](x, y); const h = G.clamp(0.5 + (0.5 * (b - a)) / k, 0, 1); a = G.lerp(b, a, h) - k * h * (1 - h); }
      return a;
    },
    sub: (a, b) => (x, y) => Math.max(a(x, y), -b(x, y)),
    rot: (f, cx, cy, ang) => (x, y) => {
      const c = Math.cos(-ang), s = Math.sin(-ang), dx = x - cx, dy = y - cy;
      return f(cx + c * dx - s * dy, cy + s * dx + c * dy);
    },
    wobble: (f, noise, amp, sc) => (x, y) => f(x, y) + noise.n2(x * sc, y * sc) * amp,
  });

  // ---------- painter ----------
  // o: { noise, noiseScale, seed, dither, holes(x,y), pattern(x,y,d) -> tone delta, outline (bool), glow (bool) }
  function paint(w, h, f, pal, o) {
    o = o || {};
    const px = new Array(w * h).fill(0);
    const inside = new Uint8Array(w * h);
    const dist = new Float32Array(w * h);
    const nz = o.noise ? G.makeNoise(o.seed || 7) : null;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const d = f(x + 0.5, y + 0.5);
      dist[y * w + x] = d;
      if (d <= 0 && !(o.holes && o.holes(x, y, d))) inside[y * w + x] = 1;
    }
    const tones = [pal[1], pal[2], pal[3], pal[4]];
    const dither = o.dither === undefined ? 0.7 : o.dither;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!inside[i]) continue;
      const e = 0.75;
      const gx = f(x + 0.5 + e, y + 0.5) - f(x + 0.5 - e, y + 0.5), gy = f(x + 0.5, y + 0.5 + e) - f(x + 0.5, y + 0.5 - e);
      const gl = Math.hypot(gx, gy) || 1;
      const lit = (gx / gl) * -0.55 + (gy / gl) * -0.83;
      const depth = G.clamp(-dist[i] / 3, 0, 1);
      let v = 0.5 + 0.36 * lit * (1 - depth * 0.55) + 0.1 * depth;
      if (nz) v += nz.n2(x * (o.noiseScale || 0.35), y * (o.noiseScale || 0.35)) * o.noise;
      if (o.pattern) v += o.pattern(x, y, dist[i]);
      const q = G.clamp(Math.floor(v * 4 + BAYER[(y & 3) * 4 + (x & 3)] * dither), 0, 3);
      px[i] = tones[q];
    }
    if (o.outline !== false) {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (!inside[i]) continue;
        const edge = x === 0 || y === 0 || x === w - 1 || y === h - 1 || !inside[i - 1] || !inside[i + 1] || !inside[i - w] || !inside[i + w];
        if (edge) px[i] = pal[0];
      }
    }
    return px;
  }
  G.paint = paint;

  function dot(px, w, x, y, col) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < w && y * w + x < px.length) px[y * w + x] = col; }
  G.dot = dot;
  const WHITE = 0xfff4f0e6, BLACK = 0xff120c14;

  // A small eye painted onto a part at (x, y).
  function paintEye(px, w, x, y, size, iris) {
    if (size <= 1) { dot(px, w, x, y, WHITE); dot(px, w, x + 1, y, BLACK); return; }
    for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size + 1; dx++) dot(px, w, x + dx, y + dy, WHITE);
    dot(px, w, x + size, y + size - 1, iris || BLACK);
    dot(px, w, x + size - 1, y + size - 1, iris || BLACK);
    if (size > 2) dot(px, w, x + size, y + size - 2, BLACK);
  }

  // Eye part: sclera, iris and pupil looking forward.
  function eyePart(r, iris, lid) {
    const n = r * 2 + 3, c = n / 2;
    const px = paint(n, n, sd.circle(c, c, r + 0.6), [lid || 0xff2a1a22, 0xffc9c0b4, 0xffe6dfd2, 0xfff6f1e8, 0xffffffff], { dither: 0.4 });
    const ir = Math.max(1, r * 0.6);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const d = Math.hypot(x + 0.5 - (c + r * 0.3), y + 0.5 - c);
      if (px[y * n + x] && px[y * n + x] !== (lid || 0xff2a1a22) && d < ir) px[y * n + x] = d < ir * 0.5 ? BLACK : iris;
    }
    dot(px, n, c + r * 0.3 - 1, c - 1, 0xffffffff);
    return { w: n, h: n, px, pivot: [c, c] };
  }

  // ---------- design builder ----------
  function builder(name) {
    const parts = [];
    let n = 0;
    return {
      add(type, part, parent, attach, layer, extra) {
        const id = 'p' + n++;
        parts.push(Object.assign({ id, type, w: part.w, h: part.h, px: part.px, pivot: part.pivot.slice(), parent: parent || null, attach: attach ? attach.slice() : [0, 0], layer: layer === 0 ? 0 : 1 }, extra || {}));
        return id;
      },
      done() { return { name, parts }; },
    };
  }

  function limbPart(len, r0, r1, pal, o) {
    o = o || {};
    const s = o.splay || 0;
    const w = Math.ceil(Math.max(r0, r1) * 2 + Math.abs(s) + 6), h = Math.ceil(len + r1 + 4);
    const ax = w / 2 - s / 2, ay = r0 + 1, bx = w / 2 + s / 2, by = len;
    let f = sd.capsule(ax, ay, bx, by, r0, r1);
    if (o.foot) f = sd.smooth(1.2, f, sd.ellipse(bx + o.foot * 0.45, by + 0.5, o.foot, Math.max(1.3, r1 * 0.75)));
    if (o.hand) f = sd.smooth(1, f, sd.circle(bx, by + 0.5, o.hand));
    if (o.claw) f = sd.union(f, sd.capsule(bx, by, bx + o.claw, by + 2, 1, 0.4));
    return { w, h, px: paint(w, h, f, pal, { noise: o.noise || 0.08, seed: o.seed, holes: o.holes, pattern: o.pattern }), pivot: [ax, ay] };
  }
  function chainPart(len, r0, r1, pal, o) {
    o = o || {};
    const dir = o.dir || -1;
    const w = Math.ceil(len + 6), h = Math.ceil(Math.max(r0, r1) * 2 + 6 + Math.abs(o.rise || 0));
    const ax = dir < 0 ? w - r0 - 1 : r0 + 1, ay = h / 2 + (o.rise || 0) / 2;
    const bx = dir < 0 ? 2 : w - 2, by = h / 2 - (o.rise || 0) / 2;
    const f = sd.capsule(ax, ay, bx, by, r0, r1);
    return { w, h, px: paint(w, h, f, pal, { noise: o.noise || 0.1, seed: o.seed, pattern: o.pattern }), pivot: [ax, ay] };
  }
  function vertChain(len, r0, r1, pal, o) {
    o = o || {};
    const w = Math.ceil(Math.max(r0, r1) * 2 + 6), h = Math.ceil(len + 4);
    const f = sd.capsule(w / 2, r0 + 1, w / 2 + (o.curl || 0), len, r0, r1);
    return { w, h, px: paint(w, h, f, pal, { noise: 0.12, seed: o.seed, pattern: o.pattern }), pivot: [w / 2, r0 + 1] };
  }

  // ---------- templates ----------
  const T = (G.Templates = {});
  // Humanoid: head, two arms, two legs, optional tail, horns, wings.
  T.biped = function (rng, pal, o) {
    o = o || {};
    const s = o.scale || 1;
    const b = builder(o.name || 'Biped');
    const tw = Math.round(rng.range(11, 15) * s), th = Math.round(rng.range(17, 22) * s);
    const TW = tw + 4, TH = th + 4;
    let torso = sd.smooth(3, sd.ellipse(TW / 2, TH * 0.38, tw / 2, th * 0.36), sd.ellipse(TW / 2, TH * 0.7, tw * 0.4, th * 0.28));
    if (o.robe) torso = sd.smooth(2, torso, sd.capsule(TW / 2, TH * 0.5, TW / 2, TH - 2, tw * 0.35, tw * 0.55));
    const tP = paint(TW, TH, torso, pal, { noise: o.noise || 0.1, seed: rng.int(1, 1e6), holes: o.ribs ? (x, y) => y > TH * 0.25 && y < TH * 0.7 && y % 3 === 0 && Math.abs(x + 0.5 - TW / 2) > 1.2 : o.holes, pattern: o.pattern });
    const torsoId = b.add('torso', { w: TW, h: TH, px: tP, pivot: [TW / 2, TH / 2] });
    const hs = Math.round(rng.range(10, 13) * s);
    const HW = hs + 5, HH = hs + 4;
    let headF = sd.ellipse(HW / 2, HH / 2, hs / 2, hs * 0.47);
    if (o.snout) headF = sd.smooth(2, headF, sd.capsule(HW / 2, HH / 2 + 1, HW - 2, HH / 2 + 1.5, hs * 0.3, hs * 0.22));
    const hP = paint(HW, HH, headF, o.headPal || pal, { noise: o.noise || 0.08, seed: rng.int(1, 1e6), holes: o.skull ? (x, y) => Math.hypot(x + 0.5 - HW * 0.62, y + 0.5 - HH * 0.42) < 1.5 : null });
    if (!o.skull) paintEye(hP, HW, Math.round(HW * 0.58), Math.round(HH * 0.36), s > 1.4 ? 2 : 1, o.iris || 0xff1a1020);
    else dot(hP, HW, Math.round(HW * 0.62), Math.round(HH * 0.42), o.iris || 0xffff4030);
    if (o.mouth !== false) for (let k = 0; k < Math.round(hs * 0.25); k++) dot(hP, HW, Math.round(HW * 0.6) + k, Math.round(HH * 0.68), pal[0]);
    const headId = b.add('head', { w: HW, h: HH, px: hP, pivot: [HW / 2, HH - 2] }, torsoId, [TW / 2 + 1 * s, 2]);
    const la = Math.round(rng.range(12, 16) * s), ll = Math.round(rng.range(14, 19) * s * (o.legScale || 1));
    const arm = () => limbPart(la, 2.2 * s * (o.thin ? 0.7 : 1), 1.7 * s * (o.thin ? 0.7 : 1), o.limbPal || pal, { hand: (o.claws ? 1.6 : 2) * s, claw: o.claws ? 3 * s : 0, seed: rng.int(1, 1e6) });
    const leg = () => limbPart(ll, 2.6 * s * (o.thin ? 0.65 : 1), 2 * s * (o.thin ? 0.7 : 1), o.limbPal || pal, { foot: 3 * s, seed: rng.int(1, 1e6) });
    const a1 = arm(), a2 = arm(), l1 = leg(), l2 = leg();
    if (o.arms !== 0) { b.add('arm', a2, torsoId, [TW / 2, 5 * s], 0); b.add('arm', a1, torsoId, [TW / 2, 5 * s], 1); }
    b.add('leg', l2, torsoId, [TW / 2 - 1, TH - 4 * s], 0);
    b.add('leg', l1, torsoId, [TW / 2 + 1, TH - 4 * s], 1);
    if (o.tail) b.add('tail', chainPart(Math.round(rng.range(18, 28) * s), 2.4 * s, 0.8 * s, pal, { rise: 4, seed: rng.int(1, 1e6) }), torsoId, [3, TH - 7 * s], 0);
    if (o.horns) {
      const hw = Math.round(6 * s), hh = Math.round(9 * s);
      const hp = paint(hw + 4, hh + 3, sd.capsule(2, hh, hw + 1, 2, 1.6 * s, 0.5), o.hornPal || ramp(40, 0.25, 0.75));
      b.add('ornament', { w: hw + 4, h: hh + 3, px: hp, pivot: [2, hh] }, headId, [HW * 0.35, 3], 1);
    }
    if (o.wings) {
      const wp = wingPart(Math.round(30 * s * (o.wingScale || 1)), Math.round(22 * s * (o.wingScale || 1)), o.wingPal || pal, rng, o.wingStyle);
      b.add('wing', wp, torsoId, [TW * 0.4, 4 * s], 0);
      b.add('wing', wp, torsoId, [TW * 0.4, 4 * s], 1);
    }
    return b.done();
  };

  function wingPart(WW, WH, pal, rng, style) {
    let f;
    if (style === 'moth') {
      f = sd.union(sd.rot(sd.ellipse(WW * 0.48, WH * 0.4, WW * 0.42, WH * 0.3), WW * 0.5, WH * 0.5, -0.45), sd.ellipse(WW * 0.62, WH * 0.72, WW * 0.24, WH * 0.2));
    } else if (style === 'feather') {
      f = sd.union(sd.rot(sd.ellipse(WW * 0.45, WH * 0.45, WW * 0.45, WH * 0.26), WW * 0.5, WH * 0.5, -0.5), sd.rot(sd.ellipse(WW * 0.4, WH * 0.6, WW * 0.4, WH * 0.18), WW * 0.5, WH * 0.5, -0.25));
    } else {
      f = sd.sub(sd.rot(sd.ellipse(WW * 0.48, WH * 0.42, WW * 0.46, WH * 0.32), WW * 0.5, WH * 0.5, -0.4), sd.union(sd.circle(WW * 0.3, WH * 0.85, WH * 0.28), sd.circle(WW * 0.58, WH * 0.95, WH * 0.22)));
    }
    const px = paint(WW, WH, f, pal, {
      noise: 0.1, seed: rng.int(1, 1e6),
      pattern: style === 'moth' ? (x, y) => (Math.hypot(x - WW * 0.42, y - WH * 0.35) < WH * 0.12 ? 0.5 : 0) : style === 'feather' ? (x, y) => ((x + y) % 5 === 0 ? -0.25 : 0) : (x, y) => ((x * 2 + y) % 9 === 0 ? -0.35 : 0),
    });
    return { w: WW, h: WH, px, pivot: [WW - 3, WH - 4] };
  }

  // Four-legged animal with head, snout, tail and optional extra legs (hexapod).
  T.quadruped = function (rng, pal, o) {
    o = o || {};
    const s = o.scale || 1;
    const b = builder(o.name || 'Beast');
    const tw = Math.round(rng.range(24, 32) * s), th = Math.round(rng.range(11, 15) * s);
    const TW = tw + 4, TH = th + 5;
    const torso = sd.smooth(3, sd.ellipse(TW / 2, TH / 2 + 1, tw / 2, th / 2), sd.ellipse(TW * 0.62, TH * 0.4, tw * 0.3, th * 0.45));
    const tP = paint(TW, TH, torso, pal, { noise: o.noise || 0.12, seed: rng.int(1, 1e6), holes: o.ribs ? (x, y) => x > TW * 0.3 && x < TW * 0.75 && x % 3 === 0 && y > 3 && y < TH - 3 : null, pattern: o.stripes ? (x) => (x % 5 < 2 ? -0.18 : 0) : o.pattern });
    const torsoId = b.add('torso', { w: TW, h: TH, px: tP, pivot: [TW / 2, TH / 2] });
    const hs = Math.round(rng.range(10, 13) * s);
    const HW = Math.round(hs * 1.5) + 4, HH = hs + 4;
    const headF = sd.smooth(2, sd.ellipse(HW * 0.38, HH * 0.45, hs * 0.48, hs * 0.42), sd.capsule(HW * 0.4, HH * 0.55, HW - 3, HH * 0.62, hs * 0.3, hs * 0.2));
    const hP = paint(HW, HH, headF, pal, { noise: 0.08, seed: rng.int(1, 1e6) });
    paintEye(hP, HW, Math.round(HW * 0.45), Math.round(HH * 0.32), 1, o.iris || 0xffd02020);
    for (let k = 0; k < hs * 0.5; k++) dot(hP, HW, Math.round(HW * 0.55 + k), Math.round(HH * 0.72), pal[0]);
    const headId = b.add('head', { w: HW, h: HH, px: hP, pivot: [3, HH * 0.65] }, torsoId, [TW - 4 * s, 5 * s]);
    if (o.jaw) {
      const jw = Math.round(hs * 0.9), jh = Math.round(4 * s) + 2;
      const jp = paint(jw + 3, jh + 2, sd.capsule(2, 2, jw, jh - 1, 1.6 * s, 1), pal);
      for (let k = 2; k < jw; k += 2) dot(jp, jw + 3, k, 1, 0xffeee8d8);
      b.add('jaw', { w: jw + 3, h: jh + 2, px: jp, pivot: [2, 2] }, headId, [HW * 0.42, HH * 0.7], 1);
    }
    const ll = Math.round(rng.range(10, 14) * s * (o.legScale || 1));
    const n = o.legs || 4;
    const xs = n === 8 ? [5, TW * 0.38, TW * 0.62, TW - 6] : n === 6 ? [6, TW / 2, TW - 7] : [7 * s, TW - 7 * s];
    const many = n >= 6;
    for (const lx of xs) {
      const mk = () => limbPart(ll, 2.4 * s * (o.thin ? 0.6 : 1), 1.8 * s * (o.thin ? 0.6 : 1), pal, { foot: (o.thin ? 1.5 : 2.4) * s, splay: many ? (lx < TW / 2 ? -4 : lx > TW / 2 ? 4 : 0) : 0, seed: rng.int(1, 1e6) });
      b.add('leg', mk(), torsoId, [lx, TH - 4 * s], 0, many ? { bend: lx < TW / 2 ? -1 : 1 } : undefined);
      b.add('leg', mk(), torsoId, [lx + 1, TH - 4 * s], 1, many ? { bend: lx < TW / 2 ? -1 : 1 } : undefined);
    }
    if (o.tail !== false) b.add('tail', chainPart(Math.round(rng.range(14, 24) * s), 2.2 * s, 0.7 * s, pal, { rise: 5, seed: rng.int(1, 1e6) }), torsoId, [3, 5 * s], 0);
    if (o.ears) {
      const ep = paint(7, 9, sd.capsule(2, 7, 4, 2, 2, 0.6), pal);
      b.add('ornament', { w: 7, h: 9, px: ep, pivot: [2, 7] }, headId, [HW * 0.3, 3], 0);
    }
    if (o.wings) {
      const wp = wingPart(Math.round(30 * s), Math.round(22 * s), o.wingPal || pal, rng, o.wingStyle);
      b.add('wing', wp, torsoId, [TW * 0.5, 3], 0);
      b.add('wing', wp, torsoId, [TW * 0.5, 3], 1);
    }
    return b.done();
  };
  T.hexapod = (rng, pal, o) => T.quadruped(rng, pal, Object.assign({ legs: 6, thin: true, tail: false, jaw: true, legScale: 1.25 }, o || {}));

  // Floating mass with eyes and tentacles.
  T.blob = function (rng, pal, o) {
    o = o || {};
    const s = o.scale || 1;
    const b = builder(o.name || 'Blob');
    const r = Math.round(rng.range(9, 12) * s);
    const n = r * 2 + 6;
    const nz = G.makeNoise(rng.int(1, 1e6));
    const tP = paint(n, n, sd.wobble(sd.circle(n / 2, n / 2, r), nz, 1.6 * s, 0.2), pal, { noise: 0.15, seed: rng.int(1, 1e6), pattern: o.pattern });
    const torsoId = b.add('torso', { w: n, h: n, px: tP, pivot: [n / 2, n / 2] });
    const eyes = o.eyes === undefined ? 3 : o.eyes;
    for (let k = 0; k < eyes; k++) {
      const a = -Math.PI / 2 + (k - (eyes - 1) / 2) * (Math.PI / Math.max(3, eyes + 1)) + 0.3;
      const er = Math.max(1, Math.round(rng.range(1.5, 2.6) * s * (o.eyeScale || 1)));
      b.add('eye', eyePart(er, o.iris || hsl2px(rng.range(0, 360), 0.8, 0.5)), torsoId, [n / 2 + Math.cos(a) * r * 0.55, n / 2 + Math.sin(a) * r * 0.55], 1);
    }
    const tn = o.tentacles === undefined ? 4 : o.tentacles;
    for (let k = 0; k < tn; k++) {
      const len = Math.round(rng.range(16, 24) * s);
      b.add('tentacle', vertChain(len, 2.2 * s, 0.7 * s, o.tentPal || pal, { curl: rng.range(-3, 3), seed: rng.int(1, 1e6) }), torsoId, [n / 2 + (k - (tn - 1) / 2) * r * 0.45, n / 2 + r * 0.6], k % 2);
    }
    return b.done();
  };

  // A long crawling body: head, short torso and a long tail chain.
  T.serpent = function (rng, pal, o) {
    o = o || {};
    const s = o.scale || 1;
    const b = builder(o.name || 'Serpent');
    const tw = Math.round(14 * s), th = Math.round(9 * s);
    const tP = paint(tw + 4, th + 4, sd.ellipse(tw / 2 + 2, th / 2 + 2, tw / 2, th / 2), pal, { noise: 0.1, seed: rng.int(1, 1e6), pattern: (x) => (x % 4 === 0 ? -0.2 : 0) });
    const torsoId = b.add('torso', { w: tw + 4, h: th + 4, px: tP, pivot: [tw / 2 + 2, th / 2 + 2] });
    const HW = Math.round(14 * s), HH = Math.round(10 * s);
    const hP = paint(HW, HH, sd.smooth(2, sd.ellipse(HW * 0.4, HH / 2, HW * 0.35, HH * 0.38), sd.capsule(HW * 0.4, HH / 2, HW - 2, HH * 0.55, HH * 0.3, HH * 0.2)), pal, { noise: 0.08, seed: rng.int(1, 1e6) });
    paintEye(hP, HW, Math.round(HW * 0.55), Math.round(HH * 0.3), 1, 0xffffd040);
    const headId = b.add('head', { w: HW, h: HH, px: hP, pivot: [2, HH / 2] }, torsoId, [tw + 2, th / 2]);
    if (o.jaw !== false) {
      const jp = paint(Math.round(10 * s), 5, sd.capsule(2, 2, 8 * s, 3, 1.4, 0.8), pal);
      b.add('jaw', { w: Math.round(10 * s), h: 5, px: jp, pivot: [2, 2] }, headId, [HW * 0.45, HH * 0.75], 1);
    }
    b.add('tail', chainPart(Math.round(rng.range(34, 42) * s), 4 * s, 1 * s, pal, { seed: rng.int(1, 1e6), pattern: (x) => (x % 4 === 0 ? -0.2 : 0) }), torsoId, [3, th / 2 + 2], 1);
    return b.done();
  };

  // A small flyer: round body, big ears, leathery wings, tiny legs.
  T.bat = function (rng, pal, o) {
    o = o || {};
    const s = o.scale || 1;
    const b = builder(o.name || 'Bat');
    const r = Math.round(5 * s), n = r * 2 + 4;
    const tP = paint(n, n + 2, sd.ellipse(n / 2, n / 2 + 1, r, r * 1.1), pal, { noise: 0.12, seed: rng.int(1, 1e6) });
    const torsoId = b.add('torso', { w: n, h: n + 2, px: tP, pivot: [n / 2, n / 2] });
    const HW = Math.round(9 * s) + 2, HH = Math.round(8 * s) + 3;
    const hP = paint(HW, HH, sd.union(sd.ellipse(HW / 2, HH * 0.6, HW * 0.36, HH * 0.32), sd.capsule(HW * 0.3, HH * 0.5, HW * 0.2, 1, 1.4, 0.4), sd.capsule(HW * 0.7, HH * 0.5, HW * 0.8, 1, 1.4, 0.4)), pal, { noise: 0.08 });
    dot(hP, HW, Math.round(HW * 0.62), Math.round(HH * 0.58), o.iris || 0xffff3030);
    b.add('head', { w: HW, h: HH, px: hP, pivot: [HW / 2, HH - 2] }, torsoId, [n / 2 + 1, 2]);
    const wp = wingPart(Math.round(24 * s), Math.round(16 * s), o.wingPal || pal, rng, 'bat');
    b.add('wing', wp, torsoId, [n * 0.5, 3], 0);
    b.add('wing', wp, torsoId, [n * 0.5, 3], 1);
    const lp = limbPart(Math.round(5 * s), 1, 0.8, pal, { foot: 1 });
    b.add('leg', lp, torsoId, [n / 2 - 1, n], 0);
    b.add('leg', lp, torsoId, [n / 2 + 1, n], 1);
    return b.done();
  };

  // A small glowing orb trailing a wispy tail.
  T.wisp = function (rng, pal, o) {
    o = o || {};
    const s = o.scale || 1;
    const b = builder(o.name || 'Wisp');
    const r = Math.round(5 * s), n = r * 2 + 4;
    const tP = paint(n, n, sd.circle(n / 2, n / 2, r), pal, { dither: 0.3, pattern: (x, y, d) => -d * 0.08 });
    const torsoId = b.add('torso', { w: n, h: n, px: tP, pivot: [n / 2, n / 2] });
    b.add('eye', eyePart(Math.max(1, Math.round(1.6 * s)), 0xff101010, pal[0]), torsoId, [n / 2 + 1, n / 2 - 1], 1);
    b.add('tentacle', chainPart(Math.round(16 * s), 3 * s, 0.6, pal, { rise: -3 }), torsoId, [2, n / 2], 0);
    return b.done();
  };

  // Templates' default palettes per family.
  G.PALS = {
    ink: ramp(232, 0.55, 0.52), moth: ramp(42, 0.45, 0.68), moss: ramp(118, 0.38, 0.42), teal: ramp(178, 0.5, 0.45),
    bone: ramp(42, 0.22, 0.78), rot: ramp(95, 0.22, 0.42), flesh: ramp(8, 0.35, 0.45), fur: ramp(28, 0.35, 0.38),
    void: ramp(268, 0.45, 0.32), glow: ramp(185, 0.75, 0.62), ember: ramp(18, 0.85, 0.5), steel: ramp(215, 0.12, 0.5),
  };

  // The four ready-made creatures of the Workshop.
  G.PRESETS = [
    { name: 'Scribbler', make: () => T.biped(new G.RNG(11), G.PALS.ink, { name: 'Scribbler', tail: true, horns: true }) },
    { name: 'Moth Herald', make: () => T.biped(new G.RNG(23), G.PALS.moth, { name: 'Moth Herald', wings: true, wingStyle: 'moth', wingPal: ramp(30, 0.5, 0.62), thin: true }) },
    { name: 'Inkhound', make: () => T.hexapod(new G.RNG(5), G.PALS.moss, { name: 'Inkhound', ears: true }) },
    { name: 'Gloomwhorl', make: () => T.blob(new G.RNG(8), G.PALS.teal, { name: 'Gloomwhorl', eyes: 3, tentacles: 4, iris: 0xffffc040 }) },
  ];

  G.randomCreature = function (rng) {
    const pal = ramp(rng.range(0, 360), rng.range(0.3, 0.7), rng.range(0.38, 0.62));
    const kind = rng.pick(['biped', 'biped', 'quadruped', 'hexapod', 'blob', 'serpent', 'flyer']);
    const names = ['Doodle', 'Inkling', 'Smudge', 'Glyph', 'Squiggle', 'Blot', 'Hatch', 'Quill', 'Marrow', 'Wisp'];
    const name = rng.pick(names) + ' ' + rng.pick(['the Drawn', 'of Lines', 'the Unfinished', 'Inkborn', 'the Sketched']);
    if (kind === 'biped') return T.biped(rng, pal, { name, tail: rng.chance(0.5), horns: rng.chance(0.4), wings: rng.chance(0.25), wingStyle: rng.pick(['bat', 'moth', 'feather']) });
    if (kind === 'flyer') return T.biped(rng, pal, { name, wings: true, wingStyle: rng.pick(['bat', 'moth', 'feather']), thin: true });
    if (kind === 'quadruped') return T.quadruped(rng, pal, { name, jaw: rng.chance(0.6), ears: rng.chance(0.5), stripes: rng.chance(0.4) });
    if (kind === 'hexapod') return T.hexapod(rng, pal, { name });
    if (kind === 'blob') return T.blob(rng, pal, { name, eyes: rng.int(1, 4), tentacles: rng.int(2, 6) });
    return T.serpent(rng, pal, { name });
  };

  G.SpriteGen = { paint, ramp, eyePart, wingPart, limbPart, chainPart, vertChain, paintEye, builder };
})();
