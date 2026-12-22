// The creatures the player has made. Kept next to the boxes, each as its plan and as the finished species, so that a box
// can take it in without building it again.
import { clean, made, planOf } from './plan.js';
import { sound } from '../creatures/check.js';
import { seedFrom } from '../core/rng.js';
const KEY = 'bench', MOST = 80, KIND = 'my-boxed-creature';
// A species is named after its content: the same body and life give the same species, a changed one gives a new one.
const seen = new Map();
export function species(plan) { const text = JSON.stringify([plan.name, plan.base, plan.m, plan.foot, plan.parts, plan.col, plan.size, plan.life, plan.voice]), a = seedFrom(text), b = seedFrom(`${text.length}${text.slice(0, 999)}`); let q = seen.get(text); if (!q) { q = made(plan, `m${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`); if (seen.size > 5) seen.delete(seen.keys().next().value); seen.set(text, q); } return q; }
export class Shelf {
  constructor(store) { this.store = store; this.list = []; }
  // Every creature is looked over before it is trusted. That takes a moment each, so the page gets to breathe in between.
  load() { return (this.ready = this._load()); }
  async _load() { let d = null, t = Date.now(); try { d = await this.store.get(KEY); } catch { d = null; } this.list = []; for (const e of d && Array.isArray(d.list) ? d.list : []) { if (Date.now() - t > 10) { await new Promise((ok) => setTimeout(ok, 0)); t = Date.now(); } if (!e || typeof e.id !== 'string') continue; const plan = clean(e.plan); if (!plan) continue; plan.id = e.id; const q = sound(e.q) && e.q.f.era === 'Made' ? e.q : species(plan); if (sound(q)) this.list.push({ id: e.id, plan, q, date: Number.isFinite(e.date) ? e.date : 0 }); } }
  async _save() { await this.store.put(KEY, { v: 1, list: this.list }); }
  get(id) { return this.list.find((e) => e.id === id); }
  get full() { return this.list.length >= MOST; }
  // Puts a plan on the shelf, or its new state in place of the old one.
  async keep(raw) { await this.ready; const plan = clean(raw); if (!plan) throw new Error('This is not a creature.'); const old = plan.id && this.get(plan.id); if (!old && this.full) throw new Error(`The shelf holds ${MOST} creatures. Throw one away first.`); if (!plan.id) plan.id = `c${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`; const e = { id: plan.id, plan, q: species(plan), date: Date.now() }; if (old) this.list[this.list.indexOf(old)] = e; else this.list.unshift(e); await this._save(); return e; }
  async remove(id) { this.list = this.list.filter((e) => e.id !== id); await this._save(); }
  // A creature as a file, and back.
  write(id) { const { plan } = this.get(id), { id: _, date, ...rest } = plan; void _; void date; return JSON.stringify({ kind: KIND, v: 1, plan: rest }); }
  async read(text) { let d = null; try { d = JSON.parse(text); } catch { d = null; } const plan = d && d.kind === KIND ? clean(d.plan) : null; if (!plan) throw new Error('This file is not a creature.'); plan.id = ''; return this.keep(plan); }
  // A copy of a species that lives somewhere, to work on.
  async copy(q) { const p = planOf(q); p.id = ''; return this.keep(p); }
}
