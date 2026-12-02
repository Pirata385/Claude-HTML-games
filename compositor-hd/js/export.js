/*
 * Compositor HD — exports (HD.Export): WAV, stored ZIP and stems.
 *
 * API (DESIGN.md §3.9, §9.5):
 *   toWAV(result) -> ArrayBuffer   PCM 16-bit stereo little-endian, sample = round(x·32767) clamped to
 *                                  ±32767, no dither. `result` is a RenderResult ({left, right, length,
 *                                  sampleRate}) or an AudioBuffer-like object ({getChannelData, length,
 *                                  sampleRate, numberOfChannels}).
 *   crc32(bytes) -> uint32         reflected polynomial 0xEDB88320 ("123456789" -> 0xCBF43926).
 *   utf8(str) -> Uint8Array
 *   zipStored([{name, data}]) -> Uint8Array   method 0 (stored), UTF-8 names (flag bit 11), fixed DOS date
 *                                  1980-01-01 00:00, local headers + central directory + EOCD, no ZIP64.
 *                                  data: Uint8Array | ArrayBuffer | string (UTF-8).
 *   stemGroups(song[, mutes]) -> [{id, label, tracks: [trackId]}]   Bateria (drums, perc), Baixo (bass),
 *                                  Harmonia (chords*, pad, arp), Melodia (lead, counter, vox),
 *                                  FX (fx, texture); empty groups omitted; muted tracks left out.
 *   renderStems(song, {grouped, mutes, trackOverrides, makeupDb, instruments, onProgress, cancel})
 *     -> Promise<{files: [{name, data}], zip: Uint8Array}>   one track (or group) at a time through
 *                                  Engine.render(…, {only, loopSeam: false}) -> toWAV, floats released
 *                                  right away; files "NN-<slug>.wav" + "LEIA-ME.txt". Without makeupDb
 *                                  the mix is rendered once first to get it (stems then sum to the mix
 *                                  before its glue/limiter).
 *   slug(str) -> "harmonia-2"
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'));
  else { root.HD = root.HD || {}; root.HD.Export = factory(root.HD.Engine); }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Engine) {
  'use strict';

  // ------------------------------------------------------------------------------------------------
  // WAV
  // ------------------------------------------------------------------------------------------------
  function channels(result) {
    if (!result || typeof result !== 'object') throw new Error('Export.toWAV: resultado inválido');
    let L = result.left, R = result.right;
    if (!L && typeof result.getChannelData === 'function') {
      L = result.getChannelData(0);
      R = (result.numberOfChannels || 1) > 1 ? result.getChannelData(1) : L;
    }
    if (!L || typeof L.length !== 'number') throw new Error('Export.toWAV: resultado sem áudio');
    if (!R) R = L;
    const n = Math.min(typeof result.length === 'number' ? result.length : L.length, L.length, R.length);
    const sr = Math.round(result.sampleRate > 0 ? result.sampleRate : (Engine ? Engine.SAMPLE_RATE : 44100));
    return { L: L, R: R, n: n, sr: sr };
  }

  function toWAV(result) {
    const c = channels(result), L = c.L, R = c.R, n = c.n, sr = c.sr;
    const buf = new ArrayBuffer(44 + n * 4);
    const dv = new DataView(buf);
    function str(o, s) { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); }
    str(0, 'RIFF'); dv.setUint32(4, 36 + n * 4, true); str(8, 'WAVE');
    str(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true);
    dv.setUint32(24, sr, true); dv.setUint32(28, sr * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true);
    str(36, 'data'); dv.setUint32(40, n * 4, true);
    const pcm = new Int16Array(n * 2);
    for (let i = 0; i < n; i++) {
      let a = Math.round(L[i] * 32767), b = Math.round(R[i] * 32767);
      if (!(a === a)) a = 0;
      if (!(b === b)) b = 0;
      pcm[2 * i] = a > 32767 ? 32767 : a < -32767 ? -32767 : a;
      pcm[2 * i + 1] = b > 32767 ? 32767 : b < -32767 ? -32767 : b;
    }
    const little = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;
    if (little) new Int16Array(buf, 44, n * 2).set(pcm);
    else for (let i = 0; i < n * 2; i++) dv.setInt16(44 + 2 * i, pcm[i], true);
    return buf;
  }

  // ------------------------------------------------------------------------------------------------
  // CRC-32, UTF-8, ZIP (stored)
  // ------------------------------------------------------------------------------------------------
  const CRC_TABLE = (function () {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();

  function toBytes(data, fn) {
    if (data instanceof Uint8Array) return data;
    if (data instanceof ArrayBuffer) return new Uint8Array(data);
    if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    if (typeof data === 'string') return utf8(data);
    throw new Error('Export.' + fn + ': dados inválidos');
  }

  function crc32(bytes) {
    const b = toBytes(bytes, 'crc32');
    let c = 0xFFFFFFFF;
    for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function utf8(str) {
    str = String(str);
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let cp = str.charCodeAt(i);
      if (cp >= 0xD800 && cp <= 0xDBFF && i + 1 < str.length) {
        const lo = str.charCodeAt(i + 1);
        if (lo >= 0xDC00 && lo <= 0xDFFF) { cp = 0x10000 + ((cp - 0xD800) << 10) + (lo - 0xDC00); i++; }
      }
      if (cp >= 0xD800 && cp <= 0xDFFF) cp = 0xFFFD;      // lone surrogate
      if (cp < 0x80) out.push(cp);
      else if (cp < 0x800) out.push(0xC0 | (cp >> 6), 0x80 | (cp & 63));
      else if (cp < 0x10000) out.push(0xE0 | (cp >> 12), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
      else out.push(0xF0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
    }
    return Uint8Array.from(out);
  }

  const DOS_TIME = 0, DOS_DATE = (0 << 9) | (1 << 5) | 1;   // 1980-01-01 00:00:00

  function zipStored(entries) {
    if (!Array.isArray(entries)) throw new Error('Export.zipStored: lista de arquivos inválida');
    const files = entries.map(function (e, i) {
      if (!e || typeof e.name !== 'string' || !e.name) throw new Error('Export.zipStored: arquivo ' + i + ' sem nome');
      const data = toBytes(e.data, 'zipStored');
      return { name: utf8(e.name), data: data, crc: crc32(data) };
    });
    let size = 22;
    for (let i = 0; i < files.length; i++) size += 30 + files[i].name.length + files[i].data.length + 46 + files[i].name.length;
    if (size > 0xFFFFFFFF || files.length > 0xFFFF) throw new Error('Export.zipStored: grande demais (sem ZIP64)');
    const out = new Uint8Array(size);
    const dv = new DataView(out.buffer);
    let p = 0;
    const offsets = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      offsets.push(p);
      dv.setUint32(p, 0x04034B50, true); dv.setUint16(p + 4, 20, true); dv.setUint16(p + 6, 0x0800, true);
      dv.setUint16(p + 8, 0, true); dv.setUint16(p + 10, DOS_TIME, true); dv.setUint16(p + 12, DOS_DATE, true);
      dv.setUint32(p + 14, f.crc, true); dv.setUint32(p + 18, f.data.length, true); dv.setUint32(p + 22, f.data.length, true);
      dv.setUint16(p + 26, f.name.length, true); dv.setUint16(p + 28, 0, true);
      out.set(f.name, p + 30); p += 30 + f.name.length;
      out.set(f.data, p); p += f.data.length;
    }
    const cdStart = p;
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      dv.setUint32(p, 0x02014B50, true); dv.setUint16(p + 4, 20, true); dv.setUint16(p + 6, 20, true);
      dv.setUint16(p + 8, 0x0800, true); dv.setUint16(p + 10, 0, true); dv.setUint16(p + 12, DOS_TIME, true);
      dv.setUint16(p + 14, DOS_DATE, true); dv.setUint32(p + 16, f.crc, true); dv.setUint32(p + 20, f.data.length, true);
      dv.setUint32(p + 24, f.data.length, true); dv.setUint16(p + 28, f.name.length, true); dv.setUint16(p + 30, 0, true);
      dv.setUint16(p + 32, 0, true); dv.setUint16(p + 34, 0, true); dv.setUint16(p + 36, 0, true);
      dv.setUint32(p + 38, 0, true); dv.setUint32(p + 42, offsets[i], true);
      out.set(f.name, p + 46); p += 46 + f.name.length;
    }
    const cdSize = p - cdStart;
    dv.setUint32(p, 0x06054B50, true); dv.setUint16(p + 4, 0, true); dv.setUint16(p + 6, 0, true);
    dv.setUint16(p + 8, files.length, true); dv.setUint16(p + 10, files.length, true);
    dv.setUint32(p + 12, cdSize, true); dv.setUint32(p + 16, cdStart, true); dv.setUint16(p + 20, 0, true);
    return out;
  }

  // ------------------------------------------------------------------------------------------------
  // Stems
  // ------------------------------------------------------------------------------------------------
  const GROUPS = [
    { id: 'drums', label: 'Bateria', roles: ['drums', 'perc'] },
    { id: 'bass', label: 'Baixo', roles: ['bass'] },
    { id: 'harmony', label: 'Harmonia', roles: ['chords', 'pad', 'arp'] },
    { id: 'melody', label: 'Melodia', roles: ['lead', 'counter', 'vox'] },
    { id: 'fx', label: 'FX', roles: ['fx', 'texture'] }
  ];
  const BUS_GROUP = { drums: 'drums', bass: 'bass', music: 'harmony', lead: 'melody', fx: 'fx' };

  function songTracks(song) { return song && Array.isArray(song.tracks) ? song.tracks.filter(function (t) { return t && typeof t === 'object'; }) : []; }
  function trackId(t, i) { return t.id !== undefined && t.id !== null ? String(t.id) : 'track' + i; }

  function stemGroups(song, mutes) {
    if (!song || typeof song !== 'object') throw new Error('Export.stemGroups: música inválida');
    const m = mutes && typeof mutes === 'object' ? mutes : {};
    const out = GROUPS.map(function (g) { return { id: g.id, label: g.label, tracks: [] }; });
    songTracks(song).forEach(function (t, i) {
      const id = trackId(t, i);
      if (m[id]) return;
      let gi = -1;
      for (let k = 0; k < GROUPS.length; k++) if (GROUPS[k].roles.indexOf(t.role) >= 0) gi = k;
      if (gi < 0) {
        const byBus = BUS_GROUP[t.bus];
        gi = byBus ? GROUPS.findIndex(function (g) { return g.id === byBus; }) : 2;
      }
      out[gi].tracks.push(id);
    });
    return out.filter(function (g) { return g.tracks.length > 0; });
  }

  function slug(str) {
    let s = String(str || '');
    if (typeof s.normalize === 'function') s = s.normalize('NFD');
    s = s.replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return s || 'faixa';
  }
  function pad2(n) { return n < 10 ? '0' + n : String(n); }

  const PC_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  function readme(song, list, grouped, makeupDb) {
    const lb = song.labels && typeof song.labels === 'object' ? song.labels : {};
    const key = song.keyName || (typeof song.tonic === 'number' ? PC_NAMES[((song.tonic % 12) + 12) % 12] + (song.mode ? ' ' + song.mode : '') : '—');
    const lines = [
      'Compositor HD — stems',
      '',
      'Título: ' + (song.title || 'Sem título'),
      'Gênero: ' + (lb.genre || song.genre || '—'),
      'Mood: ' + (lb.mood || song.mood || '—'),
      'Vibe: ' + (lb.vibe || song.vibe || '—'),
      'Tom: ' + key,
      'BPM: ' + (song.bpm || '—'),
      'Semente: ' + (song.seed !== undefined ? song.seed : '—'),
      '',
      (grouped ? 'Stems agrupados:' : 'Stems por faixa:'),
    ];
    list.forEach(function (x) { lines.push('  ' + x.file + ' — ' + x.label + (grouped ? ' (' + x.tracks.join(', ') + ')' : '')); });
    lines.push('', 'WAV 16 bits, estéreo, ' + (Engine ? Engine.SAMPLE_RATE : 44100) + ' Hz, todos com o mesmo início e a mesma duração.',
      'A soma dos stems ≈ mix sem limitador (mesmo ganho de make-up: ' + (Math.round(makeupDb * 100) / 100) + ' dB; sem glue nem limitador).',
      'Faixas mudas não foram exportadas.', '');
    return lines.join('\r\n');
  }

  function renderStems(song, opts) {
    return new Promise(function (resolve, reject) {
      if (!Engine) { reject(new Error('Export.renderStems: HD.Engine não carregado')); return; }
      if (!song || typeof song !== 'object') { reject(new Error('Export.renderStems: música inválida')); return; }
      const o = opts && typeof opts === 'object' ? opts : {};
      const mutes = o.mutes && typeof o.mutes === 'object' ? o.mutes : {};
      const grouped = !!o.grouped;
      const onProgress = typeof o.onProgress === 'function' ? o.onProgress : null;
      const cancel = o.cancel && typeof o.cancel === 'object' ? o.cancel : null;
      let list;
      if (grouped) list = stemGroups(song, mutes).map(function (g) { return { label: g.label, tracks: g.tracks }; });
      else {
        list = [];
        songTracks(song).forEach(function (t, i) {
          const id = trackId(t, i);
          if (!mutes[id]) list.push({ label: t.name || id, tracks: [id] });
        });
      }
      list.forEach(function (x, i) { x.file = pad2(i + 1) + '-' + slug(x.label) + '.wav'; });
      const needMix = !(typeof o.makeupDb === 'number' && isFinite(o.makeupDb));
      const steps = list.length + (needMix ? 1 : 0);
      const base = { instruments: o.instruments, mutes: mutes, trackOverrides: o.trackOverrides, cancel: cancel, loopSeam: false };
      if (typeof o.sampleRate === 'number') base.sampleRate = o.sampleRate;
      if (typeof o.tailSec === 'number') base.tailSec = o.tailSec;
      const files = [];
      let makeupDb = needMix ? 0 : o.makeupDb, idx = 0;
      function progress(i, f) { if (onProgress) onProgress(Math.min(1, (i + f) / Math.max(1, steps))); }
      function next() {
        if (cancel && cancel.cancelled) { reject(new Error('cancelled')); return; }
        const done = idx;
        if (needMix && idx === 0) {
          Engine.render(song, Object.assign({}, base, { onProgress: function (f) { progress(0, f); } })).then(function (r) {
            makeupDb = r.makeupDb; idx++; next();
          }, reject);
          return;
        }
        const k = idx - (needMix ? 1 : 0);
        if (k >= list.length) {
          files.push({ name: 'LEIA-ME.txt', data: utf8(readme(song, list, grouped, makeupDb)) });
          progress(steps, 0);
          resolve({ files: files, zip: zipStored(files) });
          return;
        }
        const item = list[k];
        Engine.render(song, Object.assign({}, base, { only: item.tracks, makeupDb: makeupDb, onProgress: function (f) { progress(done, f); } }))
          .then(function (r) {
            const wav = new Uint8Array(toWAV(r));
            r.left = null; r.right = null;           // release the floats right away
            files.push({ name: item.file, data: wav });
            idx++; next();
          }, reject);
      }
      next();
    });
  }

  return Object.freeze({
    toWAV: toWAV,
    crc32: crc32,
    utf8: utf8,
    zipStored: zipStored,
    stemGroups: stemGroups,
    renderStems: renderStems,
    slug: slug
  });
});
