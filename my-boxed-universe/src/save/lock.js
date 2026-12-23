// The key to a box. Two pages with the same box open would write over each other, so only one of them gets it. The browser
// gives the key back by itself when a page closes or crashes. Where it knows no locks, everybody may open everything.
export class Keys {
  constructor(api) { this.api = api && typeof api.request === 'function' ? api : null; this.held = new Map(); }
  take(i) { if (!this.api || this.held.has(i)) return Promise.resolve(true); return new Promise((ok) => { try { this.api.request(`mbu-box-${i}`, { ifAvailable: true }, (lock) => { if (!lock) { ok(false); return undefined; } return new Promise((free) => { this.held.set(i, free); ok(true); }); }).catch(() => ok(true)); } catch (e) { ok(true); } }); }
  free(i) { const f = this.held.get(i); this.held.delete(i); if (f) f(); }
}
