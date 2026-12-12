// Hamsterrível — HTML interface: title screen, panels (look, mode, bots, invite, settings, pause,
// results, help), HUD (title, timer, scores, kill feed, banner, cage bar, train bar) and the
// world-space overlay for Party Run (item box cards, cursors and ghost previews).
(function (root) {
  'use strict';
  const HR = root.HR;
  const T = HR.C.TILE;

  const UI = HR.UI = { panel: null, feed: [], titleOpen: false, cache: {}, hudT: 0, lastBanner: '', seenGhostTip: false };
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const App = () => HR.App;

  UI.SHORT = {
    saw: 'SERRA', sawrail: 'TRILHO', mousetrap: 'RATOEIRA', blender: 'LIQUIDIF.', press: 'PRENSA', tacks: 'TACHAS',
    toaster: 'TORRADEIRA', stove: 'FOGÃO', scissors: 'TESOURA', stapler: 'GRAMPO', wire: 'FIO', bomb: 'BOMBA',
    pinroller: 'ROLO', grater: 'RALADOR', catpaw: 'GATO', fan: 'VENTILADOR', laser: 'LASER', block: 'BLOCO',
    plank: 'RÉGUA', fallplat: 'BISCOITO', conveyor: 'ESTEIRA', spring: 'MOLA', booster: 'IMPULSO', ice: 'GELO', demolish: 'DEMOLIR',
  };

  // ---- boot ------------------------------------------------------------------------------------
  UI.init = function () {
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (!b || b.disabled) return;
      e.preventDefault();
      UI.act(b.dataset.act, b);
    });
    $('#panel').addEventListener('click', (e) => { if (e.target.id === 'panel' && UI.panel !== 'results') UI.closePanels(); });
    document.addEventListener('fullscreenchange', UI.syncFullscreen);
    document.addEventListener('webkitfullscreenchange', UI.syncFullscreen);
    // audio needs a user gesture
    const unlock = () => { if (HR.Audio) HR.Audio.unlock(); };
    addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
    UI.applySettings(HR.Profile.loadSettings());
  };

  UI.act = function (act, b) {
    const A = App();
    const v = b && b.dataset.v;
    switch (act) {
      case 'play': UI.saveTitleName(); UI.hideTitle(); A.playOffline(); break;
      case 'host': UI.saveTitleName(); UI.hideTitle(); A.hostRoom(); break;
      case 'join': {
        UI.saveTitleName();
        const code = HR.cleanCode(($('#join-code') || {}).value || '');
        if (code.length !== 6) { UI.toast('O código da sala tem 6 letras/números.'); return; }
        UI.hideTitle(); A.joinRoom(code); break;
      }
      case 'look': UI.openPanel('look'); break;
      case 'settings': UI.openPanel('settings'); break;
      case 'help': UI.openPanel('help'); break;
      case 'mode': UI.openPanel('mode'); break;
      case 'bots': UI.openPanel('bots'); break;
      case 'invite': UI.openPanel('invite'); break;
      case 'close': if (UI.panel === 'results') UI.closePanels(); else UI.closePanels(); break;
      case 'pause': UI.togglePause(); break;
      case 'resume': UI.closePanels(); break;
      case 'fullscreen': UI.fullscreen(); break;
      case 'start': A.forceStart(); break;
      case 'train': A.train(); UI.closePanels(); break;
      case 'tospawn': A.trainSpawn(v); break;
      case 'endmatch': UI.closePanels(); A.endMatch(true); break;
      case 'quit': UI.closePanels(); A.quitToTitle(); break;
      case 'setmode': A.setCfg({ mode: v }); break;
      case 'cfgtop': { const [k, raw] = v.split(':'); A.setCfg({ [k]: raw === 'true' ? true : raw === 'false' ? false : raw }); break; }
      case 'cfg': { const [k, f, raw] = v.split(':'); let val = raw; if (raw === 'true' || raw === 'false') val = raw === 'true'; else if (!isNaN(+raw)) val = +raw; A.setCfg({ [k]: { [f]: val } }); break; }
      case 'addbot': A.addBot(v); break;
      case 'rmbot': A.removeBot(+v); break;
      case 'kick': A.kick && A.kick(+v); break;
      case 'openroom': UI.closePanels(); A.hostRoom(true); break;
      case 'copy': UI.copyLink(); break;
      case 'share': UI.shareLink(); break;
      case 'leave': UI.closePanels(); A.quitToTitle(); break;
      case 'look-set': { const [k, raw] = v.split(':'); const look = Object.assign({}, HR.Profile.data.look); look[k] = k === 'cloth' ? +raw : k === 'boots' ? raw === 'true' : raw; A.setLook(look); UI.renderPanel(); break; }
      case 'look-random': { A.setLook(HR.Spr.defaultLook((Math.random() * 1e9) | 0)); UI.renderPanel(); break; }
      case 'name-random': { const n = HR.Profile.randomName(); A.setLook(HR.Profile.data.look, n); UI.renderPanel(); const ti = $('#title-name'); if (ti) ti.value = n; break; }
      case 'set': { const [k, raw] = v.split(':'); const s = HR.Profile.loadSettings(); s[k] = raw === 'true' ? true : raw === 'false' ? false : isNaN(+raw) ? raw : +raw; HR.Profile.saveSettings(s); UI.applySettings(s); UI.renderPanel(); break; }
    }
  };

  UI.applySettings = function (s) {
    if (HR.Render && HR.Render.canvas) HR.Render.setViewH(HR.Profile.VIEW_H[s.sharp] || HR.C.VIEW_H);
    if (HR.Gore) { HR.Gore.intensity = s.gore; HR.Gore.style = s.blood; HR.Gore.noShake = !s.shake; }
    if (HR.Audio) HR.Audio.setVolume(s.volume, s.music);
  };

  // ---- fullscreen (title screen and settings) ----------------------------------------------------
  // With the webkit prefix for Safari on iPad and older Macs. Safari on iPhone cannot put a page in
  // fullscreen: there the game runs fullscreen when opened from the home screen.
  UI.fsSupported = () => { const d = document.documentElement; return !!(d.requestFullscreen || d.webkitRequestFullscreen); };
  UI.isFullscreen = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  UI.fsLabel = () => (UI.isFullscreen() ? 'Sair da tela cheia' : 'Tela cheia');
  UI.fullscreen = function () {
    if (!UI.fsSupported()) { UI.toast('Este navegador não deixa a página ocupar a tela toda. No iPhone: Compartilhar → Adicionar à Tela de Início, e abra o jogo por lá.', 6000); return; }
    const fail = () => UI.toast('Não foi possível entrar em tela cheia.');
    try {
      if (UI.isFullscreen()) { const p = (document.exitFullscreen || document.webkitExitFullscreen).call(document); if (p && p.catch) p.catch(() => {}); return; }
      const d = document.documentElement;
      const p = d.requestFullscreen ? d.requestFullscreen({ navigationUI: 'hide' }) : d.webkitRequestFullscreen();
      // phones also turn to landscape; computers refuse the lock, which is fine
      const lock = () => { try { const o = screen.orientation; if (o && o.lock) o.lock('landscape').catch(() => {}); } catch (e) { /* not supported */ } };
      if (p && p.then) p.then(lock, fail); else lock();
    } catch (e) { fail(); }
  };
  // every fullscreen button says what it will do
  UI.syncFullscreen = function () { for (const b of document.querySelectorAll('[data-act="fullscreen"]')) b.textContent = UI.fsLabel(); };

  // ---- title -----------------------------------------------------------------------------------
  UI.showTitle = function (code) {
    UI.titleOpen = true;
    UI.closePanels();
    const t = $('#title');
    t.classList.remove('hidden');
    const name = HR.Profile.data.name || '';
    t.innerHTML = `
      <div class="title-box">
        <h1 class="logo">HAMSTER<span>RÍVEL</span></h1>
        <p class="tag">Percursos absurdos. Hamsters fofos. Pedaços voando.</p>
        <div class="title-grid">
          <div class="title-me">
            <canvas id="title-preview" width="64" height="48"></canvas>
            <label>Apelido<input id="title-name" maxlength="12" value="${esc(name)}" placeholder="Seu apelido" autocomplete="off"></label>
            <div class="row"><button data-act="look">Visual</button><button data-act="name-random" title="Apelido aleatório">🎲</button></div>
          </div>
          <div class="title-menu">
            ${code ? `<div class="invite-note">Convite para a sala <b>${esc(code)}</b></div>
            <button class="big primary" data-act="join">Entrar na sala ${esc(code)}</button>` : ''}
            <button class="big ${code ? '' : 'primary'}" data-act="play">Jogar (gaiola + bots)</button>
            <button class="big" data-act="host">Criar sala online</button>
            <div class="join-row"><input id="join-code" maxlength="6" placeholder="CÓDIGO" value="${esc(code || '')}" autocomplete="off" autocapitalize="characters"><button data-act="join">Entrar</button></div>
            <div class="row"><button data-act="settings">Configurações</button><button data-act="help">Controles</button><button data-act="fullscreen">${UI.fsLabel()}</button></div>
          </div>
        </div>
        <p class="foot">Mesmo Wi-Fi ou internet: crie uma sala e mande o link ou o QR code.</p>
      </div>`;
    const ji = $('#join-code');
    ji.addEventListener('input', () => { ji.value = HR.cleanCode(ji.value); });
    ji.addEventListener('keydown', (e) => { if (e.key === 'Enter') UI.act('join'); });
    $('#title-name').addEventListener('change', UI.saveTitleName);
    HR.Input.enabled = false;
    document.body.classList.add('on-title');
    UI.startPreview($('#title-preview'));
    if (!HR.Profile.data.name) { HR.Profile.data.name = HR.Profile.randomName(); $('#title-name').value = HR.Profile.data.name; HR.Profile.save(); }
  };
  UI.saveTitleName = function () {
    const i = $('#title-name');
    if (!i) return;
    const n = HR.Profile.cleanName(i.value) || HR.Profile.data.name || HR.Profile.randomName();
    i.value = n;
    App().setLook(HR.Profile.data.look, n);
  };
  UI.hideTitle = function () {
    UI.titleOpen = false;
    $('#title').classList.add('hidden');
    document.body.classList.remove('on-title');
    HR.Input.enabled = !UI.panel;
  };

  // ---- animated preview (title and look panel) ------------------------------------------------
  const previews = new Set();
  let previewHam = null;
  UI.startPreview = function (cv) {
    if (!cv) return;
    previews.add(cv);
    if (UI.previewLoop) return;
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      for (const c of Array.from(previews)) if (!c.isConnected) previews.delete(c);
      if (!previews.size) { UI.previewLoop = null; return; }
      const prof = HR.Profile.data;
      if (!previewHam) previewHam = HR.Ham.create(-99, { id: -99, name: prof.name, look: prof.look }, 0, 0);
      const h = previewHam;
      h.look = prof.look; h.name = prof.name;
      h.anim.t += dt;
      const phase = (h.anim.t % 4);
      const running = phase < 2.2;
      h.anim.moving = running; h.vx = running ? 110 : 0;
      if (running) h.anim.run += dt * 14;
      h.anim.blink -= dt; if (h.anim.blink < -0.12) h.anim.blink = 1.5 + Math.random() * 2;
      const ax = running ? Math.sin(h.anim.t * 14) * 180 : (phase < 2.4 ? -900 : 0);
      const ay = running ? Math.abs(Math.sin(h.anim.t * 14)) * 300 : 0;
      for (const k of ['belly', 'butt', 'cheeks']) HR.Phys.spring(h.jig[k], -ax * 0.004, -ay * 0.004, 160, 9, dt, 3);
      const spr = HR.Spr.render(h, { key: 'preview' });
      const K = HR.Spr.K, PW = Math.round(64 * K), PH = Math.round(48 * K);
      for (const c of previews) {
        if (c.width !== PW || c.height !== PH) { c.width = PW; c.height = PH; }   // more pixels for bigger models; CSS keeps the size
        const x = c.getContext('2d');
        x.imageSmoothingEnabled = false;
        x.clearRect(0, 0, c.width, c.height);
        x.save(); x.translate(Math.round(c.width / 2 - 2 * K), Math.round(c.height - 6 * K));
        x.drawImage(spr, -HR.Spr.OX, -HR.Spr.OY);
        x.restore();
      }
      UI.previewLoop = requestAnimationFrame(loop);
    };
    UI.previewLoop = requestAnimationFrame(loop);
  };

  // ---- panels ----------------------------------------------------------------------------------
  UI.openPanel = function (name) {
    UI.panel = name;
    $('#panel').classList.remove('hidden');
    HR.Input.enabled = false;
    UI.renderPanel();
  };
  UI.closePanels = function () {
    UI.panel = null;
    const p = $('#panel');
    if (p) { p.classList.add('hidden'); p.querySelector('.panel-body').innerHTML = ''; }
    const A = App();
    if (A) A.paused = false;
    HR.Input.enabled = !UI.titleOpen;
  };
  UI.refreshPanels = function () { if (UI.panel && UI.panel !== 'look' && UI.panel !== 'results') UI.renderPanel(); };
  UI.togglePause = function () {
    if (UI.titleOpen) return;
    if (UI.panel) { if (UI.panel !== 'results') UI.closePanels(); return; }
    const A = App();
    if (A.role === 'offline') A.paused = true;
    UI.openPanel('pause');
  };

  const seg = (act, items, cur, disabled) => '<div class="seg">' + items.map(([v, label]) => `<button data-act="${act}" data-v="${esc(v)}" class="${String(v) === String(cur) ? 'on' : ''}" ${disabled ? 'disabled' : ''}>${esc(label)}</button>`).join('') + '</div>';

  UI.renderPanel = function () {
    const body = $('#panel .panel-body');
    if (!body) return;
    const A = App();
    const name = UI.panel;
    const client = A.role === 'client';
    let h = '';
    if (name === 'look') {
      const L = HR.Profile.data.look;
      const sw = (k, list, cur) => '<div class="swatches">' + list.map((it) => `<button data-act="look-set" data-v="${k}:${it.id}" class="sw ${it.id === cur ? 'on' : ''}" title="${esc(it.name)}" style="background:${it.c}"></button>`).join('') + '</div>';
      const opts = (k, list, cur) => seg('look-set', list.map((it) => [k + ':' + it.id, it.name]), k + ':' + cur);
      h = `<h2>Visual do hamster</h2>
        <div class="look-top"><canvas id="look-preview" width="64" height="48"></canvas>
          <div><label>Apelido<input id="look-name" maxlength="12" value="${esc(HR.Profile.data.name)}"></label>
          <div class="row"><button data-act="name-random">Apelido 🎲</button><button data-act="look-random">Visual 🎲</button></div></div></div>
        <h3>Pelagem</h3>${sw('fur', HR.Spr.FURS, L.fur)}
        <h3>Padrão</h3>${opts('pattern', HR.Spr.PATTERNS, L.pattern)}
        <h3>Olhos</h3>${opts('eye', HR.Spr.EYES, L.eye)}
        <h3>Chapéu</h3>${opts('hat', HR.Spr.HATS, L.hat)}
        <h3>Óculos</h3>${opts('glasses', HR.Spr.GLASSES, L.glasses)}
        <h3>Roupa</h3>${opts('outfit', HR.Spr.OUTFITS, L.outfit)}
        <h3>Cor da roupa</h3><div class="swatches">${HR.Spr.CLOTH.map((c, i) => `<button data-act="look-set" data-v="cloth:${i}" class="sw ${i === L.cloth ? 'on' : ''}" style="background:${c}"></button>`).join('')}</div>
        <h3>Botinhas</h3>${seg('look-set', [['boots:false', 'Sem'], ['boots:true', 'Com botinhas']], 'boots:' + !!L.boots)}
        <div class="row end"><button class="primary" data-act="close">Pronto</button></div>`;
    } else if (name === 'mode') {
      const cfg = A.lobbyCfg, m = cfg.mode;
      h = `<h2>Modo de jogo</h2>${client ? '<p class="note">Só o dono da sala escolhe o modo.</p>' : ''}
        ${seg('setmode', [['course', 'Percurso aleatório'], ['party', 'Party Run'], ['almond', 'Corrida das Amêndoas']], m, client)}`;
      if (m === 'course') {
        h += `<p class="desc">Um percurso novo e perigoso a cada rodada. Pontos por ordem de chegada (5, 3, 2, 1...). Quem morre fica sem.</p>
          <h3>Rodadas</h3>${seg('cfg', [['course:rounds:3', '3'], ['course:rounds:5', '5'], ['course:rounds:10', '10']], 'course:rounds:' + cfg.course.rounds, client)}
          <h3>Dificuldade</h3>${seg('cfg', [['course:difficulty:0.35', 'Fácil'], ['course:difficulty:0.6', 'Médio'], ['course:difficulty:0.9', 'Insano']], 'course:difficulty:' + cfg.course.difficulty, client)}`;
      } else if (m === 'party') {
        const lt = cfg.party.limitType;
        const lims = lt === 'points' ? [10, 15, 20, 30] : [3, 5, 8, 12];
        h += `<p class="desc">A cada run, cada um pega um item da caixa e coloca no mapa. Chegar ao fim vale +3 (+1 para o primeiro) e cada hamster morto pela SUA armadilha vale +1. Morrer na própria armadilha não conta. Precisa de 2+ hamsters.</p>
          <h3>Fim da partida</h3>${seg('cfg', [['party:limitType:points', 'Por pontos'], ['party:limitType:runs', 'Por runs']], 'party:limitType:' + lt, client)}
          <h3>${lt === 'points' ? 'Pontos para vencer' : 'Número de runs'}</h3>${seg('cfg', lims.map((n) => ['party:limit:' + n, String(n)]), 'party:limit:' + cfg.party.limit, client)}
          <h3>Mapa</h3>${seg('cfg', [['party:map:-1', 'Aleatório']].concat(HR.Level.PARTY_MAPS.map((p, i) => ['party:map:' + i, p.name])), 'party:map:' + cfg.party.map, client)}`;
      } else if (m === 'almond') {
        h += `<p class="desc">Roube amêndoas, guarde até 4 nas bochechas e leve para a gaiola central. Dano e mordidas derrubam amêndoas, que qualquer um pode pegar. Vence quem guardar mais.</p>
          <h3>Tempo</h3>${seg('cfg', [['almond:time:120', '2 min'], ['almond:time:180', '3 min'], ['almond:time:300', '5 min']], 'almond:time:' + cfg.almond.time, client)}
          <h3>Obstáculos</h3>${seg('cfg', [['almond:source:random', 'Aleatórios'], ['almond:source:players', 'Colocados pelos jogadores']], 'almond:source:' + cfg.almond.source, client)}
          ${cfg.almond.source === 'players' ? '<h3>Novas armadilhas a cada 60 s</h3>' + seg('cfg', [['almond:waves:true', 'Sim'], ['almond:waves:false', 'Não']], 'almond:waves:' + cfg.almond.waves, client) : ''}`;
      }
      h += `<h3>PvP (morder, empurrar e puxar)</h3>${seg('cfgtop', [['pvp:true', 'Ligado'], ['pvp:false', 'Desligado']], 'pvp:' + (cfg.pvp !== false), client)}
        <p class="note">Desligado: ninguém machuca, empurra ou puxa outro hamster. Dá para carregar quem caiu, mas só para pôr no chão, sem arremessar.</p>`;
      h += `<h3>Regeneração</h3>${seg('cfgtop', [['regen:true', 'Ligada'], ['regen:false', 'Desligada']], 'regen:' + (cfg.regen !== false), client)}
        <p class="note">Ligada: logo depois de parar de apanhar, tudo se recupera, até patas decepadas e a metade de trás de quem foi cortado ao meio. Em uns 10 s o hamster está novo em folha.</p>`;
      h += `<div class="row end">${client ? '' : '<button data-act="train">Treino livre</button>'}<button class="primary" data-act="close">OK</button></div>`;
    } else if (name === 'bots') {
      h = `<h2>Hamsters na sala</h2>${client ? '<p class="note">Só o dono da sala adiciona bots.</p>' : ''}<ul class="plist">`;
      for (const p of A.players) {
        const col = A.world ? HR.Render.playerColor(A.world, p.id) : '#fff';
        h += `<li><i style="background:${col}"></i><b>${esc(p.name)}</b> <small>${p.id === A.localPid ? '(você)' : p.bot ? 'bot ' + esc(p.botDiff) : 'online'}</small>
          ${p.bot && !client ? `<button data-act="rmbot" data-v="${p.id}">Remover</button>` : ''}${!p.bot && p.id !== A.localPid && A.role === 'host' ? `<button data-act="kick" data-v="${p.id}">Expulsar</button>` : ''}</li>`;
      }
      h += `</ul><h3>Adicionar bot</h3><div class="row">
        <button data-act="addbot" data-v="easy" ${client ? 'disabled' : ''}>+ Fácil</button>
        <button data-act="addbot" data-v="normal" ${client ? 'disabled' : ''}>+ Normal</button>
        <button data-act="addbot" data-v="hard" ${client ? 'disabled' : ''}>+ Difícil</button></div>
        <p class="note">${A.players.length}/${HR.C.MAX_PLAYERS} hamsters</p>
        <div class="row end"><button class="primary" data-act="close">OK</button></div>`;
    } else if (name === 'invite') {
      const net = A.net;
      if (A.role === 'offline') {
        h = `<h2>Jogar com amigos</h2><p class="desc">Abra uma sala: seus amigos entram pelo link ou pelo QR code, de qualquer lugar ou no mesmo Wi-Fi (na mesma rede a conexão é direta e rápida). Celular e computador jogam juntos. Os bots continuam na sala.</p>
          <div class="row end"><button data-act="close">Agora não</button><button class="primary" data-act="openroom">Abrir sala online</button></div>`;
      } else if (A.role === 'host') {
        const st = net ? net.status : 'off';
        const link = UI.inviteLink();
        h = `<h2>Convite</h2>
          ${st === 'open' ? `<div class="code">${esc(net.code)}</div>
          <div class="invite"><canvas id="qr" width="1" height="1"></canvas>
          <div><input class="link" readonly value="${esc(link)}"><div class="row"><button class="primary" data-act="copy">Copiar link</button>${navigator.share ? '<button data-act="share">Compartilhar</button>' : ''}</div>
          <p class="note">Aponte a câmera do celular para o QR code ou mande o link. Quem entra cai aqui na gaiola. Se a partida já começou, a pessoa assiste e joga a partir da próxima rodada.</p></div></div>`
            : st === 'connecting' ? '<p class="desc">Abrindo a sala...</p>'
              : `<p class="desc error">${esc((net && net.error) || 'Não foi possível abrir a sala.')}</p><div class="row"><button data-act="openroom">Tentar de novo</button></div>`}
          <div class="row end"><button class="primary" data-act="close">OK</button></div>`;
      } else if (A.role === 'client') {
        h = `<h2>Sala ${esc(net ? net.code : '')}</h2><p class="desc">Você está na sala de outro jogador. Para chamar mais gente, mande este link:</p>
          <input class="link" readonly value="${esc(UI.inviteLink())}"><div class="row"><button data-act="copy">Copiar link</button><button data-act="leave">Sair da sala</button></div>
          <div class="row end"><button class="primary" data-act="close">OK</button></div>`;
      }
    } else if (name === 'settings') {
      const s = HR.Profile.loadSettings();
      h = `<h2>Configurações</h2>
        <h3>Tela</h3><div class="row"><button data-act="fullscreen">${UI.fsLabel()}</button></div>
        <h3>Nitidez (tamanho dos pixels)</h3>${seg('set', [['sharp:grande', 'Pixels grandes'], ['sharp:media', 'Média'], ['sharp:fina', 'Fina']], 'sharp:' + s.sharp)}
        <h3>Gore</h3>${seg('set', [['gore:0.35', 'Leve'], ['gore:1', 'Normal'], ['gore:1.6', 'Exagerado']], 'gore:' + s.gore)}
        <h3>Cor do sangue</h3>${seg('set', [['blood:sangue', 'Vermelho'], ['blood:verde', 'Gosma verde'], ['blood:confete', 'Confete']], 'blood:' + s.blood)}
        <h3>Tremor de tela</h3>${seg('set', [['shake:true', 'Ligado'], ['shake:false', 'Desligado']], 'shake:' + s.shake)}
        <h3>Volume dos efeitos</h3>${seg('set', [['volume:0', 'Mudo'], ['volume:0.35', 'Baixo'], ['volume:0.7', 'Médio'], ['volume:1', 'Alto']], 'volume:' + s.volume)}
        <h3>Música</h3>${seg('set', [['music:0', 'Desligada'], ['music:0.2', 'Baixa'], ['music:0.4', 'Média'], ['music:0.7', 'Alta']], 'music:' + s.music)}
        <div class="row end"><button class="primary" data-act="close">OK</button></div>`;
    } else if (name === 'help') {
      h = `<h2>Controles</h2>
        <table class="keys">
          <tr><th></th><th>Teclado</th><th>Controle</th><th>Toque</th></tr>
          <tr><td>Andar</td><td>A/D ou ←/→</td><td>Analógico</td><td>Joystick (esquerda)</td></tr>
          <tr><td>Pular</td><td>Espaço, W ou ↑</td><td>A</td><td>PULAR</td></tr>
          <tr><td>Descer de plataforma</td><td>S ou ↓</td><td>Baixo</td><td>Joystick para baixo</td></tr>
          <tr><td>Escalar parede (no ar, segure na direção dela; ↓ escorrega)</td><td>A/D na direção da parede, W ou ↑</td><td>Analógico para a parede</td><td>Joystick para a parede</td></tr>
          <tr><td>Saltar da parede</td><td>Espaço</td><td>A</td><td>PULAR</td></tr>
          <tr><td>Morder</td><td>J ou Z</td><td>X</td><td>MORDER</td></tr>
          <tr><td>Empurrar (toque) / puxar (segurar; soltar arremessa)</td><td>K ou X</td><td>B</td><td>AGARRAR</td></tr>
          <tr><td>Carregar quem caiu nas costas (toque) / pôr no chão (toque de novo) / arremessar (segurar)</td><td>K ou X</td><td>B</td><td>AGARRAR</td></tr>
          <tr><td>Usar objeto da gaiola (roda, tubo, água, comida, casinha...)</td><td>W ou ↑</td><td>Y</td><td>Joystick para cima</td></tr>
          <tr><td>Colocar item / girar</td><td>Clique ou Enter / botão direito, R ou roda</td><td>A / B</td><td>Arraste, COLOCAR / GIRAR</td></tr>
          <tr><td>Pausa</td><td>Esc ou P</td><td>Start</td><td>II</td></tr>
        </table>
        <p class="desc">Ferimentos: cortes viram arranhões, cortes abertos e partes decepadas; esmagamentos quebram e estouram. Dá para sobreviver sem patas, sem rabo e até cortado ao meio (rastejando com as patas da frente). Cabeça ou tórax destruídos, ou cair no abismo, é morte: você vira um fantasminha até a próxima rodada.</p>
        <p class="desc">Para soltar quem te agarrou ou carrega: aperte PULAR várias vezes.</p>
        <p class="desc">Escalar gasta uma stamina só dela (a barrinha acima do hamster), que recarrega no chão. Se acabar, o hamster solta e cai.</p>
        <div class="row end"><button class="primary" data-act="close">OK</button></div>`;
    } else if (name === 'pause') {
      const inMatch = A.world && A.world.mode && A.world.mode.id !== 'cage';
      h = `<h2>Pausa</h2>${A.role === 'offline' ? '' : '<p class="note">Jogo online: a partida continua rodando.</p>'}
        <div class="col">
          <button class="big primary" data-act="resume">Continuar</button>
          <button data-act="look">Visual</button><button data-act="settings">Configurações</button><button data-act="help">Controles</button>
          ${A.role !== 'client' ? '<button data-act="invite">Convidar amigos</button>' : ''}
          ${inMatch && A.role !== 'client' ? '<button data-act="endmatch">Encerrar partida (voltar à gaiola)</button>' : ''}
          <button data-act="quit">${A.role === 'client' ? 'Sair da sala' : A.role === 'host' ? 'Fechar a sala e sair' : 'Sair para o título'}</button>
        </div>`;
    } else if (name === 'results') {
      const r = UI.result || { rows: [] };
      const unit = r.unit || 'pts';
      h = `<h2>${esc(r.title || 'Resultado')}</h2><ol class="results">` + r.rows.map((row, i) => `<li class="${i === 0 ? 'win' : ''} ${row.pid === A.localPid ? 'me' : ''}"><span class="pos">${i === 0 ? '👑' : i + 1 + 'º'}</span><b>${esc(row.name)}</b><span class="pts">${row.pts} ${esc(unit)}</span></li>`).join('') + '</ol>' +
        `${r.rows[0] ? `<p class="desc">${esc(r.rows[0].name)} venceu! O placar fica no quadro da gaiola.</p>` : ''}<div class="row end"><button class="primary" data-act="close">Voltar à gaiola</button></div>`;
    }
    body.innerHTML = h;
    const ln = $('#look-name');
    if (ln) ln.addEventListener('change', () => { App().setLook(HR.Profile.data.look, ln.value); ln.value = HR.Profile.data.name; const ti = $('#title-name'); if (ti) ti.value = HR.Profile.data.name; });
    UI.startPreview($('#look-preview'));
    const qr = $('#qr');
    if (qr) UI.drawQR(qr, UI.inviteLink());
  };

  UI.showResults = function (res) { UI.result = res; UI.openPanel('results'); };

  // ---- invite helpers --------------------------------------------------------------------------
  UI.inviteLink = function () {
    const A = App();
    const code = A.net ? A.net.code : '';
    const keep = new URLSearchParams(location.search);
    const q = ['peerhost', 'peerport', 'peerpath', 'peersecure', 'transport'].filter((k) => keep.has(k)).map((k) => k + '=' + encodeURIComponent(keep.get(k))).join('&');
    return location.origin + location.pathname + (q ? '?' + q : '') + '#sala=' + code;
  };
  UI.copyLink = function () {
    const link = UI.inviteLink();
    const done = () => UI.toast('Link copiado!');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(done, () => UI.fallbackCopy(link));
    else UI.fallbackCopy(link);
  };
  UI.fallbackCopy = function (text) {
    const i = $('#panel input.link');
    if (i) { i.select(); try { document.execCommand('copy'); UI.toast('Link copiado!'); } catch (e) { UI.toast('Selecione e copie o link.'); } }
  };
  UI.shareLink = function () { if (navigator.share) navigator.share({ title: 'Hamsterrível', text: 'Entra na minha sala de Hamsterrível!', url: UI.inviteLink() }).catch(() => {}); };
  UI.drawQR = function (cv, text) {
    if (typeof root.qrcode !== 'function') return;
    const q = root.qrcode(0, 'M');
    q.addData(text); q.make();
    const n = q.getModuleCount(), m = 2, s = 4;
    cv.width = cv.height = (n + m * 2) * s;
    const c = cv.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
    c.fillStyle = '#1a120c';
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) c.fillRect((k + m) * s, (r + m) * s, s, s);
  };

  // ---- toasts, feed, banner --------------------------------------------------------------------
  UI.toast = function (text, ms) {
    const box = $('#toasts');
    if (!box) return;
    const d = document.createElement('div');
    d.className = 'toast'; d.textContent = text;
    box.appendChild(d);
    setTimeout(() => d.classList.add('out'), ms || 3200);
    setTimeout(() => d.remove(), (ms || 3200) + 500);
    while (box.children.length > 4) box.firstChild.remove();
  };
  UI.banner = function (text, small) {
    const b = $('#banner');
    if (!b) return;
    b.textContent = text;
    b.className = small ? 'small' : '';
    void b.offsetWidth;
    b.classList.add('show');
    clearTimeout(UI.bannerTimer);
    UI.bannerTimer = setTimeout(() => b.classList.remove('show'), 1600);
  };

  UI.onEvent = function (e, w) {
    const A = App();
    if (A.role === 'demo') return;
    switch (e.e) {
      case 'ui': if (e.pid === A.localPid && !UI.panel) UI.openPanel(e.panel); break;
      case 'feed': UI.feed.push({ text: e.text, t: performance.now() }); if (UI.feed.length > 5) UI.feed.shift(); UI.cache.feed = null; break;
      case 'banner': UI.banner(e.text); break;
      case 'finish': if (e.pid === A.localPid) UI.banner(e.carried ? 'CHEGOU (CARREGADO)!' : e.place === 1 ? 'PRIMEIRO LUGAR!' : 'CHEGOU! ' + e.place + 'º', true); break;
      case 'death': {
        const h = w.hamById(e.id);
        if (h && h.pid === A.localPid && !UI.seenGhostTip && w.mode && w.mode.id !== 'almond' && w.mode.id !== 'train') { UI.seenGhostTip = true; UI.toast('Você virou fantasminha: voe por aí e guinche com MORDER até a próxima rodada.', 4500); }
        break;
      }
      case 'roundEnd': {
        const me = e.pts && e.pts[A.localPid];
        if (me !== undefined) UI.banner('+' + me + ' PONTOS', true);
        break;
      }
    }
  };

  // ---- HUD (called every frame; DOM writes only when something changed) ---------------------
  const setHTML = (sel, html) => { if (UI.cache[sel] === html) return; UI.cache[sel] = html; const n = $(sel); if (n) n.innerHTML = html; };
  const show = (sel, on) => { const k = 'vis' + sel; if (UI.cache[k] === on) return; UI.cache[k] = on; const n = $(sel); if (n) n.classList.toggle('hidden', !on); };
  const fmtT = (t) => { t = Math.ceil(t); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };

  UI.hud = function (w) {
    const A = App();
    const demo = A.role === 'demo';
    show('#hud', !demo);
    if (demo) return;
    const hud = w.hud || {};
    const mode = hud.mode;
    // top bar
    setHTML('#hud-title', esc(hud.title || ''));
    setHTML('#hud-timer', hud.timer > 0 && mode !== 'cage' && mode !== 'train' ? fmtT(hud.timer) : '');
    // scores
    if (hud.scores && hud.scores.length) {
      setHTML('#hud-scores', hud.scores.map((r) => `<li class="${r.pid === A.localPid ? 'me' : ''}"><i style="background:${HR.Render.playerColor(w, r.pid)}"></i>${esc(r.name)}<b>${r.pts}</b></li>`).join(''));
      show('#hud-scores', true);
    } else show('#hud-scores', false);
    // feed (fade after 7 s)
    const now = performance.now();
    UI.feed = UI.feed.filter((f) => now - f.t < 7000);
    setHTML('#hud-feed', UI.feed.map((f) => `<li>${esc(f.text)}</li>`).join(''));
    // persistent banner from the mode (countdowns)
    const pb = hud.banner || '';
    if (pb !== UI.lastBanner) { UI.lastBanner = pb; if (pb) UI.banner(pb, pb.length > 3); }
    // cage bar
    const inCage = mode === 'cage';
    show('#hud-cage', inCage);
    if (inCage) {
      const client = A.role === 'client';
      const m = App().MODE_NAMES[A.lobbyCfg.mode];
      const ready = `${hud.ready || 0}/${hud.humans || 0} prontos`;
      const need = !hud.enough ? ` · ${A.lobbyCfg.mode === 'party' ? 'Party Run precisa de 2+ hamsters' : ''}` : '';
      setHTML('#hud-cage', `<button data-act="look">Visual</button><button data-act="mode">Modo: ${esc(m)}</button><button data-act="bots">Bots</button><button data-act="invite">${A.role === 'offline' ? 'Convidar' : 'Sala ' + esc(A.net ? A.net.code : '')}</button>${client ? '' : '<button data-act="train">Treino</button><button class="primary" data-act="start">Começar ▶</button>'}<span class="ready">${ready}${esc(need)} · entre no tubo LARGADA</span>`);
    }
    // train bar
    const inTrain = mode === 'train';
    show('#hud-train', inTrain);
    if (inTrain && !UI.cache.trainBuilt) {
      UI.cache.trainBuilt = true;
      setHTML('#hud-train', HR.OB.HAZARDS.concat(HR.OB.PIECES).map((t) => `<button data-act="tospawn" data-v="${t}" title="${esc(HR.OB.defs[t].desc || '')}">${esc(HR.OB.defs[t].name)}</button>`).join('') + '<button data-act="tospawn" data-v="clear">Limpar</button><button data-act="endmatch">Voltar à gaiola</button>');
    }
    if (!inTrain) UI.cache.trainBuilt = false;
    // hints
    let hint = '';
    const me = A.players.find((p) => p.id === A.localPid);
    const myHam = w.hamOf(A.localPid);
    if (me && me.spectator) hint = 'Você entrou no meio da partida: assista e jogue a partir da próxima rodada.';
    else if (hud.box && hud.cursors) {
      const c = hud.cursors.find((x) => x.pid === A.localPid);
      if (c && !c.item) {
        const cur = HR.Input.cursor;
        const over = hud.box.find((b) => cur.x >= b.x && cur.x <= b.x + b.w && cur.y >= b.y && cur.y <= b.y + b.h);
        hint = over ? (HR.OB.defs[over.type].name + ': ' + (HR.OB.defs[over.type].desc || '')) : 'Escolha um item da caixa (clique ou COLOCAR).';
      } else if (c) hint = 'Você pegou: ' + HR.OB.defs[c.item].name + '. Espere os outros escolherem.';
    } else if (hud.cursors) {
      const c = hud.cursors.find((x) => x.pid === A.localPid);
      if (c && !c.placed) hint = (HR.OB.defs[c.item] ? HR.OB.defs[c.item].name : '') + ': clique para colocar · botão direito/R/GIRAR vira' + (c.ok ? '' : ' · aqui não pode');
      else if (c) hint = 'Esperando os outros colocarem...';
    } else if (myHam && myHam.dead && mode !== 'cage') hint = mode === 'almond' || mode === 'train' ? 'Reaparecendo...' : 'Fantasminha: voe e guinche (MORDER) até a próxima rodada.';
    else if (myHam && myHam.finished) hint = 'Você chegou! Torça (ou guinche) pelos outros.';
    else if (myHam && (myHam.carriedBy || myHam.grabbedBy)) hint = 'Aperte PULAR várias vezes para se soltar!';
    else if (myHam && myHam.carry) hint = 'Carregando nas costas: AGARRAR de novo põe no chão' + (A.lobbyCfg && A.lobbyCfg.pvp === false ? '.' : ' (segure para arremessar).');
    else if (myHam && myHam.climb) hint = myHam.climbStam < 0.25 ? 'A stamina está acabando!' : 'Segure na direção da parede para subir · PULAR salta · ↓ escorrega';
    else if (myHam && myHam.loco && myHam.loco.incap) hint = 'Incapacitado! Alguém pode te carregar (AGARRAR).';
    else if (mode === 'almond' && myHam && myHam.cheeks >= HR.Ham.MAX_CHEEKS) hint = 'Bochechas cheias! Leve até a gaiola.';
    setHTML('#hud-hint', esc(hint));
    show('#hud-hint', !!hint);
    // net status
    const net = A.net;
    let ns = '';
    if (net && A.role === 'host') ns = net.status === 'open' ? `Sala ${esc(net.code)} · ${A.players.filter((p) => !p.bot).length} online` : net.status === 'connecting' ? 'Abrindo sala...' : 'Sala offline';
    if (net && A.role === 'client') ns = net.status === 'open' ? `Sala ${esc(net.code)}${net.ping ? ' · ' + Math.round(net.ping) + ' ms' : ''}` : net.status === 'connecting' ? 'Conectando...' : 'Desconectado';
    setHTML('#hud-net', ns);
    show('#hud-net', !!ns);
  };

  // ---- world-space overlay: Party Run box, cursors, ghost previews ----------------------------
  const icons = {};
  let iconWorld = null;
  function fakeWorld() {
    if (!iconWorld) iconWorld = { t: 0, level: HR.Level.make(12, 12, 'kitchen'), hams: [], obs: [], env: { solids: [], lines: [] }, proj: [], items: [], event() {}, spawnItem() {} };
    return iconWorld;
  }
  UI.iconFor = function (type) {
    if (icons[type]) return icons[type];
    const extra = type === 'sawrail' ? { span: 4 * T } : type === 'conveyor' ? { len: 3 } : {};
    const o = HR.OB.create(type, 4, 4, 0, 0, extra);
    o.t = type === 'laser' ? 2 : type === 'catpaw' ? 0.9 : type === 'scissors' ? 0.3 : 0.25;
    const fp = HR.OB.footprint(o);
    const cv = HR.Spr.newCanvas(fp.w + 8, fp.h + 8);
    const c = cv.getContext('2d');
    try { HR.OB.defs[type].draw(c, o, fakeWorld()); } catch (e) { /* icon is best effort */ }
    icons[type] = cv;
    return cv;
  };
  const ghosts = {};
  UI.drawWorldOverlay = function (c, w, view) {
    const hud = w.hud;
    if (!hud) return;
    const A = App();
    if (hud.box) {
      for (const b of hud.box) {
        const taken = b.taken;
        c.fillStyle = taken ? 'rgba(40,30,24,0.55)' : 'rgba(255,248,232,0.92)';
        c.fillRect(b.x, b.y, b.w, b.h);
        c.fillStyle = taken ? HR.Render.playerColor(w, taken) : '#5b3a22';
        c.fillRect(b.x, b.y, b.w, 1); c.fillRect(b.x, b.y + b.h - 1, b.w, 1); c.fillRect(b.x, b.y, 1, b.h); c.fillRect(b.x + b.w - 1, b.y, 1, b.h);
        const ic = UI.iconFor(b.type);
        const s = Math.min(1, (b.w - 6) / ic.width, (b.h - 14) / ic.height);
        const iw = Math.max(1, Math.round(ic.width * s)), ih = Math.max(1, Math.round(ic.height * s));
        c.globalAlpha = taken ? 0.45 : 1;
        c.drawImage(ic, Math.round(b.x + (b.w - iw) / 2), Math.round(b.y + 3 + (b.h - 14 - ih) / 2), iw, ih);
        c.globalAlpha = 1;
        const label = UI.SHORT[b.type] || b.type;
        HR.Render.text(c, label, b.x + (b.w - HR.Render.textWidth(label)) / 2, b.y + b.h - 8, taken ? '#ddd' : '#3a2414');
        if (taken) { const p = w.playerById(taken); const nm = p ? p.name.slice(0, 9) : ''; HR.Render.text(c, nm, b.x + (b.w - HR.Render.textWidth(nm)) / 2, b.y + 14, HR.Render.playerColor(w, taken), 1, '#1a0f0a'); }
      }
      const lbl = 'CAIXA DE ITENS';
      HR.Render.text(c, lbl, hud.box[0].x + ((hud.box[hud.box.length - 1].x + hud.box[0].w - hud.box[0].x) - HR.Render.textWidth(lbl, 2)) / 2, hud.box[0].y - 14, '#ffd23f', 2, '#1a0f0a');
    }
    if (hud.cursors) {
      for (const cu of hud.cursors) {
        const local = cu.pid === A.localPid;
        // the local cursor follows the device instantly (no network delay)
        const cx = local ? HR.Input.cursor.x : cu.x, cy = local ? HR.Input.cursor.y : cu.y;
        const col = HR.Render.playerColor(w, cu.pid);
        if (cu.item && !cu.placed && !hud.box) {
          const gx = HR.Modes.snap8(cx - 8), gy = HR.Modes.snap8(cy - 8);
          const ok = local ? HR.Modes.placementOk(w, cu.item, gx, gy, cu.rot) : cu.ok;
          if (cu.item === 'demolish') {
            c.fillStyle = 'rgba(255,80,60,0.18)';
            for (let dy = -40; dy <= 40; dy++) { const hw = Math.floor(Math.sqrt(1600 - dy * dy)); c.fillRect(gx + 16 - hw, gy + 16 + dy, hw * 2, 1); }
          }
          const key = cu.pid + ':' + cu.item;
          let o = ghosts[key];
          if (!o) { o = ghosts[key] = HR.OB.create(cu.item, gx, gy, cu.rot, cu.pid, cu.item === 'sawrail' ? { span: 4 * T } : cu.item === 'conveyor' ? { len: 3 } : {}); }
          if (o.x !== gx || o.y !== gy || o.rot !== cu.rot) { o.x = gx; o.y = gy; o.rot = cu.rot; if (o.s) o.s.reach = 0; }
          o.t = w.t;
          c.globalAlpha = 0.65;
          try { HR.OB.defs[cu.item].draw(c, o, w); } catch (e) { /* preview is best effort */ }
          c.globalAlpha = 1;
          const fp = HR.OB.footprint(o);
          c.fillStyle = ok ? 'rgba(120,255,140,0.9)' : 'rgba(255,60,60,0.95)';
          for (let x = fp.x; x < fp.x + fp.w; x += 2) { c.fillRect(x, fp.y, 1, 1); c.fillRect(x, fp.y + fp.h - 1, 1, 1); }
          for (let y = fp.y; y < fp.y + fp.h; y += 2) { c.fillRect(fp.x, y, 1, 1); c.fillRect(fp.x + fp.w - 1, y, 1, 1); }
        }
        if (cu.placed && !hud.box) continue;
        // pointer
        const px = Math.round(cx), py = Math.round(cy);
        c.fillStyle = '#1a0f0a';
        c.fillRect(px - 1, py - 1, 3, 9); c.fillRect(px - 1, py - 1, 7, 3);
        c.fillStyle = col;
        c.fillRect(px, py, 1, 7); c.fillRect(px, py, 5, 1); c.fillRect(px + 1, py + 1, 2, 2);
        if (!local) { const p = w.playerById(cu.pid); if (p) HR.Render.text(c, p.name.slice(0, 10), px + 6, py + 4, col, 1, '#1a0f0a'); }
      }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
