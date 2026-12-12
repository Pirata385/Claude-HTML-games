// Hamsterrível — online rooms. The host runs the real world; guests send inputs and draw a mirror.
//   transports: PeerJS (WebRTC: internet or the same Wi-Fi), BroadcastChannel (tabs of one browser,
//               ?transport=local) and an in-memory hub for the Node tests
//   host:   inputs in (newest wins), events out (reliable, ordered), snapshots out at 20 Hz (unordered)
//   guest:  other hamsters interpolated 100 ms behind; your own hamster predicted and re-simulated
//           from the host's state on every snapshot, so the controls answer at once
(function (root) {
  'use strict';
  const HR = root.HR;
  const C = HR.C;
  const DT = C.DT || 1 / 60;
  const Net = HR.Net = {};

  const PROTO = 1;
  const PREFIX = 'hamsterrivel-';
  const SNAP_EVERY = 3;        // host ticks per snapshot (20 Hz)
  const DELAY = 6;             // ticks other hamsters are shown behind the newest snapshot (100 ms)
  const CHUNK = 12000;         // characters per frame for big messages (levels)
  Net.PROTO = PROTO;

  const now = () => (root.performance && root.performance.now ? root.performance.now() : Date.now());
  const later = (fn, ms) => setTimeout(fn, ms);
  const r0 = (v) => Math.round(v || 0);
  const r1 = (v) => Math.round((v || 0) * 10) / 10;
  const r2 = (v) => Math.round((v || 0) * 100) / 100;
  const r3 = (v) => Math.round((v || 0) * 1000) / 1000;
  const num = (v) => (typeof v === 'number' && isFinite(v) ? v : 0);
  const ui = (fn, a, b) => { if (HR.UI && HR.UI[fn]) { try { HR.UI[fn](a, b); } catch (e) { console.error(e); } } };
  const toast = (msg, ms) => ui('toast', msg, ms);
  const cleanName = (s) => (HR.Profile ? HR.Profile.cleanName(s) : String(s || '').slice(0, 12));
  const cleanLook = (l) => (HR.Profile && HR.Spr ? HR.Profile.sanitizeLook(l) : (l && typeof l === 'object' ? l : {}));

  // =============================================================================================
  // inputs and hamsters, packed small
  // =============================================================================================
  Net.encInput = (f) => [f.seq | 0, Math.round(num(f.mx) * 100), Math.round(num(f.my) * 100),
    (f.jump ? 1 : 0) | (f.bite ? 2 : 0) | (f.grab ? 4 : 0) | (f.up ? 8 : 0) | (f.down ? 16 : 0),
    f.nJump | 0, f.nBite | 0, f.nGrab | 0, f.nUp | 0, Math.round(num(f.cx)), Math.round(num(f.cy)), f.nClick | 0, f.nRot | 0];
  Net.decInput = function (a) {
    const n = (i) => num(a[i]);
    const b = n(3);
    return {
      seq: n(0), mx: HR.clamp(n(1) / 100, -1, 1), my: HR.clamp(n(2) / 100, -1, 1),
      jump: !!(b & 1), bite: !!(b & 2), grab: !!(b & 4), up: !!(b & 8), down: !!(b & 16),
      nJump: n(4), nBite: n(5), nGrab: n(6), nUp: n(7), cx: n(8), cy: n(9), nClick: n(10), nRot: n(11),
    };
  };

  function packStation(st) {
    if (!st) return 0;
    const o = {};
    for (const k in st) o[k] = typeof st[k] === 'number' ? r2(st[k]) : st[k];
    return o;
  }
  // [0 id, 1 pid, 2 x, 3 y, 4 vx, 5 vy, 6 face, 7 flags, 8 stunT, 9 lockT, 10 pinT, 11 cheeks, 12 fat,
  //  13 carry, 14 carriedBy, 15 grab, 16 grabbedBy, 17 station, 18 ghost, 19 bite, 20 push, 21 squeak, 22 spin, 23 run,
  //  24 climb (wall side, 0 = not climbing), 25 climbing stamina]
  Net.packHam = function (h) {
    const f = (h.onGround ? 1 : 0) | (h.dead ? 2 : 0) | (h.finished ? 4 : 0) | (h.inside ? 8 : 0) | (h.frozen ? 16 : 0) | (h.ready ? 32 : 0) | (h.anim.moving ? 64 : 0);
    const g = h.ghost ? [r1(h.ghost.x), r1(h.ghost.y), h.ghost.face || 1] : 0;
    return [h.id, h.pid, r1(h.x), r1(h.y), r0(h.vx), r0(h.vy), h.face, f, r2(h.stunT), r2(h.lockT), r2(h.pinT), h.cheeks, r2(h.fat),
      h.carry, h.carriedBy, h.grab, h.grabbedBy, packStation(h.station), g, r2(h.anim.bite), r2(h.anim.push), r2(h.anim.squeak), r1(h.anim.spin), r2(h.anim.run),
      h.climb || 0, r2(h.climbStam === undefined ? 1 : h.climbStam)];
  };
  // Discrete state (and, with pos, the position) from a packed record.
  Net.applyHam = function (h, r, pos) {
    const f = r[7];
    if (pos) { h.x = r[2]; h.y = r[3]; h.vx = r[4]; h.vy = r[5]; h.onGround = !!(f & 1); h.anim.run = r[23]; }
    h.face = r[6] || 1;
    h.dead = !!(f & 2); h.finished = !!(f & 4); h.inside = !!(f & 8); h.frozen = !!(f & 16); h.ready = !!(f & 32); h.anim.moving = !!(f & 64);
    h.stunT = r[8]; h.lockT = r[9]; h.pinT = r[10]; h.cheeks = r[11]; h.fat = r[12];
    h.carry = r[13]; h.carriedBy = r[14]; h.grab = r[15]; h.grabbedBy = r[16];
    h.station = r[17] || null;
    if (r[18]) {
      if (!h.ghost || pos) h.ghost = Object.assign(h.ghost || { vx: 0, vy: 0 }, { x: r[18][0], y: r[18][1] });
      h.ghost.face = r[18][2];
    } else h.ghost = null;
    if (r[19] > h.anim.bite + 0.05) h.anim.bite = r[19];
    if (r[20] > h.anim.push + 0.05) h.anim.push = r[20];
    if (r[21] > h.anim.squeak + 0.05) h.anim.squeak = r[21];
    h.anim.spin = r[22];
    h.climb = r[24] || 0; h.climbStam = r[25] === undefined ? 1 : r[25];
  };

  // =============================================================================================
  // framing: JSON text, big messages cut into numbered pieces
  // =============================================================================================
  let chunkSeq = 1;
  function frames(str) {
    if (str.length <= CHUNK) return [str];
    const id = chunkSeq++, n = Math.ceil(str.length / CHUNK), out = [];
    for (let i = 0; i < n; i++) out.push('\u0001' + id + ':' + i + ':' + n + ':' + str.slice(i * CHUNK, (i + 1) * CHUNK));
    return out;
  }
  function assembler() {
    const parts = {};
    return function (raw) {
      if (typeof raw !== 'string') return null;
      if (raw.charCodeAt(0) === 1) {
        const a = raw.indexOf(':'), b = raw.indexOf(':', a + 1), c = raw.indexOf(':', b + 1);
        if (c < 0) return null;
        const id = raw.slice(1, a), i = +raw.slice(a + 1, b), n = +raw.slice(b + 1, c);
        if (!(n > 0 && n < 2000 && i >= 0 && i < n)) return null;
        const p = parts[id] || (parts[id] = { n, got: 0, list: [] });
        if (p.list[i] === undefined) { p.list[i] = raw.slice(c + 1); p.got++; }
        if (p.got < p.n) return null;
        delete parts[id];
        raw = p.list.join('');
      }
      try { return JSON.parse(raw); } catch (e) { return null; }
    };
  }

  // A transport's raw link is { id, send(str, fast), close(), onraw, ondown }. This wraps it with
  // JSON, framing and a "last heard" clock. fast = the unordered channel, when there is one.
  function wrapLink(raw) {
    const asm = assembler();
    const L = { id: raw.id, onmessage: null, onclose: null, closed: false, lastHeard: now() };
    L.send = function (msg, fast) {
      if (L.closed) return;
      const str = typeof msg === 'string' ? msg : JSON.stringify(msg);
      try {
        if (fast && str.length <= CHUNK) raw.send(str, true);
        else for (const f of frames(str)) raw.send(f, false);
      } catch (e) { /* a dying channel: its close event follows */ }
    };
    L.close = function () { if (L.closed) return; L.closed = true; try { raw.close(); } catch (e) { /* gone */ } };
    raw.onraw = function (s) {
      L.lastHeard = now();
      const m = asm(s);
      if (m && L.onmessage) { try { L.onmessage(m); } catch (e) { console.error(e); } }
    };
    raw.ondown = function () { if (L.closed) return; L.closed = true; if (L.onclose) L.onclose(); };
    return L;
  }
  Net.wrapLink = wrapLink;

  // =============================================================================================
  // transports: listen(code, {open, error(kind, msg), link(raw)}) / connect(code, {open(raw), error})
  // error kinds: taken, notfound, timeout, network, unsupported
  // =============================================================================================

  // In memory, for tests: nothing moves until hub.flush(). With opts.latency (in hub.tick() steps)
  // and opts.jitter, messages arrive late; "fast" ones also out of order, like the unordered channel.
  Net.memoryHub = function (opts) {
    opts = opts || {};
    const hub = { rooms: {}, queue: [], nextId: 1, time: 0, seq: 0, sent: 0, bytes: 0 };
    const rnd = opts.rng || Math.random;
    const post = (fn, fast, lane) => {
      let due = hub.time + (opts.latency || 0) + (fast && opts.jitter ? Math.floor(rnd() * (opts.jitter + 1)) : 0);
      if (!fast && lane) { due = Math.max(due, lane.last || 0); lane.last = due; }   // the reliable channel keeps its order
      hub.queue.push({ due, n: hub.seq++, fn });
    };
    hub.tick = function () { hub.time++; };
    hub.flush = function () {
      let n = 0;
      for (;;) {
        let best = -1;
        for (let i = 0; i < hub.queue.length; i++) {
          const q = hub.queue[i];
          if (q.due <= hub.time && (best < 0 || q.due < hub.queue[best].due || (q.due === hub.queue[best].due && q.n < hub.queue[best].n))) best = i;
        }
        if (best < 0) return n;
        hub.queue.splice(best, 1)[0].fn();
        n++;
      }
    };
    function pair() {
      const id = 'm' + hub.nextId++;
      const a = { id, onraw: null, ondown: null }, b = { id, onraw: null, ondown: null };
      const toA = {}, toB = {};
      let open = true;
      a.send = (s, fast) => { if (open) { hub.sent++; hub.bytes += s.length; post(() => { if (b.onraw) b.onraw(s); }, fast, toB); } };
      b.send = (s, fast) => { if (open) { hub.sent++; hub.bytes += s.length; post(() => { if (a.onraw) a.onraw(s); }, fast, toA); } };
      a.close = b.close = () => { if (!open) return; open = false; post(() => { if (a.ondown) a.ondown(); if (b.ondown) b.ondown(); }, false, toA); };
      return [a, b];
    }
    hub.transport = {
      listen(code, cb) {
        if (hub.rooms[code]) { post(() => cb.error('taken')); return { close() {} }; }
        hub.rooms[code] = cb;
        post(() => cb.open());
        return { close() { if (hub.rooms[code] === cb) delete hub.rooms[code]; } };
      },
      connect(code, cb) {
        let dead = false;
        post(() => {
          if (dead) return;
          const room = hub.rooms[code];
          if (!room) { cb.error('notfound'); return; }
          const [mine, theirs] = pair();
          room.link(theirs);
          cb.open(mine);
        });
        return { close() { dead = true; } };
      },
    };
    return hub;
  };

  // BroadcastChannel: tabs of the same browser (development and tests).
  function localTransport() {
    const BC = root.BroadcastChannel;
    const none = (cb) => { later(() => cb.error('unsupported'), 0); return { close() {} }; };
    return {
      listen(code, cb) {
        if (!BC) return none(cb);
        const ch = new BC(PREFIX + code);
        const links = {};
        let claimed = false, dead = false;
        ch.onmessage = (ev) => {
          const m = ev.data || {};
          if (m.k === 'who' && claimed) ch.postMessage({ k: 'here' });
          else if (m.k === 'here' && !claimed && !dead) { dead = true; ch.close(); cb.error('taken'); }
          else if (m.k === 'hi' && claimed && !links[m.from]) {
            const id = m.from;
            const l = links[id] = { id, onraw: null, ondown: null };
            l.send = (s) => { if (links[id]) ch.postMessage({ k: 'm', to: id, d: s }); };
            l.close = () => { if (!links[id]) return; delete links[id]; ch.postMessage({ k: 'bye', to: id }); };
            ch.postMessage({ k: 'ok', to: id });
            cb.link(l);
          } else if (m.k === 'm' && m.to === 'host' && links[m.from]) { const l = links[m.from]; if (l.onraw) l.onraw(m.d); }
          else if (m.k === 'bye' && m.to === 'host' && links[m.from]) { const l = links[m.from]; delete links[m.from]; if (l.ondown) l.ondown(); }
        };
        ch.postMessage({ k: 'who' });   // is the code free? another tab answers "here" if not
        later(() => { if (dead) return; claimed = true; cb.open(); }, 250);
        return { close() { if (dead) return; dead = true; for (const id in links) ch.postMessage({ k: 'bye', to: id }); later(() => { try { ch.close(); } catch (e) { /* closed */ } }, 50); } };
      },
      connect(code, cb) {
        if (!BC) return none(cb);
        const ch = new BC(PREFIX + code);
        const me = 'p' + Math.random().toString(36).slice(2, 10);
        let l = null, over = false;
        ch.onmessage = (ev) => {
          const m = ev.data || {};
          if (m.to !== me) return;
          if (m.k === 'ok' && !l && !over) {
            clearTimeout(timer);
            l = { id: me, onraw: null, ondown: null };
            l.send = (s) => { if (!over) ch.postMessage({ k: 'm', to: 'host', from: me, d: s }); };
            l.close = () => { if (over) return; over = true; ch.postMessage({ k: 'bye', to: 'host', from: me }); later(() => ch.close(), 50); };
            cb.open(l);
          } else if (m.k === 'm' && l && l.onraw) l.onraw(m.d);
          else if (m.k === 'bye' && l && !over) { over = true; if (l.ondown) l.ondown(); try { ch.close(); } catch (e) { /* closed */ } }
        };
        ch.postMessage({ k: 'hi', from: me });
        const timer = later(() => { if (l || over) return; over = true; try { ch.close(); } catch (e) { /* closed */ } cb.error('notfound'); }, 3000);
        return { close() { clearTimeout(timer); if (!l && !over) { over = true; try { ch.close(); } catch (e) { /* closed */ } } } };
      },
    };
  }

  // PeerJS: WebRTC data channels; the PeerJS server only introduces the two browsers.
  // ?peerhost=&peerport=&peerpath=&peersecure= point it at another PeerJS server (e.g. `npx peer`).
  function peerOptions() {
    const loc = root.location || {};
    const q = new URLSearchParams(loc.search || '');
    const o = { debug: 1 };
    if (q.get('peerhost')) {
      o.host = q.get('peerhost');
      o.secure = q.has('peersecure') ? q.get('peersecure') !== '0' && q.get('peersecure') !== 'false' : loc.protocol === 'https:';
      o.port = +(q.get('peerport') || (o.secure ? 443 : 80));
      o.path = q.get('peerpath') || '/';
    }
    return o;
  }
  function peerTransport() {
    const P = root.Peer;
    const none = (cb) => { later(() => cb.error('unsupported'), 0); return { close() {} }; };
    const kindOf = (err) => {
      const t = err && err.type;
      if (t === 'unavailable-id') return 'taken';
      if (t === 'peer-unavailable') return 'notfound';
      if (t === 'browser-incompatible') return 'unsupported';
      return 'network';
    };
    return {
      listen(code, cb) {
        if (!P) return none(cb);
        let peer, opened = false, closed = false;
        try { peer = new P(PREFIX + code, peerOptions()); } catch (e) { return none(cb); }
        const groups = {};   // guest peer id → its two channels and our link
        const timer = later(() => { if (!opened && !closed) { closed = true; try { peer.destroy(); } catch (e) { /* gone */ } cb.error('timeout'); } }, 20000);
        peer.on('open', () => { if (closed) return; opened = true; clearTimeout(timer); cb.open(); });
        peer.on('error', (err) => {
          if (closed) return;
          // trouble with one guest's connection must not take the whole room down
          if (opened && err && err.type !== 'unavailable-id' && err.type !== 'browser-incompatible' && err.type !== 'invalid-id') return;
          closed = true; clearTimeout(timer);
          try { peer.destroy(); } catch (e) { /* gone */ }
          cb.error(kindOf(err), err && err.message);
        });
        // lost the PeerJS server: guests already in keep playing; reconnect so new ones can join
        peer.on('disconnected', () => { if (!closed && opened) later(() => { try { if (!closed && peer.disconnected) peer.reconnect(); } catch (e) { /* retry later */ } }, 1500); });
        peer.on('connection', (dc) => {
          const g = groups[dc.peer] || (groups[dc.peer] = { r: null, u: null, link: null });
          if (dc.label === 'u') g.u = dc; else g.r = dc;
          dc.on('open', () => {
            if (dc !== g.r || g.link || closed) return;
            const l = g.link = { id: dc.peer, onraw: null, ondown: null };
            l.send = (s, fast) => { const c = fast && g.u && g.u.open ? g.u : g.r; c.send(s); };
            l.close = () => { delete groups[dc.peer]; try { g.r && g.r.close(); } catch (e) { /* gone */ } try { g.u && g.u.close(); } catch (e) { /* gone */ } };
            cb.link(l);
          });
          dc.on('data', (d) => { if (g.link && g.link.onraw) g.link.onraw(d); });
          dc.on('close', () => {
            if (dc !== g.r) return;
            const l = g.link;
            if (groups[dc.peer] === g) delete groups[dc.peer];
            try { g.u && g.u.close(); } catch (e) { /* gone */ }
            if (l && l.ondown) l.ondown();
          });
          dc.on('error', () => { /* followed by close */ });
        });
        return { close() { closed = true; clearTimeout(timer); later(() => { try { peer.destroy(); } catch (e) { /* gone */ } }, 300); } };
      },
      connect(code, cb) {
        if (!P) return none(cb);
        let peer, link = null, over = false;
        try { peer = new P(peerOptions()); } catch (e) { return none(cb); }
        const fail = (kind, msg) => {
          if (over) return;
          over = true; clearTimeout(timer);
          try { peer.destroy(); } catch (e) { /* gone */ }
          cb.error(kind, msg);
        };
        const timer = later(() => fail('timeout'), 20000);
        peer.on('open', () => {
          if (over) return;
          const r = peer.connect(PREFIX + code, { label: 'r', reliable: true, serialization: 'raw' });
          const u = peer.connect(PREFIX + code, { label: 'u', reliable: false, serialization: 'raw' });
          r.on('open', () => {
            if (over || link) return;
            clearTimeout(timer);
            link = { id: peer.id, onraw: null, ondown: null };
            link.send = (s, fast) => { const c = fast && u.open ? u : r; c.send(s); };
            link.close = () => { if (over) return; over = true; later(() => { try { peer.destroy(); } catch (e) { /* gone */ } }, 150); };
            cb.open(link);
          });
          const onData = (d) => { if (link && link.onraw) link.onraw(d); };
          r.on('data', onData); u.on('data', onData);
          r.on('close', () => {
            if (!link) { fail('network'); return; }
            if (over) return;
            over = true;
            if (link.ondown) link.ondown();
            try { peer.destroy(); } catch (e) { /* gone */ }
          });
          r.on('error', () => { /* followed by close */ }); u.on('error', () => { /* the reliable channel carries on */ });
        });
        peer.on('error', (err) => { if (!link) fail(kindOf(err), err && err.message); });
        return { close() { clearTimeout(timer); if (!link && !over) { over = true; try { peer.destroy(); } catch (e) { /* gone */ } } } };
      },
    };
  }

  function pickTransport() {
    const q = new URLSearchParams((root.location && root.location.search) || '');
    return q.get('transport') === 'local' ? localTransport() : peerTransport();
  }
  Net.localTransport = localTransport;
  Net.peerTransport = peerTransport;

  function errText(kind, host) {
    switch (kind) {
      case 'notfound': return 'Sala não encontrada. Confira o código ou peça um convite novo.';
      case 'taken': return 'Não consegui um código de sala livre. Tente de novo.';
      case 'timeout': return host ? 'O servidor de salas não respondeu. Verifique a internet e tente de novo.' : 'A conexão demorou demais: a sala pode ter fechado, ou esta rede bloqueia a conexão direta.';
      case 'unsupported': return 'Este navegador não suporta jogo online (WebRTC).';
      default: return 'Sem conexão com o servidor de salas. Verifique a internet; o modo solo com bots continua funcionando.';
    }
  }
  Net.errText = errText;

  function lobbyPack(w) {
    const lb = w.lobby;
    if (!lb || !HR.Lobby) return null;
    const wh = HR.Lobby.find(w, 'wheel'), g = HR.Lobby.find(w, 'gnaw');
    const out = [r3(wh.ang), r2(wh.spd), wh.occ, r1(wh.best), g.chew, r3(lb.seesaw.a)];
    for (const p of lb.bridge) out.push(r1(p.x), r1(p.y));
    return out;
  }
  function lobbyApply(w, a) {
    if (!w.lobby || !a || !HR.Lobby) return;
    const wh = HR.Lobby.find(w, 'wheel'), g = HR.Lobby.find(w, 'gnaw');
    wh.ang = a[0]; wh.spd = a[1]; wh.occ = a[2]; wh.best = a[3]; g.chew = a[4]; w.lobby.seesaw.a = a[5];
    const br = w.lobby.bridge;
    for (let i = 0; i < br.length && 7 + i * 2 < a.length; i++) { br[i].x = a[6 + i * 2]; br[i].y = a[7 + i * 2]; }
  }
  function hudCopy(hud) {
    if (!hud) return null;
    const o = Object.assign({}, hud);
    if (typeof o.timer === 'number') o.timer = r1(o.timer);
    return o;
  }

  // =============================================================================================
  // HOST
  // =============================================================================================
  Net.host = function (app, opts) {
    opts = opts || {};
    const tr = opts.transport || pickTransport();
    const S = { role: 'host', status: 'connecting', error: '', code: '', ping: 0, clients: [], k: 0 };
    let room = null, tries = 0, closed = false;
    let lastWorld = null, lastLV = -1, epoch = 0, snapN = 0, lastHud = '';
    const bodyMemo = new Map(), obsMemo = new Map();

    function setStatus(st, err) { S.status = st; S.error = err || ''; ui('refreshPanels'); }
    function open() {
      S.code = opts.code || HR.makeCode();
      room = tr.listen(S.code, {
        open() { if (!closed) setStatus('open'); },
        error(kind) {
          if (closed) return;
          if (kind === 'taken' && !opts.code && ++tries < 4) { open(); return; }
          setStatus('error', errText(kind, true));
        },
        link(raw) { if (closed) { raw.close(); return; } accept(wrapLink(raw)); },
      });
    }

    const guests = () => S.clients.filter((c) => c.pid);
    const playerList = () => app.players.map((p) => ({ id: p.id, name: p.name, look: p.look, bot: !!p.bot, botDiff: p.botDiff, spectator: !!p.spectator }));
    function sendAll(msg, fast) { const str = JSON.stringify(msg); for (const c of guests()) c.link.send(str, fast); }

    function accept(link) {
      const c = { link, pid: 0, seq: 0, inp: null, inpAt: 0, ack: 0, needLv: false, synced: false, born: now() };
      S.clients.push(c);
      link.onmessage = (m) => onMsg(c, m);
      link.onclose = () => drop(c, 'left');
    }

    function refuse(c, reason) {
      c.link.send({ t: 'end', reason });
      const l = c.link;
      S.clients = S.clients.filter((x) => x !== c);
      later(() => l.close(), 400);
    }

    function hello(c, m) {
      if (c.pid) return;
      if (m.proto !== PROTO) { refuse(c, 'proto'); return; }
      if (app.players.length >= C.MAX_PLAYERS) { refuse(c, 'full'); return; }
      const p = { id: app.nextPid++, name: cleanName(m.name) || 'Hamster', look: cleanLook(m.look), bot: false, online: true };
      c.pid = p.id;
      app.players.push(p);
      const w = app.world;
      if (w) {
        w.addPlayer(p);
        if (w.mode && w.mode.id === 'cage') { const s = w.level.spawn; w.spawnHam(p, s.x + (Math.random() - 0.5) * 120, s.y); }
        else { p.spectator = true; p.lateJoin = true; }
      }
      c.link.send({ t: 'welcome', pid: p.id, code: S.code, cfg: app.lobbyCfg, players: playerList(), lastResult: app.lastResult || null, proto: PROTO });
      c.needLv = true;
      toast(p.name + ' entrou na sala.');
      app.playersChanged();
    }

    function onMsg(c, m) {
      if (!m || typeof m !== 'object') return;
      switch (m.t) {
        case 'hello': hello(c, m); break;
        case 'i':
          // inputs may arrive out of order: the newest wins (presses are counters, so none is lost)
          if (c.pid && Array.isArray(m.i) && num(m.i[0]) > c.seq) { c.inp = Net.decInput(m.i); c.seq = c.inp.seq; c.inpAt = now(); }
          break;
        case 'ping': c.link.send({ t: 'pong', c: m.c }, true); break;
        case 'look': {
          const p = app.players.find((x) => x.id === c.pid);
          if (!p) break;
          p.look = cleanLook(m.look);
          if (m.name) p.name = cleanName(m.name) || p.name;
          const h = app.world && app.world.hamOf(p.id);
          if (h) { h.look = p.look; h.name = p.name; }
          app.playersChanged();
          break;
        }
        case 'req': if (c.pid && m.what === 'spawn' && typeof m.type === 'string' && app.trainSpawn) app.trainSpawn(m.type, c.pid); break;
        case 'resync': if (c.pid) c.needLv = true; break;
        case 'bye': drop(c, 'left'); break;
      }
    }

    function drop(c, why) {
      if (S.clients.indexOf(c) < 0) return;
      S.clients = S.clients.filter((x) => x !== c);
      const link = c.link;
      if (why === 'kick') later(() => link.close(), 400); else link.close();
      if (!c.pid) return;
      const p = app.players.find((x) => x.id === c.pid);
      app.players = app.players.filter((x) => x.id !== c.pid);
      if (app.world) {
        app.world.removePlayer(c.pid);
        delete app.world.inputs[c.pid]; delete app.world.lastInputs[c.pid];
      }
      if (p && !closed) toast(p.name + (why === 'kick' ? ' foi expulso da sala.' : ' saiu da sala.'));
      if (!closed) app.playersChanged();
    }

    function bodyEntry(h) {
      const obj = HR.Damage.pack(h.body);
      const str = JSON.stringify(obj);
      let m = bodyMemo.get(h.id);
      if (!m) { m = { str, obj, v: 1, n: 2 }; bodyMemo.set(h.id, m); }
      else if (m.str !== str) { m.str = str; m.obj = obj; m.v++; m.n = 2; }
      return m;
    }

    function levelMsg(w) {
      const md = w.mode || {};
      return {
        t: 'lv', k: S.k, ep: epoch, v: w.levelVersion || 0, wt: r3(w.t), tick: w.tick,
        level: HR.Level.pack(w.level), safe: !!w.safe,
        mode: { id: md.id, phase: md.phase, cfg: md.cfg || {}, totalDeposited: md.totalDeposited || 0 },
        lobby: !!w.lobby, lastResult: w.lobby ? w.lobby.lastResult || null : null, L: lobbyPack(w),
        obs: w.obs.map((o) => Object.assign(HR.Modes.packObs(o), { dir: o.dir, t: r3(o.t), s: o.s })),
        statics: w.statics,
        hams: w.hams.map((h) => { const b = bodyEntry(h); return { r: Net.packHam(h), name: h.name, look: h.look, bot: !!h.bot, body: b.obj, bv: b.v }; }),
        items: w.items.map((it) => [it.id, it.kind, r1(it.x), r1(it.y)]),
        proj: w.proj.map((p) => [p.id, p.kind, r1(p.x), r1(p.y), r0(p.vx), r0(p.vy), r2(p.ang)]),
        hud: hudCopy(w.hud),
      };
    }

    function snapshot(w) {
      snapN++;
      const s = { t: 's', k: S.k, ep: epoch, wt: r3(w.t), H: [], O: [] };
      const B = [];
      const rr = w.hams.length && snapN % 4 === 0 ? w.hams[(snapN / 4) % w.hams.length] : null;   // one body refreshed in turn
      for (const h of w.hams) {
        s.H.push(Net.packHam(h));
        const b = bodyEntry(h);
        if (b.n > 0 || h === rr) { B.push([h.id, b.v, b.obj]); if (b.n > 0) b.n--; }
      }
      if (B.length) s.B = B;
      const full = snapN % 20 === 0;
      for (const o of w.obs) {
        const str = JSON.stringify(o.s);
        let m = obsMemo.get(o.id);
        if (!m) { m = { str, n: 2 }; obsMemo.set(o.id, m); } else if (m.str !== str) { m.str = str; m.n = 2; }
        const row = [o.id, r3(o.t)];
        if (m.n > 0 || full) { row.push(o.s); if (m.n > 0) m.n--; }
        s.O.push(row);
      }
      if (w.items.length) s.I = w.items.map((it) => [it.id, it.kind, r1(it.x), r1(it.y)]);
      if (w.proj.length) s.P = w.proj.map((p) => [p.id, p.kind, r1(p.x), r1(p.y), r0(p.vx), r0(p.vy), r2(p.ang)]);
      const hud = hudCopy(w.hud), hs = JSON.stringify(hud);
      if (hs !== lastHud || snapN % 10 === 0) { s.hud = hud; lastHud = hs; }
      if (w.mode) s.M = [w.mode.id, w.mode.phase, w.mode.totalDeposited || 0];
      const L = lobbyPack(w);
      if (L) s.L = L;
      return s;
    }

    // ---- the API main.js calls --------------------------------------------------------------
    S.hostInputs = function (w) {
      const t = now();
      for (const c of S.clients) {
        if (!c.pid || !c.inp) continue;
        // a guest gone quiet (lag spike, background tab) stops running in place, keeping its counters
        w.inputs[c.pid] = t - c.inpAt > 500 ? Object.assign({}, c.inp, { mx: 0, my: 0, jump: false, bite: false, grab: false, up: false, down: false }) : c.inp;
        c.ack = c.seq;
      }
    };

    S.hostAfterTick = function (w, evs) {
      if (closed) return;
      S.k++;
      if (w !== lastWorld || (w.levelVersion || 0) !== lastLV) {
        lastWorld = w; lastLV = w.levelVersion || 0; epoch++;
        obsMemo.clear(); bodyMemo.clear(); lastHud = '';
        for (const c of S.clients) if (c.pid) c.needLv = true;
      }
      const list = guests();
      for (const c of list) if (c.needLv) { c.needLv = false; c.synced = true; c.link.send(levelMsg(w)); }
      if (evs && evs.length) {
        // hit events carry the body version, so a late one never undoes a newer wound
        for (const e of evs) if (e.e === 'hit') { const h = w.hamById(e.id); if (h) e.bv = bodyEntry(h).v; }
        const str = JSON.stringify({ t: 'e', k: S.k, l: evs });
        for (const c of list) if (c.synced) c.link.send(str);
      }
      if (S.k % SNAP_EVERY === 0 && list.some((c) => c.synced)) {
        const body = JSON.stringify(snapshot(w)).slice(1);
        for (const c of list) if (c.synced) c.link.send('{"a":' + c.ack + ',' + body, true);
      }
      if (S.k % 60 === 0) {
        const t = now();
        for (const c of S.clients.slice()) if (t - c.link.lastHeard > 15000 || (!c.pid && t - c.born > 15000)) drop(c, 'timeout');
      }
    };

    S.sendLevel = function () { for (const c of S.clients) if (c.pid) c.needLv = true; };
    S.broadcastPlayers = function () { sendAll({ t: 'pl', list: playerList() }); };
    S.broadcastCfg = function () { sendAll({ t: 'cfg', cfg: app.lobbyCfg }); };
    S.sendLook = function () { S.broadcastPlayers(); };
    S.sendResults = function (res) { sendAll({ t: 'res', res }); };
    S.request = function () {};
    S.clientTick = function () {};
    S.kick = function (pid) {
      const c = S.clients.find((x) => x.pid === pid);
      if (!c) return;
      c.link.send({ t: 'end', reason: 'kick' });
      drop(c, 'kick');
    };
    S.close = function () {
      if (closed) return;
      closed = true;
      for (const c of S.clients) { c.link.send({ t: 'end', reason: 'closed' }); const l = c.link; later(() => l.close(), 300); }
      S.clients = [];
      const rm = room;
      later(() => { if (rm) rm.close(); }, 350);
      S.status = 'closed';
    };

    open();
    return S;
  };

  // =============================================================================================
  // GUEST
  // =============================================================================================
  Net.join = function (app, code, opts) {
    opts = opts || {};
    const tr = opts.transport || pickTransport();
    const S = { role: 'client', status: 'connecting', error: '', code: HR.cleanCode(code), ping: 0, pid: 0 };
    let link = null, closed = false, conn = null;
    let mw = null, epoch = -1;           // the mirror world and which host world it shows
    let snaps = [];                      // recent snapshots, oldest first
    let lastK = -1, myTick = 0, offset = null, pingAt = -1e9;
    let hist = [], predicting = false, unknownT = 0, toldLate = false;
    const predictOn = opts.predict !== undefined ? opts.predict : !/[?&]pred=0/.test((root.location && root.location.search) || '');
    S.debug = { corrections: 0, snaps: 0, resims: 0 };

    function fail(msg) {
      if (closed) return;
      closed = true;
      clearInterval(keepAlive);
      S.status = 'error'; S.error = msg;
      try { if (link) link.close(); } catch (e) { /* gone */ }
      try { if (conn) conn.close(); } catch (e) { /* gone */ }
      if (app.netFailed) app.netFailed(msg);
    }

    conn = tr.connect(S.code, {
      open(raw) {
        if (closed) { raw.close(); return; }
        link = wrapLink(raw);
        link.onmessage = onMsg;
        link.onclose = () => fail('A conexão com a sala caiu.');
        const prof = opts.profile || (HR.Profile && HR.Profile.data) || {};
        link.send({ t: 'hello', proto: PROTO, name: prof.name || 'Hamster', look: prof.look });
      },
      error(kind) { fail(errText(kind, false)); },
    });

    function setPlayers(list) {
      const old = new Map(app.players.map((p) => [p.id, p]));
      app.players = (list || []).map((q) => Object.assign(old.get(q.id) || {}, { id: q.id, name: cleanName(q.name) || 'Hamster', look: cleanLook(q.look), bot: !!q.bot, botDiff: q.botDiff, spectator: !!q.spectator }));
      if (!mw) return;
      mw.players = app.players;
      for (const h of mw.hams) { const p = app.players.find((x) => x.id === h.pid); if (p) { h.name = p.name; h.look = p.look; h.bot = p.bot; } }
    }

    function onMsg(m) {
      switch (m.t) {
        case 'welcome':
          S.pid = m.pid; app.localPid = m.pid; S.status = 'open';
          setPlayers(m.players);
          if (m.cfg) app.lobbyCfg = m.cfg;
          if (m.lastResult) app.lastResult = m.lastResult;
          toast('Você entrou na sala ' + S.code + '!');
          ui('refreshPanels');
          break;
        case 'pl': setPlayers(m.list); ui('refreshPanels'); break;
        case 'cfg': if (m.cfg) app.lobbyCfg = m.cfg; ui('refreshPanels'); break;
        case 'lv': loadLevel(m); break;
        case 'e': if (mw) events(m.l || []); break;
        case 's': snapshotIn(m); break;
        case 'pong': if (m.c) { const rtt = Math.max(0, now() - m.c); S.ping = S.ping ? S.ping * 0.7 + rtt * 0.3 : rtt; } break;
        case 'res': app.lastResult = m.res; ui('showResults', m.res); break;
        case 'end':
          fail(m.reason === 'kick' ? 'Você foi expulso da sala.' : m.reason === 'full' ? 'A sala está cheia (8 hamsters).'
            : m.reason === 'proto' ? 'Sua versão do jogo é diferente da do anfitrião. Recarregue a página.' : 'O anfitrião fechou a sala.');
          break;
      }
    }

    function makeObs(p) {
      const o = HR.OB.create(p.type, p.x, p.y, p.rot, p.owner, { phase: p.phase, span: p.span, len: p.len, dir: p.dir, placed: p.placed });
      o.id = p.id;
      if (typeof p.t === 'number') o.t = p.t;
      if (p.s) o.s = p.s;
      return o;
    }
    function newHam(w, r, q) {
      const pid = r[1];
      const p = app.players.find((x) => x.id === pid);
      const look = cleanLook((q && q.look) || (p && p.look) || (HR.Spr ? HR.Spr.defaultLook(pid * 77) : {}));
      const h = HR.Ham.create(r[0], { id: pid, name: (q && q.name) || (p && p.name) || '?', look, bot: !!((q && q.bot) || (p && p.bot)) }, r[2], r[3]);
      h.bv = 0;
      Net.applyHam(h, r, true);
      w.hams.push(h);
      return h;
    }

    function loadLevel(m) {
      const L = HR.Level.unpack(m.level);
      const w = new HR.World(L, { isHost: false, seed: 1 });
      // the mirror never decides anything: damage, deaths and items come from the host
      w.event = () => {}; w.damage = () => []; w.kill = () => {};
      w.spillAlmonds = () => {}; w.spitAlmond = () => {}; w.spawnItem = () => ({});
      w.levelVersion = m.v; w.t = m.wt; w.tick = m.tick || 0; w.safe = !!m.safe;
      w.players = app.players;
      w.mode = { id: m.mode.id, phase: m.mode.phase, cfg: m.mode.cfg || {}, totalDeposited: m.mode.totalDeposited || 0, mirror: true };
      w.statics = m.statics || [];
      if (m.lobby && HR.Lobby) {
        HR.Lobby.setup(w);
        w.onUse = null; w.onBiteAir = null;
        w.lobby.lastResult = m.lastResult || null;
        lobbyApply(w, m.L);
      }
      for (const p of m.obs || []) w.obs.push(makeObs(p));
      for (const q of m.hams || []) {
        const h = newHam(w, q.r, q);
        h.body = HR.Damage.unpack(q.body); h.bv = q.bv || 0;
        HR.Ham.updateShape(h);
      }
      w.items = (m.items || []).map((a) => ({ id: a[0], kind: a[1], x: a[2], y: a[3], tx: a[2], ty: a[3], w: 7, h: 5, t: 0 }));
      w.proj = (m.proj || []).map(projFrom);
      w.hud = m.hud || null;
      w.rebuildEnv();
      mw = w; epoch = m.ep;
      snaps = []; lastK = m.k; hist = []; predicting = false; unknownT = 0;
      offset = m.k - myTick;
      app.setWorld(w);
      if (!toldLate && w.mode.id !== 'cage' && !w.hamOf(S.pid)) { toldLate = true; toast('A partida já começou: assista e entre na próxima rodada.', 4500); }
    }

    function projFrom(a) { return { id: a[0], kind: a[1], x: a[2], y: a[3], vx: a[4], vy: a[5], ang: a[6], bx: a[2], by: a[3], t: 0, w: 18, h: 9 }; }

    function events(list) {
      const w = mw;
      for (const e of list) {
        switch (e.e) {
          case 'obsAdd': if (e.o && !w.obs.some((o) => o.id === e.o.id)) w.obs.push(makeObs(e.o)); break;
          case 'obsDel': w.obs = w.obs.filter((o) => !(e.ids || []).includes(o.id)); break;
          case 'obsSync': { const keep = new Map(w.obs.map((o) => [o.id, o])); w.obs = (e.obs || []).map((p) => keep.get(p.id) || makeObs(p)); break; }
          case 'obsReset': for (const o of w.obs) HR.OB.reset(o); w.proj = []; break;
          case 'respawn': {
            const h = w.hamById(e.id);
            if (h) { HR.Ham.reset(h, h.x, h.y); if (h.pid === S.pid) { predicting = false; hist = []; } }
            break;
          }
          case 'hit': {
            const h = w.hamById(e.id);
            if (!h || !e.body) break;
            if (typeof e.bv === 'number' && e.bv < (h.bv || 0)) { delete e.body; break; }   // older than what we have
            h.body = HR.Damage.unpack(e.body); HR.Ham.updateShape(h);
            if (typeof e.bv === 'number') h.bv = e.bv;
            break;
          }
        }
      }
      w.rebuildEnv();
      if (app.handleEvents) app.handleEvents(list, w);
    }

    function snapshotIn(m) {
      if (!mw || m.ep !== epoch) return;
      S.debug.snaps++;
      // bodies are versioned, so even a late snapshot's are safe to use
      if (m.B) for (const b of m.B) {
        const h = mw.hamById(b[0]);
        if (h && b[1] > (h.bv || 0)) { h.bv = b[1]; h.body = HR.Damage.unpack(b[2]); HR.Ham.updateShape(h); }
      }
      if (m.k <= lastK) return;   // everything else: only news
      lastK = m.k;
      // clock: early packets pull the offset up quickly, late ones down slowly
      const sample = m.k - myTick;
      if (offset === null || Math.abs(sample - offset) > 60) offset = sample;
      else offset += (sample - offset) * (sample > offset ? 0.3 : 0.03);
      const H = new Map();
      for (const r of m.H || []) H.set(r[0], r);
      const ot = new Map();
      for (const o of m.O || []) ot.set(o[0], o[1]);
      snaps.push({ k: m.k, wt: m.wt, H, ot, P: m.P || [], L: m.L });
      if (snaps.length > 40) snaps.shift();

      // hamsters: new ones appear, missing ones go, discrete state right away
      for (const r of H.values()) { const h = mw.hamById(r[0]); if (h) Net.applyHam(h, r, false); else newHam(mw, r); }
      mw.hams = mw.hams.filter((h) => H.has(h.id));
      // obstacles: their state; ids we have never heard of mean we missed something
      let unknown = false;
      for (const o of m.O || []) {
        const ob = mw.obs.find((x) => x.id === o[0]);
        if (!ob) { unknown = true; continue; }
        if (o[2]) ob.s = o[2];
      }
      mw.obs = mw.obs.filter((o) => ot.has(o.id));
      if (unknown) {
        if (!unknownT) unknownT = now();
        else if (now() - unknownT > 1500) { link.send({ t: 'resync' }); unknownT = now() + 3000; }
      } else unknownT = 0;
      // almonds glide to where the host has them
      const items = new Map(mw.items.map((it) => [it.id, it]));
      mw.items = (m.I || []).map((a) => { const it = items.get(a[0]) || { id: a[0], kind: a[1], x: a[2], y: a[3], w: 7, h: 5, t: 0 }; it.tx = a[2]; it.ty = a[3]; return it; });
      mw.proj = (m.P || []).map(projFrom);
      if (m.hud !== undefined) mw.hud = m.hud;
      if (m.M) { mw.mode.id = m.M[0]; mw.mode.phase = m.M[1]; mw.mode.totalDeposited = m.M[2]; }
      if (m.L) lobbyApply(mw, m.L);
      // your own hamster: rewind to the host's state and replay the inputs it has not seen yet
      const me = mw.hamOf(S.pid);
      if (me && predicting && H.has(me.id)) reconcile(me, H.get(me.id), m.a | 0);
    }

    // ---- prediction ---------------------------------------------------------------------------
    // Actions (bite, grab, use) are the host's business: the guest predicts movement only.
    const strip = (inp, h) => Object.assign({}, inp, { bite: false, grab: false, nBite: h.lastNBite, nGrab: h.lastNGrab, nUp: h.lastNUp });
    const canPredict = (h) => predictOn && h && !h.dead && !h.station && !h.carriedBy && !h.grabbedBy && !h.frozen && !h.inside && !h.finished;

    function adoptLatest(h) {
      const s = snaps[snaps.length - 1];
      const r = s && s.H.get(h.id);
      if (r) Net.applyHam(h, r, true);
    }

    function reconcile(me, r, ack) {
      if (!hist.length) return;
      // the host has not reached the inputs we predicted from yet: wait for a newer snapshot
      if (ack < hist[0].seq && hist[0].seq - ack < 180) return;
      let i = -1;
      for (let j = hist.length - 1; j >= 0; j--) if (hist[j].seq <= ack) { i = j; break; }
      if (i < 0 || ack > hist[hist.length - 1].seq) { Net.applyHam(me, r, true); hist = []; S.debug.corrections++; return; }
      S.debug.resims++;
      const base = hist[i];
      const oldX = me.x, oldY = me.y;
      const anim = Object.assign({}, me.anim), jig = JSON.stringify(me.jig), pvx = me.pvx, pvy = me.pvy;
      me.x = r[2]; me.y = r[3]; me.vx = r[4]; me.vy = r[5]; me.onGround = !!(r[7] & 1); me.face = r[6] || 1;
      me.stunT = r[8]; me.lockT = r[9]; me.pinT = r[10];
      me.climb = r[24] || 0; me.climbStam = r[25] === undefined ? 1 : r[25];
      me.coyote = base.coyote; me.jumpBuf = base.jumpBuf; me.dropT = base.dropT; me.lastNJump = base.lastNJump; me.ground = null;
      const rest = hist.slice(i + 1);
      hist = [base];
      for (const e of rest) {
        HR.Ham.step(mw, me, e.inp, DT);
        Object.assign(e, { coyote: me.coyote, jumpBuf: me.jumpBuf, dropT: me.dropT, lastNJump: me.lastNJump });
        hist.push(e);
      }
      me.anim = anim; me.jig = JSON.parse(jig); me.pvx = pvx; me.pvy = pvy;
      // small differences melt in over a few frames instead of popping
      const ex = oldX - me.x, ey = oldY - me.y;
      if (Math.abs(ex) + Math.abs(ey) > 40) S.debug.corrections++;
      else {
        me.x += ex * 0.6;
        if (!me.onGround) me.y += ey * 0.6;
      }
    }

    // ---- every tick -----------------------------------------------------------------------------
    S.clientTick = function (inp) {
      myTick++;
      if (closed || !link) return;
      if (S.pid) link.send({ t: 'i', i: Net.encInput(inp) }, true);
      const t = now();
      if (t - pingAt > 2000) { pingAt = t; link.send({ t: 'ping', c: t }, true); }
      if (t - link.lastHeard > 12000 && S.status === 'open') { fail('O anfitrião parou de responder.'); return; }
      if (mw) advance(inp);
    };

    function advance(inp) {
      const w = mw;
      const estK = offset === null ? lastK : myTick + offset;        // host tick of the newest data
      const renderK = estK - DELAY;                                  // where other hamsters are shown
      const nowK = estK + Math.min(30, (S.ping / 2000) / DT);        // the host's present
      const latest = snaps[snaps.length - 1];
      w.tick++;
      // obstacles, the clock and flying things at the host's present
      if (latest) {
        const ahead = (nowK - latest.k) * DT;
        w.t = latest.wt + ahead;
        for (const o of w.obs) { const ot = latest.ot.get(o.id); o.t = ot !== undefined ? ot + ahead : o.t + DT; }
        const fly = Math.min(0.3, Math.max(0, ahead));
        for (const p of w.proj) { p.x = p.bx + p.vx * fly; p.y = p.by + p.vy * fly; }
        if (w.lobby && latest.L) { const wh = HR.Lobby.find(w, 'wheel'); wh.ang = latest.L[0] + latest.L[1] * Math.min(0.3, Math.max(0, ahead)); }
      } else { w.t += DT; for (const o of w.obs) o.t += DT; }
      for (const it of w.items) { if (it.tx !== undefined) { it.x += (it.tx - it.x) * 0.35; it.y += (it.ty - it.y) * 0.35; } it.t += DT; }
      w.rebuildEnv();

      // other hamsters: between the two snapshots around renderK
      while (snaps.length > 2 && snaps[1].k <= renderK) snaps.shift();
      let s0 = snaps[0] || null, s1 = snaps[1] || null;
      if (s0 && s0.k > renderK) s1 = null;                          // starved at the start: hold the oldest
      const a = s0 && s1 ? HR.clamp((renderK - s0.k) / (s1.k - s0.k), 0, 1) : 0;
      const me = w.hamOf(S.pid);
      for (const h of w.hams) {
        if (h === me && predicting) continue;
        const p0 = s0 && s0.H.get(h.id), p1 = s1 && s1.H.get(h.id);
        if (p0 || p1) {
          let A = p0 || p1, B = p1 || p0, f = a;
          if (Math.abs(B[2] - A[2]) + Math.abs(B[3] - A[3]) > 90) { A = f >= 0.5 ? B : A; B = A; f = 0; }   // teleport: no sliding
          const L = (i) => A[i] + (B[i] - A[i]) * f;
          h.x = L(2); h.y = L(3); h.vx = L(4); h.vy = L(5); h.anim.run = L(23);
          h.onGround = !!((f < 0.5 ? A : B)[7] & 1);
          if (h.ghost && A[18] && B[18]) { h.ghost.x = A[18][0] + (B[18][0] - A[18][0]) * f; h.ghost.y = A[18][1] + (B[18][1] - A[18][1]) * f; }
        }
        HR.Ham.cosmetic(h, DT, w.tick);
      }

      // your own hamster
      if (me) {
        const can = canPredict(me);
        if (can && !predicting) { predicting = true; hist = []; adoptLatest(me); }
        else if (!can && predicting) predicting = false;
        if (predicting) {
          const pin = strip(inp, me);
          HR.Ham.step(w, me, pin, DT);
          hist.push({ seq: inp.seq, inp: pin, coyote: me.coyote, jumpBuf: me.jumpBuf, dropT: me.dropT, lastNJump: me.lastNJump });
          if (hist.length > 180) hist.shift();
        }
      } else predicting = false;
    }

    // a tab in the background stops ticking: keep saying hello so the host does not drop us
    const keepAlive = setInterval(() => {
      if (closed) { clearInterval(keepAlive); return; }
      const t = now();
      if (link && t - pingAt > 2500) { pingAt = t; link.send({ t: 'ping', c: t }, true); }
    }, 1000);
    if (keepAlive && keepAlive.unref) keepAlive.unref();

    // ---- the API main.js calls --------------------------------------------------------------
    S.sendLook = function (look, name) { if (link && S.pid) link.send({ t: 'look', look, name }); };
    S.request = function (r) { if (link && S.pid) link.send(Object.assign({ t: 'req' }, r)); };
    S.hostInputs = S.hostAfterTick = S.sendLevel = S.broadcastPlayers = S.broadcastCfg = S.sendResults = S.kick = function () {};
    S.mirror = () => mw;
    S.close = function () {
      if (closed) return;
      closed = true; S.status = 'closed';
      clearInterval(keepAlive);
      const l = link, c = conn;
      if (l) { l.send({ t: 'bye' }); later(() => l.close(), 100); }
      if (c) later(() => c.close(), 120);
    };
    return S;
  };

  // closing the tab says goodbye, so the others are not left waiting for the timeout
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('pagehide', () => { const A = HR.App; if (A && A.net) { try { A.net.close(); } catch (e) { /* closing anyway */ } } });
  }
})(typeof window !== 'undefined' ? window : globalThis);
