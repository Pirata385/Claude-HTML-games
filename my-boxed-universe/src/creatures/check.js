// Is a species from a save or a file fit to live in a box? q: { f: facts, g: genome }.
import { ORDERS } from './orders.js';
import { buildBody } from './body.js';
import { BIOMES } from '../world/biomes.js';
export function sound(q) {
  try { const f = q.f, n = [f.group, f.big, f.walk, f.run, f.fang], native = f.era === 'Native'; return (native ? /^n/.test(f.id) && ORDERS[f.order] && ORDERS[f.order].realm === f.realm : f.era === 'Made' && /^m[\w-]{1,40}$/.test(f.id) && !f.order && ['land', 'sea', 'air'].includes(f.realm)) && typeof f.name === 'string' && f.name.length < 60 && typeof f.plural === 'string' && Array.isArray(f.home) && f.home.length > 0 && f.home.every((b) => BIOMES[b]) && ['plant', 'meat', 'fish', 'both'].includes(f.diet) && n.every((v) => Number.isFinite(v) && v >= 0) && f.group >= 1 && f.big > 0.05 && f.big < 40 && buildBody(q.g, 0).skin.p.every(Number.isFinite); } catch { return false; }
}
