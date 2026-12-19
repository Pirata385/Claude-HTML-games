// Save files: 'LIFE' magic, header length, JSON header (parameters, clocks, RNG state, ledger, history,
// events, model version), then the raw per-cell arrays. Restoring gives the exact same continuation.
(function (G) {
  'use strict';
  const L = G.LIFE || (G.LIFE = {});
  const MAGIC = 0x4546494c; // bytes "LIFE"
  const FILE_VERSION = 1;

  function saveState(W, extra) {
    const F64 = L.WORLD_FIELDS64, F8 = L.WORLD_FIELDS8, n = W.n;
    const atm = Object.assign({}, W.atm, { partial: Object.assign({}, W.atm.partial), mass: Object.assign({}, W.atm.mass) });
    const header = {
      format: 'LIFE-SAVE', fileVersion: FILE_VERSION, model: L.MODEL_VERSION, n,
      params: W.params, clock: W.clock, atm, rng: W.rng.getState(), ledger: W.ledger,
      history: W.history.toJSON(), events: W.events, flags: W.flags, f64: F64, f8: F8, extra: extra || {},
    };
    const json = new TextEncoder().encode(JSON.stringify(header));
    const head = 8 + json.length, pad = (8 - head % 8) % 8;
    const buf = new ArrayBuffer(head + pad + F64.length * 8 * n + F8.length * n);
    const dv = new DataView(buf);
    dv.setUint32(0, MAGIC, true); dv.setUint32(4, json.length, true);
    new Uint8Array(buf, 8, json.length).set(json);
    let off = head + pad;
    for (const f of F64) { new Float64Array(buf, off, n).set(W[f]); off += 8 * n; }
    for (const f of F8) { new Uint8Array(buf, off, n).set(W[f]); off += n; }
    return buf;
  }

  function readHeader(buf) {
    if (!(buf instanceof ArrayBuffer) || buf.byteLength < 8) throw new Error('Arquivo inválido.');
    const dv = new DataView(buf);
    if (dv.getUint32(0, true) !== MAGIC) throw new Error('Não é um arquivo de LIFE.');
    const len = dv.getUint32(4, true);
    if (8 + len > buf.byteLength) throw new Error('Arquivo corrompido.');
    const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, len)));
    if (h.format !== 'LIFE-SAVE') throw new Error('Formato desconhecido.');
    if (h.fileVersion > FILE_VERSION) throw new Error('Arquivo de uma versão mais nova do jogo.');
    return { h, dataStart: 8 + len + (8 - (8 + len) % 8) % 8 };
  }

  function loadState(buf, grid) {
    const { h, dataStart } = readHeader(buf);
    const W = L.allocWorld(h.params, grid);
    if (W.n !== h.n) throw new Error('Grade incompatível.');
    const n = W.n;
    let off = dataStart;
    for (const f of h.f64) { if (W[f]) W[f].set(new Float64Array(buf.slice(off, off + 8 * n))); off += 8 * n; }
    for (const f of h.f8) { if (W[f]) W[f].set(new Uint8Array(buf, off, n)); off += n; }
    Object.assign(W.atm, h.atm);
    W.clock = h.clock;
    W.rng.setState(h.rng);
    W.ledger = h.ledger;
    W.history = L.History.fromJSON(h.history);
    W.events = h.events || [];
    W.flags = h.flags || {};
    W.diag = {};
    const v = []; for (let i = 0; i < n; i++) if (W.vent[i]) v.push(i);
    W.vents = Int32Array.from(v);
    W.loadedModel = h.model;
    W.extra = h.extra || {};
    return W;
  }

  L.saveState = saveState;
  L.loadState = loadState;
  L.readSaveHeader = (buf) => readHeader(buf).h;
})(typeof self !== 'undefined' ? self : globalThis);
