// Save slots in IndexedDB, file export/import and report download. If IndexedDB is unavailable (some
// browsers on file://), slots live in memory for the session and file export still works.
(function (G) {
  'use strict';
  const L = G.LIFE || (G.LIFE = {});
  const DB = 'life-emergent-world', STORE = 'saves';

  function openDb() {
    return new Promise((res, rej) => {
      if (!G.indexedDB) return rej(new Error('IndexedDB indisponível'));
      let rq;
      try { rq = G.indexedDB.open(DB, 1); } catch (e) { return rej(e); }
      rq.onupgradeneeded = () => rq.result.createObjectStore(STORE, { keyPath: 'slot' });
      rq.onsuccess = () => res(rq.result);
      rq.onerror = () => rej(rq.error || new Error('IndexedDB falhou'));
    });
  }

  class Storage {
    constructor() { this.mem = new Map(); this.dbp = openDb().catch(() => null); }
    async tx(mode, fn) {
      const db = await this.dbp;
      if (!db) return null;
      return new Promise((res, rej) => {
        const t = db.transaction(STORE, mode), st = t.objectStore(STORE), rq = fn(st);
        t.oncomplete = () => res(rq && rq.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
      });
    }
    get persistent() { return this.dbp.then((d) => !!d); }
    async put(rec) {
      try { if (await this.dbp) { await this.tx('readwrite', (s) => s.put(rec)); return true; } } catch (e) { /* falls through to memory */ }
      this.mem.set(rec.slot, rec); return false;
    }
    async list() {
      let out = [];
      try {
        if (await this.dbp) {
          const all = await this.tx('readonly', (s) => s.getAll());
          out = (all || []).map((r) => ({ slot: r.slot, name: r.name, year: r.year, date: r.date, size: r.buffer.byteLength, auto: !!r.auto }));
        }
      } catch (e) { /* ignore */ }
      for (const r of this.mem.values()) out.push({ slot: r.slot, name: r.name, year: r.year, date: r.date, size: r.buffer.byteLength, auto: !!r.auto });
      return out.sort((a, b) => b.date - a.date);
    }
    async get(slot) {
      if (this.mem.has(slot)) return this.mem.get(slot);
      try { if (await this.dbp) return await this.tx('readonly', (s) => s.get(slot)); } catch (e) { /* ignore */ }
      return null;
    }
    async remove(slot) {
      this.mem.delete(slot);
      try { if (await this.dbp) await this.tx('readwrite', (s) => s.delete(slot)); } catch (e) { /* ignore */ }
    }
  }

  function download(name, data, type) {
    const url = URL.createObjectURL(new Blob([data], { type }));
    const a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  const fileSafe = (s) => String(s || 'mundo').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'mundo';

  L.Storage = Storage;
  L.download = download;
  L.fileSafe = fileSafe;
})(typeof self !== 'undefined' ? self : globalThis);
