/*
 * Compositor HD — shareable links.
 *
 * HD.Share.normalize(p)   -> canonical Params (every field present, invalid user values -> 'auto'/default)
 * HD.Share.toHash(p)      -> '#seed=…&genre=trap&mood=auto&vibe=noite&key=auto|C|Db…&mode=auto&bpm=auto|142
 *                             &length=medium&energy=auto|0.70&complexity=0.50'
 * HD.Share.fromHash(str)  -> Params | null (null when the string carries no known parameter)
 *
 * Invariant: fromHash(toHash(p)) deep-equals normalize(p) for any p.
 * Pure module (no DOM, no globals besides the UMD export); the id lists are copied from DESIGN.md §5/§6 so the
 * module works on its own in Node and in the browser regardless of load order.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.HD = root.HD || {}; root.HD.Share = factory(); }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const GENRE_IDS = ['pop', 'indieRock', 'rock', 'punk', 'metal', 'boomBap', 'trap', 'phonk', 'lofi', 'house', 'techno',
    'dnb', 'synthwave', 'edm', 'funkCarioca'];
  const MOOD_IDS = ['feliz', 'melancolico', 'sombrio', 'epico', 'relaxado', 'energetico', 'romantico', 'misterioso',
    'agressivo', 'nostalgico', 'sonhador'];
  const VIBE_IDS = ['noite', 'academia', 'estudo', 'festa', 'estrada', 'praia', 'chuva', 'espaco', 'pordosol', 'drift'];
  // Heptatonic modes accepted by Composer.compose (pentatonic/blues are not user-selectable).
  const MODE_IDS = ['ionian', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'aeolian', 'locrian', 'harmonicMinor',
    'melodicMinor', 'phrygianDominant'];
  const LENGTH_IDS = ['short', 'medium', 'long'];
  const KEY_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  const LETTER_PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
  const MAX_SEED = 64;
  const BPM_MIN = 60;
  const BPM_MAX = 200;

  const DEFAULTS = Object.freeze({
    seed: '', genre: 'auto', mood: 'auto', vibe: 'auto', tonic: 'auto', mode: 'auto', bpm: 'auto', length: 'medium',
    energy: 'auto', complexity: 0.5,
  });

  // Hash keys we understand (a hash with none of them is not ours -> fromHash returns null).
  const KNOWN_KEYS = ['seed', 'genre', 'mood', 'vibe', 'key', 'tonic', 'mode', 'bpm', 'length', 'energy', 'complexity'];

  function isBlank(v) { return v === undefined || v === null || (typeof v === 'string' && v.trim() === ''); }

  /** Case-insensitive lookup of an id in a list; returns the canonical id or null. */
  function matchId(list, v) {
    if (typeof v !== 'string') return null;
    const s = v.trim();
    if (!s) return null;
    if (list.indexOf(s) >= 0) return s;
    const low = s.toLowerCase();
    for (let i = 0; i < list.length; i++) if (list[i].toLowerCase() === low) return list[i];
    return null;
  }

  function enumOrAuto(list, v) {
    if (typeof v === 'string' && v.trim().toLowerCase() === 'auto') return 'auto';
    return matchId(list, v) || 'auto';
  }

  /** Number parse that rejects '', booleans, arrays and objects (Number('') would be 0). */
  function toNumber(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
    if (typeof v !== 'string' || v.trim() === '') return NaN;
    const n = Number(v.trim());
    return Number.isFinite(n) ? n : NaN;
  }

  function round2(x) { return Math.round(x * 100) / 100; }
  function clamp(x, lo, hi) { return x < lo ? lo : x > hi ? hi : x; }

  /**
   * Pitch class from 0..11 (number or digits) or a note name: C, C#, C♯, Db, D♭, cb, E#… (case-insensitive letter).
   * Returns 0..11 or null.
   */
  function parseKey(v) {
    if (typeof v === 'number') return Number.isInteger(v) && v >= 0 && v <= 11 ? v : null;
    if (typeof v !== 'string') return null;
    const s = v.trim();
    if (/^\d{1,2}$/.test(s)) {
      const n = parseInt(s, 10);
      return n >= 0 && n <= 11 ? n : null;
    }
    const m = /^([A-Ga-g])(#|♯|b|♭|s|-sharp|-flat)?$/.exec(s);
    if (!m) return null;
    let pc = LETTER_PC[m[1].toLowerCase()];
    const acc = m[2] || '';
    if (acc === '#' || acc === '♯' || acc === 's' || acc === '-sharp') pc += 1;
    else if (acc === 'b' || acc === '♭' || acc === '-flat') pc -= 1;
    return ((pc % 12) + 12) % 12;
  }

  function normalizeSeed(v) {
    if (typeof v === 'number' && Number.isFinite(v)) v = String(v);
    if (typeof v !== 'string') return '';
    // Drop control characters, trim, cap at MAX_SEED code points (never splitting a surrogate pair).
    const s = v.replace(/[\u0000-\u001f\u007f]/g, '').trim();
    const cps = Array.from(s);
    return (cps.length > MAX_SEED ? cps.slice(0, MAX_SEED).join('') : s).trim();
  }

  /** Canonical parameters: every field present; invalid user values become 'auto' or the default. */
  function normalize(p) {
    p = p && typeof p === 'object' ? p : {};
    const out = {
      seed: normalizeSeed(p.seed),
      genre: enumOrAuto(GENRE_IDS, p.genre),
      mood: enumOrAuto(MOOD_IDS, p.mood),
      vibe: enumOrAuto(VIBE_IDS, p.vibe),
      tonic: 'auto',
      mode: enumOrAuto(MODE_IDS, p.mode),
      bpm: 'auto',
      length: matchId(LENGTH_IDS, p.length) || DEFAULTS.length,
      energy: 'auto',
      complexity: DEFAULTS.complexity,
    };
    const tonicIn = p.tonic !== undefined ? p.tonic : p.key;
    if (!isBlank(tonicIn) && String(tonicIn).trim().toLowerCase() !== 'auto') {
      const pc = parseKey(typeof tonicIn === 'number' ? tonicIn : String(tonicIn));
      if (pc !== null) out.tonic = pc;
    }
    if (!isBlank(p.bpm) && String(p.bpm).trim().toLowerCase() !== 'auto') {
      const b = toNumber(p.bpm);
      if (!Number.isNaN(b)) out.bpm = clamp(Math.round(b), BPM_MIN, BPM_MAX);
    }
    if (!isBlank(p.energy) && String(p.energy).trim().toLowerCase() !== 'auto') {
      const e = toNumber(p.energy);
      if (!Number.isNaN(e)) out.energy = round2(clamp(e, 0, 1));
    }
    if (!isBlank(p.complexity)) {
      const c = toNumber(p.complexity);
      if (!Number.isNaN(c)) out.complexity = round2(clamp(c, 0, 1));
    }
    return out;
  }

  function toHash(p) {
    const n = normalize(p);
    return '#seed=' + encodeURIComponent(n.seed) +
      '&genre=' + n.genre +
      '&mood=' + n.mood +
      '&vibe=' + n.vibe +
      '&key=' + (n.tonic === 'auto' ? 'auto' : KEY_NAMES[n.tonic]) +
      '&mode=' + n.mode +
      '&bpm=' + n.bpm +
      '&length=' + n.length +
      '&energy=' + (n.energy === 'auto' ? 'auto' : n.energy.toFixed(2)) +
      '&complexity=' + n.complexity.toFixed(2);
  }

  function decode(s) {
    try { return decodeURIComponent(s.replace(/\+/g, ' ')); } catch (e) { return s; }
  }

  /** Parses '#a=1&b=2' (or '?…', or a whole URL) into {key: value}; first occurrence of a key wins. */
  function parsePairs(str) {
    let s = String(str == null ? '' : str);
    const hashAt = s.indexOf('#');
    if (hashAt >= 0) s = s.slice(hashAt + 1);
    else if (s.indexOf('?') >= 0) s = s.slice(s.indexOf('?') + 1);
    const out = {};
    s.split('&').forEach((part) => {
      if (!part) return;
      const eq = part.indexOf('=');
      const k = decode(eq >= 0 ? part.slice(0, eq) : part).trim().toLowerCase();
      const v = eq >= 0 ? decode(part.slice(eq + 1)) : '';
      if (k && !Object.prototype.hasOwnProperty.call(out, k)) out[k] = v;
    });
    return out;
  }

  function fromHash(str) {
    const q = parsePairs(str);
    let known = false;
    for (let i = 0; i < KNOWN_KEYS.length; i++) if (Object.prototype.hasOwnProperty.call(q, KNOWN_KEYS[i])) known = true;
    if (!known) return null;
    return normalize({
      seed: q.seed,
      genre: q.genre,
      mood: q.mood,
      vibe: q.vibe,
      tonic: q.key !== undefined ? q.key : q.tonic,
      mode: q.mode,
      bpm: q.bpm,
      length: q.length,
      energy: q.energy,
      complexity: q.complexity,
    });
  }

  /** True when two parameter sets describe the same song. */
  function same(a, b) { return toHash(a) === toHash(b); }

  return {
    normalize, toHash, fromHash, parseKey, same,
    DEFAULTS, GENRE_IDS, MOOD_IDS, VIBE_IDS, MODE_IDS, LENGTH_IDS, KEY_NAMES, MAX_SEED,
  };
});
