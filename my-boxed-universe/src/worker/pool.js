// A few workers, each with its own copy of the world. Falls back to small slices on the page if workers are blocked.
import { makeHandler } from './jobs.js';
import workerSource from 'worker-source';
export class Pool {
  constructor(count, onMessage) {
    this.onMessage = onMessage; this.units = []; this.inline = false;
    try { const url = URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' })); for (let i = 0; i < count; i++) this._add(new Worker(url), i); }
    catch (e) { this._goInline(); }
  }
  _add(w, id) { const u = { id, w, busy: 0, send: (m) => w.postMessage(m) }; w.onmessage = (e) => { if (e.data.t === 'tile' || e.data.t === 'error') u.busy--; this.onMessage(e.data, u); }; w.onerror = (e) => { if (!this.inline && !u.ok) { e.preventDefault && e.preventDefault(); this._goInline(); } }; this.units.push(u); }
  _goInline() {
    this.inline = true; for (const u of this.units) if (u.w) u.w.terminate(); const u = { id: 0, busy: 0 }; const h = makeHandler((m) => { if (m.t === 'tile') u.busy--; this.onMessage(m, u); }); const q = []; let on = false;
    const run = () => { const m = q.shift(); if (!m) { on = false; return; } h(m); setTimeout(run, 0); }; u.send = (m) => { q.push(m); if (!on) { on = true; setTimeout(run, 0); } }; this.units = [u]; if (this.onRestart) this.onRestart();
  }
  all(m) { for (const u of this.units) u.send(m); }
  // The unit with the most room, or null when every queue is full.
  free(depth = 2) { let best = null; for (const u of this.units) if (u.busy < depth && (!best || u.busy < best.busy)) best = u; return best; }
}
