// Three boxes in IndexedDB. If the browser refuses storage the game still runs, and says that nothing will be kept.
export class Store {
  constructor() { this.db = null; this.memory = [null, null, null]; this.lasting = false; }
  async open() {
    try { this.db = await new Promise((ok, no) => { const r = indexedDB.open('my-boxed-universe', 1); r.onupgradeneeded = () => r.result.createObjectStore('boxes'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked')); }); this.lasting = true; if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { this.db = null; }
  }
  _run(mode, fn) { return new Promise((ok, no) => { const t = this.db.transaction('boxes', mode), r = fn(t.objectStore('boxes')); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error || new Error('storage failed')); }); }
  async all() { return Promise.all([0, 1, 2].map((i) => this.get(i))); }
  async get(i) { if (!this.db) return this.memory[i]; try { return (await this._run('readonly', (s) => s.get(i))) || null; } catch (e) { return this.memory[i]; } }
  // Planets of an infinite box are kept as 'box/planet'.
  async keys(i) { const p = `${i}/`; if (!this.db) return Object.keys(this.memory).filter((k) => k.startsWith(p)); try { return await this._run('readonly', (s) => s.getAllKeys(IDBKeyRange.bound(p, `${p}\uffff`))); } catch (e) { return []; } }
  async put(i, box) { this.memory[i] = box; if (this.db) await this._run('readwrite', (s) => s.put(box, i)); }
  async remove(i) { const l = typeof i === 'number' ? await this.keys(i) : []; for (const k of l) delete this.memory[k]; if (typeof i === 'number') this.memory[i] = null; else delete this.memory[i]; if (this.db) await this._run('readwrite', (s) => { for (const k of l) s.delete(k); return s.delete(i); }); }
}
