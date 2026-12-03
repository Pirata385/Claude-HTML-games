// Wildmire — audio render tool: page-side driver (runs in render.html, driven by render.js through Playwright).
// Adapted from Água-Tinta's render-page.js. WMR.list() → every sound to record; WMR.render(id) → renders it on an
// OfflineAudioContext and returns a 16-bit WAV (base64) plus loop points; WMR.analyse(id, mp3) decodes the encoded
// MP3 the way the game will (decodeAudioData) and measures the decoder offset, duration and the loop seam.
// Loops are rendered seamlessly: the content is scheduled as a strictly periodic sequence (identical bars, same
// seeds), a warm-up period fills the echo/release tails, and the file keeps PAD seconds on both sides of the loop
// so MP3 encoder padding / decoder delay can never land inside the loop region.
(function (G) {
  'use strict';

  var S = G.SYN, M = S.music;
  var SR = 44100, PAD_SEC = 0.25, NORM = 0.891;     // −1 dBFS peak; the manifest gain restores the level
  var BIOMES = ['depths', 'wetlands', 'thornwood', 'fungal', 'foundry', 'ashen'];
  var PLACES = ['cave', 'ruin', 'water', 'den'];
  var AMBIENCE = { wind: 16, rain: 8, water: 12, cave: 16 };   // loop length in seconds

  var refs = {};

  function list() {
    var out = [{ id: 'music-title', kind: 'music', file: 'music/title.mp3', theme: 'title' }];
    BIOMES.forEach(function (b) {
      out.push({ id: 'music-' + b, kind: 'music', file: 'music/' + b + '.mp3', theme: b });
      out.push({ id: 'music-' + b + '-night', kind: 'music', file: 'music/' + b + '-night.mp3', theme: b, night: true });
    });
    PLACES.forEach(function (p) { out.push({ id: 'music-' + p, kind: 'music', file: 'music/' + p + '.mp3', theme: p }); });
    out.push({ id: 'music-storm', kind: 'music', file: 'music/storm.mp3', theme: 'storm' });
    Object.keys(AMBIENCE).forEach(function (a) { out.push({ id: 'amb-' + a, kind: 'ambience', file: 'ambience/' + a + '.mp3', amb: a }); });
    return out;
  }
  function find(id) { var l = list(); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }

  function offline(frames, ch) { return new OfflineAudioContext(ch || 2, frames, SR); }
  function chans(buf) { var c = []; for (var i = 0; i < buf.numberOfChannels; i++) c.push(buf.getChannelData(i)); return c; }

  // generic loop render: schedule(ctx) builds a strictly periodic graph of period L frames starting at t = 0;
  // warm periods are rendered first; the kept slice is [W·L − PAD, (W+1)·L + PAD).
  function renderLoop(L, warm, ch, schedule) {
    var PAD = Math.round(PAD_SEC * SR), from = warm * L - PAD, to = (warm + 1) * L + PAD;
    var ctx = offline(to + 16, ch);
    schedule(ctx, to / SR + 0.05);
    return ctx.startRendering().then(function (b) {
      var all = chans(b);
      var seam = 0;
      all.forEach(function (d) {
        var e = 0, p = 0;
        for (var i = 0; i < PAD; i++) { var x = d[warm * L + i], y = d[(warm + 1) * L + i]; e += (x - y) * (x - y); p += x * x; }
        seam = Math.max(seam, p > 0 ? Math.sqrt(e / p) : 0);
      });
      return { ch: all.map(function (d) { return d.slice(from, to); }), loop: [PAD, PAD + L], L: L, refSeam: seam };
    });
  }
  function renderTheme(spec) {
    var bars = 16, sdF = M.stepFrames(spec.theme, SR), L = bars * 16 * sdF;
    var info = null;
    return renderLoop(L, 1, 2, function (ctx, until) {
      S.setup(ctx);
      info = M.schedule(spec.theme, { night: !!spec.night, bars: bars, sr: SR, until: until });
    }).then(function (r) { r.meta = { bpm: +info.bpm.toFixed(4), bars: bars }; return r; });
  }
  function renderAmb(spec) {
    var secs = AMBIENCE[spec.amb], L = secs * SR;
    return renderLoop(L, 1, 1, function (ctx, until) {
      S.setup(ctx, {});
      var src = ctx.createBufferSource();
      src.loop = true;
      var g = S.gain(1, S.bus.ambience);
      if (spec.amb === 'wind') {
        // wind: brown noise through a wandering bandpass, two gusts per loop
        src.buffer = S.cyclicNoise('brown', L, 'wind');
        var bp = S.filter('bandpass', 420, 0.7, g);
        src.connect(bp);
        var lfo = S.osc('sine', 2 / secs), dep = S.gain(0.4), fl = S.osc('sine', 3 / secs), fd = S.gain(160);
        lfo.connect(dep); dep.connect(g.gain); fl.connect(fd); fd.connect(bp.frequency);
        g.gain.value = 0.6;
        lfo.start(0); fl.start(0);
      } else if (spec.amb === 'rain') {
        // rain: a hiss of white noise plus a soft low patter
        src.buffer = S.cyclicNoise('white', L, 'rain');
        src.connect(S.filter('bandpass', 2400, 0.5, g));
        var low = ctx.createBufferSource(); low.loop = true; low.buffer = S.cyclicNoise('brown', L, 'rain-low');
        low.connect(S.filter('lowpass', 700, 0.6, S.gain(0.5, g)));
        low.start(0);
      } else if (spec.amb === 'water') {
        // underwater: a deep, slowly swelling rumble
        src.buffer = S.cyclicNoise('brown', L, 'water');
        src.connect(S.filter('lowpass', 380, 0.8, g));
        var sw = S.osc('sine', 2 / secs), sd = S.gain(0.35);
        sw.connect(sd); sd.connect(g.gain); g.gain.value = 0.7;
        sw.start(0);
      } else {
        // cave: a low hum with water drips at fixed (looping) moments
        src.buffer = S.cyclicNoise('brown', L, 'cave');
        src.connect(S.filter('lowpass', 160, 0.7, S.gain(0.5, g)));
        S.seed(S.hash('drips'));
        var drips = [];
        for (var i = 0; i < 11; i++) drips.push([S.rand() * secs, 1100 + S.rand() * 1700, 0.1 + S.rand() * 0.2]);
        for (var k = 0; k * secs < until; k++) drips.forEach(function (d) {
          S.fm(S.bus.ambience, d[1], k * secs + d[0], { r: 2.01, i0: 1.2, i1: 0.05, id: 0.04, d: 0.18, bend: 1.6, bt: 0.03, peak: d[2] });
        });
      }
      src.start(0);
    });
  }

  // ---------------------------------------------------------------- WAV / base64
  function toWav(ch) {
    var n = ch[0].length, nc = ch.length, buf = new ArrayBuffer(44 + n * nc * 2), v = new DataView(buf), p = 0;
    function str(s) { for (var i = 0; i < s.length; i++) v.setUint8(p++, s.charCodeAt(i)); }
    function u32(x) { v.setUint32(p, x, true); p += 4; }
    function u16(x) { v.setUint16(p, x, true); p += 2; }
    str('RIFF'); u32(36 + n * nc * 2); str('WAVE'); str('fmt '); u32(16); u16(1); u16(nc); u32(SR); u32(SR * nc * 2); u16(nc * 2); u16(16);
    str('data'); u32(n * nc * 2);
    for (var i = 0; i < n; i++) for (var c = 0; c < nc; c++) {
      var s = Math.max(-1, Math.min(1, ch[c][i]));
      v.setInt16(p, Math.round(s * 32767), true); p += 2;
    }
    return new Uint8Array(buf);
  }
  function b64(u8) {
    var s = '', CH = 0x8000;
    for (var i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH));
    return btoa(s);
  }
  function unb64(str) { var s = atob(str), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }

  // ---------------------------------------------------------------- public
  function render(id) {
    var spec = find(id);
    if (!spec) return Promise.reject(new Error('unknown sound ' + id));
    var p = spec.kind === 'music' ? renderTheme(spec) : renderAmb(spec);
    return p.then(function (r) {
      var ch = r.ch;
      if (ch.length === 2) {
        var same = true;
        for (var i = 0; i < ch[0].length && same; i += 7) if (Math.abs(ch[0][i] - ch[1][i]) > 1e-6) same = false;
        if (same) ch = [ch[0]];
      }
      var peak = 0, c, k;
      for (c = 0; c < ch.length; c++) for (k = 0; k < ch[c].length; k++) { var a = Math.abs(ch[c][k]); if (a > peak) peak = a; }
      var scale = peak > 0 ? NORM / peak : 1;
      ch = ch.map(function (d) { var o = new Float32Array(d.length); for (var j = 0; j < d.length; j++) o[j] = d[j] * scale; return o; });
      refs[id] = { ch: ch, loop: r.loop, L: r.L };
      return {
        id: id, spec: spec, sr: SR, channels: ch.length, frames: ch[0].length,
        gain: peak > 0 ? 1 / scale : 1, loop: r.loop || null, refSeam: r.refSeam === undefined ? null : r.refSeam, meta: r.meta || {},
        wav: b64(toWav(ch))
      };
    });
  }

  function decode(u8) {
    var ctx = new OfflineAudioContext(2, 1, SR);
    return ctx.decodeAudioData(u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength));
  }
  // analyse(id, mp3 base64) → {offset (decoded frame − reference frame), duration, seam, loopStart/loopEnd (s)}
  function analyse(id, mp3) {
    var ref = refs[id];
    return decode(unb64(mp3)).then(function (buf) {
      var dec = chans(buf), rc = ref.ch, n = buf.length, i, c;
      var W = Math.min(16384, rc[0].length - 4200), start = ref.loop[0] + Math.floor(ref.L / 2) - (W >> 1), best = 0, bestV = -Infinity, MAXL = 2048;
      for (var lag = -MAXL; lag <= MAXL; lag++) {
        var s = 0;
        for (i = 0; i < W; i += 2) {
          var di = start + i + lag;
          if (di < 0 || di >= n || start + i >= rc[0].length) continue;
          s += dec[0][di] * rc[0][start + i];
        }
        if (s > bestV) { bestV = s; best = lag; }
      }
      var ls = ref.loop[0] + best, le = ref.loop[1] + best, r0 = ref.loop[0], N = 2048, worst = 0;
      for (c = 0; c < dec.length; c++) {
        var d = dec[c], rr = rc[Math.min(c, rc.length - 1)], eS = 0, eC = 0;
        for (i = -N; i < N; i++) {
          var want = rr[r0 + i], spl = i < 0 ? d[le + i] : d[ls + i], cod = d[ls + i];
          eS += (spl - want) * (spl - want); eC += (cod - want) * (cod - want);
        }
        worst = Math.max(worst, eC > 0 ? Math.sqrt(eS / eC) : 0);
      }
      return { offset: best, duration: n / SR, seam: worst, loopStart: ls / SR, loopEnd: le / SR };
    });
  }

  G.WMR = { list: list, render: render, analyse: analyse, SR: SR };
})(window);
