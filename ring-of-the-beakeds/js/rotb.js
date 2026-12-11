// rotb.js — the .rotb save file: Ring of The Beakeds' own format for taking a save slot out of the game
// and bringing it back. No DOM: it runs in the browser and in Node (the tests).
//
// A .rotb file is plain text, so it survives e-mail, chat apps and cloud drives untouched:
//
//   RING OF THE BEAKEDS · SAVE FILE
//   format: 1
//   encoding: gzip+base64          (or json+base64 where the browser cannot compress)
//   exported: 2026-12-10T15:04:05.000Z
//   game: Day 14 · $5230 · 12 creatures · sandbox
//   champion: Sete Facas (14 wins)
//   bytes: 65913                   (the save's size before packing)
//   crc32: 1a2b3c4d                (a checksum of the save, to catch a damaged file)
//   ---
//   H4sIAAAAAAAAA+1d... (the save, packed, 76 characters a line)
//   --- end ---
//
// The header is only there to be read by people; the game trusts the checksum and the save itself.
// Saves copied out as text by older versions (bare base64, no header) still import, and so do .rob
// files, from when the game was called Ring of Beakers: the same format under the old name.
(function () {
  'use strict';
  const RB = (globalThis.RB = globalThis.RB || {});
  const MAGIC = 'RING OF THE BEAKEDS · SAVE FILE', FORMAT = 1, EXT = '.rotb';
  const OLD_MAGIC = 'RING OF BEAKERS · SAVE FILE'; // a .rob file, before the rename

  // CRC-32, the one zip uses
  const TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return ((c ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0');
  }
  const utf8 = (s) => new TextEncoder().encode(s);
  const text = (b) => new TextDecoder().decode(b);
  function toB64(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function fromB64(str) {
    const s = atob(str.replace(/[^A-Za-z0-9+/=]/g, '')), b = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b;
  }
  const canPack = () => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function' && typeof Blob === 'function' && typeof Response === 'function';
  async function through(bytes, Stream) {
    const out = new Blob([bytes]).stream().pipeThrough(new Stream('gzip'));
    return new Uint8Array(await new Response(out).arrayBuffer());
  }
  const wrap = (s) => s.replace(/.{1,76}/g, '$&\n').trimEnd();

  // One line about the game in the slot, for the header and the import window.
  function summary(meta) {
    if (!meta) return 'a saved game';
    return 'Day ' + meta.day + ' · $' + meta.money + ' · ' + meta.birds + ' creature' + (meta.birds === 1 ? '' : 's') + (meta.sandbox ? ' · sandbox' : '') + (meta.won ? ' · Grand Ring won' : '');
  }
  // A file name for a slot: ring-of-the-beakeds_slot-2_day-14.rotb
  const fileName = (slot, meta) => 'ring-of-the-beakeds_slot-' + (slot + 1) + (meta ? '_day-' + meta.day : '') + EXT;

  // raw: the slot as stored ({ meta, data } as JSON text). Returns the .rotb file's text.
  async function encode(raw, meta, o) {
    o = o || {};
    const bytes = utf8(raw), packed = o.pack !== false && canPack();
    const body = packed ? await through(bytes, CompressionStream) : bytes;
    const head = [MAGIC, 'format: ' + FORMAT, 'encoding: ' + (packed ? 'gzip' : 'json') + '+base64', 'exported: ' + (o.date || new Date()).toISOString(), 'game: ' + summary(meta)];
    if (meta && meta.champ) head.push('champion: ' + meta.champ.name + (meta.champ.wins ? ' (' + meta.champ.wins + ' win' + (meta.champ.wins === 1 ? '' : 's') + ')' : ''));
    head.push('bytes: ' + bytes.length, 'crc32: ' + crc32(bytes), '---');
    return head.join('\n') + '\n' + wrap(toB64(body)) + '\n--- end ---\n';
  }

  // Read a .rotb file (or a .rob one, or an old bare-text backup). Resolves to { raw, header, legacy } or rejects with
  // an Error whose message can be shown to the player as it is.
  async function decode(str) {
    str = String(str || '').replace(/^﻿/, '').replace(/\r\n?/g, '\n').trim();
    if (!str) throw new Error('That file is empty.');
    if (!str.startsWith(MAGIC) && !str.startsWith(OLD_MAGIC)) {
      // an older backup: the slot as base64 text, no header
      let raw = null;
      try { raw = decodeURIComponent(escape(atob(str.replace(/\s+/g, '')))); } catch (e) { raw = null; }
      if (raw === null || !looksLikeSave(raw)) throw new Error('That is not a Ring of The Beakeds save (.rotb) file.');
      return { raw, header: {}, legacy: true };
    }
    const lines = str.split('\n'), header = {};
    let i = 1;
    for (; i < lines.length && lines[i].trim() !== '---'; i++) {
      const m = /^([a-z0-9]+):\s*(.*)$/i.exec(lines[i].trim());
      if (m) header[m[1].toLowerCase()] = m[2];
    }
    if (i >= lines.length) throw new Error('That save file is cut short: its contents are missing.');
    if (+header.format > FORMAT) throw new Error('That save comes from a newer version of Ring of The Beakeds. Update the game to open it.');
    const end = lines.findIndex((l, k) => k > i && l.trim() === '--- end ---');
    if (end < 0) throw new Error('That save file is cut short: it does not end where it should.');
    let bytes;
    try { bytes = fromB64(lines.slice(i + 1, end).join('')); } catch (e) { throw new Error('That save file is damaged.'); }
    const enc = (header.encoding || 'json+base64').split('+')[0];
    if (enc === 'gzip') {
      if (!canPack()) throw new Error('This browser cannot unpack that save file. Try another browser.');
      try { bytes = await through(bytes, DecompressionStream); } catch (e) { throw new Error('That save file is damaged.'); }
    } else if (enc !== 'json') throw new Error('That save file is packed in a way this version does not know.');
    if (header.crc32 && crc32(bytes) !== header.crc32.toLowerCase()) throw new Error('That save file is damaged (its checksum does not match).');
    const raw = text(bytes);
    if (!looksLikeSave(raw)) throw new Error('That file holds no Ring of The Beakeds save.');
    return { raw, header, legacy: false };
  }
  function looksLikeSave(raw) {
    try { const o = JSON.parse(raw); return !!(o && o.data && Array.isArray(o.data.birds)); } catch (e) { return false; }
  }

  RB.rotb = { MAGIC, OLD_MAGIC, FORMAT, EXT, encode, decode, crc32, summary, fileName, canPack };
})();
