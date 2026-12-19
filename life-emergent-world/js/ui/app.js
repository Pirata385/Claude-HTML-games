// Boot, simulation host (Web Worker, or the same Runtime on the main thread when workers are blocked, e.g.
// file:// in Chromium), render loop and input. The world state lives only in the simulation; the page sends
// requests and draws the snapshots it receives.
(function (G) {
  'use strict';
  const L = G.LIFE;
  const $ = (id) => document.getElementById(id);
  const now = () => performance.now();

  class SimHost {
    constructor(onMsg) { this.onMsg = onMsg; this.worker = null; this.rt = null; this.queue = []; this.kind = null; }
    start() {
      return new Promise((resolve) => {
        const local = (why) => {
          this.rt = new L.Runtime((m) => this.queue.push(m)); this.kind = 'local'; this.why = why;
          resolve('local');
        };
        let w;
        try { w = new Worker('js/sim/worker.js'); } catch (e) { return local(String(e && e.message || e)); }
        const timer = setTimeout(() => { w.terminate(); local('o worker não respondeu'); }, 6000);
        w.onerror = (e) => { if (e.preventDefault) e.preventDefault(); clearTimeout(timer); w.terminate(); if (!this.kind) local('erro ao iniciar o worker'); };
        w.onmessage = (e) => {
          if (!e.data || e.data.type !== 'boot') return;
          clearTimeout(timer);
          this.worker = w; this.kind = 'worker';
          w.onmessage = (ev) => this.onMsg(ev.data);
          w.onerror = (ev) => this.onMsg({ type: 'error', msg: ev.message || 'erro no worker' });
          resolve('worker');
        };
      });
    }
    send(m, transfer) {
      if (this.worker) this.worker.postMessage(m, transfer || []);
      else if (this.rt) { this.rt.handle(m); this.flush(); }
    }
    flush() { while (this.queue.length) this.onMsg(this.queue.shift()); }
    tick(budgetMs) { if (this.rt) { this.rt.tick(budgetMs); this.flush(); } }
  }

  const DEFAULTS = { res: 360, exag: 25, fog: 1, clouds: true, wind: false, autosave: true };

  class App {
    constructor() {
      this.canvas = $('view'); this.cam = new L.OrbitCamera();
      this.grid = null; this.info = null; this.snap = null; this.gases = null; this.speed = 0; this.lastSpeed = 3;
      this.selCell = -1; this.hoverCell = -1; this.mouse = null; this.dirty = true; this.drift = 0; this.ranSinceAuto = false;
      this.pendingNames = {}; this.afterReady = null; this.lastInspect = 0; this.keysDown = new Set(); this.lastFrame = now();
      this.settings = Object.assign({}, DEFAULTS);
      try { Object.assign(this.settings, JSON.parse(localStorage.getItem('life-ajustes') || '{}')); } catch (e) { /* ignore */ }
      this.hud = new L.HUD(this);
      this.storage = new L.Storage();
      try { this.renderer = new L.Renderer(this.canvas); } catch (e) {
        this.hud.fatal('Este navegador não oferece WebGL2, necessário para desenhar o planeta. Tente um Chrome, Edge, Firefox ou Safari atualizado. (' + e.message + ')');
        throw e;
      }
      this.host = new SimHost((m) => this.onMsg(m));
      this.frame = this.frame.bind(this);
    }

    async boot() {
      this.hud.loadSettings(this.settings); this.applySettings(this.settings, true);
      this.bindInput();
      this.hud.progress(0.02, 'Preparando a simulação…');
      await this.host.start();
      this.hud.progress(null);
      requestAnimationFrame(this.frame);
      setInterval(() => this.autosave(), 180000);
      const slots = await this.storage.list();
      this.hud.showNewWorld(false, slots.some((s) => s.slot === 'auto'));
    }

    // ---------- messages from the simulation ----------
    onMsg(m) {
      switch (m.type) {
        case 'progress': this.hud.progress(m.f, m.label); break;
        case 'ready': {
          this.grid = m.grid; this.info = m.info;
          this.renderer.setGrid(m.grid, m.info.seed, m.info.derived.R);
          this.hud.setWorld(m.info); this.hud.setEvents(m.events); this.hud.setHistory(m.history); this.hud.updatePlanet(m.stats);
          this.selCell = -1; this.hoverCell = -1; this.hud.updateInspector(null); this.renderer.setSelection(-1, 0);
          this.faceSun = true;
          this.hud.progress(null);
          const a = this.afterReady || { speed: 0 }; this.afterReady = null;
          this.setSpeed(a.speed);
          if (a.msg) this.hud.toast(a.msg);
          this.dirty = true;
          break;
        }
        case 'snap': {
          if (!this.grid) break;
          this.renderer.setFields(m.fields);
          this.host.send({ type: 'ack', buffer: m.fields.buffer }, [m.fields.buffer]);
          m.fields = null; this.snap = m; this.snapAt = now();
          if (this.faceSun) { this.faceSun = false; if (m.sun.diurnal) this.cam.yaw = m.sun.lon + 0.45; }
          this.hud.updateClock(m);
          if (m.gases) this.gases = m.gases;
          if (m.stats) this.hud.updatePlanet(m.stats, m.gases, m.ledger);
          if (m.history) this.hud.setHistory(m.history);
          if (m.newEvents) this.hud.addEvents(m.newEvents, true);
          this.refreshSelection();
          if (this.selCell >= 0 && now() - this.lastInspect > 500) { this.lastInspect = now(); this.host.send({ type: 'inspect', cell: this.selCell }); }
          this.dirty = true;
          break;
        }
        case 'toolResult': this.hud.toast(m.msg, m.ok ? '' : 'bad'); if (this.selCell >= 0) this.host.send({ type: 'inspect', cell: this.selCell }); break;
        case 'inspect': this.hud.updateInspector(m.data); break;
        case 'saved': this.onSaved(m); break;
        case 'report': L.download(`${L.fileSafe(this.info.name)}-relatorio-ano${Math.floor(this.snap ? this.snap.t / this.info.derived.yearSec : 0)}.md`, m.text, 'text/markdown'); break;
        case 'error':
          this.hud.toast('Erro na simulação: ' + m.msg, 'bad'); this.hud.progress(null);
          if ((m.during === 'init' || m.during === 'load') && !this.grid) this.hud.showNewWorld(false, false);
          break;
      }
    }

    // ---------- actions from the HUD ----------
    action(a) {
      if (a === 'new') this.storage.list().then((s) => this.hud.showNewWorld(!!this.grid, s.some((x) => x.slot === 'auto')));
      else if (a === 'saves') this.openSaves();
      else if (a === 'report') { if (this.grid) this.host.send({ type: 'report' }); }
      else if (a === 'settings') $('dlgSettings').showModal();
      else if (a === 'help') $('dlgHelp').showModal();
    }
    newWorld(params, spin) {
      this.hud.progress(0, 'Gerando o planeta…');
      this.afterReady = { speed: 3, msg: 'Mundo criado. O tempo está correndo a 1 dia por segundo; use a barra de cima para mudar.' };
      setTimeout(() => this.host.send({ type: 'init', params, spinupYears: spin }), 40);
    }
    setSpeed(level) {
      this.speed = level; if (level > 0) { this.lastSpeed = level; this.ranSinceAuto = true; }
      this.host.send({ type: 'speed', level }); this.hud.setSpeed(level); this.dirty = true;
    }
    setMap(id) {
      const i = L.MAP_MODES.findIndex((m) => m.id === id);
      if (i < 0) return;
      this.renderer.mode = i; this.hud.setMap(id); this.refreshSelection(); this.dirty = true;
    }
    applySettings(s, quiet) {
      Object.assign(this.settings, s);
      const r = this.renderer, st = this.settings;
      r.resScale = st.res; r.exag = st.exag; r.fogK = st.fog; r.showClouds = st.clouds; r.showWind = st.wind;
      this.hud.setExag(st.exag); this.refreshSelection(); this.dirty = true;
      if (!quiet) try { localStorage.setItem('life-ajustes', JSON.stringify(st)); } catch (e) { /* ignore */ }
    }
    toolChanged(t) {
      this.canvas.classList.toggle('tool', !!t && t.id !== 'observar' && !t.global);
      this.refreshSelection(); this.dirty = true;
    }
    applyTool(action) { if (this.grid) this.host.send({ type: 'tool', action }); }
    focusCell(c) {
      if (!this.grid || c < 0 || c >= this.grid.n) return;
      const x = this.grid.pos[3 * c], y = this.grid.pos[3 * c + 1], z = this.grid.pos[3 * c + 2];
      this.cam.yaw = Math.atan2(y, x); this.cam.pitch = Math.asin(Math.max(-1, Math.min(1, z)));
      this.select(c);
    }
    select(c) {
      this.selCell = c; this.refreshSelection();
      if (c >= 0) { this.lastInspect = now(); this.host.send({ type: 'inspect', cell: c }); this.hud.showTab('regiao'); }
      this.dirty = true;
    }
    refreshSelection() {
      if (!this.grid) return;
      const t = this.hud.toolDef(), regional = t && t.radius;
      if (regional && this.hoverCell >= 0) this.renderer.setSelection(this.hoverCell, this.hud.radiusKm * 1000 / this.info.derived.R);
      else this.renderer.setSelection(this.selCell, 0);
    }

    // ---------- saves ----------
    async openSaves() {
      const list = await this.storage.list();
      this.hud.showSlots(list, await this.storage.persistent, this.info && this.info.name);
    }
    save(name) {
      if (!this.grid) return this.hud.toast('Ainda não há mundo para salvar.', 'bad');
      const slot = 'j' + Date.now();
      this.pendingNames[slot] = name || this.info.name;
      this.host.send({ type: 'save', slot });
    }
    exportCurrent() { if (this.grid) this.host.send({ type: 'save', slot: 'export' }); }
    autosave() {
      if (!this.settings.autosave || !this.grid || !this.ranSinceAuto) return;
      this.ranSinceAuto = this.speed > 0;
      this.host.send({ type: 'save', slot: 'auto' });
    }
    async onSaved(m) {
      if (m.slot === 'export') {
        L.download(`${L.fileSafe(m.name)}-ano${Math.floor(m.year)}.life`, m.buffer, 'application/octet-stream');
        return this.hud.toast('Arquivo .life exportado.');
      }
      const auto = m.slot === 'auto', name = auto ? `${m.name}` : (this.pendingNames[m.slot] || m.name);
      delete this.pendingNames[m.slot];
      const persisted = await this.storage.put({ slot: m.slot, name, year: m.year, date: Date.now(), buffer: m.buffer, auto });
      if (!auto) this.hud.toast(persisted ? `Jogo salvo: ${name}.` : `Jogo salvo só nesta aba (o navegador não permite guardar dados aqui). Exporte um arquivo para não perder.`);
      if ($('dlgSaves').open) this.openSaves();
    }
    async slotAction(what, slot) {
      const rec = await this.storage.get(slot);
      if (!rec) return this.hud.toast('Jogo salvo não encontrado.', 'bad');
      if (what === 'load') this.loadBuffer(rec.buffer, `Jogo carregado: ${rec.name}. O tempo está pausado.`);
      else if (what === 'export') L.download(`${L.fileSafe(rec.name)}-ano${Math.floor(rec.year)}.life`, rec.buffer, 'application/octet-stream');
      else if (what === 'delete') { await this.storage.remove(slot); this.openSaves(); }
    }
    async importFile(file) {
      try { this.loadBuffer(await file.arrayBuffer(), `Arquivo importado: ${file.name}. O tempo está pausado.`); } catch (e) { this.hud.toast('Não foi possível ler o arquivo: ' + e.message, 'bad'); }
    }
    loadBuffer(buf, msg) {
      let h;
      try { h = L.readSaveHeader(buf); } catch (e) { return this.hud.toast('Arquivo inválido: ' + e.message, 'bad'); }
      if (h.model && h.model !== L.MODEL_VERSION) msg += ` (salvo com a versão ${h.model} dos modelos; a atual é ${L.MODEL_VERSION})`;
      $('dlgSaves').close(); $('dlgNew').close();
      this.hud.progress(0.5, 'Carregando o mundo…');
      this.afterReady = { speed: 0, msg };
      const copy = buf.slice(0);
      setTimeout(() => this.host.send({ type: 'load', buffer: copy }, [copy]), 30);
    }

    // ---------- input ----------
    bindInput() {
      const cv = this.canvas, ptrs = new Map();
      let start = null, moved = false, pinch = 0;
      cv.addEventListener('pointerdown', (e) => {
        cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (ptrs.size === 1) { start = { x: e.clientX, y: e.clientY }; moved = false; }
        if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); moved = true; }
        cv.focus({ preventScroll: true });
      });
      cv.addEventListener('pointermove', (e) => {
        this.mouse = { x: e.clientX, y: e.clientY };
        const p = ptrs.get(e.pointerId);
        if (!p) return;
        if (ptrs.size === 1) {
          const dx = e.clientX - p.x, dy = e.clientY - p.y;
          if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 5) { moved = true; cv.classList.add('drag'); }
          if (moved) this.rotate(dx, dy);
        } else if (ptrs.size === 2) {
          p.x = e.clientX; p.y = e.clientY;
          const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
          if (pinch > 0 && d > 0) { this.cam.dist = 1 + (this.cam.dist - 1) * pinch / d; this.cam.clamp(); this.dirty = true; }
          pinch = d; return;
        }
        p.x = e.clientX; p.y = e.clientY;
      });
      const up = (e) => {
        const had = ptrs.has(e.pointerId); ptrs.delete(e.pointerId); cv.classList.remove('drag');
        if (had && ptrs.size === 0 && !moved && e.type === 'pointerup') this.click(e.clientX, e.clientY);
        if (ptrs.size === 0) { start = null; pinch = 0; }
      };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      cv.addEventListener('pointerleave', () => { this.mouse = null; if (this.hoverCell >= 0) { this.hoverCell = -1; this.refreshSelection(); this.dirty = true; } });
      cv.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(e.deltaY * (e.deltaMode ? 0.05 : 0.0012))); }, { passive: false });
      window.addEventListener('keydown', (e) => {
        if (e.target.closest && e.target.closest('input, select, textarea, dialog')) return;
        if (document.querySelector('dialog[open]')) return;
        const k = e.key;
        if (k === ' ') { e.preventDefault(); this.setSpeed(this.speed ? 0 : this.lastSpeed); }
        else if (/^[0-7]$/.test(k)) this.setSpeed(+k);
        else if (k === 'm' || k === 'M') { const ms = L.MAP_MODES, i = ms.findIndex((m) => m.id === this.hud.mapMode); this.setMap(ms[(i + (e.shiftKey ? ms.length - 1 : 1)) % ms.length].id); }
        else if (k === 'Escape') { this.hud.setTool('observar'); this.select(-1); }
        else if (k === '+' || k === '=') this.zoom(0.85);
        else if (k === '-' || k === '_') this.zoom(1 / 0.85);
        else if (k.startsWith('Arrow') || 'wasdWASD'.includes(k)) { this.keysDown.add(k.toLowerCase()); e.preventDefault(); }
      });
      window.addEventListener('keyup', (e) => this.keysDown.delete(e.key.toLowerCase()));
      window.addEventListener('blur', () => this.keysDown.clear());
      window.addEventListener('resize', () => { this.dirty = true; });
    }
    rotate(dx, dy) {
      const k = 0.0055 * Math.max(0.06, Math.min(1.4, (this.cam.dist - 1) / 2.4));
      this.cam.yaw -= dx * k; this.cam.pitch += dy * k; this.cam.clamp(); this.dirty = true;
    }
    zoom(f) { this.cam.dist = 1 + (this.cam.dist - 1) * f; this.cam.clamp(); this.dirty = true; }
    cellAt(x, y) {
      if (!this.grid) return -1;
      this.cam.update(this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight));
      const p = this.renderer.pick(this.cam, x, y);
      return p ? L.nearestCell(this.grid, p[0], p[1], p[2], this.selCell >= 0 ? this.selCell : undefined) : -1;
    }
    click(x, y) {
      const c = this.cellAt(x, y), t = this.hud.toolDef();
      if (c < 0) { if (t.id === 'observar') this.select(-1); return; }
      if (t.id !== 'observar' && !t.global) this.applyTool(this.hud.toolAction(c));
      this.select(c);
    }

    // ---------- frame ----------
    frame(t) {
      requestAnimationFrame(this.frame);
      const dt = Math.min(0.1, (t - this.lastFrame) / 1000); this.lastFrame = t;
      if (this.host.rt) this.host.tick(this.speed ? 7 : 2);
      if (this.keysDown.size) {
        const ks = this.keysDown, r = 260 * dt;
        this.rotate((ks.has('arrowleft') || ks.has('a') ? -r : 0) + (ks.has('arrowright') || ks.has('d') ? r : 0), (ks.has('arrowup') || ks.has('w') ? r : 0) + (ks.has('arrowdown') || ks.has('s') ? -r : 0));
      }
      const t2 = this.hud.toolDef();
      if (this.mouse && t2 && t2.radius && this.grid && (this.dirty || this.mouseMoved(this.mouse))) {
        const c = this.cellAt(this.mouse.x, this.mouse.y);
        if (c !== this.hoverCell) { this.hoverCell = c; this.refreshSelection(); this.dirty = true; }
      }
      if (this.speed) this.drift += dt * 0.015;
      if (!this.dirty && !this.speed) return;
      this.dirty = false;
      this.renderer.render(this.cam, this.view(t));
    }
    mouseMoved(m) { const k = m.x + ',' + m.y; if (k === this.lastMouseKey) return false; this.lastMouseKey = k; return true; }
    view(t) {
      const s = this.snap ? this.snap.sun : { dec: 0.3, lon: 0, diurnal: false }, d = this.info ? this.info.derived : null;
      let lon;
      if (s.diurnal && d && this.snap) {
        const ahead = this.snap.requested ? Math.min(this.snap.rate * (t - this.snapAt) / 1000, this.snap.dt) : 0;
        lon = s.lon - 2 * Math.PI * ahead / d.daySec;
      } else lon = this.cam.yaw + 0.55;
      const sun = [Math.cos(s.dec) * Math.cos(lon), Math.cos(s.dec) * Math.sin(lon), Math.sin(s.dec)];
      const gz = this.gases || {}, p = this.info ? this.info.params : null;
      const ang = p ? Math.pow(p.star.mass, 0.8) / p.orbit.distance : 1;
      return {
        sun, S0: d ? d.S0 : 1361, starTemp: d ? d.starTemp : 5772, starSize: 1.6 * Math.max(0.35, Math.min(6, ang)), drift: this.drift,
        atm: { P0: this.snap ? this.snap.P0 : 0, pCO2: gz.CO2 || 0, pCH4: gz.CH4 || 0, aerosol: this.snap ? this.snap.aerosol : 0 },
      };
    }
  }

  function start() {
    let app;
    try { app = new App(); } catch (e) { console.warn(e); return; }
    G.lifeApp = app;
    app.boot().catch((e) => app.hud.fatal(String(e && e.message || e)));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(typeof self !== 'undefined' ? self : globalThis);
