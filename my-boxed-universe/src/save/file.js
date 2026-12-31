// A box as one file: "MBU1", checksum, then a (gzipped when possible) header and binary parts.
import { sizeOf, SIZES, defaultParams } from '../world/worldgen.js';
import { clamp } from '../core/noise.js';
import { BEASTS } from '../creatures/species.js';
import { cleanLook } from '../hero/look.js';
import { cleanMortal } from '../mortal/self.js';
import { sound } from '../creatures/check.js';
import { cleanDeep } from '../world/deep.js';
import { cleanBook } from '../mortal/book.js';
import { cleanCosmos } from '../cosmos/log.js';
import { seasonDays } from '../life/calendar.js';
const MAGIC = [77, 66, 85, 49];
function crc(b) { let c = ~0; for (let i = 0; i < b.length; i++) { c ^= b[i]; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; }
async function pipe(bytes, stream) { const r = new Response(new Blob([bytes]).stream().pipeThrough(stream)); return new Uint8Array(await r.arrayBuffer()); }
const num = (v, a, b, d) => (Number.isFinite(+v) ? clamp(+v, a, b) : d);
export function cleanParams(p = {}) { const d = defaultParams(); return { seed: String(p.seed ?? d.seed).slice(0, 60), size: p.size === 'infinite' || SIZES.some((s) => s.id === p.size) ? p.size : sizeOf().id, land: num(p.land, 0.1, 0.92, d.land), mountains: num(p.mountains, 0, 1, d.mountains), heat: num(p.heat, -1, 1, 0), rain: num(p.rain, -1, 1, 0), strange: num(p.strange, 0, 1, d.strange) }; }
export function cleanBox(b) {
  const params = cleanParams(b.params), half = Math.min(1e5, sizeOf(params.size).side / 2), c = b.cam || {};
  return { v: 1, gen: num(b.gen, 1, 1e6, 1), name: String(b.name || 'Unnamed box').trim().slice(0, 40) || 'Unnamed box', params, time: num(b.time, 0, 23.999, 9), cycle: b.cycle !== false, bright: num(b.bright, 0.2, 2, 1), cam: { x: num(c.x, -half, half, 0), z: num(c.z, -half, half, 0), D: num(c.D, 3, half * 8, half * 4), yaw: num(c.yaw, -1e4, 1e4, 0.785), pitch: num(c.pitch, 0.05, 1.55, 0.7) }, edits: b.edits, preview: b.preview, created: num(b.created, 0, 1e15, Date.now()), played: num(b.played, 0, 1e15, Date.now()), minutes: num(b.minutes, 0, 1e9, 0), peoples: ['none', 'few', 'many'].includes(b.peoples) ? b.peoples : 'few', beasts: BEASTS[b.beasts] ? b.beasts : 'all', kin: b.kin === true, dragons: b.dragons === true, azhurans: b.azhurans === true, hyrans: b.hyrans === true, harpins: b.harpins === true, season: seasonDays(b.season), past: num(b.past, 0, 300, 120), epoch: Math.round(num(b.epoch, 0, 6, 0)), life: b.life && typeof b.life === 'object' ? b.life : null, sky: b.sky && typeof b.sky === 'object' ? b.sky : null, deep: cleanDeep(b.deep), mortal: cleanBook(b.mortal), grove: Array.isArray(b.grove) ? b.grove : null, guests: (Array.isArray(b.guests) ? b.guests : []).slice(0, 40).filter((q) => q && sound(q) && Number.isFinite(q.n)), hero: b.hero && typeof b.hero === 'object' ? { look: cleanLook(b.hero.look), me: cleanMortal(b.hero.me) } : null, ...(params.size === 'infinite' ? { cosmos: cleanCosmos(b.cosmos) } : {}) };
}
export async function packBox(b, planets = {}) {
  const own = Object.keys(planets).filter((k) => planets[k] && planets[k].edits), inner = await Promise.all(own.map(async (k) => new Uint8Array(await packBox({ ...planets[k], preview: null })))); const p = b.preview, h = Int16Array.from(p ? p.h : [], (v) => Math.round(v * 30000)), parts = [b.edits, h, p ? p.c : new Uint8Array(0), p ? p.props : new Float32Array(0), p && p.start ? p.start : new Uint32Array(0), p && p.homes ? p.homes : new Float32Array(0), ...inner].map((a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength)), { edits, preview, ...meta } = b; void edits; void preview;
  const head = new TextEncoder().encode(JSON.stringify({ meta, ...(own.length ? { own } : {}), sizes: parts.map((q) => q.length) })); let raw = new Uint8Array(4 + head.length + parts.reduce((s, q) => s + q.length, 0)); new DataView(raw.buffer).setUint32(0, head.length, true); raw.set(head, 4); let at = 4 + head.length; for (const q of parts) { raw.set(q, at); at += q.length; }
  let zip = 0; if (typeof CompressionStream !== 'undefined') { raw = await pipe(raw, new CompressionStream('gzip')); zip = 1; }
  const out = new Uint8Array(9 + raw.length); out.set(MAGIC); out[4] = zip; new DataView(out.buffer).setUint32(5, crc(raw), true); out.set(raw, 9); return out.buffer;
}
export async function unpackBox(buffer) {
  const b = new Uint8Array(buffer); if (b.length < 20 || MAGIC.some((v, i) => b[i] !== v)) throw new Error('This file is not a box.'); let raw = b.subarray(9); if (crc(raw) !== new DataView(b.buffer, b.byteOffset).getUint32(5, true)) throw new Error('This box file is damaged.');
  try {
    if (b[4]) { if (typeof DecompressionStream === 'undefined') throw new Error('old'); raw = await pipe(raw, new DecompressionStream('gzip')); } else raw = raw.slice();
    const n = new DataView(raw.buffer).getUint32(0, true), { meta, sizes, own } = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))); let at = 4 + n; const part = sizes.map((s) => { const q = raw.slice(at, at + s); at += s; return q; });
    const h = Float32Array.from(new Int16Array(part[1].buffer), (v) => v / 30000), start = new Uint32Array(part[4].buffer), preview = h.length ? { h, c: part[2], props: new Float32Array(part[3].buffer), start: start.length ? start : null, homes: part[5] ? new Float32Array(part[5].buffer) : null } : null; const box = cleanBox({ ...meta, edits: part[0], preview }); if (Array.isArray(own) && box.params.size === 'infinite') { box.planets = {}; for (let i = 0; i < own.length; i++) if (/^-?\d{1,9}(\.-?\d{1,9}){3,4}$/.test(own[i]) && part[6 + i]) { const q = await unpackBox(part[6 + i].slice().buffer); box.planets[own[i]] = q; } } return box;
  } catch (e) { throw new Error(e.message === 'old' ? 'This browser is too old to read packed box files.' : 'This box file is damaged.'); }
}
