/*
 * Compositor 16-bit — application UI.
 *
 * Wires the composition controls to C16.Composer, renders audio with C16.Synth, plays it with
 * Web Audio (loop-aware position tracking), and draws the "sound test" screen: pixel-font title,
 * form timeline, live chord, piano roll, oscilloscope and channel strip.
 *
 * Determinism note: Math.random / crypto are used ONLY to pick a new seed string for the dice
 * button. Everything that shapes the music comes from C16.Composer + the seed.
 */
(function () {
  'use strict';

  const C16 = window.C16 || {};
  const RNG = C16.RNG;
  const Theory = C16.Theory;
  const Composer = C16.Composer;
  const Synth = C16.Synth;
  const MIDI = C16.MIDI;
  const reduceMotionMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const reduceMotion = () => !!reduceMotionMQ.matches;

  // =====================================================================================
  // Pixel font (5x7 caps, x-height 5, 2-row descenders, 3 rows on top for accents).
  // Accented letters are composed from NFD base + combining mark, so any pt-BR title works.
  // =====================================================================================
  const PixelFont = (function () {
    const RAW = {
      'A': '.###./#...#/#...#/#####/#...#/#...#/#...#',
      'B': '####./#...#/#...#/####./#...#/#...#/####.',
      'C': '.###./#...#/#..../#..../#..../#...#/.###.',
      'D': '####./#...#/#...#/#...#/#...#/#...#/####.',
      'E': '#####/#..../#..../####./#..../#..../#####',
      'F': '#####/#..../#..../####./#..../#..../#....',
      'G': '.###./#...#/#..../#.###/#...#/#...#/.####',
      'H': '#...#/#...#/#...#/#####/#...#/#...#/#...#',
      'I': '###/.#./.#./.#./.#./.#./###',
      'J': '..###/...#./...#./...#./...#./#..#./.##..',
      'K': '#...#/#..#./#.#../##.../#.#../#..#./#...#',
      'L': '#..../#..../#..../#..../#..../#..../#####',
      'M': '#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#',
      'N': '#...#/#...#/##..#/#.#.#/#..##/#...#/#...#',
      'O': '.###./#...#/#...#/#...#/#...#/#...#/.###.',
      'P': '####./#...#/#...#/####./#..../#..../#....',
      'Q': '.###./#...#/#...#/#...#/#.#.#/#..#./.##.#',
      'R': '####./#...#/#...#/####./#.#../#..#./#...#',
      'S': '.####/#..../#..../.###./....#/....#/####.',
      'T': '#####/..#../..#../..#../..#../..#../..#..',
      'U': '#...#/#...#/#...#/#...#/#...#/#...#/.###.',
      'V': '#...#/#...#/#...#/#...#/#...#/.#.#./..#..',
      'W': '#...#/#...#/#...#/#.#.#/#.#.#/##.##/#...#',
      'X': '#...#/#...#/.#.#./..#../.#.#./#...#/#...#',
      'Y': '#...#/#...#/.#.#./..#../..#../..#../..#..',
      'Z': '#####/....#/...#./..#../.#.../#..../#####',
      'a': '...../...../.###./....#/.####/#...#/.####',
      'b': '#..../#..../####./#...#/#...#/#...#/####.',
      'c': '...../...../.###./#..../#..../#...#/.###.',
      'd': '....#/....#/.####/#...#/#...#/#...#/.####',
      'e': '...../...../.###./#...#/#####/#..../.###.',
      'f': '..##/.#../####/.#../.#../.#../.#..',
      'g': '...../...../.####/#...#/#...#/#...#/.####/....#/.###.',
      'h': '#..../#..../####./#...#/#...#/#...#/#...#',
      'i': '.#./.../##./.#./.#./.#./###',
      'ı': '.../.../##./.#./.#./.#./###',
      'j': '..#/.../.##/..#/..#/..#/..#/#.#/.#.',
      'k': '#.../#.../#..#/#.#./##../#.#./#..#',
      'l': '##./.#./.#./.#./.#./.#./###',
      'm': '...../...../##.#./#.#.#/#.#.#/#...#/#...#',
      'n': '...../...../####./#...#/#...#/#...#/#...#',
      'o': '...../...../.###./#...#/#...#/#...#/.###.',
      'p': '...../...../####./#...#/#...#/#...#/####./#..../#....',
      'q': '...../...../.####/#...#/#...#/#...#/.####/....#/....#',
      'r': '...../...../#.##./##..#/#..../#..../#....',
      's': '...../...../.####/#..../.###./....#/####.',
      't': '.#../.#../###./.#../.#../.#../..##',
      'u': '...../...../#...#/#...#/#...#/#..##/.##.#',
      'v': '...../...../#...#/#...#/#...#/.#.#./..#..',
      'w': '...../...../#...#/#...#/#.#.#/#.#.#/.#.#.',
      'x': '...../...../#...#/.#.#./..#../.#.#./#...#',
      'y': '...../...../#...#/#...#/#...#/#...#/.####/....#/.###.',
      'z': '...../...../#####/...#./..#../.#.../#####',
      '0': '.###./#...#/#..##/#.#.#/##..#/#...#/.###.',
      '1': '.#./##./.#./.#./.#./.#./###',
      '2': '.###./#...#/....#/...#./..#../.#.../#####',
      '3': '####./....#/....#/.###./....#/....#/####.',
      '4': '...#./..##./.#.#./#..#./#####/...#./...#.',
      '5': '#####/#..../####./....#/....#/#...#/.###.',
      '6': '.###./#..../#..../####./#...#/#...#/.###.',
      '7': '#####/....#/...#./..#../.#.../.#.../.#...',
      '8': '.###./#...#/#...#/.###./#...#/#...#/.###.',
      '9': '.###./#...#/#...#/.####/....#/....#/.###.',
      ' ': '.../.../.../.../.../.../...',
      '.': '././././././#',
      ',': '../../../../../.#/.#/#.',
      ':': '././#/././#/.',
      '!': '#/#/#/#/#/./#',
      '?': '.###./#...#/....#/...#./..#../...../..#..',
      '-': '..../..../..../####/..../..../....',
      '–': '..../..../..../####/..../..../....',
      '—': '....../....../....../######/....../....../......',
      '+': '...../..#../..#../#####/..#../..#../.....',
      '=': '..../..../####/..../####/..../....',
      '/': '....#/....#/...#./..#../.#.../#..../#....',
      '#': '.#.#./.#.#./#####/.#.#./#####/.#.#./.#.#.',
      '♯': '.#.#./.#.#./#####/.#.#./#####/.#.#./.#.#.',
      '♭': '#.../#.../#.../###./#..#/#.#./##..',
      '(': '..#/.#./#../#../#../.#./..#',
      ')': '#../.#./..#/..#/..#/.#./#..',
      '\'': '#/#/./././././.',
      '"': '#.#/#.#/.../.../.../.../...',
      '&': '.##../#..#./#.#../.#.../#.#.#/#..#./.##.#',
      '°': '.##./#..#/#..#/.##./..../..../....',
      'ø': '...../....#/.####/#..##/#.#.#/##..#/####.',
      '·': './././#/././.',
      '←': '...../..#../.#.../#####/.#.../..#../.....',
      '→': '...../..#../...#./#####/...#./..#../.....',
      '%': '##..#/##..#/...#./..#../.#.../#..##/#..##',
      '_': '...../...../...../...../...../...../#####',
      '►': '#.../##../###./####/###./##../#...',
      '◄': '...#/..##/.###/####/.###/..##/...#',
      '\u25a1': '#####/#...#/#...#/#...#/#...#/#...#/#####',
    };
    const TOP = 3; // rows reserved above the cap height for accents
    const H = 12;  // total cell height (3 accent + 7 cap + 2 descender)
    const G = {};
    Object.keys(RAW).forEach((ch) => {
      const rows = RAW[ch].split('/');
      G[ch] = { w: rows[0].length, rows };
    });
    const MARKS = {
      '\u0301': { rows: ['.#', '#.'], align: 'ceil' },                   // acute
      '\u0300': { rows: ['#.', '.#'], align: 'floor' },                  // grave
      '\u0302': { rows: ['.#.', '#.#'], align: 'floor' },                // circumflex
      '\u0303': { rows: ['.##.#', '#..#.'], align: 'floor', thin: true }, // tilde
      '\u0308': { rows: ['...', '#.#'], align: 'floor' },                // diaeresis
      '\u0327': { rows: ['.#.', '##.'], align: 'floor', below: true },   // cedilla
    };

    function glyphFor(base, hasAbove) {
      if (base === 'i' && hasAbove) return G['ı'];
      return G[base] || G[base.toUpperCase()] || G['\u25a1'];
    }

    /** Lays out a string; returns { w, px: [x, y, ...] } in font pixels (flat array). */
    function layout(text, bold) {
      const px = [];
      let x = 0;
      let first = true;
      for (const raw of String(text)) {
        const parts = raw.normalize ? raw.normalize('NFD') : raw;
        const chars = Array.from(parts);
        const base = chars[0];
        const marks = chars.slice(1).filter((m) => MARKS[m]);
        const hasAbove = marks.some((m) => !MARKS[m].below);
        const g = glyphFor(base, hasAbove);
        if (!first) x += 1;
        first = false;
        const put = (gx, gy) => { px.push(x + gx, gy); if (bold) px.push(x + gx + 1, gy); };
        for (let r = 0; r < g.rows.length; r++) {
          const row = g.rows[r];
          for (let c = 0; c < row.length; c++) if (row.charCodeAt(c) === 35) put(c, TOP + r);
        }
        const upper = base !== base.toLowerCase() || /[0-9]/.test(base);
        marks.forEach((m) => {
          const mk = MARKS[m];
          const thin = bold && mk.thin;
          const mw = mk.rows[0].length + (bold && !thin ? 1 : 0);
          const gw = g.w + (bold ? 1 : 0);
          const off = mk.align === 'ceil' ? Math.ceil((gw - mw) / 2) : Math.floor((gw - mw) / 2);
          const y0 = mk.below ? TOP + 7 : (upper ? 0 : 2);
          mk.rows.forEach((row, r) => {
            for (let c = 0; c < row.length; c++) {
              if (row[c] !== '#') continue;
              if (thin) px.push(x + off + c, y0 + r); else put(off + c, y0 + r);
            }
          });
        });
        x += g.w + (bold ? 1 : 0);
      }
      return { w: x, px };
    }

    function measure(text, bold) { return layout(text, bold).w; }

    const N8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

    /**
     * Draws text at device-pixel position (x0, y0) with u device pixels per font pixel.
     * o: { fill: color | color[] (per row, length H), bold, outline: color, shadow: color }
     */
    function draw(g, text, x0, y0, u, o) {
      const L = layout(text, o.bold);
      const p = L.px;
      if (o.shadow) {
        g.fillStyle = o.shadow;
        const ring = o.outline ? N8.concat([[0, 0]]) : [[0, 0]];
        for (let i = 0; i < p.length; i += 2) {
          for (const d of ring) g.fillRect(x0 + (p[i] + d[0] + 1) * u, y0 + (p[i + 1] + d[1] + 1) * u, u, u);
        }
      }
      if (o.outline) {
        g.fillStyle = o.outline;
        for (let i = 0; i < p.length; i += 2) {
          for (const d of N8) g.fillRect(x0 + (p[i] + d[0]) * u, y0 + (p[i + 1] + d[1]) * u, u, u);
        }
      }
      const rowColors = Array.isArray(o.fill) ? o.fill : null;
      if (!rowColors) g.fillStyle = o.fill || '#fff';
      for (let i = 0; i < p.length; i += 2) {
        if (rowColors) g.fillStyle = rowColors[Math.min(rowColors.length - 1, p[i + 1])];
        g.fillRect(x0 + p[i] * u, y0 + p[i + 1] * u, u, u);
      }
      return L.w;
    }

    return { H, TOP, layout, measure, draw };
  })();

  /**
   * Paints lines of pixel text into a canvas, sized for crisp output on any devicePixelRatio.
   * lines: array of strings, or arrays of segments [{ t, fill }].
   */
  function paintPixelText(canvas, lines, o) {
    const dpr = window.devicePixelRatio || 1;
    const u = Math.max(1, Math.round(o.scale * dpr));
    const pad = o.outline ? 1 : 0;
    const extra = o.shadow ? 1 : 0;
    const gap = o.lineGap == null ? 1 : o.lineGap;
    const segLines = lines.map((l) => (typeof l === 'string' ? [{ t: l, fill: o.fill }] : l));
    const widths = segLines.map((segs) => segs.reduce((w, s, i) => w + PixelFont.measure(s.t, o.bold) + (i ? 1 : 0), 0));
    const maxW = Math.max(1, ...widths);
    const top = o.trimTop || 0;
    const lineH = PixelFont.H + gap - top;
    const wF = maxW + pad * 2 + extra;
    const hF = segLines.length * lineH - gap + pad * 2 + extra;
    canvas.width = wF * u;
    canvas.height = hF * u;
    canvas.style.width = (canvas.width / dpr) + 'px';
    canvas.style.height = (canvas.height / dpr) + 'px';
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, canvas.width, canvas.height);
    segLines.forEach((segs, i) => {
      let x = pad + (o.align === 'center' ? Math.floor((maxW - widths[i]) / 2) : 0);
      const y = pad + i * lineH - top;
      segs.forEach((s, si) => {
        if (si) x += 1;
        x += PixelFont.draw(g, s.t, x * u, y * u, u, { fill: s.fill || o.fill, bold: o.bold, outline: o.outline, shadow: o.shadow });
      });
    });
    return { wCss: canvas.width / dpr, hCss: canvas.height / dpr };
  }

  /** Greedy word wrap using pixel-font metrics. */
  function wrapPixel(text, maxW, bold) {
    const words = String(text).split(/\s+/).filter(Boolean);
    const lines = [];
    let cur = '';
    words.forEach((w) => {
      const t = cur ? cur + ' ' + w : w;
      if (!cur || PixelFont.measure(t, bold) <= maxW) cur = t;
      else { lines.push(cur); cur = w; }
    });
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  }

  // =====================================================================================
  // Constants & helpers
  // =====================================================================================
  const DEFAULT_SEED = 'aurora';
  const TAIL_SEC = 2;
  const FADE = 0.012;
  const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const TONIC_LABELS = ['C · Dó', 'C♯/D♭ · Dó♯', 'D · Ré', 'D♯/E♭ · Mi♭', 'E · Mi', 'F · Fá', 'F♯/G♭ · Fá♯',
    'G · Sol', 'G♯/A♭ · Lá♭', 'A · Lá', 'A♯/B♭ · Si♭', 'B · Si'];
  const BLACK = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];
  const SECTION_COLORS = {
    intro: '#38e8ff', A: '#ff4fa3', B: '#ffd84a', C: '#5cff9d', bridge: '#b08bff', breakdown: '#ff9a3c', outro: '#6f9bff',
  };
  const SECTION_SHORT = { intro: 'Int', A: 'A', B: 'B', C: 'C', bridge: 'Pnt', breakdown: 'Qbr', outro: 'Fim' };
  const EXTRA_COLORS = ['#ff6b6b', '#7cf2ff', '#f5ff6b', '#6bffb8', '#ff9ef0', '#b0ff6b', '#6b9dff', '#ffc46b'];
  const ROLE_COLORS = {
    lead: '#ff5ea8', counter: '#ffd84a', harmony: '#5cff9d', arp: '#38e8ff', bass: '#ff9a3c', drums: '#c9b8ff', pad: '#9d7bff',
  };
  const ROLE_Z = { pad: 0, harmony: 1, bass: 2, arp: 3, counter: 4, lead: 5 };
  const FUNC_LABELS = { T: 'Tônica', PD: 'Pré-dominante', D: 'Dominante', X: 'Cromático' };
  const SEED_NOUNS = ['dragao', 'castelo', 'floresta', 'cristal', 'oceano', 'estrela', 'cometa', 'vulcao', 'templo',
    'lua', 'aurora', 'caverna', 'pirata', 'fenix', 'golem', 'reino', 'ilha', 'deserto', 'geleira', 'nebulosa', 'farol',
    'espada', 'escudo', 'mago', 'cavaleiro', 'tesouro', 'torre', 'jardim', 'tempestade', 'pixel', 'cartucho', 'nave',
    'robo', 'ninja', 'slime', 'coruja', 'raposa', 'trovao', 'portal', 'runa', 'labirinto', 'cidadela', 'mina', 'pantano'];
  const SEED_ADJS = ['azul', 'lunar', 'solar', 'veloz', 'feliz', 'gentil', 'sutil', 'real', 'audaz', 'celeste', 'verde',
    'alegre', 'nobre', 'breve', 'selvagem', 'colossal', 'ancestral', 'glacial', 'astral', 'imortal', 'tenaz', 'feroz',
    'jovial', 'leal', 'voraz', 'rebelde', 'errante', 'brilhante', 'gigante', 'distante', 'radiante', 'carmesim',
    'turquesa', 'violeta', 'cinza', 'polar', 'fiel', 'fugaz', 'febril', 'digital'];

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  function hexToRgb(h) {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(a, b, t) {
    const A = hexToRgb(a), B = hexToRgb(b);
    const c = A.map((v, i) => Math.round(v + (B[i] - v) * t));
    return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  }
  function rgba(hex, a) { const c = hexToRgb(hex); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }
  function fmtTime(sec) {
    sec = Math.max(0, Math.floor(sec + 1e-6));
    return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
  }
  function slug(s) {
    return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'musica';
  }
  function prettyRoman(r) { return String(r || '').replace(/(^|\/)b/g, '$1♭').replace(/#/g, '♯'); }
  function prettySymbol(s) { return String(s || '').replace(/^([A-G])b/, '$1♭').replace(/^([A-G])#/, '$1♯'); }
  function pixelRoman(r) { return String(r || '').replace(/(^|\/)b/g, '$1♭'); }
  function pixelSymbol(s) { return String(s || '').replace(/^([A-G])b/, '$1♭'); }
  function sectionColor(name, i) { return SECTION_COLORS[name] || EXTRA_COLORS[i % EXTRA_COLORS.length]; }
  function lowerBound(notes, tick) {
    let lo = 0, hi = notes.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (notes[m].tick < tick) lo = m + 1; else hi = m; }
    return lo;
  }
  function lastStartAtOrBefore(arr, tick, key) {
    let lo = 0, hi = arr.length - 1, ans = -1;
    while (lo <= hi) {
      const m = (lo + hi) >> 1;
      if (arr[m][key] <= tick) { ans = m; lo = m + 1; } else hi = m - 1;
    }
    return ans;
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  function prefGet(k, d) { try { const v = localStorage.getItem('c16.' + k); return v == null ? d : v; } catch (e) { return d; } }
  function prefSet(k, v) { try { localStorage.setItem('c16.' + k, String(v)); } catch (e) { /* storage unavailable */ } }

  // =====================================================================================
  // DOM
  // =====================================================================================
  const $ = (id) => document.getElementById(id);
  const el = {
    form: $('compose-form'), seed: $('seed'), dice: $('dice'), style: $('style'), length: $('length'),
    tonic: $('tonic'), mode: $('mode'), styleDesc: $('style-desc'), bpm: $('bpm'), bpmAuto: $('bpm-auto'),
    bpmOut: $('bpm-out'), cx: $('complexity'), cxOut: $('cx-out'), options: $('options'),
    generate: $('generate'), copyLink: $('copy-link'),
    wav: $('dl-wav'), mid: $('dl-mid'), json: $('dl-json'),
    logo: $('logo-canvas'), brand: document.querySelector('.logo'),
    songTitle: $('song-title'), titleCanvas: $('title-canvas'), titleText: $('song-title-text'),
    mStyle: $('m-style'), mKey: $('m-key'), mBpm: $('m-bpm'), mTs: $('m-ts'), mDur: $('m-dur'), mLoop: $('m-loop'),
    rollWrap: $('roll-wrap'), roll: $('roll'),
    secRow: $('sec-row'), loopBracket: $('loop-bracket'),
    seek: $('seek'), seekFill: $('seek-fill'), seekHead: $('seek-head'), seekLoop: $('seek-loop'),
    play: $('play'), stop: $('stop'), loop: $('loop'), vol: $('volume'), tCur: $('t-cur'), tTot: $('t-tot'),
    progress: $('progress'), progressFill: $('progress-fill'), progressText: $('progress-text'),
    status: $('status'), error: $('error'), fp: $('fp'),
    chordBox: $('chord-box'), chordRoman: $('chord-roman'), chordSymbol: $('chord-symbol'), chordText: $('chord-text'),
    chordFunc: $('chord-func'), chordSec: $('chord-sec'), chordNext: $('chord-next'),
    scopeWrap: $('scope-wrap'), scope: $('scope'),
    channels: $('channels'), prog: $('prog'),
  };

  // =====================================================================================
  // State
  // =====================================================================================
  const S = {
    modulesOk: false,
    params: null,          // UI params of the current song (may contain 'auto')
    song: null,
    idx: null,             // derived indices for drawing
    fingerprint: '',
    result: null,          // RenderResult
    renderToken: null,
    rerenderTimer: 0,
    state: 'loading',
    // audio
    ctx: null, master: null, analyser: null, scopeBuf: null,
    buffer: null, bufferFor: null, bufferKey: '',
    source: null, srcGain: null,
    playing: false, offset: 0,
    startTime: 0, startPos: 0, anchorTime: 0, anchorPos: 0,
    srcLoop: false, loopLS: 0, loopLE: 0,
    srcPatched: false, patchLS: 0, patchLE: 0,   // loop-mode buffer: [patchLE, ...) is a copy of the loop body
    loopOn: prefGet('loop', '1') !== '0',
    volume: clamp(parseFloat(prefGet('volume', '0.8')) || 0.8, 0, 1),
    autoPlay: false, everPlayed: false,
    // mixer
    mute: {}, solo: {}, effMutes: {},
    // visuals
    raf: 0, lastFrame: 0, dragging: false, dragPos: 0,
    curSection: -2, curChord: -2, lastSecText: '', lastAria: -1,
    roll: null, scope: null, secEls: [], chEls: [], progEls: [],
    sizes: {}, layoutPending: false, spriteCache: new Map(),
  };

  // =====================================================================================
  // Module data
  // =====================================================================================
  const STYLES = () => (Composer && Composer.STYLES) || {};
  const LENGTHS = () => (Composer && Composer.LENGTHS) || {};
  const MODES = () => (Theory && Theory.MODES) || {};
  const heptaModes = () => Object.keys(MODES()).filter((m) => MODES()[m] && MODES()[m].heptatonic);
  const lengthIds = () => Object.keys(LENGTHS());
  const defaultLength = () => (LENGTHS().medium ? 'medium' : lengthIds()[0] || 'medium');
  function instLabel(key) {
    const I = Synth && Synth.INSTRUMENTS;
    return I && I[key] && I[key].label ? I[key].label : key;
  }
  function styleLabel(id) { const s = STYLES()[id]; return s ? s.label : id; }
  function keyNameSafe(tonic, mode) {
    try { if (Theory && Theory.keyName) return Theory.keyName(tonic, mode); } catch (e) { /* fall through */ }
    const m = MODES()[mode];
    return FLAT_NAMES[((tonic % 12) + 12) % 12] + ' ' + (m ? m.label : mode);
  }
  function tickToSec(t) { return S.song ? t / S.song.ticksPerBeat * 60 / S.song.bpm : 0; }
  function secToTick(s) { return S.song ? s * S.song.bpm / 60 * S.song.ticksPerBeat : 0; }
  function totalSec() {
    if (S.result) return S.result.durationSec || S.result.length / S.result.sampleRate;
    return S.song ? S.song.durationSec + TAIL_SEC : 0;
  }

  function checkModules() {
    const missing = [];
    if (!RNG) missing.push('js/rng.js');
    if (!Theory) missing.push('js/theory.js');
    if (!Composer || typeof Composer.compose !== 'function') missing.push('js/composer.js');
    if (!Synth || typeof Synth.render !== 'function') missing.push('js/synth.js');
    return missing;
  }

  // =====================================================================================
  // Params, controls & URL hash
  // =====================================================================================
  function normalizeParams(p) {
    p = p || {};
    const out = { seed: DEFAULT_SEED, style: 'auto', tonic: 'auto', mode: 'auto', bpm: 'auto', length: defaultLength(), complexity: 0.5 };
    if (typeof p.seed === 'string' && p.seed.trim()) out.seed = p.seed.trim().slice(0, 64);
    if (p.style === 'auto' || (p.style && STYLES()[p.style])) out.style = p.style;
    if (p.tonic !== 'auto' && p.tonic !== undefined && p.tonic !== null && p.tonic !== '') {
      const t = Number(p.tonic);
      if (Number.isInteger(t) && t >= 0 && t <= 11) out.tonic = t;
    }
    if (p.mode && heptaModes().indexOf(p.mode) >= 0) out.mode = p.mode;
    if (p.bpm !== 'auto' && p.bpm !== undefined && p.bpm !== null && p.bpm !== '') {
      const b = Math.round(Number(p.bpm));
      if (Number.isFinite(b)) out.bpm = clamp(b, 60, 200);
    }
    if (p.length && LENGTHS()[p.length]) out.length = p.length;
    if (p.complexity !== undefined && p.complexity !== null && p.complexity !== '') {
      const c = Number(p.complexity);
      if (Number.isFinite(c)) out.complexity = Math.round(clamp(c, 0, 1) * 100) / 100;
    }
    return out;
  }

  function paramsToHash(p) {
    return '#seed=' + encodeURIComponent(p.seed) +
      '&style=' + p.style +
      '&tonic=' + (p.tonic === 'auto' ? 'auto' : FLAT_NAMES[p.tonic]) +
      '&mode=' + p.mode +
      '&bpm=' + p.bpm +
      '&length=' + p.length +
      '&complexity=' + Number(p.complexity).toFixed(2);
  }

  function parseHash(str) {
    const s = String(str || '').replace(/^[#?]/, '');
    if (!s) return null;
    let q;
    try { q = new URLSearchParams(s); } catch (e) { return null; }
    if (!q.has('seed') && !q.has('style') && !q.has('tonic') && !q.has('mode')) return null;
    let tonic = 'auto';
    const tr = q.get('tonic') != null ? q.get('tonic') : q.get('key');
    if (tr != null && tr !== 'auto') {
      if (/^\d+$/.test(tr)) tonic = parseInt(tr, 10);
      else {
        const nm = tr.replace('♯', '#').replace('♭', 'b').toLowerCase();
        let i = FLAT_NAMES.findIndex((n) => n.toLowerCase() === nm);
        if (i < 0) i = SHARP_NAMES.findIndex((n) => n.toLowerCase() === nm);
        if (i >= 0) tonic = i;
      }
    }
    const bpmRaw = q.get('bpm');
    return normalizeParams({
      seed: q.get('seed') || '',
      style: q.get('style') || 'auto',
      tonic,
      mode: q.get('mode') || 'auto',
      bpm: bpmRaw == null || bpmRaw === 'auto' ? 'auto' : bpmRaw,
      length: q.get('length') || undefined,
      complexity: q.has('complexity') ? q.get('complexity') : undefined,
    });
  }

  function writeHash(p) {
    const h = paramsToHash(p);
    if (location.hash === h) return;
    try { history.replaceState(null, '', h); } catch (e) {
      try { location.replace(h); } catch (e2) { /* ignore */ }
    }
  }

  function option(value, text) {
    const o = document.createElement('option');
    o.value = value;
    o.textContent = text;
    return o;
  }

  function populateControls() {
    el.style.textContent = '';
    el.style.appendChild(option('auto', 'Auto'));
    Object.keys(STYLES()).forEach((id) => el.style.appendChild(option(id, STYLES()[id].label || id)));
    el.length.textContent = '';
    lengthIds().forEach((id) => el.length.appendChild(option(id, LENGTHS()[id].label || id)));
    el.tonic.textContent = '';
    el.tonic.appendChild(option('auto', 'Auto'));
    TONIC_LABELS.forEach((t, i) => el.tonic.appendChild(option(String(i), t)));
    el.mode.textContent = '';
    el.mode.appendChild(option('auto', 'Auto'));
    heptaModes().forEach((m) => el.mode.appendChild(option(m, MODES()[m].label || m)));
  }

  function readControls() {
    return normalizeParams({
      seed: el.seed.value,
      style: el.style.value,
      tonic: el.tonic.value === 'auto' ? 'auto' : parseInt(el.tonic.value, 10),
      mode: el.mode.value,
      bpm: el.bpmAuto.checked ? 'auto' : el.bpm.value,
      length: el.length.value,
      complexity: el.cx.value,
    });
  }

  function writeControls(p) {
    el.seed.value = p.seed;
    el.style.value = p.style;
    el.tonic.value = p.tonic === 'auto' ? 'auto' : String(p.tonic);
    el.mode.value = p.mode;
    el.length.value = p.length;
    el.bpmAuto.checked = p.bpm === 'auto';
    if (p.bpm !== 'auto') el.bpm.value = p.bpm;
    el.bpm.disabled = p.bpm === 'auto';
    el.cx.value = p.complexity;
    const custom = p.style !== 'auto' || p.tonic !== 'auto' || p.mode !== 'auto' || p.bpm !== 'auto' ||
      p.length !== defaultLength() || p.complexity !== 0.5;
    if (custom) el.options.open = true;
    refreshControlLabels();
  }

  function setFill(input) {
    const min = parseFloat(input.min) || 0, max = parseFloat(input.max) || 1;
    const f = (parseFloat(input.value) - min) / (max - min) * 100;
    input.style.setProperty('--fill', clamp(f, 0, 100).toFixed(1) + '%');
  }

  function refreshControlLabels() {
    const rp = S.song && S.song.params;
    if (el.bpmAuto.checked) {
      el.bpmOut.textContent = rp ? `Auto · ${Math.round(rp.bpm)} BPM` : 'Auto';
      if (rp) el.bpm.value = clamp(Math.round(rp.bpm), 60, 200);
    } else {
      el.bpmOut.textContent = `${el.bpm.value} BPM`;
    }
    el.bpm.disabled = el.bpmAuto.checked;
    el.cxOut.textContent = Math.round(parseFloat(el.cx.value) * 100) + '%';
    [el.bpm, el.cx, el.vol].forEach(setFill);
    // "Auto (resolved)" option labels
    const setAuto = (sel, txt) => {
      const o = sel.querySelector('option[value="auto"]');
      if (o) o.textContent = txt ? `Auto (${txt})` : 'Auto';
    };
    if (S.song) {
      setAuto(el.style, styleLabel(S.song.style));
      setAuto(el.tonic, String(S.song.keyName || '').split(' ')[0] || FLAT_NAMES[S.song.tonic]);
      setAuto(el.mode, MODES()[S.song.mode] ? MODES()[S.song.mode].label : S.song.mode);
    }
    // style description
    const v = el.style.value;
    const st = STYLES();
    if (v === 'auto') {
      const r = S.song && st[S.song.style];
      el.styleDesc.textContent = r ? `A semente escolheu “${r.label}”: ${r.description || ''}` : 'Auto: a semente escolhe o estilo.';
    } else {
      el.styleDesc.textContent = (st[v] && st[v].description) || '';
    }
    markDirty();
  }

  function markDirty() {
    if (!S.params) return;
    const dirty = paramsToHash(readControls()) !== paramsToHash(S.params);
    el.generate.classList.toggle('is-dirty', dirty);
    el.generate.title = dirty ? 'Opções alteradas: gere para ouvir' : 'Gerar (Enter)';
  }

  function randomSeed() {
    const r = (n) => {
      try {
        if (window.crypto && crypto.getRandomValues) { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; }
      } catch (e) { /* fall back */ }
      return Math.floor(Math.random() * n);
    };
    return SEED_NOUNS[r(SEED_NOUNS.length)] + '-' + SEED_ADJS[r(SEED_ADJS.length)] + '-' + String(r(100)).padStart(2, '0');
  }

  // =====================================================================================
  // Status / errors / progress
  // =====================================================================================
  function setState(s) {
    S.state = s;
    document.body.dataset.state = s;
    updateTransportUI();
  }
  function setStatus(msg) { el.status.textContent = msg || ''; }
  function clearError() { el.error.hidden = true; el.error.textContent = ''; }
  function showError(msg, err) {
    if (err) console.error('[Compositor 16-bit]', err);
    el.error.textContent = '⚠ ' + msg;
    el.error.hidden = false;
  }
  function showProgress(f, label) {
    el.progress.hidden = false;
    const pct = Math.round(clamp(f, 0, 1) * 100);
    el.progressFill.style.width = `calc(${pct}% - ${pct ? 6 * pct / 100 : 0}px)`;
    el.progressText.textContent = `${label || 'Sintetizando'}… ${pct}%`;
    el.progress.setAttribute('aria-valuenow', String(pct));
  }
  function hideProgress() { el.progress.hidden = true; }

  // =====================================================================================
  // Compose & render
  // =====================================================================================
  function generate(opts) {
    opts = opts || {};
    if (!S.modulesOk) return;
    if (!el.seed.value.trim()) el.seed.value = randomSeed();
    const p = readControls();
    writeControls(p);
    writeHash(p);
    if (opts.user) ensureContext();
    composeAndRender(p, { autoplay: !!opts.user && !!S.ctx });
  }

  async function composeAndRender(p, opts) {
    cancelRender();
    clearTimeout(S.rerenderTimer);
    S.rerenderTimer = 0;
    stopPlayback(true);
    clearError();
    S.params = p;
    S.autoPlay = !!opts.autoplay;
    setState('composing');
    setStatus('Compondo…');
    showProgress(0, 'Compondo');
    await wait(20); // let the status paint before the synchronous composition
    if (S.params !== p) return;
    let song;
    try {
      song = Composer.compose({
        seed: p.seed, style: p.style, tonic: p.tonic, mode: p.mode, bpm: p.bpm, length: p.length, complexity: p.complexity,
      });
      if (!song || !Array.isArray(song.channels) || !Array.isArray(song.sections)) throw new Error('Song inválida');
    } catch (e) {
      hideProgress();
      setState('error');
      setStatus('');
      showError('Não foi possível compor esta música. Tente outra semente ou outras opções.', e);
      return;
    }
    S.song = song;
    S.result = null;
    S.buffer = null;
    S.bufferFor = null;
    S.mute = {};
    S.solo = {};
    S.effMutes = {};
    S.offset = 0;
    try { S.fingerprint = RNG.fingerprint(JSON.stringify(song)); } catch (e) { S.fingerprint = '—'; }
    showSong(song);
    refreshControlLabels();
    await renderAudio({ resume: false });
  }

  function cancelRender() {
    if (S.renderToken) S.renderToken.cancelled = true;
    S.renderToken = null;
  }

  async function renderAudio(opts) {
    cancelRender();
    S.rerenderTimer = 0;
    const song = S.song;
    if (!song) return;
    const token = { cancelled: false };
    S.renderToken = token;
    const resume = !!(opts && opts.resume);
    setState(S.result ? 'ready' : 'rendering');
    const label = resume ? 'Re-sintetizando' : 'Sintetizando';
    setStatus(resume ? 'Re-sintetizando com o novo mix de canais…' : 'Sintetizando o áudio…');
    showProgress(0, label);
    let result;
    try {
      result = await Synth.render(song, {
        mutes: Object.assign({}, S.effMutes),
        tailSec: TAIL_SEC,
        cancel: token,
        onProgress: (f) => { if (S.renderToken === token) showProgress(f, label); },
      });
    } catch (e) {
      if (token.cancelled || (e && e.message === 'cancelled')) return;
      if (S.renderToken === token) S.renderToken = null;
      hideProgress();
      setState(S.result ? 'ready' : 'error');
      setStatus('');
      showError('O sintetizador falhou ao gerar o áudio. Tente gerar de novo ou escolha outra semente.', e);
      return;
    }
    if (token.cancelled || S.renderToken !== token || S.song !== song) return;
    S.renderToken = null;
    if (!result || !result.left || !result.right || !result.length) {
      hideProgress();
      setState('error');
      showError('O sintetizador devolveu um áudio vazio.', new Error('empty render result'));
      return;
    }
    S.result = result;
    hideProgress();
    layoutTimeline();
    el.tTot.textContent = fmtTime(totalSec());
    setState('ready');
    if (resume && S.playing && S.ctx) {
      // Swap to the new mix at the same position (short crossfade).
      const now = S.ctx.currentTime;
      const pos = clamp(sourcePosAt(now), 0, totalSec());
      const inCopy = inPatchedCopy(now);
      stopSource(true);
      startSource(pos, true, inCopy);
      setStatus('Mix atualizado.');
    } else if (S.autoPlay && S.ctx) {
      S.autoPlay = false;
      play();
    } else {
      setStatus(resume ? 'Mix atualizado.' : 'Pronto! Aperte ▶ Tocar (ou Espaço).');
    }
    updateTransportUI();
    requestDraw();
  }

  // =====================================================================================
  // Song display
  // =====================================================================================
  function prepareSong(song) {
    const used = new Set();
    const chans = song.channels.map((ch, i) => {
      let color = ROLE_COLORS[ch.role];
      if (!color || used.has(color)) color = EXTRA_COLORS.find((c) => !used.has(c)) || '#ffffff';
      used.add(color);
      const notes = Array.isArray(ch.notes) ? ch.notes : [];
      let maxDur = 0, minP = 127, maxP = 0;
      for (const n of notes) {
        if (n.dur > maxDur) maxDur = n.dur;
        if (n.midi < minP) minP = n.midi;
        if (n.midi > maxP) maxP = n.midi;
      }
      return {
        ch, i, id: ch.id, color, notes, maxDur, minP, maxP,
        isDrum: ch.role === 'drums',
        sustained: ch.role === 'pad' || ch.role === 'harmony',
        dim: mix(color, '#05040f', 0.55), mid: mix(color, '#05040f', 0.3),
        hot: mix(color, '#ffffff', 0.6), glow: rgba(color, 0.33), muted: mix(color, '#05040f', 0.82),
        z: ROLE_Z[ch.role] != null ? ROLE_Z[ch.role] : 6,
        level: 0, shown: -1, meterEl: null,
      };
    });
    let minP = 127, maxP = 0;
    chans.forEach((c) => { if (!c.isDrum && c.notes.length) { minP = Math.min(minP, c.minP); maxP = Math.max(maxP, c.maxP); } });
    if (minP > maxP) { minP = 48; maxP = 84; }
    minP -= 2; maxP += 2;
    const chords = [];
    song.sections.forEach((s, si) => (s.chords || []).forEach((c, ci) => {
      chords.push({ c, si, ci, start: c.startTick, end: c.startTick + c.durTicks });
    }));
    chords.sort((a, b) => a.start - b.start);
    const ts = Array.isArray(song.timeSig) ? song.timeSig : [4, 4];
    const beatTicks = ts[1] === 8 && ts[0] % 3 === 0 ? song.ticksPerBeat * 1.5 : song.ticksPerBeat * 4 / ts[1];
    const secColors = song.sections.map((s, i) => sectionColor(s.name, i));
    return {
      chans,
      drawOrder: chans.filter((c) => !c.isDrum).sort((a, b) => a.z - b.z || a.i - b.i),
      drums: chans.filter((c) => c.isDrum),
      minP, maxP, chords, beatTicks, secColors,
      secBand: secColors.map((c) => mix(c, '#05040f', 0.72)),
    };
  }

  function showSong(song) {
    S.idx = prepareSong(song);
    S.curSection = -2;
    S.curChord = -2;
    el.titleText.textContent = song.title || 'Sem título';
    document.title = (song.title ? song.title + ' · ' : '') + 'Compositor 16-bit';
    paintTitle();
    el.mStyle.textContent = styleLabel(song.style);
    el.mKey.textContent = song.keyName || keyNameSafe(song.tonic, song.mode);
    el.mBpm.textContent = Math.round(song.bpm) + ' BPM';
    el.mTs.textContent = (song.timeSig || [4, 4]).join('/');
    el.mDur.textContent = fmtTime(song.durationSec);
    el.mLoop.textContent = song.loop ? fmtTime(tickToSec(song.loop.startTick)) + '–' + fmtTime(tickToSec(song.loop.endTick)) : 'música toda';
    el.mStyle.title = el.mStyle.textContent;
    el.mKey.title = el.mKey.textContent;
    const fp = String(S.fingerprint);
    el.fp.textContent = fp.length === 16 ? fp.replace(/(.{4})(?=.)/g, '$1·') : fp;
    el.fp.title = 'RNG.fingerprint(JSON.stringify(song))';
    buildTimeline();
    buildChannels();
    buildProgressions();
    el.tTot.textContent = fmtTime(totalSec());
    el.tCur.textContent = fmtTime(0);
    requestDraw();
  }

  // ---- Title / logo ----
  const TITLE_ROWS = ['#fff8dc', '#fff8dc', '#fff8dc', '#fffbe6', '#fff09a', '#ffd84a', '#ffb43c', '#ff8a3c', '#ff5f7e', '#ff4fa3', '#e03c9a', '#c02a8a'];
  const LOGO_A = ['#ffffff', '#ffffff', '#ffffff', '#ffffff', '#e2fbff', '#b8f8ff', '#7ff0ff', '#38e8ff', '#5ab8ff', '#8a8cff', '#9d7bff', '#9d7bff'];
  const LOGO_B = ['#fff8dc', '#fff8dc', '#fff8dc', '#fff3b0', '#ffe06a', '#ffd84a', '#ffaa3c', '#ff7a5c', '#ff5c8c', '#ff4fa3', '#ff4fa3', '#ff4fa3'];
  const ROMAN_ROWS = ['#effdff', '#effdff', '#effdff', '#ffffff', '#d4fbff', '#9ff4ff', '#5eeaff', '#38d6ff', '#2fb4ff', '#3a8cff', '#5a6cff', '#6a5cff'];

  function paintLogo() {
    const w = el.brand ? el.brand.clientWidth : 320;
    if (!w) return;
    const segs = [{ t: 'COMPOSITOR', fill: LOGO_A }, { t: ' 16-BIT', fill: LOGO_B }];
    const fontW = PixelFont.measure('COMPOSITOR', true) + 1 + PixelFont.measure(' 16-BIT', true) + 3;
    const dpr = window.devicePixelRatio || 1;
    let scale = 4;
    while (scale > 1 && fontW * Math.max(1, Math.round(scale * dpr)) / dpr > w) scale--;
    paintPixelText(el.logo, [segs], { scale, bold: true, outline: '#1b0d40', shadow: '#000000', trimTop: 2 });
  }

  function paintTitle() {
    const song = S.song;
    const box = el.songTitle;
    const w = box.clientWidth;
    if (!w) return;
    const text = (song ? song.title || 'Sem título' : 'Compositor 16-bit').toUpperCase();
    let chosen = null;
    for (let s = 5; s >= 2; s--) {
      const dpr = window.devicePixelRatio || 1;
      const cssPerPx = Math.max(1, Math.round(s * dpr)) / dpr;
      const maxW = Math.floor(w / cssPerPx) - 3;
      const lines = wrapPixel(text, maxW, true);
      const fits = lines.every((l) => PixelFont.measure(l, true) <= maxW);
      if (fits && lines.length <= (s >= 3 ? 2 : 3)) { chosen = { s, lines }; break; }
    }
    if (!chosen) {
      const dpr = window.devicePixelRatio || 1;
      chosen = { s: 2, lines: wrapPixel(text, Math.floor(w / (Math.max(1, Math.round(2 * dpr)) / dpr)) - 3, true) };
    }
    paintPixelText(el.titleCanvas, chosen.lines, { scale: chosen.s, fill: TITLE_ROWS, bold: true, outline: '#2a0b3f', shadow: '#000000', lineGap: 2 });
  }

  // ---- Timeline ----
  function buildTimeline() {
    const song = S.song;
    el.secRow.textContent = '';
    S.secEls = song.sections.map((s, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sec';
      const col = S.idx.secColors[i];
      b.style.setProperty('--c', col);
      b.style.setProperty('--cd', mix(col, '#0a0826', 0.74));
      const box = document.createElement('span');
      box.className = 'sec-box';
      const fill = document.createElement('span');
      fill.className = 'sec-fill';
      const txt = document.createElement('span');
      txt.className = 'sec-txt';
      box.appendChild(fill);
      box.appendChild(txt);
      b.appendChild(box);
      const st = tickToSec(s.startTick);
      b.setAttribute('aria-label', `Ir para ${s.label} (${fmtTime(st)})`);
      b.title = `${s.label} · ${fmtTime(st)}`;
      b.addEventListener('click', () => {
        seek(tickToSec(s.startTick) + 0.0005);
        setStatus(`${s.label} (${fmtTime(st)})`);
      });
      el.secRow.appendChild(b);
      return { el: b, fill, txt, s, label: s.label || s.name, short: SECTION_SHORT[s.name] || String(s.label || s.name).slice(0, 3), shownText: null };
    });
    const tail = document.createElement('span');
    tail.className = 'sec sec-tail';
    tail.setAttribute('aria-hidden', 'true');
    tail.innerHTML = '<span class="sec-box"></span>';
    el.secRow.appendChild(tail);
    S.tailEl = tail;
    layoutTimeline();
  }

  function loopRegion() {
    const song = S.song;
    if (!song) return null;
    let ls, le;
    const r = S.result;
    if (r && r.loopStartSample != null && r.loopEndSample != null) {
      ls = r.loopStartSample / r.sampleRate;
      le = r.loopEndSample / r.sampleRate;
    } else if (song.loop) {
      ls = tickToSec(song.loop.startTick);
      le = tickToSec(song.loop.endTick);
    } else {
      ls = 0;
      le = song.durationSec;
    }
    if (!(le - ls > 0.25)) { ls = 0; le = song.durationSec; }
    return { ls, le, real: !!song.loop };
  }

  function layoutTimeline() {
    if (!S.song) return;
    const tot = totalSec() || 1;
    S.secEls.forEach((e) => {
      const st = tickToSec(e.s.startTick), len = tickToSec(e.s.lengthTicks);
      e.el.style.left = (st / tot * 100) + '%';
      e.el.style.width = (len / tot * 100) + '%';
    });
    const endSec = tickToSec(S.song.totalTicks);
    if (S.tailEl) {
      S.tailEl.style.left = (endSec / tot * 100) + '%';
      S.tailEl.style.width = Math.max(0, (tot - endSec) / tot * 100) + '%';
    }
    const lr = loopRegion();
    if (lr) {
      el.loopBracket.hidden = false;
      el.loopBracket.style.left = (lr.ls / tot * 100) + '%';
      el.loopBracket.style.width = ((lr.le - lr.ls) / tot * 100) + '%';
      el.seekLoop.style.left = (lr.ls / tot * 100) + '%';
      el.seekLoop.style.width = ((lr.le - lr.ls) / tot * 100) + '%';
      el.loopBracket.querySelector('span').textContent = lr.real ? '↺ loop' : '↺ música toda';
    } else {
      el.loopBracket.hidden = true;
    }
    applyLoopClasses();
    el.seek.setAttribute('aria-valuemax', String(Math.floor(tot)));
    fitSecLabels();
  }

  function applyLoopClasses() {
    el.loopBracket.classList.toggle('is-off', !S.loopOn);
    el.seekLoop.classList.toggle('is-off', !S.loopOn);
    el.loop.setAttribute('aria-pressed', S.loopOn ? 'true' : 'false');
  }

  function fitSecLabels() {
    const rowW = el.secRow.clientWidth;
    if (!rowW || !S.song) return;
    const tot = totalSec() || 1;
    S.secEls.forEach((e) => {
      const w = tickToSec(e.s.lengthTicks) / tot * rowW;
      let t = '';
      if (w >= e.label.length * 7.4 + 12) t = e.label;
      else if (w >= e.short.length * 7.4 + 8) t = e.short;
      if (t !== e.shownText) { e.txt.textContent = t; e.shownText = t; }
    });
  }

  // ---- Channels ----
  function buildChannels() {
    el.channels.textContent = '';
    S.chEls = S.idx.chans.map((c, i) => {
      const li = document.createElement('li');
      li.className = 'ch';
      li.style.setProperty('--c', c.color);
      const name = c.ch.name || c.ch.id;
      const sw = document.createElement('span');
      sw.className = 'ch-swatch';
      sw.setAttribute('aria-hidden', 'true');
      const info = document.createElement('span');
      info.className = 'ch-info';
      const nm = document.createElement('span');
      nm.className = 'ch-name';
      if (i < 8) {
        const num = document.createElement('span');
        num.className = 'ch-num';
        num.textContent = String(i + 1);
        num.setAttribute('aria-hidden', 'true');
        nm.appendChild(num);
      }
      nm.appendChild(document.createTextNode(name));
      const inst = document.createElement('span');
      inst.className = 'ch-inst';
      inst.textContent = instLabel(c.ch.instrument);
      info.appendChild(nm);
      info.appendChild(inst);
      const meter = document.createElement('span');
      meter.className = 'ch-meter';
      meter.setAttribute('aria-hidden', 'true');
      const mf = document.createElement('span');
      mf.className = 'ch-meter-fill';
      meter.appendChild(mf);
      const mute = document.createElement('button');
      mute.type = 'button';
      mute.className = 'btn btn-tog ch-mute';
      mute.textContent = 'M';
      mute.setAttribute('aria-pressed', 'false');
      mute.setAttribute('aria-label', `Mudo: ${name}`);
      mute.title = i < 8 ? `Mudo (${i + 1})` : 'Mudo';
      const solo = document.createElement('button');
      solo.type = 'button';
      solo.className = 'btn btn-tog ch-solo';
      solo.textContent = 'S';
      solo.setAttribute('aria-pressed', 'false');
      solo.setAttribute('aria-label', `Solo: ${name}`);
      solo.title = i < 8 ? `Solo (Shift+${i + 1})` : 'Solo';
      mute.addEventListener('click', () => toggleMute(c.id));
      solo.addEventListener('click', () => toggleSolo(c.id));
      li.append(sw, info, meter, mute, solo);
      el.channels.appendChild(li);
      c.meterEl = mf;
      c.shown = -1;
      return { li, mute, solo, c };
    });
  }

  function computeEffMutes() {
    const song = S.song;
    const m = {};
    if (!song) return m;
    const anySolo = song.channels.some((c) => S.solo[c.id]);
    song.channels.forEach((c) => { if (S.mute[c.id] || (anySolo && !S.solo[c.id])) m[c.id] = true; });
    return m;
  }

  function updateChannelUI() {
    S.chEls.forEach((e) => {
      e.mute.setAttribute('aria-pressed', S.mute[e.c.id] ? 'true' : 'false');
      e.solo.setAttribute('aria-pressed', S.solo[e.c.id] ? 'true' : 'false');
      e.li.classList.toggle('is-muted', !!S.effMutes[e.c.id]);
    });
  }

  function toggleMute(id) { if (!S.song) return; S.mute[id] = !S.mute[id]; mixChanged(); }
  function toggleSolo(id) { if (!S.song) return; S.solo[id] = !S.solo[id]; mixChanged(); }

  function mixChanged() {
    const before = JSON.stringify(S.effMutes);
    S.effMutes = computeEffMutes();
    updateChannelUI();
    requestDraw();
    if (JSON.stringify(S.effMutes) === before) return;
    cancelRender();
    clearTimeout(S.rerenderTimer);
    S.rerenderTimer = setTimeout(() => renderAudio({ resume: true }), 250);
    updateTransportUI();
  }

  // ---- Progressions ----
  function buildProgressions() {
    const song = S.song;
    el.prog.textContent = '';
    S.progEls = song.sections.map((s, si) => {
      const li = document.createElement('li');
      li.className = 'prog-row';
      li.style.setProperty('--c', S.idx.secColors[si]);
      const head = document.createElement('div');
      head.className = 'prog-head';
      const lab = document.createElement('span');
      lab.className = 'prog-label';
      lab.textContent = s.label || s.name;
      const time = document.createElement('span');
      time.className = 'prog-time';
      time.textContent = fmtTime(tickToSec(s.startTick));
      head.append(lab, time);
      if (s.tonic != null && s.mode && (s.tonic !== song.tonic || s.mode !== song.mode)) {
        const k = document.createElement('span');
        k.className = 'prog-key';
        k.textContent = '→ ' + keyNameSafe(s.tonic, s.mode);
        head.appendChild(k);
      }
      const ol = document.createElement('ol');
      ol.className = 'chips';
      ol.setAttribute('aria-label', `Acordes de ${s.label || s.name}`);
      const chips = (s.chords || []).map((c) => {
        const ch = document.createElement('li');
        ch.className = 'chip';
        const b = document.createElement('b');
        b.textContent = prettyRoman(c.roman);
        const sm = document.createElement('small');
        sm.textContent = prettySymbol(c.symbol);
        ch.append(b, sm);
        ch.title = `${prettySymbol(c.symbol)}${FUNC_LABELS[c.func] ? ' · ' + FUNC_LABELS[c.func] : ''}`;
        ol.appendChild(ch);
        return ch;
      });
      li.append(head, ol);
      el.prog.appendChild(li);
      return { el: li, chips };
    });
  }

  // =====================================================================================
  // Audio engine
  // =====================================================================================
  function ensureContext() {
    if (!S.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) {
        showError('Seu navegador não suporta Web Audio, então não dá para tocar aqui — mas você ainda pode baixar o WAV.');
        return null;
      }
      try { S.ctx = new AC(); } catch (e) { showError('Não foi possível iniciar o áudio do navegador.', e); return null; }
      S.master = S.ctx.createGain();
      S.master.gain.value = S.volume * S.volume;
      S.analyser = S.ctx.createAnalyser();
      S.analyser.fftSize = 2048;
      S.analyser.smoothingTimeConstant = 0;
      S.analyser.connect(S.master);
      S.master.connect(S.ctx.destination);
      S.scopeBuf = new Float32Array(S.analyser.fftSize);
      // iOS unlock: start a 1-sample silent buffer inside the user gesture.
      try {
        const b = S.ctx.createBuffer(1, 1, 22050);
        const src = S.ctx.createBufferSource();
        src.buffer = b;
        src.connect(S.ctx.destination);
        src.start(0);
      } catch (e) { /* ignore */ }
    }
    if (S.ctx.state === 'suspended' || S.ctx.state === 'interrupted') {
      const pr = S.ctx.resume();
      if (pr && pr.catch) pr.catch(() => {});
    }
    return S.ctx;
  }

  /** Loop seam patch of the current render (Synth result.loopSeam), or null. */
  function seamInfo() {
    const r = S.result;
    if (!r || !r.loopSeam || r.loopStartSample == null || r.loopEndSample == null) return null;
    const lsS = r.loopStartSample, leS = r.loopEndSample;
    if (!(leS - lsS > 0.25 * r.sampleRate) || leS > r.length || r.loopSeam.startSample !== lsS) return null;
    return { lsS, leS, seam: r.loopSeam };
  }

  /**
   * Playback buffer. Plain: the linear render. Loop mode (patched): the original [0, loopEnd) followed by
   * a copy of the loop body whose head carries the loop-end release/echo tails (loopSeam); the source
   * loops on that copy, so the first pass is the true render and every wrap is seamless.
   * Only one layout is kept in memory at a time.
   */
  function getBuffer(patched) {
    const r = S.result;
    const sm = patched ? seamInfo() : null;
    const key = sm ? 'loop' : 'plain';
    if (S.buffer && S.bufferFor === r && S.bufferKey === key) return S.buffer;
    S.buffer = null;
    let buf;
    if (!sm) {
      buf = S.ctx.createBuffer(2, r.length, r.sampleRate);
      if (buf.copyToChannel) {
        buf.copyToChannel(r.left, 0);
        buf.copyToChannel(r.right, 1);
      } else {
        buf.getChannelData(0).set(r.left);
        buf.getChannelData(1).set(r.right);
      }
    } else {
      const len = sm.leS - sm.lsS;
      buf = S.ctx.createBuffer(2, sm.leS + len, r.sampleRate);
      for (let c = 0; c < 2; c++) {
        const src = c ? r.right : r.left, d = c ? sm.seam.right : sm.seam.left;
        const out = buf.getChannelData(c);
        out.set(src.subarray(0, sm.leS), 0);
        out.set(src.subarray(sm.lsS, sm.leS), sm.leS);
        const n = Math.min(d.length, len);
        for (let k = 0; k < n; k++) {
          const v = out[sm.leS + k] + d[k];
          out[sm.leS + k] = v > 1 ? 1 : v < -1 ? -1 : v;
        }
      }
    }
    S.buffer = buf;
    S.bufferFor = r;
    S.bufferKey = key;
    return buf;
  }

  function outLatency() {
    const c = S.ctx;
    if (!c) return 0;
    const l = (c.outputLatency || 0) + (c.baseLatency || 0);
    return l > 0 && l < 0.5 ? l : 0;
  }

  /** Position (seconds) in the source buffer at context time T (no latency compensation). */
  function bufferPosAt(T) {
    let p = S.anchorPos + (T - S.anchorTime);
    if (S.srcLoop && S.anchorPos < S.loopLE && p >= S.loopLE) {
      const len = S.loopLE - S.loopLS;
      p = S.loopLS + ((p - S.loopLE) % len);
    }
    return p;
  }

  /** Song position the source is playing at context time T (patched loop copy mapped back to song time). */
  function sourcePosAt(T) {
    const p = bufferPosAt(T);
    return S.srcPatched && p >= S.patchLE ? S.patchLS + (p - S.patchLE) : p;
  }

  /** True while the source plays the patched copy of the loop body (i.e. after the first pass). */
  function inPatchedCopy(T) {
    return !!(S.srcPatched && bufferPosAt(T) >= S.patchLE);
  }

  /** Audible playback position in seconds. */
  function currentPos() {
    if (!S.playing || !S.ctx) return S.offset;
    const T = S.ctx.currentTime - outLatency();
    if (T <= S.startTime) return S.startPos;
    return clamp(sourcePosAt(T), 0, totalSec());
  }

  /** Start playback at song position pos. inCopy: resume inside the patched loop copy (after a wrap). */
  function startSource(pos, fadeIn, inCopy) {
    const ctx = S.ctx;
    const tot = totalSec();
    if (!(pos >= 0) || pos >= tot - 0.02) pos = 0;
    const lr = loopRegion();
    const useLoop = !!(S.loopOn && lr && pos < lr.le);
    const sm = useLoop ? seamInfo() : null;
    const buf = getBuffer(!!sm);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    src.connect(g);
    g.connect(S.analyser);
    let off = pos;
    S.srcPatched = false;
    if (useLoop && sm) {
      const sr = buf.sampleRate;
      S.patchLS = sm.lsS / sr;
      S.patchLE = sm.leS / sr;
      src.loopStart = S.patchLE;
      src.loopEnd = (2 * sm.leS - sm.lsS) / sr;
      src.loop = true;
      S.srcPatched = true;
      if (inCopy && pos >= S.patchLS) off = S.patchLE + (pos - S.patchLS);
    } else if (useLoop) {
      src.loopStart = lr.ls;
      src.loopEnd = lr.le;
      src.loop = true;
    }
    const now = ctx.currentTime;
    if (fadeIn) {
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(1, now + FADE);
    }
    src.onended = () => { if (S.source === src) onNaturalEnd(); };
    src.start(now, off);
    S.source = src;
    S.srcGain = g;
    S.playing = true;
    S.startTime = now;
    S.startPos = pos;
    S.anchorTime = now;
    S.anchorPos = off;
    S.srcLoop = useLoop;
    if (S.srcPatched) {
      S.loopLS = src.loopStart;
      S.loopLE = src.loopEnd;
    } else {
      S.loopLS = lr ? lr.ls : 0;
      S.loopLE = lr ? lr.le : tot;
    }
  }

  function stopSource(fade) {
    const src = S.source, g = S.srcGain;
    if (!src) return;
    S.source = null;
    S.srcGain = null;
    src.onended = null;
    const now = S.ctx.currentTime;
    try {
      if (fade) {
        g.gain.cancelScheduledValues(now);
        g.gain.setValueAtTime(g.gain.value, now);
        g.gain.linearRampToValueAtTime(0, now + FADE);
        src.stop(now + FADE + 0.005);
        setTimeout(() => { try { g.disconnect(); } catch (e) { /* already gone */ } }, 250);
      } else {
        src.stop();
        g.disconnect();
      }
    } catch (e) { /* source may already have stopped */ }
  }

  function play() {
    if (!S.song) return;
    const ctx = ensureContext();
    if (!ctx) return;
    if (!S.result) {
      S.autoPlay = true;
      setStatus('A música começa assim que a síntese terminar…');
      updateTransportUI();
      return;
    }
    if (S.playing) return;
    let pos = S.offset;
    if (pos >= totalSec() - 0.05) pos = 0;
    startSource(pos, pos > 0);
    S.everPlayed = true;
    setStatus(`Tocando “${S.song.title}”.`);
    updateTransportUI();
    requestDraw();
  }

  function pause() {
    if (!S.playing) return;
    S.offset = currentPos();
    stopSource(true);
    S.playing = false;
    setStatus('Pausado.');
    updateTransportUI();
    requestDraw();
  }

  function stopPlayback(silent) {
    if (S.source) stopSource(true);
    S.playing = false;
    S.offset = 0;
    if (!silent) {
      S.autoPlay = false;
      setStatus('Parado.');
    }
    updateTransportUI();
    requestDraw();
  }

  function togglePlay() {
    if (S.playing) pause();
    else if (S.autoPlay && !S.result) { S.autoPlay = false; setStatus('Ok, não vou tocar sozinho.'); updateTransportUI(); }
    else play();
  }

  function onNaturalEnd() {
    S.source = null;
    S.srcGain = null;
    S.playing = false;
    S.offset = 0;
    setStatus('Fim da música. Ligue o loop para tocar sem parar.');
    updateTransportUI();
    requestDraw();
  }

  function seek(pos) {
    if (!S.song) return;
    pos = clamp(pos, 0, Math.max(0, totalSec() - 0.01));
    if (S.playing && S.ctx && S.result) {
      stopSource(true);
      startSource(pos, true);
    } else {
      S.offset = pos;
    }
    requestDraw();
  }

  function setLoop(on) {
    S.loopOn = !!on;
    prefSet('loop', S.loopOn ? '1' : '0');
    applyLoopClasses();
    if (S.playing && S.source && S.ctx) {
      const now = S.ctx.currentTime;
      const p = sourcePosAt(now);
      const lr = loopRegion();
      const wantPatched = !!(S.loopOn && lr && p < lr.le && seamInfo());
      if (wantPatched !== S.srcPatched) {
        // Different buffer layout (patched loop copy vs plain render): restart at the same song
        // position with a short crossfade.
        stopSource(true);
        startSource(p, true, false);
        setStatus(S.loopOn ? 'Loop ligado: a parte principal repete sem parar.' : 'Loop desligado: a música toca até o fim.');
        requestDraw();
        return;
      }
      S.anchorPos = p;
      S.anchorTime = now;
      if (S.loopOn && lr && p < lr.le) {
        S.source.loopStart = lr.ls;
        S.source.loopEnd = lr.le;
        S.source.loop = true;
        S.srcLoop = true;
        S.loopLS = lr.ls;
        S.loopLE = lr.le;
      } else {
        S.source.loop = false;
        S.srcLoop = false;
      }
    }
    setStatus(S.loopOn ? 'Loop ligado: a parte principal repete sem parar.' : 'Loop desligado: a música toca até o fim.');
    requestDraw();
  }

  function setVolume(v) {
    S.volume = clamp(v, 0, 1);
    prefSet('volume', S.volume.toFixed(2));
    if (S.master && S.ctx) S.master.gain.setTargetAtTime(S.volume * S.volume, S.ctx.currentTime, 0.02);
    setFill(el.vol);
  }

  function updateTransportUI() {
    const playing = S.playing;
    el.play.disabled = !S.song || (S.state === 'error' && !S.result);
    el.play.dataset.playing = playing ? 'true' : 'false';
    el.play.querySelector('.lbl').textContent = playing ? 'Pausar' : (S.autoPlay && !S.result ? 'Aguarde' : 'Tocar');
    el.play.setAttribute('aria-label', (playing ? 'Pausar' : 'Tocar') + ' (Espaço)');
    el.play.classList.toggle('attract', !playing && !S.everPlayed && !!S.result && !reduceMotion());
    const busy = !!S.renderToken || !!S.rerenderTimer;
    el.wav.disabled = !S.result || busy || !Synth || typeof Synth.toWAV !== 'function';
    el.mid.disabled = !S.song || !MIDI;
    el.json.disabled = !S.song;
    el.copyLink.disabled = !S.params;
    el.stop.disabled = !S.song;
  }

  // =====================================================================================
  // Visual loop
  // =====================================================================================
  function requestDraw() {
    if (!S.raf) S.raf = requestAnimationFrame(frame);
  }

  function frame(now) {
    S.raf = 0;
    const dt = S.lastFrame ? Math.min(0.1, (now - S.lastFrame) / 1000) : 0.016;
    S.lastFrame = now;
    const pos = S.dragging ? S.dragPos : currentPos();
    if (S.song && S.idx) {
      const tick = secToTick(pos);
      updateTimeUI(pos);
      updateSection(tick);
      updateChord(tick);
      const metersActive = updateMeters(tick, dt);
      drawRoll(tick);
      drawScope();
      if (S.playing || S.dragging || metersActive) S.raf = requestAnimationFrame(frame);
    } else {
      drawRoll(0);
      drawScope();
    }
  }

  function updateTimeUI(pos) {
    const tot = totalSec();
    const f = tot > 0 ? clamp(pos / tot, 0, 1) : 0;
    el.seekFill.style.transform = `scaleX(${f.toFixed(5)})`;
    el.seekHead.style.left = (f * 100).toFixed(3) + '%';
    const t = fmtTime(pos);
    if (t !== S.lastSecText) {
      S.lastSecText = t;
      el.tCur.textContent = t;
      el.seek.setAttribute('aria-valuenow', String(Math.floor(pos)));
      el.seek.setAttribute('aria-valuetext', `${t} de ${fmtTime(tot)}`);
    }
  }

  function updateSection(tick) {
    const secs = S.song.sections;
    let si = lastStartAtOrBefore(secs, tick, 'startTick');
    if (si >= 0 && tick >= secs[si].startTick + secs[si].lengthTicks) si = -1;
    if (si !== S.curSection) {
      const prev = S.secEls[S.curSection];
      if (prev) { prev.el.classList.remove('is-current'); prev.fill.style.transform = 'scaleX(0)'; prev.el.removeAttribute('aria-current'); }
      const prevRow = S.progEls[S.curSection];
      if (prevRow) prevRow.el.classList.remove('is-current');
      S.curSection = si;
      const cur = S.secEls[si];
      if (cur) { cur.el.classList.add('is-current'); cur.el.setAttribute('aria-current', 'step'); }
      const row = S.progEls[si];
      if (row) {
        row.el.classList.add('is-current');
        if (S.playing) scrollProgTo(row.el);
      }
    }
    if (si >= 0) {
      const s = secs[si];
      S.secEls[si].fill.style.transform = `scaleX(${clamp((tick - s.startTick) / s.lengthTicks, 0, 1).toFixed(4)})`;
    }
  }

  function scrollProgTo(row) {
    const box = el.prog;
    if (box.scrollHeight <= box.clientHeight + 2) return;
    const top = row.offsetTop - box.offsetTop;
    if (top < box.scrollTop || top + row.offsetHeight > box.scrollTop + box.clientHeight) {
      box.scrollTo({ top: Math.max(0, top - 6), behavior: reduceMotion() ? 'auto' : 'smooth' });
    }
  }

  function updateChord(tick, force) {
    const idx = S.idx;
    let ci = lastStartAtOrBefore(idx.chords, tick, 'start');
    if (S.song && tick >= S.song.totalTicks) ci = -1;
    if (ci === S.curChord && !force) return;
    const prevCi = S.curChord;
    S.curChord = ci;
    const prev = idx.chords[prevCi];
    if (prev && S.progEls[prev.si] && S.progEls[prev.si].chips[prev.ci]) S.progEls[prev.si].chips[prev.ci].classList.remove('is-current');
    const cur = idx.chords[ci];
    paintChord(cur, !!S.song && tick >= S.song.totalTicks);
    if (cur && S.progEls[cur.si] && S.progEls[cur.si].chips[cur.ci]) S.progEls[cur.si].chips[cur.ci].classList.add('is-current');
    if (S.playing && !reduceMotion() && prevCi !== ci && prevCi !== -2) {
      el.chordBox.classList.remove('flash');
      void el.chordBox.offsetWidth; // restart the animation
      el.chordBox.classList.add('flash');
    }
  }

  function paintChord(cur, atEnd) {
    const boxW = Math.max(60, el.chordBox.clientWidth - 8);
    if (!cur) {
      paintPixelText(el.chordRoman, ['—'], { scale: 4, fill: '#3a3480', bold: true, align: 'center' });
      paintPixelText(el.chordSymbol, [atEnd ? 'FIM' : ''], { scale: 2, fill: '#5a54a0', bold: true });
      el.chordFunc.textContent = '—';
      el.chordFunc.dataset.f = '';
      el.chordSec.textContent = '';
      el.chordNext.textContent = '';
      el.chordText.textContent = 'Nenhum acorde tocando';
      return;
    }
    const c = cur.c;
    const roman = pixelRoman(c.roman);
    const rw = PixelFont.measure(roman, true) + 3;
    const dpr = window.devicePixelRatio || 1;
    let rs = 8;
    while (rs > 2 && rw * Math.max(1, Math.round(rs * dpr)) / dpr > boxW) rs--;
    paintPixelText(el.chordRoman, [roman], { scale: rs, fill: ROMAN_ROWS, bold: true, outline: '#1d3a8f', shadow: '#000000', trimTop: 1 });
    const sym = pixelSymbol(c.symbol);
    const sw = PixelFont.measure(sym, true) + 3;
    let ss = 4;
    while (ss > 1 && sw * Math.max(1, Math.round(ss * dpr)) / dpr > boxW) ss--;
    paintPixelText(el.chordSymbol, [sym], { scale: ss, fill: '#ffd84a', bold: true, outline: '#2a1a00', trimTop: 1 });
    el.chordFunc.textContent = FUNC_LABELS[c.func] || '';
    el.chordFunc.dataset.f = c.func || '';
    const sec = S.song.sections[cur.si];
    let secTxt = sec ? sec.label || sec.name : '';
    if (sec && sec.tonic != null && sec.mode && (sec.tonic !== S.song.tonic || sec.mode !== S.song.mode)) secTxt += ' · ' + keyNameSafe(sec.tonic, sec.mode);
    el.chordSec.textContent = secTxt;
    const next = S.idx.chords[S.curChord + 1];
    el.chordNext.textContent = '';
    if (next) {
      el.chordNext.append('Próximo: ');
      const b = document.createElement('b');
      b.textContent = prettyRoman(next.c.roman);
      el.chordNext.append(b, ` (${prettySymbol(next.c.symbol)})`);
    }
    el.chordText.textContent = `Acorde atual: ${prettyRoman(c.roman)}, ${prettySymbol(c.symbol)}${FUNC_LABELS[c.func] ? ', ' + FUNC_LABELS[c.func] : ''}`;
  }

  function channelLevel(c, tick) {
    const notes = c.notes;
    let lvl = 0;
    for (let i = lowerBound(notes, tick - c.maxDur); i < notes.length; i++) {
      const n = notes[i];
      if (n.tick > tick) break;
      const len = c.isDrum ? Math.min(n.dur, 24) : n.dur;
      const end = n.tick + len;
      if (tick < end) {
        const age = (tick - n.tick) / Math.max(1, len);
        const v = (n.vel == null ? 0.8 : n.vel) * (1 - 0.55 * age);
        if (v > lvl) lvl = v;
      }
    }
    return lvl;
  }

  function updateMeters(tick, dt) {
    let active = false;
    for (const c of S.idx.chans) {
      const target = S.playing && !S.effMutes[c.id] ? channelLevel(c, tick) : 0;
      c.level = target > c.level ? target : Math.max(target, c.level - dt * 2.5);
      if (c.level > 0.001) active = true;
      if (c.meterEl && Math.abs(c.level - c.shown) > 0.004) {
        c.meterEl.style.transform = `scaleX(${c.level.toFixed(3)})`;
        c.shown = c.level;
      }
    }
    return active;
  }

  // ---- Canvas setup ----
  function fitCanvas(cv, wrap) {
    const w = Math.max(1, Math.floor(wrap.clientWidth)), h = Math.max(1, Math.floor(wrap.clientHeight));
    const dpr = window.devicePixelRatio || 1;
    const W = Math.max(1, Math.round(w * dpr)), H = Math.max(1, Math.round(h * dpr));
    if (cv.width !== W) cv.width = W;
    if (cv.height !== H) cv.height = H;
    cv.style.width = w + 'px';
    cv.style.height = h + 'px';
    const g = cv.getContext('2d', { alpha: false });
    g.imageSmoothingEnabled = false;
    return { g, w: W, h: H, cssW: w, U: Math.max(1, Math.round(2 * dpr)), fu: Math.max(1, Math.round(dpr)) };
  }

  function setupRoll() {
    const R = fitCanvas(el.roll, el.rollWrap);
    R.beatPx = (R.cssW < 560 ? 12 : 16) * R.U;
    S.roll = R;
  }
  function setupScope() { S.scope = fitCanvas(el.scope, el.scopeWrap); }

  function textSprite(text, color, u, bold) {
    const key = text + '|' + color + '|' + u + '|' + (bold ? 1 : 0);
    let c = S.spriteCache.get(key);
    if (!c) {
      const w = PixelFont.measure(text, !!bold) + 1;
      c = document.createElement('canvas');
      c.width = Math.max(1, w * u);
      c.height = PixelFont.H * u;
      const g = c.getContext('2d');
      PixelFont.draw(g, text, 0, 0, u, { fill: color, shadow: '#000000', bold: !!bold });
      if (S.spriteCache.size > 200) S.spriteCache.clear();
      S.spriteCache.set(key, c);
    }
    return c;
  }

  let hatch = null;
  function hatchPattern(g, U) {
    if (hatch && hatch.U === U) return hatch.p;
    const c = document.createElement('canvas');
    c.width = c.height = 4 * U;
    const x = c.getContext('2d');
    x.fillStyle = '#07061a';
    x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#121034';
    for (let i = 0; i < 4; i++) x.fillRect(i * U, (3 - i) * U, U, U);
    hatch = { U, p: g.createPattern(c, 'repeat') };
    return hatch.p;
  }

  function drumLane(m) {
    if (m === 35 || m === 36) return 0;
    if (m === 37 || m === 38 || m === 39 || m === 40) return 1;
    if (m === 42 || m === 44) return 2;
    if (m === 46) return 3;
    if (m === 49 || m === 51 || m === 52 || m === 53 || m === 55 || m === 57 || m === 59) return 4;
    return 5;
  }

  function drawRoll(tick) {
    const R = S.roll;
    if (!R) return;
    const g = R.g, W = R.w, H = R.h, U = R.U, fu = R.fu;
    g.fillStyle = '#05040f';
    g.fillRect(0, 0, W, H);
    const song = S.song, idx = S.idx;
    if (!song || !idx) {
      const spr = textSprite(S.state === 'error' ? 'SEM MÚSICA' : 'CARREGANDO...', '#5a54a0', U);
      g.drawImage(spr, Math.floor((W - spr.width) / 2), Math.floor((H - spr.height) / 2));
      return;
    }
    const pxPerTick = R.beatPx / song.ticksPerBeat;
    const keyW = 5 * U;
    const headX = Math.round(keyW + (W - keyW) * 0.28);
    const tA = tick - (headX - keyW) / pxPerTick;
    const tB = tick + (W - headX) / pxPerTick;
    const X = (t) => Math.round(headX + (t - tick) * pxPerTick);
    const bandH = 12 * fu;
    const hasDrums = idx.drums.length > 0;
    const laneH = 2 * U;
    const drumH = hasDrums ? 6 * laneH : 0;
    const drumTop = H - drumH - fu;
    const noteTop = bandH + U;
    const noteBot = hasDrums ? drumTop - 2 * U : H - U;
    const rows = idx.maxP - idx.minP + 1;
    const rh = Math.max(1, Math.min(3 * U, Math.floor((noteBot - noteTop) / rows)));
    const gy = noteTop + Math.floor((noteBot - noteTop - rh * rows) / 2);
    const Y = (m) => gy + (idx.maxP - m) * rh;
    const nh = rh >= 3 ? rh - fu : rh;

    // pitch rows
    g.fillStyle = '#0a0921';
    g.fillRect(keyW, gy, W - keyW, rh * rows);
    for (let m = idx.minP; m <= idx.maxP; m++) {
      const pc = ((m % 12) + 12) % 12;
      if (BLACK[pc]) { g.fillStyle = '#070617'; g.fillRect(keyW, Y(m), W - keyW, rh); }
      if (pc === 0) { g.fillStyle = '#1c1950'; g.fillRect(keyW, Y(m) + rh - fu, W - keyW, fu); }
    }
    if (hasDrums) {
      for (let l = 0; l < 6; l++) {
        g.fillStyle = l % 2 ? '#0a0921' : '#0d0b28';
        g.fillRect(keyW, drumTop + l * laneH, W - keyW, laneH);
      }
      g.fillStyle = '#1c1950';
      g.fillRect(keyW, drumTop - U, W - keyW, fu);
    }

    // loop region & area after the end of the song
    const lr = loopRegion();
    if (lr) {
      const x0 = Math.max(keyW, X(secToTick(lr.ls))), x1 = Math.min(W, X(secToTick(lr.le)));
      if (x1 > x0) {
        g.fillStyle = S.loopOn ? 'rgba(56,232,255,0.075)' : 'rgba(170,164,220,0.035)';
        g.fillRect(x0, bandH, x1 - x0, H - bandH);
      }
      if (S.loopOn) {
        const xl = X(secToTick(lr.le));
        if (xl < W) {
          g.fillStyle = hatchPattern(g, U);
          g.globalAlpha = 0.55;
          g.fillRect(Math.max(keyW, xl), bandH, W - Math.max(keyW, xl), H - bandH);
          g.globalAlpha = 1;
        }
      }
    }
    const endX = X(song.totalTicks);
    if (endX < W) {
      g.fillStyle = hatchPattern(g, U);
      g.fillRect(Math.max(keyW, endX), bandH, W - Math.max(keyW, endX), H - bandH);
    }
    const startX = X(0);
    if (startX > keyW) {
      g.fillStyle = hatchPattern(g, U);
      g.fillRect(keyW, 0, startX - keyW, H);
    }

    // beat & bar lines
    const bt = idx.beatTicks, bar = song.ticksPerBar || bt * 4;
    for (let t = Math.max(0, Math.floor(tA / bt) * bt); t <= tB; t += bt) {
      const x = X(t);
      if (x < keyW) continue;
      const isBar = Math.abs(t / bar - Math.round(t / bar)) < 1e-6;
      g.fillStyle = isBar ? 'rgba(157,123,255,0.26)' : 'rgba(157,123,255,0.09)';
      g.fillRect(x, bandH, fu, H - bandH);
    }

    // section band, boundaries and sticky labels
    g.fillStyle = '#0b0a22';
    g.fillRect(0, 0, W, bandH);
    song.sections.forEach((s, i) => {
      const x0 = X(s.startTick), x1 = X(s.startTick + s.lengthTicks);
      if (x1 <= keyW || x0 >= W) return;
      const a = Math.max(x0, keyW), b = Math.min(x1, W);
      g.fillStyle = idx.secBand[i];
      g.fillRect(a, 0, b - a, bandH);
      g.fillStyle = idx.secColors[i];
      if (x0 >= keyW) g.fillRect(x0, 0, fu, H);
      const spr = textSprite(String(s.label || s.name).toUpperCase(), idx.secColors[i], fu, true);
      let lx = Math.max(a, x0) + 3 * fu;
      if (lx + spr.width > x1 - 2 * fu) lx = Math.min(lx, x1 - 2 * fu - spr.width);
      if (lx < a) lx = a + fu;
      g.save();
      g.beginPath();
      g.rect(a, 0, b - a, bandH);
      g.clip();
      g.drawImage(spr, lx, 0);
      g.restore();
    });

    // loop markers
    if (lr) {
      const xs = X(secToTick(lr.ls)), xe = X(secToTick(lr.le));
      const col = S.loopOn ? '#38e8ff' : '#5a54a0';
      g.fillStyle = col;
      [xs, xe].forEach((x) => {
        if (x < keyW || x >= W) return;
        for (let y = bandH; y < H; y += 3 * U) g.fillRect(x, y, fu, 2 * U);
      });
      if (xs >= keyW && xs < W) g.drawImage(textSprite('LOOP ►', col, fu), xs + 3 * fu, noteTop);
      if (xe >= keyW && xe < W) {
        const spr = textSprite('◄ LOOP', col, fu);
        g.drawImage(spr, xe - spr.width - 2 * fu, noteTop);
      }
    }

    // notes
    const activeKey = new Array(128);
    const muted = S.effMutes;
    for (const c of idx.drawOrder) {
      const notes = c.notes;
      const isMuted = !!muted[c.id];
      for (let i = lowerBound(notes, tA - c.maxDur); i < notes.length; i++) {
        const n = notes[i];
        if (n.tick > tB) break;
        const end = n.tick + n.dur;
        if (end < tA) continue;
        const x0 = X(n.tick);
        let x1 = X(end) - fu;
        if (x1 - x0 < fu) x1 = x0 + fu;
        const y = Y(n.midi);
        const on = n.tick <= tick && tick < end;
        if (isMuted) {
          g.fillStyle = c.muted;
          g.fillRect(x0, y, x1 - x0, nh);
          continue;
        }
        if (on) {
          g.fillStyle = c.glow;
          g.fillRect(x0 - fu, y - fu, x1 - x0 + 2 * fu, nh + 2 * fu);
          g.fillStyle = c.hot;
          g.fillRect(x0, y, x1 - x0, nh);
          activeKey[n.midi] = c.color;
        } else if (end <= tick) {
          g.fillStyle = c.sustained ? c.muted : c.dim;
          g.fillRect(x0, y, x1 - x0, nh);
        } else if (c.sustained) {
          g.fillStyle = c.dim;
          g.fillRect(x0, y, x1 - x0, nh);
          g.fillStyle = c.color;
          g.fillRect(x0, y, x1 - x0, fu);
          g.fillRect(x0, y, fu, nh);
        } else {
          g.fillStyle = c.color;
          g.fillRect(x0, y, x1 - x0, nh);
          if (nh > 2 * fu) { g.fillStyle = c.hot; g.fillRect(x0, y, x1 - x0, fu); }
        }
        if (n.slide && Math.abs(n.slide) <= 24) {
          const ys = Y(n.midi + n.slide);
          g.fillStyle = on ? c.hot : c.color;
          g.fillRect(x0 - fu, Math.min(ys, y), fu, Math.abs(ys - y) + nh);
        }
      }
    }

    // drums lane
    if (hasDrums) {
      for (const c of idx.drums) {
        const notes = c.notes;
        const isMuted = !!muted[c.id];
        for (let i = lowerBound(notes, tA - 24); i < notes.length; i++) {
          const n = notes[i];
          if (n.tick > tB) break;
          const lane = drumLane(n.midi);
          const x0 = X(n.tick);
          const y = drumTop + lane * laneH;
          const w = 2 * U;
          const on = !isMuted && tick >= n.tick && tick < n.tick + 12;
          if (x0 + w < keyW) continue;
          if (isMuted) g.fillStyle = c.muted;
          else if (on) {
            g.fillStyle = c.glow;
            g.fillRect(x0 - fu, y - fu, w + 2 * fu, laneH + fu);
            g.fillStyle = '#ffffff';
          } else g.fillStyle = n.tick < tick ? c.dim : (lane % 2 ? c.color : c.hot);
          g.fillRect(x0, y, w, laneH - fu);
        }
      }
    }

    // keyboard strip
    g.fillStyle = '#0d0b26';
    g.fillRect(0, 0, keyW, H);
    for (let m = idx.minP; m <= idx.maxP; m++) {
      const pc = ((m % 12) + 12) % 12;
      const y = Y(m);
      if (activeKey[m]) { g.fillStyle = activeKey[m]; g.fillRect(0, y, keyW - fu, nh); }
      else if (BLACK[pc]) { g.fillStyle = '#26225a'; g.fillRect(0, y, Math.round(keyW * 0.6), nh); }
      else { g.fillStyle = '#cfc8ff'; g.fillRect(0, y, keyW - fu, nh); }
    }
    if (hasDrums) {
      const laneCols = ['#ff9a3c', '#ff4fa3', '#38e8ff', '#7ff0ff', '#ffd84a', '#b08bff'];
      for (let l = 0; l < 6; l++) {
        g.fillStyle = laneCols[l];
        g.fillRect(U, drumTop + l * laneH, keyW - 3 * U, laneH - fu);
      }
    }

    // playhead
    g.fillStyle = 'rgba(255,233,138,0.22)';
    g.fillRect(headX - fu, bandH, 3 * fu, H - bandH);
    g.fillStyle = '#ffe98a';
    g.fillRect(headX, 0, fu, H);
    g.fillRect(headX - 2 * U, bandH, 4 * U + fu, U);
    g.fillRect(headX - U, bandH + U, 2 * U + fu, U);
  }

  function drawScope() {
    const R = S.scope;
    if (!R) return;
    const g = R.g, W = R.w, H = R.h, U = R.U, fu = R.fu;
    g.fillStyle = reduceMotion() || !S.playing ? '#020a06' : 'rgba(2,10,6,0.5)';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#0b2a19';
    for (let i = 1; i < 8; i++) g.fillRect(Math.round(W * i / 8), 0, fu, H);
    for (let i = 1; i < 4; i++) g.fillRect(0, Math.round(H * i / 4), W, fu);
    g.fillStyle = '#145232';
    g.fillRect(0, Math.round(H / 2), W, fu);
    const buf = S.scopeBuf;
    const live = S.playing && S.analyser && buf;
    if (live) {
      if (S.analyser.getFloatTimeDomainData) S.analyser.getFloatTimeDomainData(buf);
      else {
        const b8 = new Uint8Array(buf.length);
        S.analyser.getByteTimeDomainData(b8);
        for (let i = 0; i < b8.length; i++) buf[i] = (b8[i] - 128) / 128;
      }
    }
    const N = buf ? buf.length : 0;
    let start = 0;
    if (live) {
      for (let i = 1; i < N / 2; i++) if (buf[i - 1] < 0 && buf[i] >= 0) { start = i; break; }
    }
    const span = N / 2;
    const cols = Math.max(1, Math.floor(W / U));
    const amp = (H / 2 - 2 * U) * 1.4;
    const ys = new Array(cols);
    for (let k = 0; k < cols; k++) {
      const v = live ? buf[start + Math.floor(k * span / cols)] || 0 : 0;
      ys[k] = Math.round(clamp(H / 2 - v * amp, U, H - 2 * U) / U) * U;
    }
    for (let pass = 0; pass < 2; pass++) {
      g.fillStyle = pass ? '#7dffb5' : 'rgba(92,255,157,0.28)';
      const grow = pass ? 0 : U;
      let prev = ys[0];
      for (let k = 0; k < cols; k++) {
        const y = ys[k];
        const top = Math.min(prev, y), bot = Math.max(prev, y);
        g.fillRect(k * U - grow, top - grow, U + 2 * grow, bot - top + U + 2 * grow);
        prev = y;
      }
    }
  }

  // =====================================================================================
  // Layout / resize
  // =====================================================================================
  function scheduleLayout() {
    if (S.layoutPending) return;
    S.layoutPending = true;
    requestAnimationFrame(() => { S.layoutPending = false; layoutAll(); });
  }

  function layoutAll() {
    const dpr = window.devicePixelRatio || 1;
    const sig = [el.rollWrap.clientWidth, el.rollWrap.clientHeight, el.scopeWrap.clientWidth, el.scopeWrap.clientHeight,
      el.songTitle.clientWidth, el.chordBox.clientWidth, el.secRow.clientWidth, el.brand ? el.brand.clientWidth : 0, dpr].join(',');
    if (sig === S.sizes.sig) return;
    if (dpr !== S.sizes.dpr) S.spriteCache.clear();
    S.sizes = { sig, dpr };
    setupRoll();
    setupScope();
    paintLogo();
    if (S.song) {
      paintTitle();
      fitSecLabels();
      if (S.idx) updateChord(secToTick(currentPos()), true);
    }
    requestDraw();
  }

  // =====================================================================================
  // Export
  // =====================================================================================
  function download(data, mime, filename) {
    const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  function baseName() {
    return slug(S.song.title) + '_' + slug(S.song.seed || (S.params && S.params.seed) || 'semente');
  }

  function exportWAV() {
    if (!S.result) return;
    try {
      let name = baseName();
      const solos = S.song.channels.filter((c) => S.solo[c.id]).map((c) => slug(c.id));
      const mutes = S.song.channels.filter((c) => S.effMutes[c.id]).map((c) => slug(c.id));
      if (solos.length) name += '_solo-' + solos.join('-');
      else if (mutes.length) name += '_sem-' + mutes.join('-');
      download(Synth.toWAV(S.result), 'audio/wav', name + '.wav');
      setStatus(mutes.length ? 'WAV baixado (sem os canais silenciados).' : 'WAV baixado.');
    } catch (e) { showError('Não foi possível gerar o arquivo WAV.', e); }
  }

  function exportMIDI() {
    if (!S.song || !MIDI) return;
    try {
      download(MIDI.fromSong(S.song), 'audio/midi', baseName() + '.mid');
      setStatus('MIDI baixado: uma faixa por canal, bateria no canal 10.');
    } catch (e) { showError('Não foi possível gerar o arquivo MIDI.', e); }
  }

  function exportJSON() {
    if (!S.song) return;
    try {
      download(JSON.stringify(S.song, null, 2), 'application/json', baseName() + '.json');
      setStatus('Partitura (JSON) baixada.');
    } catch (e) { showError('Não foi possível gerar o arquivo JSON.', e); }
  }

  async function copyLink() {
    if (!S.params) return;
    const url = location.href.split('#')[0] + paramsToHash(S.params);
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext !== false) { await navigator.clipboard.writeText(url); ok = true; }
    } catch (e) { ok = false; }
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = url;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        ta.remove();
      } catch (e) { ok = false; }
    }
    const lbl = el.copyLink.innerHTML;
    if (ok) {
      setStatus('Link copiado! Quem abrir vai ouvir exatamente esta música.');
      el.copyLink.textContent = '✓ Copiado!';
      setTimeout(() => { el.copyLink.innerHTML = lbl; }, 1600);
    } else {
      setStatus('Não deu para copiar automaticamente: o link está na barra de endereços.');
    }
  }

  // =====================================================================================
  // Events
  // =====================================================================================
  function posFromPointer(e) {
    const r = el.seek.getBoundingClientRect();
    return clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1) * totalSec();
  }

  function bindEvents() {
    el.form.addEventListener('submit', (e) => { e.preventDefault(); generate({ user: true }); });
    el.dice.addEventListener('click', () => { el.seed.value = randomSeed(); generate({ user: true }); });
    [el.style, el.tonic, el.mode, el.length].forEach((s) => s.addEventListener('change', refreshControlLabels));
    el.seed.addEventListener('input', markDirty);
    el.bpmAuto.addEventListener('change', refreshControlLabels);
    el.bpm.addEventListener('input', refreshControlLabels);
    el.cx.addEventListener('input', refreshControlLabels);
    el.vol.addEventListener('input', () => setVolume(parseFloat(el.vol.value)));
    el.copyLink.addEventListener('click', copyLink);
    el.wav.addEventListener('click', exportWAV);
    el.mid.addEventListener('click', exportMIDI);
    el.json.addEventListener('click', exportJSON);
    el.play.addEventListener('click', togglePlay);
    el.stop.addEventListener('click', () => stopPlayback(false));
    el.loop.addEventListener('click', () => setLoop(!S.loopOn));

    // seek bar: click / drag
    el.seek.addEventListener('pointerdown', (e) => {
      if (!S.song || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.preventDefault();
      try { el.seek.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      S.dragging = true;
      S.dragPos = posFromPointer(e);
      el.seek.focus({ preventScroll: true });
      requestDraw();
    });
    el.seek.addEventListener('pointermove', (e) => {
      if (!S.dragging) return;
      S.dragPos = posFromPointer(e);
      requestDraw();
    });
    const endDrag = (e) => {
      if (!S.dragging) return;
      S.dragging = false;
      if (e.type !== 'pointercancel') S.dragPos = posFromPointer(e);
      seek(S.dragPos);
    };
    el.seek.addEventListener('pointerup', endDrag);
    el.seek.addEventListener('pointercancel', endDrag);
    el.seek.addEventListener('keydown', (e) => {
      if (!S.song) return;
      const p = currentPos();
      let n = null;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') n = p - 5;
      else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') n = p + 5;
      else if (e.key === 'PageDown') n = p - 15;
      else if (e.key === 'PageUp') n = p + 15;
      else if (e.key === 'Home') n = 0;
      else if (e.key === 'End') n = totalSec() - 1;
      if (n !== null) { e.preventDefault(); e.stopPropagation(); seek(n); }
    });

    // Mouse clicks should not leave focus on buttons (so Space keeps meaning play/pause).
    document.addEventListener('click', (e) => {
      const b = e.target && e.target.closest ? e.target.closest('button') : null;
      if (b && e.detail > 0) b.blur();
    });

    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('hashchange', () => {
      const p = parseHash(location.hash);
      if (!p || (S.params && paramsToHash(p) === paramsToHash(S.params))) return;
      writeControls(p);
      generate({});
    });
    window.addEventListener('resize', scheduleLayout);
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(scheduleLayout);
      [el.rollWrap, el.scopeWrap, el.songTitle, el.chordBox, el.secRow, el.brand].forEach((n) => n && ro.observe(n));
    }
    if (reduceMotionMQ.addEventListener) reduceMotionMQ.addEventListener('change', () => updateTransportUI());
  }

  function onKeyDown(e) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target || document.body;
    const tag = t.tagName;
    const type = (t.type || '').toLowerCase();
    const typing = (tag === 'INPUT' && !['range', 'checkbox', 'button', 'submit'].includes(type)) ||
      tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable;
    if (typing) return; // Enter in the seed field submits the form (= generate)
    const onControl = tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY';
    const isCheckbox = tag === 'INPUT' && type === 'checkbox';
    const isRange = tag === 'INPUT' && type === 'range';
    const key = e.key;
    if (key === ' ' || key === 'Spacebar') {
      if (onControl || isCheckbox) return;
      e.preventDefault();
      togglePlay();
      return;
    }
    if (key === 'Enter') {
      if (onControl || tag === 'INPUT' || t === el.seek) return;
      e.preventDefault();
      generate({ user: true });
      return;
    }
    if ((key === 'ArrowLeft' || key === 'ArrowRight') && !isRange && t !== el.seek) {
      if (!S.song) return;
      e.preventDefault();
      seek(currentPos() + (key === 'ArrowLeft' ? -5 : 5));
      return;
    }
    const code = e.code || '';
    const dm = /^(Digit|Numpad)([1-8])$/.exec(code);
    if (dm && S.idx) {
      const c = S.idx.chans[parseInt(dm[2], 10) - 1];
      if (c) {
        e.preventDefault();
        if (e.shiftKey) toggleSolo(c.id); else toggleMute(c.id);
        const nm = c.ch.name || c.id;
        setStatus(e.shiftKey ? `Solo ${S.solo[c.id] ? 'ligado' : 'desligado'}: ${nm}` : `${S.mute[c.id] ? 'Mudo' : 'Som'}: ${nm}`);
      }
      return;
    }
    const k = key.length === 1 ? key.toLowerCase() : '';
    if (k === 'l') { e.preventDefault(); setLoop(!S.loopOn); }
    else if (k === 'd') { e.preventDefault(); el.seed.value = randomSeed(); generate({ user: true }); }
    else if (k === 's') { e.preventDefault(); stopPlayback(false); }
  }

  // =====================================================================================
  // Init
  // =====================================================================================
  function init() {
    el.vol.value = S.volume;
    applyLoopClasses();
    bindEvents();
    setupRoll();
    setupScope();
    paintLogo();
    refreshControlLabels();
    const missing = checkModules();
    if (missing.length) {
      S.modulesOk = false;
      setState('error');
      showError('Não foi possível carregar: ' + missing.join(', ') + '. Verifique se todos os arquivos da pasta js/ estão presentes.', new Error('missing modules: ' + missing.join(', ')));
      el.generate.disabled = true;
      el.dice.disabled = true;
      requestDraw();
      return;
    }
    S.modulesOk = true;
    if (!MIDI) el.mid.title = 'Exportação MIDI indisponível';
    populateControls();
    const p = parseHash(location.hash) || parseHash(location.search) || normalizeParams({});
    writeControls(p);
    if (window.matchMedia && window.matchMedia('(min-width: 980px)').matches) el.options.open = true;
    S.sizes = {};
    generate({});
  }

  init();
})();
