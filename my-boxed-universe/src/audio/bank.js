// The shelf of finished sounds. What is not there yet is ordered from the worker that bakes them (worker/sounds.js); what has
// not been used for long is thrown away when the shelf is full.
import soundsSource from 'sounds-source';
import { serve } from '../worker/sounds.js';
const ROOM = 9e6; // how many numbers stay on the shelf: 36 MB
export class Bank {
  constructor() { this.shelf = new Map(); this.soon = []; this.asked = 0; this.size = 0; this.turn = 0; this.onBar = null; this.w = null; this.make = null; }
  // make: turns numbers into a buffer of the browser.
  open(make) {
    this.make = make; if (this.w) return; const got = (m) => this._got(m), inline = () => { const q = []; let on = false; const run = () => { const m = q.shift(); if (!m) { on = false; return; } serve(m, got); setTimeout(run, 0); }; this.w = { postMessage: (m) => { q.push(m); if (!on) { on = true; setTimeout(run, 0); } } }; for (const [key, e] of this.shelf) for (const o of e.wait) this.w.postMessage({ ...o, key }); };
    try { const w = new Worker(URL.createObjectURL(new Blob([soundsSource], { type: 'text/javascript' }))); let ok = false; w.onmessage = (e) => { ok = true; got(e.data); }; w.onerror = (e) => { if (ok) return; if (e.preventDefault) e.preventDefault(); w.terminate(); inline(); }; this.w = w; } catch (e) { inline(); }
  }
  post(m) { if (this.w) this.w.postMessage(m); }
  _got(m) {
    if (m.t === 'bar') { if (this.onBar) this.onBar(m); return; } const e = this.shelf.get(m.key); if (!e) return; const o = e.wait.shift(), b = this.make(m.d); e.b.push(b); this.size += b.length; if (e.first) { const f = e.first; e.first = null; f(b); } if (o && o.idle) { this.asked--; this._idle(); }
    if (this.size > ROOM) for (const [k, q] of [...this.shelf].sort((p, q2) => p[1].used - q2[1].used)) { if (this.size < ROOM * 0.8) break; if (q.stay || q.wait.length || k === m.key) continue; for (const x of q.b) this.size -= x.length; this.shelf.delete(k); }
  }
  // A finished sound, or null while it is being made; then `first` is called with it. most: how many variants there may be.
  get(key, order, most = 1, first = null, stay = false) {
    let e = this.shelf.get(key); if (!e) this.shelf.set(key, (e = { b: [], wait: [], used: 0, first: null, stay })); e.used = ++this.turn; if (e.b.length + e.wait.length < most && !e.wait.length) { const o = { ...order, v: e.b.length }; e.wait.push(o); this.post({ ...o, key }); } if (e.b.length) return e.b[e.b.length === 1 ? 0 : (e.last = ((e.last || 0) + 1 + Math.floor(Math.random() * (e.b.length - 1))) % e.b.length)]; if (first) e.first = first; return null;
  }
  // Made in advance, one after the other, whenever nothing else is asked for.
  prepare(list) { this.soon.push(...list); this._idle(); }
  _idle() { while (this.asked < 1 && this.soon.length) { const [key, order, stay] = this.soon.shift(); if (this.shelf.has(key)) continue; const o = { ...order, v: 0, idle: true }; this.shelf.set(key, { b: [], wait: [o], used: ++this.turn, first: null, stay: !!stay }); this.asked++; this.post({ t: o.t, name: o.name, k: o.k, voice: o.voice, v: 0, key }); } }
}
