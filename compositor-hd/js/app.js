/*
 * Compositor HD — application UI (DESIGN.md §10).
 *
 * Wires the controls (genre / mood / vibe chips, seed, length, advanced) to HD.Composer, renders the Song with
 * HD.Engine (instruments from HD.Instruments), plays one AudioBuffer of the linear render with Web Audio
 * (scheduled sources for the seamless loop: [0, loopEnd), then per wrap a small buffer
 * original[ls..ls+T] + loopSeam followed by the main buffer from ls+T to loopEnd), and draws the song card,
 * the arrangement (section ruler + lanes from result.meters), the mixer and the chord view.
 * Exports: WAV (HD.Export.toWAV of the AudioBuffer channels), MIDI (HD.MIDI), JSON, stems (HD.Export.renderStems)
 * and the shareable link (HD.Share).
 *
 * Determinism: Math.random is used ONLY in randomSeed() to draw a new seed string. Everything that shapes the
 * music comes from the seed and the parameters through HD.Composer / HD.Engine.
 */
(function () {
  'use strict';

  const HD = window.HD || {};
  const RNG = HD.RNG;
  const Theory = HD.Theory;
  const Genres = HD.Genres;
  const Composer = HD.Composer;
  const Instruments = HD.Instruments;
  const Engine = HD.Engine;
  const Export = HD.Export;
  const MIDI = HD.MIDI;
  const Share = HD.Share;

  // =====================================================================================================
  // Labels & colors (fallbacks copied from DESIGN.md §4–§8; the live modules win when they provide labels)
  // =====================================================================================================
  const GENRE_LABELS = {
    pop: 'Pop', indieRock: 'Indie rock', rock: 'Rock', punk: 'Punk', metal: 'Metal', boomBap: 'Hip-hop boom bap',
    trap: 'Trap', phonk: 'Phonk', lofi: 'Lo-fi', house: 'House', techno: 'Techno', dnb: 'Drum & bass',
    synthwave: 'Synthwave', edm: 'EDM / Future bass', funkCarioca: 'Funk carioca',
  };
  const GROUPS_FALLBACK = [
    { id: 'poprock', label: 'Pop & Rock', genres: ['pop', 'indieRock', 'rock', 'punk', 'metal'] },
    { id: 'hiphop', label: 'Hip-hop', genres: ['boomBap', 'trap', 'phonk', 'lofi'] },
    { id: 'eletronica', label: 'Eletrônica', genres: ['house', 'techno', 'dnb', 'synthwave', 'edm'] },
    { id: 'brasil', label: 'Brasil', genres: ['funkCarioca'] },
  ];
  const MOOD_LABELS = {
    feliz: 'Feliz', melancolico: 'Melancólico', sombrio: 'Sombrio', epico: 'Épico', relaxado: 'Relaxado',
    energetico: 'Energético', romantico: 'Romântico', misterioso: 'Misterioso', agressivo: 'Agressivo',
    nostalgico: 'Nostálgico', sonhador: 'Sonhador',
  };
  const VIBE_LABELS = {
    noite: 'Noite na cidade', academia: 'Academia', estudo: 'Estudo/foco', festa: 'Festa', estrada: 'Estrada',
    praia: 'Praia/verão', chuva: 'Chuva', espaco: 'Espaço', pordosol: 'Pôr do sol', drift: 'Drift',
  };
  const LENGTH_FALLBACK = {
    short: { label: 'Curta', target: [95, 130] }, medium: { label: 'Média', target: [150, 200] },
    long: { label: 'Longa', target: [210, 260] },
  };
  const SECTION_LABELS = {
    intro: 'Intro', verse: 'Verso', pre: 'Pré-refrão', chorus: 'Refrão', post: 'Pós-refrão', build: 'Build',
    drop: 'Drop', breakdown: 'Breakdown', bridge: 'Ponte', solo: 'Solo', outro: 'Outro',
  };
  const ROLE_LABELS = {
    drums: 'Bateria', perc: 'Percussão', bass: 'Baixo', chords: 'Harmonia', pad: 'Pad', arp: 'Arpejo', lead: 'Lead',
    counter: 'Resposta', vox: 'Vocal chop', fx: 'Efeitos', texture: 'Textura',
  };
  const INST_LABELS = {
    supersaw: 'Supersaw', sawLead: 'Lead Serra', squareLead: 'Lead Quadrado', pluck: 'Pluck', padWarm: 'Pad Quente',
    padAir: 'Pad Etéreo', choirPad: 'Coral', strings: 'Cordas', brass: 'Metais', epianoFM: 'Piano Elétrico',
    piano: 'Piano', organ: 'Órgão', bells: 'Sinos', mallet: 'Marimba', gtrClean: 'Guitarra Limpa',
    gtrCrunch: 'Guitarra Crunch', gtrDist: 'Guitarra Distorcida', gtrAcoustic: 'Violão', bassFinger: 'Baixo (dedo)',
    bassPick: 'Baixo (palheta)', bass808: '808', sub: 'Sub', reese: 'Reese', acid: 'Acid 303', synthBass: 'Baixo Synth',
    fmBass: 'Baixo FM', cowbellPhonk: 'Cowbell Phonk', vocalChop: 'Vocal Chop', riser: 'Riser', downlifter: 'Downlifter',
    impact: 'Impacto', noiseSweep: 'Varredura', reverseCrash: 'Prato Reverso', vinyl: 'Vinil', rain: 'Chuva',
    kit808: 'Kit 808', kit909: 'Kit 909', kitTrap: 'Kit Trap', kitAcoustic: 'Bateria acústica', kitMetal: 'Kit Metal',
    kitLofi: 'Kit Lo-fi', kitBreak: 'Kit Breakbeat', kitFunk: 'Kit Funk', kitSynthwave: 'Kit Synthwave',
  };
  const MODE_LABELS = {
    ionian: 'Maior', dorian: 'Dórico', phrygian: 'Frígio', lydian: 'Lídio', mixolydian: 'Mixolídio', aeolian: 'Menor',
    locrian: 'Lócrio', harmonicMinor: 'Menor Harmônica', melodicMinor: 'Menor Melódica', phrygianDominant: 'Frígio Dominante',
  };
  const FUNC_LABELS = { T: 'Tônica', PD: 'Pré-dominante', S: 'Subdominante', D: 'Dominante', X: 'Cromático' };
  const TONIC_LABELS = ['C', 'C♯/D♭', 'D', 'D♯/E♭', 'E', 'F', 'F♯/G♭', 'G', 'G♯/A♭', 'A', 'A♯/B♭', 'B'];
  const KEY_SHORT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const SECTION_COLORS = {
    intro: '#94a3b8', outro: '#94a3b8', verse: '#60a5fa', pre: '#a78bfa', chorus: '#f472b6', post: '#e879f9',
    build: '#f59e0b', drop: '#f43f5e', breakdown: '#22d3ee', bridge: '#34d399', solo: '#facc15',
  };
  const ROLE_COLORS = {
    drums: '#f59e0b', perc: '#fb923c', bass: '#22d3ee', chords: '#a78bfa', pad: '#818cf8', arp: '#34d399',
    lead: '#f472b6', counter: '#e879f9', vox: '#fde047', fx: '#94a3b8', texture: '#94a3b8',
  };
  const SEED_A = ['neon', 'lunar', 'solar', 'cromo', 'veludo', 'cobalto', 'ambar', 'coral', 'jade', 'cristal', 'eletrico',
    'analogico', 'noturno', 'dourado', 'prata', 'rubi', 'safira', 'turquesa', 'magenta', 'ciano', 'vapor', 'quartzo',
    'cosmico', 'tropical', 'urbano', 'polar', 'astral', 'grave', 'agudo', 'sutil', 'vivo', 'calmo', 'febril', 'lilas',
    'indigo', 'oceano', 'carmim', 'grafite', 'aurora', 'pixel'];
  const SEED_B = ['garoa', 'avenida', 'cometa', 'farol', 'mare', 'brisa', 'asfalto', 'neblina', 'miragem', 'onda', 'eco',
    'horizonte', 'estrela', 'ritmo', 'pulso', 'vertigem', 'sereno', 'trovao', 'orbita', 'viagem', 'deserto', 'galaxia',
    'metropole', 'poente', 'madrugada', 'cidade', 'rodovia', 'mirante', 'varanda', 'chuva', 'nuvem', 'tempestade',
    'janela', 'neon', 'lagoa', 'vitrine', 'ciclone', 'satelite', 'vulcao', 'serra'];

  const TAIL_SEC = 3;
  const XFADE = 0.03;          // crossfade when swapping a re-render or seeking (s)
  const LOOKAHEAD = 2.0;       // schedule the next loop wrap this far ahead (s)
  const PUMP_MS = 200;         // loop scheduler timer (ms)
  const RERENDER_MS = 400;     // mixer debounce (ms)
  const PEAK_BUCKETS = 4096;   // waveform peaks computed once per render

  // =====================================================================================================
  // Helpers
  // =====================================================================================================
  const $ = (id) => document.getElementById(id);
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const reduceMotionMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const darkMQ = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : { matches: false };
  const phoneMQ = window.matchMedia ? window.matchMedia('(max-width: 719px)') : { matches: false };

  function fmtTime(sec) {
    sec = Math.max(0, Math.floor((Number(sec) || 0) + 1e-6));
    return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  }
  function fmtPct(f) { return Math.round(clamp(f, 0, 1) * 100) + ' %'; }
  function fmtDb(db) {
    const v = Math.round(db * 10) / 10;
    const s = Math.abs(v).toFixed(1).replace('.', ',');
    return (v > 0 ? '+' : v < 0 ? '−' : '') + s + ' dB';
  }
  function fmtPan(p) {
    const v = Math.round(p * 100);
    return v === 0 ? 'C' : (v < 0 ? 'E ' : 'D ') + Math.abs(v);
  }
  function panText(p) {
    const v = Math.round(p * 100);
    return v === 0 ? 'Centro' : (v < 0 ? 'Esquerda ' : 'Direita ') + Math.abs(v) + ' %';
  }
  function slug(s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'musica';
  }
  function prettyRoman(r) { return String(r || '').replace(/(^|\/)b/g, '$1♭').replace(/#/g, '♯'); }
  function prettyNote(s) { return String(s || '').replace(/^([A-G])b/, '$1♭').replace(/^([A-G])#/, '$1♯').replace(/\/([A-G])b/, '/$1♭').replace(/\/([A-G])#/, '/$1♯'); }
  function prettyKey(s) { return String(s || '').replace(/^([A-G])#/, '$1♯').replace(/^([A-G])b(?=\s|$)/, '$1♭'); }
  function lastStartAtOrBefore(arr, v, key) {
    let lo = 0, hi = arr.length - 1, ans = -1;
    while (lo <= hi) {
      const m = (lo + hi) >> 1;
      if (arr[m][key] <= v) { ans = m; lo = m + 1; } else hi = m - 1;
    }
    return ans;
  }
  function prefGet(k, d) { try { const v = localStorage.getItem('hd.' + k); return v == null ? d : v; } catch (e) { return d; } }
  function prefSet(k, v) { try { localStorage.setItem('hd.' + k, String(v)); } catch (e) { /* storage unavailable */ } }
  function svgIcon(id, cls) {
    const ns = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(ns, 'svg');
    s.setAttribute('class', 'icon' + (cls ? ' ' + cls : ''));
    s.setAttribute('aria-hidden', 'true');
    const u = document.createElementNS(ns, 'use');
    u.setAttribute('href', '#' + id);
    s.appendChild(u);
    return s;
  }
  function h(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

  /** Draws a new seed like "neon-garoa-42". The only use of Math.random in the app. */
  function randomSeed() {
    const r = (n) => Math.floor(Math.random() * n);
    return SEED_A[r(SEED_A.length)] + '-' + SEED_B[r(SEED_B.length)] + '-' + String(r(100)).padStart(2, '0');
  }

  // =====================================================================================================
  // Module data accessors (tolerant to partial modules)
  // =====================================================================================================
  function genreIds() {
    if (Genres && Array.isArray(Genres.GENRE_IDS) && Genres.GENRE_IDS.length) return Genres.GENRE_IDS.slice();
    return Share ? Share.GENRE_IDS.slice() : Object.keys(GENRE_LABELS);
  }
  function moodIds() {
    if (Genres && Array.isArray(Genres.MOOD_IDS) && Genres.MOOD_IDS.length) return Genres.MOOD_IDS.slice();
    return Object.keys(MOOD_LABELS);
  }
  function vibeIds() {
    if (Genres && Array.isArray(Genres.VIBE_IDS) && Genres.VIBE_IDS.length) return Genres.VIBE_IDS.slice();
    return Object.keys(VIBE_LABELS);
  }
  function groups() {
    const ids = genreIds();
    const gs = Genres && Array.isArray(Genres.GROUPS) && Genres.GROUPS.length ? Genres.GROUPS : GROUPS_FALLBACK;
    const seen = new Set();
    const out = gs.map((g) => ({ id: g.id, label: g.label || g.id, genres: (g.genres || []).filter((x) => ids.indexOf(x) >= 0 && !seen.has(x) && seen.add(x)) }))
      .filter((g) => g.genres.length);
    const rest = ids.filter((x) => !seen.has(x));
    if (rest.length) out.push({ id: 'outros', label: 'Outros', genres: rest });
    return out;
  }
  function labelFrom(table, fallback, id) {
    const d = table && table[id];
    if (d && typeof d === 'object' && d.label) return d.label;
    if (typeof d === 'string') return d;
    return fallback[id] || id;
  }
  const genreLabel = (id) => labelFrom(Genres && Genres.GENRES, GENRE_LABELS, id);
  const moodLabel = (id) => labelFrom(Genres && Genres.MOODS, MOOD_LABELS, id);
  const vibeLabel = (id) => labelFrom(Genres && Genres.VIBES, VIBE_LABELS, id);
  const roleLabel = (id) => labelFrom(Genres && Genres.ROLES, ROLE_LABELS, id);
  const sectionTypeLabel = (id) => labelFrom(Genres && Genres.SECTION_TYPES, SECTION_LABELS, id);
  function genreDesc(id) { const g = Genres && Genres.GENRES && Genres.GENRES[id]; return (g && g.desc) || ''; }
  function lengths() {
    const L = Genres && Genres.LENGTHS && typeof Genres.LENGTHS === 'object' ? Genres.LENGTHS : null;
    const out = {};
    ['short', 'medium', 'long'].forEach((k) => { out[k] = Object.assign({}, LENGTH_FALLBACK[k], L && L[k] ? L[k] : {}); });
    return out;
  }
  function modeIds() {
    const M = Theory && Theory.MODES;
    if (M) {
      const ids = Object.keys(M).filter((m) => M[m] && M[m].heptatonic);
      if (ids.length) return ids;
    }
    return Share ? Share.MODE_IDS.slice() : Object.keys(MODE_LABELS);
  }
  function modeLabel(m) { const M = Theory && Theory.MODES; return (M && M[m] && M[m].label) || MODE_LABELS[m] || m; }
  function instLabel(key) {
    try {
      if (Instruments && typeof Instruments.get === 'function') {
        const d = Instruments.get(key);
        if (d && d.label) return d.label;
      }
    } catch (e) { /* fall back */ }
    if (Genres && Genres.KIT_LABELS && Genres.KIT_LABELS[key]) return Genres.KIT_LABELS[key];
    if (Genres && Genres.INSTRUMENT_INFO && Genres.INSTRUMENT_INFO[key] && Genres.INSTRUMENT_INFO[key].label) return Genres.INSTRUMENT_INFO[key].label;
    return INST_LABELS[key] || key || '—';
  }
  function keyNameOf(tonic, mode) {
    try { if (Theory && Theory.keyName) return prettyKey(Theory.keyName(tonic, mode)); } catch (e) { /* fall back */ }
    return KEY_SHORT[((tonic % 12) + 12) % 12] + ' ' + modeLabel(mode);
  }
  function normalizeParams(p) {
    if (Share) return Share.normalize(p);
    return Object.assign({ seed: '', genre: 'auto', mood: 'auto', vibe: 'auto', tonic: 'auto', mode: 'auto', bpm: 'auto', length: 'medium', energy: 'auto', complexity: 0.5 }, p || {});
  }
  function paramsKey(p) { return Share ? Share.toHash(p) : JSON.stringify(normalizeParams(p)); }

  // =====================================================================================================
  // DOM
  // =====================================================================================================
  const el = {
    root: document.documentElement,
    themeBtn: $('theme-btn'), helpBtn: $('help-btn'), help: $('help'), helpClose: $('help-close'),
    banner: $('banner'), bannerTitle: $('banner-title'), bannerText: $('banner-text'), bannerRetry: $('banner-retry'), bannerClose: $('banner-close'),
    create: $('create'), createToggle: $('create-toggle'), createSummary: $('create-summary'), form: $('create-form'),
    genreChips: $('genre-chips'), genreDesc: $('genre-desc'), moodChips: $('mood-chips'), vibeChips: $('vibe-chips'),
    seed: $('seed'), dice: $('dice'), lengthSeg: $('length-seg'), advanced: $('advanced'), advSummary: $('adv-summary'),
    energy: $('energy'), energyOut: $('energy-out'), energyAuto: $('energy-auto'),
    cx: $('complexity'), cxOut: $('cx-out'),
    bpm: $('bpm'), bpmOut: $('bpm-out'), bpmAuto: $('bpm-auto'),
    tonic: $('tonic'), mode: $('mode'), generate: $('generate'), generateLabel: $('generate-label'),
    card: $('song-card'), eyebrow: $('song-eyebrow'), title: $('song-title'), pills: $('pills'), fp: $('fp'),
    songStatus: $('song-status'), progress: $('progress'), progressFill: $('progress-fill'), progressText: $('progress-text'),
    progressTrack: document.querySelector('#progress .progress-track'),
    shareBtn: $('share-btn'), exportBtn: $('export-btn'), exportMenu: $('export-menu'),
    workspace: $('workspace'), wsInfo: $('ws-info'), empty: $('empty'),
    tabs: Array.from(document.querySelectorAll('.tabs [role="tab"]')),
    views: { arr: $('view-arr'), mix: $('view-mix'), chords: $('view-chords') },
    arr: $('arr'), ruler: $('ruler'), laneLabels: $('lane-labels'), lanesWrap: $('lanes-wrap'), lanes: $('lanes'),
    timeAxis: $('time-axis'), arrCursor: $('arr-cursor'), arrLoop: $('arr-loop'),
    mixer: $('mixer'),
    chordSymbol: $('chord-symbol'), chordRoman: $('chord-roman'), chordFunc: $('chord-func'), chordSec: $('chord-sec'),
    chordNext: $('chord-next'), chordLive: $('chord-live'), chordGrid: $('chord-grid'),
    toasts: $('toasts'),
    play: $('play'), stop: $('stop'), tCur: $('t-cur'), tTot: $('t-tot'),
    wave: $('wave'), waveCanvas: $('wave-canvas'), waveStatusText: $('wave-status-text'),
    loop: $('loop'), volBtn: $('vol-btn'), volIcon: $('vol-icon'), volume: $('volume'),
  };

  // =====================================================================================================
  // State
  // =====================================================================================================
  const S = {
    mods: { compose: false, audio: false, export: false, midi: !!MIDI, share: !!Share },
    missing: [], softMissing: [],
    state: 'loading',
    params: null,           // normalized params of the current song
    song: null, idx: null, fingerprint: '',
    job: 0,                 // increments on every generate (stale async work checks it)
    renderToken: null, rerenderTimer: 0, mixKeyRendered: '', renderLabel: '',
    info: null,             // render info without PCM (the AudioBuffer holds the samples)
    buffer: null, rawResult: null, seamBuf: null, seamFor: null, peaks: null, levels: null,
    ctx: null, master: null,
    session: null, playing: false, offset: 0, offsetWrapped: false,
    loopOn: prefGet('loop', '0') === '1',
    volume: clamp(parseFloat(prefGet('volume', '0.8')), 0, 1) || 0, volMuted: false,
    autoPlay: false,
    mute: {}, solo: {}, vol: {}, pan: {}, effMutes: {},
    tab: prefGet('tab', 'arr'),
    theme: prefGet('theme', 'auto'),
    raf: 0, lastFrame: 0, dragging: false, dragPos: 0,
    curSec: -2, curChord: -2, arrGeom: null, waveImg: null, colors: null,
    strips: [], laneEls: [], secEls: [], meterLv: {},
    stemsJob: null, resolved: null, resolvedFor: '',
  };
  if (!Number.isFinite(S.volume)) S.volume = 0.8;

  // =====================================================================================================
  // Toasts, banner, status
  // =====================================================================================================
  function toast(msg, opts) {
    opts = opts || {};
    const t = h('div', 'toast' + (opts.kind === 'error' ? ' is-error' : ''));
    const txt = h('span', 'toast-text', msg);
    t.appendChild(txt);
    let bar = null;
    if (opts.progress != null) {
      bar = h('span', 'toast-progress');
      bar.appendChild(h('span'));
      bar.style.setProperty('--p', String(opts.progress));
      t.appendChild(bar);
    }
    if (opts.action) {
      const b = h('button', 'toast-action', opts.action.label);
      b.type = 'button';
      b.addEventListener('click', () => opts.action.fn());
      t.appendChild(b);
    }
    el.toasts.appendChild(t);
    while (el.toasts.children.length > 3) el.toasts.firstChild.remove();
    let timer = 0;
    const handle = {
      update(m, p) { txt.textContent = m; if (bar && p != null) bar.style.setProperty('--p', String(clamp(p, 0, 1))); },
      close(after) {
        clearTimeout(timer);
        timer = setTimeout(() => {
          t.classList.add('is-leaving');
          setTimeout(() => t.remove(), 200);
        }, after || 0);
      },
      el: t,
    };
    if (!opts.persistent) handle.close(opts.duration || 3000);
    return handle;
  }

  function showBanner(title, text, retry, kind) {
    S.bannerKind = kind || 'error';
    setTimeout(fitPanelSafe, 0);
    el.bannerTitle.textContent = title;
    el.bannerText.textContent = text || '';
    el.bannerRetry.hidden = !retry;
    el.bannerRetry.onclick = retry || null;
    el.banner.hidden = false;
  }
  function hideBanner(onlyErrors) {
    if (onlyErrors && S.bannerKind !== 'error') return;
    el.banner.hidden = true;
    setTimeout(fitPanelSafe, 0);
  }
  function fitPanelSafe() { if (typeof fitPanel === 'function') fitPanel(); }

  function setState(s) {
    S.state = s;
    document.body.dataset.state = s;
    el.card.setAttribute('aria-busy', s === 'composing' || s === 'loading' ? 'true' : 'false');
    updateTransportUI();
  }

  function showProgress(f, label) {
    el.progress.hidden = false;
    const pct = Math.round(clamp(f, 0, 1) * 100);
    el.progressFill.style.transform = 'scaleX(' + (pct / 100).toFixed(3) + ')';
    el.progressText.textContent = label + '… ' + pct + ' %';
    el.progressTrack.setAttribute('aria-valuenow', String(pct));
    el.waveStatusText.textContent = label + '… ' + pct + ' %';
  }
  function hideProgress() { el.progress.hidden = true; }
  function setSongStatus(msg) { el.songStatus.textContent = msg || ''; }

  // =====================================================================================================
  // Theme
  // =====================================================================================================
  const THEME_ORDER = ['auto', 'light', 'dark'];
  const THEME_TEXT = { auto: 'automático', light: 'claro', dark: 'escuro' };
  const THEME_ICON = { auto: 'i-theme-auto', light: 'i-sun', dark: 'i-moon' };

  function applyTheme(t, announce) {
    if (THEME_ORDER.indexOf(t) < 0) t = 'auto';
    S.theme = t;
    if (t === 'auto') el.root.removeAttribute('data-theme');
    else el.root.setAttribute('data-theme', t);
    prefSet('theme', t);
    el.themeBtn.setAttribute('aria-label', 'Tema: ' + THEME_TEXT[t] + ' (T)');
    el.themeBtn.title = 'Tema: ' + THEME_TEXT[t] + ' (T)';
    el.themeBtn.querySelector('use').setAttribute('href', '#' + THEME_ICON[t]);
    themeChanged();
    if (announce) toast('Tema ' + THEME_TEXT[t] + (t === 'auto' ? ' (segue o sistema)' : ''));
  }
  function cycleTheme() { applyTheme(THEME_ORDER[(THEME_ORDER.indexOf(S.theme) + 1) % THEME_ORDER.length], true); }
  function themeChanged() {
    S.colors = null;
    S.waveImg = null;
    drawLanes();
    requestDraw();
  }
  function colors() {
    if (!S.colors) {
      S.colors = {
        text: cssVar('--text') || '#0e0f13', text2: cssVar('--text-2') || '#5b5f6b', text3: cssVar('--text-3') || '#8a8f9c',
        accent: cssVar('--accent') || '#6d4aff', border: cssVar('--border') || '#e4e5e9', surface2: cssVar('--surface-2') || '#f1f2f4',
        waveIdle: cssVar('--wave-idle') || '#c8cbd3', surface: cssVar('--surface') || '#fff',
      };
    }
    return S.colors;
  }

  // =====================================================================================================
  // Controls: chips (radiogroups), segmented length, sliders, selects
  // =====================================================================================================
  const radioGroups = {};   // name -> { container, buttons: [], value }

  function makeRadio(name, container, items, cls) {
    const group = { name, container, buttons: [], value: items.length ? items[0].value : null };
    items.forEach((it) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = cls + (it.value === 'auto' ? ' chip-auto' : '');
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', 'false');
      b.tabIndex = -1;
      b.dataset.value = it.value;
      if (it.value === 'auto' && cls === 'chip') b.appendChild(svgIcon('i-spark'));
      const lab = h('span', 'chip-text', it.label);
      b.appendChild(lab);
      if (it.value === 'auto' && cls === 'chip') { const sub = h('span', 'chip-sub'); b.appendChild(sub); group.sub = sub; }
      if (it.hint) { b.appendChild(h('small', null, it.hint)); }
      if (it.title) b.title = it.title;
      b.addEventListener('click', () => { setRadio(name, it.value); controlsChanged(); });
      b.addEventListener('keydown', (e) => radioKey(e, group));
      (it.parent || container).appendChild(b);
      group.buttons.push(b);
    });
    radioGroups[name] = group;
    setRadio(name, group.value);
    return group;
  }

  function setRadio(name, value) {
    const g = radioGroups[name];
    if (!g) return;
    if (!g.buttons.some((b) => b.dataset.value === value)) value = g.buttons.length ? g.buttons[0].dataset.value : value;
    g.value = value;
    g.buttons.forEach((b) => {
      const on = b.dataset.value === value;
      b.setAttribute('aria-checked', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
    });
  }
  function radioValue(name) { return radioGroups[name] ? radioGroups[name].value : 'auto'; }

  function radioKey(e, g) {
    const keys = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1, Home: 'first', End: 'last' };
    if (!(e.key in keys)) return;
    e.preventDefault();
    e.stopPropagation();
    const i = g.buttons.indexOf(e.currentTarget);
    let j = keys[e.key] === 'first' ? 0 : keys[e.key] === 'last' ? g.buttons.length - 1 : (i + keys[e.key] + g.buttons.length) % g.buttons.length;
    const b = g.buttons[j];
    setRadio(g.name, b.dataset.value);
    b.focus();
    if (phoneMQ.matches && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    controlsChanged();
  }

  function buildControls() {
    // genre chips: Auto first, then one block per group
    el.genreChips.textContent = '';
    const items = [{ value: 'auto', label: 'Auto', title: 'A semente escolhe o gênero' }];
    const autoRow = h('div', 'chip-group chip-group-auto');
    autoRow.setAttribute('role', 'presentation');
    el.genreChips.appendChild(autoRow);
    items[0].parent = autoRow;
    groups().forEach((g) => {
      const row = h('div', 'chip-group');
      row.setAttribute('role', 'presentation');
      const lab = h('span', 'chip-group-label', g.label);
      lab.setAttribute('aria-hidden', 'true');
      row.appendChild(lab);
      el.genreChips.appendChild(row);
      g.genres.forEach((id) => items.push({ value: id, label: genreLabel(id), parent: row, title: genreDesc(id) }));
    });
    makeRadio('genre', el.genreChips, items, 'chip');

    el.moodChips.textContent = '';
    makeRadio('mood', el.moodChips, [{ value: 'auto', label: 'Auto' }].concat(moodIds().map((id) => ({ value: id, label: moodLabel(id) }))), 'chip');
    el.vibeChips.textContent = '';
    makeRadio('vibe', el.vibeChips, [{ value: 'auto', label: 'Auto' }].concat(vibeIds().map((id) => ({ value: id, label: vibeLabel(id) }))), 'chip');

    el.lengthSeg.textContent = '';
    const L = lengths();
    makeRadio('length', el.lengthSeg, ['short', 'medium', 'long'].map((k) => {
      const t = L[k].target;
      const hint = Array.isArray(t) ? '~' + Math.round((t[0] + t[1]) / 2 / 60) + ' min' : '';
      return { value: k, label: L[k].label || LENGTH_FALLBACK[k].label, hint };
    }), 'seg');
    setRadio('length', 'medium');

    el.tonic.textContent = '';
    el.tonic.appendChild(new Option('Auto', 'auto'));
    TONIC_LABELS.forEach((t, i) => el.tonic.appendChild(new Option(t, String(i))));
    el.mode.textContent = '';
    el.mode.appendChild(new Option('Auto', 'auto'));
    modeIds().forEach((m) => el.mode.appendChild(new Option(modeLabel(m), m)));
  }

  function readControls() {
    return normalizeParams({
      seed: el.seed.value,
      genre: radioValue('genre'), mood: radioValue('mood'), vibe: radioValue('vibe'), length: radioValue('length'),
      tonic: el.tonic.value === 'auto' ? 'auto' : parseInt(el.tonic.value, 10),
      mode: el.mode.value,
      bpm: el.bpmAuto.getAttribute('aria-pressed') === 'true' ? 'auto' : el.bpm.value,
      energy: el.energyAuto.getAttribute('aria-pressed') === 'true' ? 'auto' : Number(el.energy.value) / 100,
      complexity: Number(el.cx.value) / 100,
    });
  }

  function writeControls(p) {
    el.seed.value = p.seed || '';
    setRadio('genre', p.genre);
    setRadio('mood', p.mood);
    setRadio('vibe', p.vibe);
    setRadio('length', p.length);
    el.tonic.value = p.tonic === 'auto' ? 'auto' : String(p.tonic);
    el.mode.value = p.mode;
    if (!el.mode.value) el.mode.value = 'auto';
    el.bpmAuto.setAttribute('aria-pressed', p.bpm === 'auto' ? 'true' : 'false');
    if (p.bpm !== 'auto') el.bpm.value = p.bpm;
    el.energyAuto.setAttribute('aria-pressed', p.energy === 'auto' ? 'true' : 'false');
    if (p.energy !== 'auto') el.energy.value = Math.round(p.energy * 100);
    el.cx.value = Math.round(p.complexity * 100);
    if (p.tonic !== 'auto' || p.mode !== 'auto' || p.bpm !== 'auto' || p.energy !== 'auto' || p.complexity !== 0.5) el.advanced.open = true;
    refreshControls();
    revealChecked();
  }

  /** Phones: horizontally scroll every chip row so the selected chip is visible (never scrolls the page). */
  function revealChecked() {
    if (!phoneMQ.matches) return;
    requestAnimationFrame(() => {
      ['genre', 'mood', 'vibe'].forEach((name) => {
        const g = radioGroups[name];
        if (!g) return;
        const b = g.buttons.find((x) => x.getAttribute('aria-checked') === 'true');
        const box = g.container;
        if (!b || !box || b.dataset.value === 'auto') { if (box) box.scrollLeft = 0; return; }
        const br = b.getBoundingClientRect(), cr = box.getBoundingClientRect();
        box.scrollLeft += br.left - cr.left - (cr.width - br.width) / 2;
      });
    });
  }

  function setFill(input) {
    const min = parseFloat(input.min) || 0, max = parseFloat(input.max) || 1;
    const f = (parseFloat(input.value) - min) / (max - min) * 100;
    input.style.setProperty('--fill', clamp(f, 0, 100).toFixed(1) + '%');
  }

  /** "Auto → Trap": resolves the current controls with the composer's own forks (cheap, no composition). */
  function resolvedFor(p) {
    if (!p.seed || !Composer || typeof Composer.resolveParams !== 'function') return null;
    const key = paramsKey(p);
    if (S.resolvedFor === key) return S.resolved;
    let r = null;
    try { r = Composer.resolveParams(Object.assign({}, p)); } catch (e) { r = null; }
    S.resolved = r;
    S.resolvedFor = key;
    return r;
  }

  function refreshControls() {
    const p = readControls();
    const r = resolvedFor(p);
    const energyAuto = p.energy === 'auto', bpmAuto = p.bpm === 'auto';
    el.energy.classList.toggle('is-auto', energyAuto);
    el.bpm.classList.toggle('is-auto', bpmAuto);
    if (energyAuto && r && Number.isFinite(r.energy)) el.energy.value = Math.round(r.energy * 100);
    if (bpmAuto && r && Number.isFinite(r.bpm)) el.bpm.value = Math.round(r.bpm);
    el.energyOut.textContent = energyAuto ? (r && Number.isFinite(r.energy) ? 'Auto · ' + fmtPct(r.energy) : 'Auto') : fmtPct(p.energy);
    el.bpmOut.textContent = bpmAuto ? (r && Number.isFinite(r.bpm) ? 'Auto · ' + Math.round(r.bpm) + ' BPM' : 'Auto') : p.bpm + ' BPM';
    el.cxOut.textContent = fmtPct(p.complexity);
    el.energy.setAttribute('aria-valuetext', energyAuto ? 'Automática' + (r ? ', ' + fmtPct(r.energy) : '') : fmtPct(p.energy));
    el.bpm.setAttribute('aria-valuetext', bpmAuto ? 'Automático' + (r ? ', ' + Math.round(r.bpm) + ' BPM' : '') : p.bpm + ' BPM');
    el.cx.setAttribute('aria-valuetext', fmtPct(p.complexity));
    [el.energy, el.bpm, el.cx, el.volume].forEach(setFill);

    const sub = (name, txt) => { const g = radioGroups[name]; if (g && g.sub) g.sub.textContent = txt ? '→ ' + txt : ''; };
    sub('genre', r && r.genre ? genreLabel(r.genre) : '');
    sub('mood', r && r.mood ? moodLabel(r.mood) : '');
    sub('vibe', r && r.vibe ? vibeLabel(r.vibe) : '');
    const ta = el.tonic.querySelector('option[value="auto"]');
    if (ta) ta.textContent = r && Number.isInteger(r.tonic) ? 'Auto (' + KEY_SHORT[r.tonic] + ')' : 'Auto';
    const ma = el.mode.querySelector('option[value="auto"]');
    if (ma) ma.textContent = r && r.mode ? 'Auto (' + modeLabel(r.mode) + ')' : 'Auto';

    // genre description
    if (p.genre === 'auto') {
      const g = r && r.genre;
      el.genreDesc.textContent = g ? 'A semente escolheu ' + genreLabel(g) + (genreDesc(g) ? ': ' + genreDesc(g) : '.') : 'A semente escolhe o gênero.';
    } else {
      el.genreDesc.textContent = genreDesc(p.genre) || genreLabel(p.genre);
    }

    // advanced summary (visible when closed) and the phone summary of the create panel
    const advBits = [];
    advBits.push('Energia ' + (energyAuto ? 'auto' : fmtPct(p.energy)));
    advBits.push('Complex. ' + fmtPct(p.complexity));
    if (!bpmAuto) advBits.push(p.bpm + ' BPM');
    if (p.tonic !== 'auto') advBits.push(KEY_SHORT[p.tonic]);
    if (p.mode !== 'auto') advBits.push(modeLabel(p.mode));
    el.advSummary.textContent = advBits.join(' · ');
    const pick = (v, lab, rv) => (v === 'auto' ? (rv ? lab(rv) : 'Auto') : lab(v));
    el.createSummary.textContent = [pick(p.genre, genreLabel, r && r.genre), pick(p.mood, moodLabel, r && r.mood), pick(p.vibe, vibeLabel, r && r.vibe)].join(' · ');
    markDirty();
  }

  function markDirty() {
    const dirty = !!S.params && paramsKey(readControls()) !== paramsKey(S.params);
    el.generate.classList.toggle('is-dirty', dirty);
    el.generate.title = dirty ? 'Opções alteradas: gere para ouvir (Enter)' : 'Gerar (Enter)';
  }

  let refreshQueued = false;
  function controlsChanged() {
    if (refreshQueued) return;
    refreshQueued = true;
    setTimeout(() => { refreshQueued = false; refreshControls(); }, 0);
  }

  // =====================================================================================================
  // Module check
  // =====================================================================================================
  function checkModules() {
    const miss = [];
    if (!RNG) miss.push('js/rng.js');
    if (!Theory) miss.push('js/theory.js');
    if (!Genres) miss.push('js/genres.js');
    if (!Composer || typeof Composer.compose !== 'function') miss.push('js/composer.js');
    S.mods.compose = miss.length === 0;
    const audioMiss = [];
    if (!HD.DSP) audioMiss.push('js/dsp.js');
    if (!Instruments || typeof Instruments.get !== 'function') audioMiss.push('js/instruments.js');
    if (!HD.FX) audioMiss.push('js/fx.js');
    if (!Engine || typeof Engine.render !== 'function') audioMiss.push('js/engine.js');
    S.mods.audio = audioMiss.length === 0;
    const exportMiss = !Export || typeof Export.toWAV !== 'function' ? ['js/export.js'] : [];
    S.mods.export = exportMiss.length === 0;
    const other = [];
    if (!MIDI) other.push('js/midi.js');
    if (!Share) other.push('js/share.js');
    S.missing = miss.concat(audioMiss, exportMiss, other);
    // instrument files register into HD.Instruments; a missing one only degrades to fallbacks
    S.softMissing = [];
    if (Instruments && typeof Instruments.has === 'function') {
      if (!Instruments.has('sawLead')) S.softMissing.push('js/inst-synth.js');
      if (!Instruments.has('gtrClean')) S.softMissing.push('js/inst-guitar.js');
      if (!Instruments.has('kit909')) S.softMissing.push('js/drums.js');
    }
  }

  function reportMissing() {
    if (!S.missing.length && !S.softMissing.length) return;
    const files = S.missing.concat(S.softMissing).join(', ');
    let what;
    if (!S.mods.compose) what = 'Sem estes arquivos não dá para compor.';
    else if (!S.mods.audio) what = 'Dá para compor e exportar MIDI/JSON, mas não para tocar.';
    else if (!S.mods.export) what = 'A música toca, mas a exportação de WAV e stems fica indisponível.';
    else what = 'Algumas partes usam substitutos.';
    showBanner('Arquivos faltando:', files + '. ' + what + ' Verifique a pasta js/.', null, 'missing');
    if (S.missing.length) console.error('[Compositor HD] módulos ausentes: ' + files);
    else console.warn('[Compositor HD] instrumentos ausentes (usando substitutos): ' + files);
  }

  // =====================================================================================================
  // Generate → compose → render
  // =====================================================================================================
  function generate(opts) {
    opts = opts || {};
    if (!S.mods.compose) return;
    if (!el.seed.value.trim()) el.seed.value = randomSeed();
    const p = readControls();
    writeHash(p);
    if (opts.user) ensureContext();
    composeAndRender(p, { autoplay: !!opts.user });
  }

  function newSeedAndGenerate() {
    el.seed.value = randomSeed();
    refreshControls();
    generate({ user: true });
  }

  function writeHash(p) {
    if (!Share) return;
    const hsh = Share.toHash(p);
    if (location.hash === hsh) return;
    try { history.replaceState(null, '', hsh); } catch (e) {
      try { location.replace(hsh); } catch (e2) { /* ignore */ }
    }
  }

  async function composeAndRender(p, opts) {
    const job = ++S.job;
    cancelRender();
    clearTimeout(S.rerenderTimer);
    S.rerenderTimer = 0;
    stopPlayback(true);
    hideBanner(true);
    S.params = p;
    S.autoPlay = !!opts.autoplay;
    // free the previous audio before composing the next song
    S.buffer = null; S.rawResult = null; S.seamBuf = null; S.seamFor = null; S.info = null; S.peaks = null; S.waveImg = null;
    setState('composing');
    setSongStatus('');
    showProgress(0, 'Compondo');
    markDirty();
    await wait(16); // let "Compondo…" paint before the synchronous composition
    if (job !== S.job) return;
    let song;
    try {
      song = Composer.compose(Object.assign({}, p));
      if (!song || !Array.isArray(song.tracks) || !Array.isArray(song.sections)) throw new Error('Song inválida');
    } catch (e) {
      console.error('[Compositor HD] falha ao compor', e);
      hideProgress();
      S.song = null;
      setState('error');
      showSong(null);
      showBanner('Não foi possível compor esta música.', 'Tente outra semente ou outras opções.', () => generate({ user: true }));
      return;
    }
    if (job !== S.job) return;
    S.song = song;
    S.mute = {}; S.solo = {}; S.vol = {}; S.pan = {}; S.effMutes = {}; S.meterLv = {};
    S.offset = 0; S.offsetWrapped = false;
    try { S.fingerprint = RNG.fingerprint(JSON.stringify(song)); } catch (e) { S.fingerprint = '—'; }
    showSong(song);
    refreshControls();
    if (!S.mods.audio) {
      hideProgress();
      setState('ready');
      setSongStatus('Áudio indisponível');
      return;
    }
    await renderAudio({ resume: false });
  }

  function cancelRender() {
    if (S.renderToken) S.renderToken.cancelled = true;
    S.renderToken = null;
  }

  function mixState() {
    const overrides = {};
    if (S.song) {
      S.song.tracks.forEach((t) => {
        const v = S.vol[t.id], pn = S.pan[t.id];
        if (v !== undefined || pn !== undefined) {
          const m = t.mix || {};
          overrides[t.id] = { volumeDb: v !== undefined ? v : (Number(m.volumeDb) || 0), pan: pn !== undefined ? pn : (Number(m.pan) || 0) };
        }
      });
    }
    return { mutes: Object.assign({}, S.effMutes), trackOverrides: overrides };
  }

  async function renderAudio(opts) {
    cancelRender();
    S.rerenderTimer = 0;
    const song = S.song;
    if (!song || !S.mods.audio) return;
    const job = S.job;
    const token = { cancelled: false };
    S.renderToken = token;
    const resume = !!(opts && opts.resume) && !!S.buffer;
    const mix = mixState();
    const key = JSON.stringify(mix);
    const label = resume ? 'Atualizando o mix' : 'Sintetizando';
    S.renderLabel = label;
    if (!resume) setState('rendering');
    showProgress(0, label);
    setSongStatus('');
    updateTransportUI();
    let result;
    try {
      result = await Engine.render(song, {
        instruments: Instruments,
        mutes: mix.mutes,
        trackOverrides: mix.trackOverrides,
        tailSec: TAIL_SEC,
        loopSeam: true,
        cancel: token,
        onProgress: (f) => { if (S.renderToken === token) showProgress(f, label); },
      });
    } catch (e) {
      if (token.cancelled || (e && e.message === 'cancelled')) return;
      if (S.renderToken === token) S.renderToken = null;
      console.error('[Compositor HD] falha ao sintetizar', e);
      hideProgress();
      setState(S.buffer ? 'ready' : 'error');
      showBanner('O motor de áudio falhou ao gerar esta música.', 'Tente gerar de novo ou escolha outra semente.', () => renderAudio({ resume: !!S.buffer }));
      updateTransportUI();
      return;
    }
    if (token.cancelled || S.renderToken !== token || S.song !== song || job !== S.job) return;
    S.renderToken = null;
    if (!result || !result.left || !result.right || !(result.length > 0)) {
      hideProgress();
      setState('error');
      showBanner('O motor de áudio devolveu um áudio vazio.', 'Tente outra semente.', () => renderAudio({ resume: false }));
      console.error('[Compositor HD] render vazio', result);
      return;
    }
    S.mixKeyRendered = key;
    installResult(result, resume);
  }

  /** Keeps one AudioBuffer of the linear render and drops result.left/right (memory: §1, §10). */
  function installResult(result, resume) {
    const info = {
      sampleRate: result.sampleRate || 44100, length: result.length, durationSec: result.durationSec,
      peak: result.peak, rmsDb: result.rmsDb, makeupDb: result.makeupDb,
      loopStartSample: result.loopStartSample, loopEndSample: result.loopEndSample,
      loopSeam: result.loopSeam || null, meters: result.meters || null,
    };
    const buf = createAudioBuffer(2, info.length, info.sampleRate);
    if (buf) {
      copyInto(buf, result.left, result.right);
      result.left = null;
      result.right = null;
      S.rawResult = null;
    } else {
      S.rawResult = result; // no AudioBuffer constructor without a context: build it on the first gesture
    }
    const old = S.session;
    const swapPos = resume && S.playing && S.ctx && old ? sessionPosAt(old, S.ctx.currentTime + 0.01) : null;
    const swapWrapped = swapPos != null ? sessionWrappedAt(old, S.ctx.currentTime + 0.01) : false;
    S.info = info;
    S.buffer = buf;
    S.seamBuf = null;
    S.seamFor = null;
    S.peaks = buf ? computePeaks(buf) : peaksFromArrays(result.left, result.right);
    S.waveImg = null;
    computeLevels();
    hideProgress();
    setState('ready');
    drawLanes();
    layoutArrangement();
    el.tTot.textContent = fmtTime(totalSec());
    if (swapPos != null && S.buffer) {
      // Swap to the new mix at the same position with a short crossfade; the old audio keeps playing until then.
      stopSession(old, true);
      startAt(swapPos, { fade: true, wrapped: swapWrapped });
      setSongStatus('Mix atualizado');
    } else if (S.autoPlay && S.ctx) {
      S.autoPlay = false;
      play();
    } else {
      setSongStatus(resume ? 'Mix atualizado' : '');
    }
    updateTransportUI();
    requestDraw();
  }

  // =====================================================================================================
  // Song display
  // =====================================================================================================
  function tpq() { return (S.song && S.song.ticksPerBeat) || 96; }
  function tickToSec(t) { return S.song ? t / tpq() * 60 / S.song.bpm : 0; }
  function secToTick(s) { return S.song ? s * S.song.bpm / 60 * tpq() : 0; }
  function tickToSample(t, sr) {
    if (Engine && typeof Engine.tickToSample === 'function') {
      try { return Engine.tickToSample(S.song, t, sr); } catch (e) { /* fall back */ }
    }
    return Math.round(t * 60 * sr / (S.song.bpm * tpq()));
  }
  function songSec() { return S.song ? (Number(S.song.durationSec) || tickToSec(S.song.totalTicks)) : 0; }
  function totalSec() {
    if (S.buffer) return S.buffer.length / S.buffer.sampleRate;
    if (S.info) return S.info.length / S.info.sampleRate;
    return S.song ? songSec() + TAIL_SEC : 0;
  }

  function prepareSong(song) {
    const tracks = song.tracks.map((t, i) => {
      const m = t.mix || {};
      return {
        t, i, id: t.id, role: t.role, color: ROLE_COLORS[t.role] || '#94a3b8',
        name: t.name || roleLabel(t.role) || t.id, inst: instLabel(t.instrument),
        baseVol: Number(m.volumeDb) || 0, basePan: clamp(Number(m.pan) || 0, -1, 1),
      };
    });
    const chords = [];
    song.sections.forEach((s, si) => {
      let prev = null;
      (s.chords || []).forEach((c) => {
        const start = Number(c.startTick) || 0, end = start + (Number(c.durTicks) || 0);
        if (prev && prev.roman === c.roman && prev.symbol === c.symbol && prev.end === start) { prev.end = end; prev.count++; return; }
        prev = { si, start, end, roman: c.roman, symbol: c.symbol, func: c.func, count: 1 };
        chords.push(prev);
      });
    });
    chords.sort((a, b) => a.start - b.start);
    const tpbar = song.ticksPerBar || tpq() * 4;
    return { tracks, chords, tpbar, bars: Math.max(1, Math.ceil((song.totalTicks || tpbar) / tpbar)) };
  }

  function sectionColor(s) { return SECTION_COLORS[s.type] || '#94a3b8'; }
  function sectionLabel(s) { return s.label || sectionTypeLabel(s.type) || s.id; }

  function showSong(song) {
    S.curSec = -2;
    S.curChord = -2;
    el.empty.hidden = !!song;
    if (!song) {
      S.idx = null;
      el.title.textContent = 'Compositor HD';
      el.eyebrow.textContent = ' ';
      el.pills.textContent = '';
      el.fp.textContent = '—';
      el.ruler.textContent = '';
      el.laneLabels.textContent = '';
      el.mixer.textContent = '';
      el.chordGrid.textContent = '';
      el.timeAxis.textContent = '';
      el.wsInfo.textContent = '';
      el.arrLoop.hidden = true;
      drawLanes();
      updateTransportUI();
      requestDraw();
      return;
    }
    S.idx = prepareSong(song);
    el.title.textContent = song.title || 'Sem título';
    el.eyebrow.textContent = 'Semente “' + (song.seed || (S.params && S.params.seed) || '') + '”';
    buildPills(song);
    const fp = String(S.fingerprint || '—');
    el.fp.textContent = fp.length === 16 ? fp.replace(/(.{4})(?=.)/g, '$1 ') : fp;
    buildRuler();
    buildLaneLabels();
    buildMixer();
    buildChords();
    computeLevels();
    layoutArrangement();
    drawLanes();
    el.tTot.textContent = fmtTime(totalSec());
    el.tCur.textContent = fmtTime(0);
    updateTransportUI();
    requestDraw();
  }

  function buildPills(song) {
    el.pills.textContent = '';
    const P = S.params || {};
    const labels = song.labels || {};
    const add = (text, opts) => {
      opts = opts || {};
      const li = h('li', 'pill');
      if (opts.color) { const d = h('span', 'dot'); li.style.setProperty('--c', opts.color); li.appendChild(d); }
      if (opts.auto) li.appendChild(svgIcon('i-spark'));
      li.appendChild(document.createTextNode(text));
      li.title = (opts.title || '') + (opts.auto ? (opts.title ? ' · ' : '') + 'escolhido pela semente (Auto)' : '');
      el.pills.appendChild(li);
    };
    add(labels.genre || genreLabel(song.genre), { auto: P.genre === 'auto', title: 'Gênero' });
    add(labels.mood || moodLabel(song.mood), { auto: P.mood === 'auto', title: 'Mood' });
    add(labels.vibe || vibeLabel(song.vibe), { auto: P.vibe === 'auto', title: 'Vibe' });
    add(prettyKey(song.keyName) || keyNameOf(song.tonic, song.mode), { auto: P.tonic === 'auto' && P.mode === 'auto', title: 'Tom' });
    add(Math.round(song.bpm) + ' BPM', { auto: P.bpm === 'auto', title: 'Andamento' });
    const ts = Array.isArray(song.timeSig) ? song.timeSig : [4, 4];
    if (ts[0] !== 4 || ts[1] !== 4) add(ts.join('/'), { title: 'Compasso' });
    add(fmtTime(songSec()), { title: 'Duração' });
  }

  // ---- arrangement ----------------------------------------------------------------------------------
  function buildRuler() {
    el.ruler.textContent = '';
    const song = S.song;
    const tot = song.totalTicks || 1;
    S.secEls = song.sections.map((s, i) => {
      const b = h('button', 'sec');
      b.type = 'button';
      const col = sectionColor(s);
      b.style.setProperty('--c', col);
      b.style.left = (s.startTick / tot * 100) + '%';
      b.style.width = (s.lengthTicks / tot * 100) + '%';
      const e = clamp(Number(s.energy) || 0.5, 0, 1);
      b.style.setProperty('--h', Math.round(38 + 62 * e) + '%');
      const bar = h('span', 'sec-bar');
      const lab = h('span', 'sec-label', sectionLabel(s));
      bar.appendChild(lab);
      b.appendChild(bar);
      const st = tickToSec(s.startTick);
      b.setAttribute('aria-label', sectionLabel(s) + ', ' + fmtTime(st) + ', energia ' + fmtPct(e));
      b.title = sectionLabel(s) + ' · ' + fmtTime(st) + ' · ' + (s.bars || Math.round(s.lengthTicks / S.idx.tpbar)) + ' compassos';
      b.addEventListener('click', () => { seek(st + 0.0005); });
      el.ruler.appendChild(b);
      return { el: b, lab, s, i };
    });
  }

  function buildLaneLabels() {
    el.laneLabels.textContent = '';
    S.laneEls = S.idx.tracks.map((tr) => {
      const row = h('div', 'lane-label');
      row.style.setProperty('--c', tr.color);
      row.appendChild(h('span', 'dot'));
      const nm = h('span', 'lane-name', tr.name);
      nm.title = tr.name + ' · ' + tr.inst;
      row.appendChild(nm);
      const m = msButton('M', tr, false);
      const s = msButton('S', tr, true);
      row.appendChild(m);
      row.appendChild(s);
      el.laneLabels.appendChild(row);
      return { row, m, s, tr };
    });
  }

  function msButton(txt, tr, solo) {
    const b = h('button', 'ms ' + (solo ? 'ms-s' : 'ms-m'), txt);
    b.type = 'button';
    b.setAttribute('aria-pressed', 'false');
    const n = tr.i < 9 ? ' (' + (solo ? 'Shift+' : '') + (tr.i + 1) + ')' : '';
    b.setAttribute('aria-label', (solo ? 'Solo: ' : 'Mudo: ') + tr.name);
    b.title = (solo ? 'Solo' : 'Mudo') + n;
    b.addEventListener('click', () => (solo ? toggleSolo(tr.id) : toggleMute(tr.id)));
    return b;
  }

  /** Per-track, per-bar level 0..1: from result.meters when rendered, else from note density. */
  function computeLevels() {
    const song = S.song, idx = S.idx;
    if (!song || !idx) { S.levels = null; return; }
    const bars = idx.bars, tpbar = idx.tpbar;
    const meters = S.info && S.info.meters;
    S.levels = idx.tracks.map((tr) => {
      const lv = new Float32Array(bars);
      const m = meters && meters.tracks && meters.tracks[tr.id];
      if (m && m.length) {
        const hop = meters.hop || 1024, sr = S.info.sampleRate;
        for (let b = 0; b < bars; b++) {
          const i0 = Math.floor(tickToSample(b * tpbar, sr) / hop);
          const i1 = Math.max(i0 + 1, Math.floor(tickToSample((b + 1) * tpbar, sr) / hop));
          let sum = 0, n = 0;
          for (let i = i0; i < i1 && i < m.length; i++) { sum += m[i]; n++; }
          const v = n ? sum / n / 255 : 0;
          lv[b] = v < 0.04 ? 0 : v;
        }
      } else {
        for (const n of tr.t.notes || []) {
          const a = n.tick, z = n.tick + Math.max(1, n.dur || 1);
          for (let b = Math.floor(a / tpbar); b < bars && b * tpbar < z; b++) {
            const ov = Math.min(z, (b + 1) * tpbar) - Math.max(a, b * tpbar);
            if (ov > 0) lv[b] += (n.vel == null ? 0.8 : n.vel) * (tr.role === 'drums' || tr.role === 'perc' ? 0.25 : ov / tpbar);
          }
        }
        let mx = 0;
        for (let b = 0; b < bars; b++) mx = Math.max(mx, lv[b]);
        for (let b = 0; b < bars; b++) lv[b] = mx > 0 ? Math.sqrt(lv[b] / mx) * 0.9 : 0;
      }
      return lv;
    });
  }

  function layoutArrangement() {
    if (!S.song) { el.arrLoop.hidden = true; return; }
    const wrapRect = el.lanesWrap.getBoundingClientRect(), arrRect = el.arr.getBoundingClientRect();
    S.arrGeom = { left: wrapRect.left - arrRect.left, width: Math.max(1, wrapRect.width) };
    // time axis
    el.timeAxis.textContent = '';
    const dur = songSec();
    const w = S.arrGeom.width;
    const steps = [5, 10, 15, 20, 30, 60, 90, 120];
    let step = steps[steps.length - 1];
    for (const s of steps) { if (w / (dur / s) >= 64) { step = s; break; } }
    for (let t = 0; t <= dur - step * 0.4; t += step) {
      const sp = h('span', null, fmtTime(t));
      sp.style.left = (t / dur * 100) + '%';
      el.timeAxis.appendChild(sp);
    }
    // section labels: hide when they do not fit
    S.secEls.forEach((e) => {
      const px = e.s.lengthTicks / (S.song.totalTicks || 1) * w;
      e.lab.style.visibility = px >= 34 ? 'visible' : 'hidden';
    });
    // loop region
    const lr = loopRegionSec();
    if (lr) {
      const x0 = clamp(secToTick(lr.ls) / S.song.totalTicks, 0, 1) * w, x1 = clamp(secToTick(lr.le) / S.song.totalTicks, 0, 1) * w;
      el.arrLoop.hidden = false;
      el.arrLoop.style.left = (S.arrGeom.left + x0) + 'px';
      el.arrLoop.style.width = Math.max(0, x1 - x0) + 'px';
      el.arrLoop.classList.toggle('is-off', !S.loopOn);
    } else {
      el.arrLoop.hidden = true;
    }
    updateArrCursor(S.dragging ? S.dragPos : currentPos());
  }

  function drawLanes() {
    const cv = el.lanes;
    const rows = S.idx ? S.idx.tracks.length : 0;
    const rowH = parseFloat(getComputedStyle(el.arr).getPropertyValue('--row-h')) || 28;
    const w = Math.max(1, Math.floor(el.lanesWrap.clientWidth));
    const hgt = Math.max(rowH, rows * rowH);
    const dpr = window.devicePixelRatio || 1;
    const W = Math.round(w * dpr), H = Math.round(hgt * dpr);
    if (cv.width !== W) cv.width = W;
    if (cv.height !== H) cv.height = H;
    cv.style.height = hgt + 'px';
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, hgt);
    if (!S.idx || !S.levels) return;
    const C = colors();
    const bars = S.idx.bars, tpbar = S.idx.tpbar, tot = S.song.totalTicks || bars * tpbar;
    const pxBar = w * tpbar / tot;
    const gap = pxBar >= 5 ? 1.5 : 0;
    const radius = pxBar >= 6 ? 2.5 : 0;
    // section boundaries
    g.fillStyle = C.border;
    S.song.sections.forEach((s) => { if (s.startTick > 0) g.fillRect(Math.round(s.startTick / tot * w) - 0.5, 0, 1, hgt); });
    S.idx.tracks.forEach((tr, r) => {
      const lv = S.levels[r];
      const muted = !!S.effMutes[tr.id];
      const y = r * rowH + 4, ch = rowH - 8;
      for (let b = 0; b < bars; b++) {
        const x0 = b * tpbar / tot * w, x1 = Math.min(w, (b + 1) * tpbar / tot * w);
        const cw = Math.max(0.5, x1 - x0 - gap);
        const v = lv[b];
        if (v <= 0) {
          g.globalAlpha = 1;
          g.fillStyle = C.surface2;
        } else {
          g.globalAlpha = muted ? 0.18 + 0.25 * v : 0.22 + 0.78 * v;
          g.fillStyle = muted ? C.text3 : tr.color;
        }
        if (radius && g.roundRect) { g.beginPath(); g.roundRect(x0, y, cw, ch, radius); g.fill(); } else g.fillRect(x0, y, cw, ch);
      }
    });
    g.globalAlpha = 1;
  }

  function updateArrCursor(pos) {
    if (!S.song || !S.arrGeom) { el.arrCursor.style.opacity = '0'; return; }
    const f = clamp(secToTick(pos) / (S.song.totalTicks || 1), 0, 1);
    el.arrCursor.style.opacity = '';
    el.arrCursor.style.transform = 'translateX(' + (S.arrGeom.left + f * S.arrGeom.width).toFixed(1) + 'px)';
  }

  // ---- mixer ----------------------------------------------------------------------------------------
  /**
   * Accessible custom slider (role="slider"): pointer drag, arrows / PageUp / PageDown / Home / End, double click
   * resets. Orientation follows the element's shape (taller than wide = vertical), so CSS alone can switch it.
   */
  function makeSlider(node, o) {
    let value = o.value;
    const span = o.max - o.min;
    node.setAttribute('role', 'slider');
    node.tabIndex = 0;
    node.setAttribute('aria-valuemin', String(o.min));
    node.setAttribute('aria-valuemax', String(o.max));
    const vertical = () => node.clientHeight > node.clientWidth;
    function render() {
      node.style.setProperty('--pos', ((value - o.min) / span).toFixed(4));
      node.setAttribute('aria-valuenow', String(Math.round(value * 100) / 100));
      node.setAttribute('aria-valuetext', o.text(value));
      node.setAttribute('aria-orientation', vertical() ? 'vertical' : 'horizontal');
    }
    function set(v, commit) {
      v = clamp(Math.round(v / o.step) * o.step, o.min, o.max);
      if (Math.abs(v) < 1e-9) v = 0;
      const changed = v !== value;
      value = v;
      render();
      if (changed || commit) o.onInput(value, !!commit);
    }
    function fromPointer(e) {
      const r = node.getBoundingClientRect();
      const f = vertical() ? 1 - (e.clientY - r.top - 9) / Math.max(1, r.height - 18) : (e.clientX - r.left - 9) / Math.max(1, r.width - 18);
      return o.min + clamp(f, 0, 1) * span;
    }
    let drag = false;
    node.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      drag = true;
      try { node.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      node.focus({ preventScroll: true });
      set(fromPointer(e));
    });
    node.addEventListener('pointermove', (e) => { if (drag) set(fromPointer(e)); });
    const end = () => { if (drag) { drag = false; set(value, true); } };
    node.addEventListener('pointerup', end);
    node.addEventListener('pointercancel', end);
    node.addEventListener('dblclick', () => set(o.reset(), true));
    node.addEventListener('keydown', (e) => {
      let v = null;
      const k = e.key;
      if (k === 'ArrowUp' || k === 'ArrowRight') v = value + o.keyStep;
      else if (k === 'ArrowDown' || k === 'ArrowLeft') v = value - o.keyStep;
      else if (k === 'PageUp') v = value + o.pageStep;
      else if (k === 'PageDown') v = value - o.pageStep;
      else if (k === 'Home') v = o.min;
      else if (k === 'End') v = o.max;
      if (v === null) return;
      e.preventDefault();
      e.stopPropagation();
      set(v, true);
    });
    render();
    return { set: (v) => { value = clamp(v, o.min, o.max); render(); }, get: () => value, render };
  }

  function buildMixer() {
    el.mixer.textContent = '';
    S.strips = S.idx.tracks.map((tr) => {
      const st = h('div', 'strip');
      st.style.setProperty('--c', tr.color);
      const head = h('div', 'strip-head');
      head.appendChild(h('span', 'strip-name', tr.name));
      if (tr.i < 9) { const num = h('span', 'strip-num', String(tr.i + 1)); num.title = 'Atalho: ' + (tr.i + 1) + ' mudo, Shift+' + (tr.i + 1) + ' solo'; head.appendChild(num); }
      st.appendChild(head);
      const inst = h('div', 'strip-inst', tr.inst);
      inst.title = tr.inst;
      st.appendChild(inst);
      const body = h('div', 'strip-body');
      const meter = h('div', 'meter');
      const mf = h('span', 'meter-fill');
      meter.appendChild(mf);
      meter.setAttribute('aria-hidden', 'true');
      const fader = h('div', 'fader');
      const track = h('div', 'fader-track');
      track.appendChild(h('span', 'fader-fill'));
      fader.appendChild(track);
      fader.appendChild(h('span', 'fader-zero'));
      fader.appendChild(h('span', 'fader-thumb'));
      fader.setAttribute('aria-label', 'Volume: ' + tr.name);
      body.appendChild(meter);
      body.appendChild(fader);
      st.appendChild(body);
      const db = h('output', 'strip-db', fmtDb(tr.baseVol));
      st.appendChild(db);
      const panWrap = h('div', 'strip-pan-wrap');
      const pan = h('div', 'pan');
      pan.appendChild(h('span', 'pan-track'));
      pan.appendChild(h('span', 'pan-center'));
      pan.appendChild(h('span', 'pan-thumb'));
      pan.setAttribute('aria-label', 'Pan: ' + tr.name);
      const panLab = h('div', 'strip-pan-label');
      const panL = h('span', null, 'Pan');
      const panV = h('span', null, fmtPan(tr.basePan));
      panLab.appendChild(panL);
      panLab.appendChild(panV);
      panWrap.appendChild(pan);
      panWrap.appendChild(panLab);
      st.appendChild(panWrap);
      const ms = h('div', 'strip-ms');
      const m = msButton('M', tr, false);
      const s = msButton('S', tr, true);
      ms.appendChild(m);
      ms.appendChild(s);
      st.appendChild(ms);
      el.mixer.appendChild(st);
      const faderCtl = makeSlider(fader, {
        min: -24, max: 6, step: 0.5, keyStep: 0.5, pageStep: 3, value: clamp(tr.baseVol, -24, 6),
        text: (v) => fmtDb(v).replace('−', 'menos '), reset: () => clamp(tr.baseVol, -24, 6),
        onInput: (v) => {
          if (Math.abs(v - clamp(tr.baseVol, -24, 6)) < 1e-6 && tr.baseVol >= -24 && tr.baseVol <= 6) delete S.vol[tr.id];
          else S.vol[tr.id] = v;
          db.textContent = fmtDb(v);
          scheduleRerender();
        },
      });
      const panCtl = makeSlider(pan, {
        min: -1, max: 1, step: 0.05, keyStep: 0.05, pageStep: 0.25, value: tr.basePan,
        text: panText, reset: () => tr.basePan,
        onInput: (v) => {
          if (Math.abs(v - tr.basePan) < 1e-6) delete S.pan[tr.id];
          else S.pan[tr.id] = v;
          panV.textContent = fmtPan(v);
          scheduleRerender();
        },
      });
      return { st, m, s, mf, tr, faderCtl, panCtl };
    });
  }

  function computeEffMutes() {
    const m = {};
    if (!S.song) return m;
    const anySolo = S.song.tracks.some((t) => S.solo[t.id]);
    S.song.tracks.forEach((t) => { if (S.mute[t.id] || (anySolo && !S.solo[t.id])) m[t.id] = true; });
    return m;
  }

  function updateMixUI() {
    const upd = (e) => {
      e.m.setAttribute('aria-pressed', S.mute[e.tr.id] ? 'true' : 'false');
      e.s.setAttribute('aria-pressed', S.solo[e.tr.id] ? 'true' : 'false');
    };
    S.laneEls.forEach((e) => { upd(e); e.row.classList.toggle('is-muted', !!S.effMutes[e.tr.id]); });
    S.strips.forEach((e) => { upd(e); e.st.classList.toggle('is-muted', !!S.effMutes[e.tr.id]); });
  }

  function toggleMute(id) { if (!S.song) return; S.mute[id] = !S.mute[id]; mixChanged(); }
  function toggleSolo(id) { if (!S.song) return; S.solo[id] = !S.solo[id]; mixChanged(); }

  function mixChanged() {
    S.effMutes = computeEffMutes();
    updateMixUI();
    drawLanes();
    scheduleRerender();
  }

  function scheduleRerender() {
    clearTimeout(S.rerenderTimer);
    S.rerenderTimer = 0;
    if (!S.song || !S.mods.audio) return;
    const key = JSON.stringify(mixState());
    if (key === S.mixKeyRendered && !S.renderToken) { updateTransportUI(); return; }
    S.rerenderTimer = setTimeout(() => { S.rerenderTimer = 0; renderAudio({ resume: true }); }, RERENDER_MS);
    setSongStatus('Mix alterado…');
    updateTransportUI();
  }

  // ---- chords ---------------------------------------------------------------------------------------
  function buildChords() {
    el.chordGrid.textContent = '';
    const song = S.song;
    const rows = song.sections.map((s, si) => {
      const li = h('li', 'chord-row');
      li.style.setProperty('--c', sectionColor(s));
      const head = h('div', 'chord-row-head');
      const title = h('span', 'chord-row-title');
      title.appendChild(h('span', 'dot'));
      title.appendChild(document.createTextNode(sectionLabel(s)));
      head.appendChild(title);
      let timeTxt = fmtTime(tickToSec(s.startTick));
      if (s.tonic != null && s.mode && (s.tonic !== song.tonic || s.mode !== song.mode)) timeTxt += ' · ' + keyNameOf(s.tonic, s.mode);
      head.appendChild(h('span', 'chord-row-time', timeTxt));
      const chips = h('div', 'chord-chips');
      li.appendChild(head);
      li.appendChild(chips);
      el.chordGrid.appendChild(li);
      return { li, chips, s, si };
    });
    S.idx.chords.forEach((c) => {
      const b = h('button', 'cchip');
      b.type = 'button';
      b.appendChild(h('b', null, prettyNote(c.symbol)));
      const sm = h('small', null, prettyRoman(c.roman));
      if (c.count > 1) { const x = h('i', null, ' ×' + c.count); sm.appendChild(x); }
      b.appendChild(sm);
      const st = tickToSec(c.start);
      b.title = prettyNote(c.symbol) + ' · ' + prettyRoman(c.roman) + (FUNC_LABELS[c.func] ? ' · ' + FUNC_LABELS[c.func] : '') + ' · ' + fmtTime(st);
      b.setAttribute('aria-label', 'Acorde ' + prettyNote(c.symbol) + ', ' + prettyRoman(c.roman) + ', em ' + fmtTime(st));
      b.addEventListener('click', () => seek(st + 0.0005));
      rows[c.si].chips.appendChild(b);
      c.el = b;
    });
    S.chordRows = rows;
  }

  function paintChord(ci) {
    const idx = S.idx;
    const c = idx && idx.chords[ci];
    if (!c) {
      el.chordSymbol.textContent = '—';
      el.chordRoman.textContent = '';
      el.chordFunc.hidden = true;
      el.chordSec.textContent = S.song ? (S.playing ? '' : 'Toque para acompanhar os acordes') : '';
      el.chordNext.textContent = '';
      return;
    }
    el.chordSymbol.textContent = prettyNote(c.symbol);
    el.chordRoman.textContent = prettyRoman(c.roman);
    const fl = FUNC_LABELS[c.func];
    el.chordFunc.hidden = !fl;
    el.chordFunc.textContent = fl || '';
    const s = S.song.sections[c.si];
    let secTxt = s ? sectionLabel(s) : '';
    if (s && s.tonic != null && s.mode) secTxt += ' · ' + keyNameOf(s.tonic, s.mode);
    el.chordSec.textContent = secTxt;
    const next = idx.chords[ci + 1];
    el.chordNext.textContent = '';
    if (next) {
      el.chordNext.appendChild(document.createTextNode('Próximo: '));
      el.chordNext.appendChild(h('b', null, prettyNote(next.symbol)));
      el.chordNext.appendChild(document.createTextNode(' · ' + prettyRoman(next.roman)));
    }
    if (S.playing && S.tab === 'chords') el.chordLive.textContent = prettyNote(c.symbol);
  }

  function updateCurrent(pos) {
    if (!S.song || !S.idx) return;
    const tick = secToTick(pos);
    const secs = S.song.sections;
    let si = lastStartAtOrBefore(secs, tick, 'startTick');
    if (si >= 0 && tick >= secs[si].startTick + secs[si].lengthTicks) si = -1;
    let ci = lastStartAtOrBefore(S.idx.chords, tick, 'start');
    if (ci >= 0 && tick >= S.idx.chords[ci].end) ci = -1;
    if (si !== S.curSec) {
      const prev = S.secEls[S.curSec];
      if (prev) { prev.el.classList.remove('is-current'); prev.el.removeAttribute('aria-current'); }
      const prow = S.chordRows && S.chordRows[S.curSec];
      if (prow) prow.li.classList.remove('is-current');
      S.curSec = si;
      const cur = S.secEls[si];
      if (cur) { cur.el.classList.add('is-current'); cur.el.setAttribute('aria-current', 'true'); }
      const row = S.chordRows && S.chordRows[si];
      if (row) row.li.classList.add('is-current');
    }
    if (ci !== S.curChord) {
      const prev = S.idx.chords[S.curChord];
      if (prev && prev.el) prev.el.classList.remove('is-current');
      S.curChord = ci;
      const cur = S.idx.chords[ci];
      if (cur && cur.el) cur.el.classList.add('is-current');
      paintChord(ci);
      // ws-info: "Refrão 2 · F♯m"
      el.wsInfo.textContent = '';
      if (si >= 0) {
        const d = h('span', 'dot');
        d.style.setProperty('--c', sectionColor(secs[si]));
        el.wsInfo.appendChild(d);
        el.wsInfo.appendChild(h('b', null, sectionLabel(secs[si])));
        if (cur) el.wsInfo.appendChild(document.createTextNode(' · ' + prettyNote(cur.symbol) + ' (' + prettyRoman(cur.roman) + ')'));
      }
    }
  }

  // =====================================================================================================
  // Audio: context, buffers
  // =====================================================================================================
  function ensureContext() {
    if (!S.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) {
        toast('Seu navegador não toca Web Audio — mas você ainda pode baixar o WAV.', { kind: 'error' });
        return null;
      }
      try { S.ctx = new AC({ latencyHint: 'playback' }); } catch (e) {
        try { S.ctx = new AC(); } catch (e2) { console.error('[Compositor HD] AudioContext', e2); return null; }
      }
      S.master = S.ctx.createGain();
      S.master.gain.value = masterGain();
      S.master.connect(S.ctx.destination);
      // iOS unlock: start a 1-sample silent buffer inside the user gesture.
      try {
        const b = S.ctx.createBuffer(1, 1, 22050);
        const src = S.ctx.createBufferSource();
        src.buffer = b;
        src.connect(S.ctx.destination);
        src.start(0);
      } catch (e) { /* ignore */ }
    }
    if (S.ctx.state === 'suspended' || S.ctx.state === 'interrupted') {
      const pr = S.ctx.resume();
      if (pr && pr.catch) pr.catch(() => {});
    }
    if (!S.buffer && S.rawResult) {
      const r = S.rawResult;
      const buf = S.ctx.createBuffer(2, r.length, r.sampleRate);
      copyInto(buf, r.left, r.right);
      S.buffer = buf;
      S.rawResult = null;
    }
    return S.ctx;
  }

  function createAudioBuffer(ch, len, sr) {
    if (S.ctx) { try { return S.ctx.createBuffer(ch, len, sr); } catch (e) { /* fall through */ } }
    if (typeof window.AudioBuffer === 'function') {
      try { return new window.AudioBuffer({ numberOfChannels: ch, length: len, sampleRate: sr }); } catch (e) { /* fall through */ }
    }
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (OAC) { try { return new OAC(ch, 1, sr).createBuffer(ch, len, sr); } catch (e) { /* fall through */ } }
    return null;
  }

  function copyInto(buf, left, right) {
    if (buf.copyToChannel) { buf.copyToChannel(left, 0); buf.copyToChannel(right, 1); }
    else { buf.getChannelData(0).set(left); buf.getChannelData(1).set(right); }
  }

  function masterGain() { return S.volMuted ? 0 : S.volume * S.volume; }

  function outLatency() {
    const c = S.ctx;
    if (!c) return 0;
    const l = (c.outputLatency || 0) + (c.baseLatency || 0);
    return l > 0 && l < 0.5 ? l : 0;
  }

  /** Loop region in samples of the AudioBuffer (+ seam length T), or null. */
  function loopInfo() {
    const buf = S.buffer, info = S.info, song = S.song;
    if (!buf || !info || !song) return null;
    const sr = buf.sampleRate, len = buf.length;
    let ls = info.loopStartSample, le = info.loopEndSample;
    if (!(Number.isFinite(ls) && Number.isFinite(le) && le > ls)) {
      if (song.loop) { ls = tickToSample(song.loop.startTick, sr); le = tickToSample(song.loop.endTick, sr); }
      else { ls = 0; le = tickToSample(song.totalTicks, sr); }
    }
    ls = clamp(Math.round(ls), 0, len);
    le = clamp(Math.round(le), 0, len);
    if (le - ls < 0.25 * sr) return null;
    let T = 0;
    const seam = info.loopSeam;
    if (seam && seam.left && seam.right && (seam.startSample == null || seam.startSample === ls)) T = Math.min(seam.left.length, seam.right.length, le - ls);
    return { ls, le, sr, len, T, real: !!song.loop };
  }

  function loopRegionSec() {
    const li = loopInfo();
    if (li) return { ls: li.ls / li.sr, le: li.le / li.sr, real: li.real };
    if (!S.song) return null;
    if (S.song.loop) return { ls: tickToSec(S.song.loop.startTick), le: tickToSec(S.song.loop.endTick), real: true };
    return null;
  }

  /** Small buffer original[ls..ls+T] + loopSeam: what the first T samples after each wrap must sound like. */
  function seamBuffer(li) {
    if (!li.T) return null;
    if (S.seamBuf && S.seamFor === S.buffer) return S.seamBuf;
    const b = createAudioBuffer(2, li.T, li.sr);
    if (!b) return null;
    const seam = S.info.loopSeam;
    for (let c = 0; c < 2; c++) {
      const out = b.getChannelData(c), src = S.buffer.getChannelData(c), d = c ? seam.right : seam.left;
      for (let k = 0; k < li.T; k++) {
        const v = src[li.ls + k] + d[k];
        out[k] = v > 1 ? 1 : v < -1 ? -1 : v;
      }
    }
    S.seamBuf = b;
    S.seamFor = S.buffer;
    return b;
  }

  // =====================================================================================================
  // Playback sessions: scheduled sources with exact song-position anchors
  //   seg = { src, t0, t1 (context time), p0 (song seconds at t0), kind: head|seam|body|loop|tail, wrapped }
  // =====================================================================================================
  function newSession(when, fadeIn) {
    const g = S.ctx.createGain();
    g.connect(S.master);
    if (fadeIn) { g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(1, when + XFADE); }
    return { gain: g, segs: [], timer: 0, loop: null, nextWrap: Infinity, buf: S.buffer, seam: null };
  }

  function addSeg(sess, buffer, when, offset, dur, p0, kind, wrapped, last) {
    const src = S.ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(sess.gain);
    src.start(when, Math.max(0, offset), Math.max(0.001, dur));
    const seg = { src, t0: when, t1: when + dur, p0, kind, wrapped: !!wrapped };
    if (last) src.onended = () => { if (S.session === sess && sess.segs[sess.segs.length - 1] === seg) onNaturalEnd(); };
    sess.segs.push(seg);
    return seg;
  }

  function sessionSegAt(sess, T) {
    const segs = sess.segs;
    for (let i = segs.length - 1; i >= 0; i--) if (segs[i].t0 <= T) return segs[i];
    return segs[0] || null;
  }
  function sessionPosAt(sess, T) {
    const seg = sessionSegAt(sess, T);
    if (!seg) return S.offset;
    return seg.p0 + clamp(T - seg.t0, 0, seg.t1 - seg.t0);
  }
  function sessionWrappedAt(sess, T) { const seg = sessionSegAt(sess, T); return !!(seg && seg.wrapped); }

  /** Starts playback at song position pos (s). opts: { fade, wrapped (resume inside a wrapped pass) }. */
  function startAt(pos, opts) {
    opts = opts || {};
    const ctx = S.ctx, buf = S.buffer;
    if (!ctx || !buf) return;
    const sr = buf.sampleRate;
    const total = buf.length / sr;
    if (!(pos >= 0) || pos >= total - 0.02) pos = 0;
    const when = ctx.currentTime + 0.01;
    const sess = newSession(when, opts.fade);
    const li = S.loopOn ? loopInfo() : null;
    const posS = Math.round(pos * sr);
    if (li && posS < li.le - 64) {
      sess.loop = li;
      sess.seam = seamBuffer(li);
      if (!sess.seam) li.T = 0;
      let t = when;
      if (opts.wrapped && li.T && posS >= li.ls && posS < li.ls + li.T) {
        const off = posS - li.ls;
        addSeg(sess, sess.seam, t, off / sr, (li.T - off) / sr, posS / sr, 'seam', true);
        t += (li.T - off) / sr;
        addSeg(sess, buf, t, (li.ls + li.T) / sr, (li.le - li.ls - li.T) / sr, (li.ls + li.T) / sr, 'body', true);
        t += (li.le - li.ls - li.T) / sr;
      } else {
        addSeg(sess, buf, t, posS / sr, (li.le - posS) / sr, posS / sr, 'head', !!opts.wrapped && posS >= li.ls);
        t += (li.le - posS) / sr;
      }
      sess.nextWrap = t;
      pump(sess);
      sess.timer = setInterval(() => pump(sess), PUMP_MS);
    } else {
      addSeg(sess, buf, when, posS / sr, (buf.length - posS) / sr, posS / sr, 'tail', false, true);
    }
    S.session = sess;
    S.playing = true;
  }

  function scheduleWrap(sess, t) {
    const li = sess.loop, sr = li.sr;
    if (li.T) {
      addSeg(sess, sess.seam, t, 0, li.T / sr, li.ls / sr, 'seam', true);
      addSeg(sess, sess.buf, t + li.T / sr, (li.ls + li.T) / sr, (li.le - li.ls - li.T) / sr, (li.ls + li.T) / sr, 'body', true);
    } else {
      addSeg(sess, sess.buf, t, li.ls / sr, (li.le - li.ls) / sr, li.ls / sr, 'loop', true);
    }
    sess.nextWrap = t + (li.le - li.ls) / sr;
  }

  function pump(sess) {
    if (S.session !== sess || !sess.loop || !S.ctx) return;
    const now = S.ctx.currentTime;
    let guard = 0;
    while (sess.nextWrap - now < LOOKAHEAD && guard++ < 8) scheduleWrap(sess, sess.nextWrap);
    while (sess.segs.length > 3 && sess.segs[0].t1 < now - 1) {
      const s = sess.segs.shift();
      try { s.src.disconnect(); } catch (e) { /* already gone */ }
    }
  }

  function stopSession(sess, fade) {
    if (!sess || !S.ctx) return;
    clearInterval(sess.timer);
    sess.timer = 0;
    sess.loop = null;
    const now = S.ctx.currentTime;
    const g = sess.gain;
    const stopAt = fade ? now + XFADE + 0.01 : now;
    try {
      if (fade) {
        g.gain.cancelScheduledValues(now);
        g.gain.setValueAtTime(g.gain.value, now);
        g.gain.linearRampToValueAtTime(0, now + XFADE);
      }
    } catch (e) { /* ignore */ }
    sess.segs.forEach((s) => {
      s.src.onended = null;
      try { s.src.stop(Math.max(stopAt, s.t0)); } catch (e) { /* already stopped */ }
    });
    setTimeout(() => { try { g.disconnect(); } catch (e) { /* gone */ } }, fade ? 400 : 50);
    if (S.session === sess) S.session = null;
  }

  /** Loop toggled while playing: reschedule without interrupting the audio when possible. */
  function relinkLoop() {
    const sess = S.session;
    if (!sess || !S.ctx) return;
    const now = S.ctx.currentTime + 0.005;
    const sr = sess.buf.sampleRate;
    if (!S.loopOn && sess.loop) {
      // cancel the wraps that have not started; continue with the rest of the song after loop end
      const li = sess.loop;
      clearInterval(sess.timer);
      sess.timer = 0;
      sess.loop = null;
      const cut = sess.segs.findIndex((s) => (s.kind === 'seam' || s.kind === 'loop') && s.t0 > now);
      if (cut >= 0) {
        sess.segs.slice(cut).forEach((s) => { s.src.onended = null; try { s.src.stop(); } catch (e) { /* ignore */ } });
        sess.segs.length = cut;
      }
      const last = sess.segs[sess.segs.length - 1];
      if (last && Math.abs((last.p0 + (last.t1 - last.t0)) * sr - li.le) < 2) {
        addSeg(sess, sess.buf, last.t1, li.le / sr, (sess.buf.length - li.le) / sr, li.le / sr, 'tail', false, true);
      }
    } else if (S.loopOn && !sess.loop) {
      const li = loopInfo();
      if (!li || sess.buf !== S.buffer) return;
      const le = li.le / sr;
      // a pending tail that starts exactly at loop end: drop it and wrap there instead
      const ti = sess.segs.findIndex((s) => s.kind === 'tail' && s.t0 > now && Math.abs(s.p0 - le) * sr < 2);
      let tLe = null;
      if (ti >= 0) {
        tLe = sess.segs[ti].t0;
        sess.segs.slice(ti).forEach((s) => { s.src.onended = null; try { s.src.stop(); } catch (e) { /* ignore */ } });
        sess.segs.length = ti;
      } else {
        const seg = sessionSegAt(sess, now);
        if (!seg) return;
        const posNow = sessionPosAt(sess, now);
        if (posNow >= le - 0.05 || seg.p0 > le) return; // already past the loop: it applies next time
        tLe = seg.t0 + (le - seg.p0);
        if (tLe > seg.t1 + 1e-6) return;
        seg.src.onended = null;
        try { seg.src.stop(tLe); } catch (e) { return; }
        seg.t1 = tLe;
      }
      sess.loop = li;
      sess.seam = seamBuffer(li);
      if (!sess.seam) li.T = 0;
      sess.nextWrap = tLe;
      pump(sess);
      sess.timer = setInterval(() => pump(sess), PUMP_MS);
    }
  }

  // =====================================================================================================
  // Transport
  // =====================================================================================================
  function currentPos() {
    if (!S.playing || !S.session || !S.ctx) return S.offset;
    return clamp(sessionPosAt(S.session, S.ctx.currentTime - outLatency()), 0, totalSec());
  }

  function play() {
    if (!S.song || !S.mods.audio) return;
    const ctx = ensureContext();
    if (!ctx) return;
    if (!S.buffer) {
      S.autoPlay = true;
      setSongStatus('Começa assim que a síntese terminar…');
      updateTransportUI();
      return;
    }
    if (S.playing) return;
    let pos = S.offset;
    if (pos >= totalSec() - 0.05) { pos = 0; S.offsetWrapped = false; }
    startAt(pos, { fade: pos > 0, wrapped: S.offsetWrapped });
    setSongStatus('');
    updateTransportUI();
    requestDraw();
  }

  function pause() {
    if (!S.playing) return;
    const T = S.ctx.currentTime - outLatency();
    S.offset = currentPos();
    S.offsetWrapped = S.session ? sessionWrappedAt(S.session, T) : false;
    stopSession(S.session, true);
    S.playing = false;
    updateTransportUI();
    requestDraw();
  }

  function stopPlayback(silent) {
    if (S.session) stopSession(S.session, true);
    S.playing = false;
    S.offset = 0;
    S.offsetWrapped = false;
    if (!silent) S.autoPlay = false;
    updateTransportUI();
    requestDraw();
  }

  function togglePlay() {
    if (S.playing) pause();
    else if (S.autoPlay && !S.buffer) { S.autoPlay = false; setSongStatus(''); updateTransportUI(); }
    else play();
  }

  function onNaturalEnd() {
    S.session = null;
    S.playing = false;
    S.offset = 0;
    S.offsetWrapped = false;
    updateTransportUI();
    requestDraw();
  }

  function seek(pos) {
    if (!S.song) return;
    pos = clamp(pos, 0, Math.max(0, totalSec() - 0.05));
    if (S.playing && S.ctx && S.buffer) {
      stopSession(S.session, true);
      startAt(pos, { fade: true });
    } else {
      S.offset = pos;
      S.offsetWrapped = false;
    }
    requestDraw();
  }

  function setLoop(on) {
    S.loopOn = !!on;
    prefSet('loop', S.loopOn ? '1' : '0');
    el.loop.setAttribute('aria-pressed', S.loopOn ? 'true' : 'false');
    el.loop.setAttribute('aria-label', 'Loop ' + (S.loopOn ? 'ligado' : 'desligado') + ' (L)');
    if (S.playing) relinkLoop();
    S.waveImg = null;
    layoutArrangement();
    requestDraw();
  }

  function setVolume(v) {
    S.volume = clamp(v, 0, 1);
    S.volMuted = false;
    prefSet('volume', S.volume.toFixed(2));
    applyMasterGain();
  }
  function applyMasterGain() {
    if (S.master && S.ctx) S.master.gain.setTargetAtTime(masterGain(), S.ctx.currentTime, 0.015);
    el.volIcon.setAttribute('href', S.volMuted || S.volume === 0 ? '#i-volume-x' : '#i-volume');
    el.volBtn.setAttribute('aria-label', S.volMuted ? 'Ativar som' : 'Silenciar');
    setFill(el.volume);
  }

  function updateTransportUI() {
    const hasSong = !!S.song;
    const canPlay = hasSong && S.mods.audio && S.state !== 'composing';
    el.play.disabled = !canPlay;
    el.stop.disabled = !canPlay;
    el.play.dataset.playing = S.playing ? 'true' : 'false';
    el.play.dataset.wait = S.autoPlay && !S.buffer && hasSong ? 'true' : 'false';
    el.play.setAttribute('aria-label', (S.playing ? 'Pausar' : 'Tocar') + ' (Espaço)');
    el.play.title = (S.playing ? 'Pausar' : 'Tocar') + ' (Espaço)';
    el.wave.classList.toggle('is-pending', hasSong && S.mods.audio && !S.buffer && !S.rawResult);
    if (!S.buffer && S.state === 'composing') el.waveStatusText.textContent = 'Compondo…';
    const busy = !!S.renderToken || !!S.rerenderTimer;
    const exp = (k, on, why) => {
      const b = el.exportMenu.querySelector('[data-export="' + k + '"]');
      if (!b) return;
      b.disabled = !on;
      b.title = on ? '' : why;
    };
    const hasAudio = !!(S.buffer || S.rawResult);
    exp('wav', hasAudio && !busy && S.mods.export, !S.mods.export ? 'Exportação indisponível' : 'Aguarde a síntese terminar');
    exp('midi', hasSong && !!MIDI, 'Componha uma música primeiro');
    exp('json', hasSong, 'Componha uma música primeiro');
    const stemsOk = hasSong && S.mods.audio && S.mods.export && Export && typeof Export.renderStems === 'function' && !!S.info;
    exp('stems', stemsOk && !S.stemsJob, 'Aguarde a síntese terminar');
    exp('stems-grouped', stemsOk && !S.stemsJob, 'Aguarde a síntese terminar');
    exp('link', !!S.params && !!Share, 'Componha uma música primeiro');
    el.exportBtn.disabled = !hasSong;
    el.shareBtn.disabled = !S.params || !Share;
    el.generate.disabled = !S.mods.compose;
    el.dice.disabled = !S.mods.compose;
    el.wave.setAttribute('aria-valuemax', String(Math.floor(totalSec())));
  }

  // =====================================================================================================
  // Waveform (peaks once per render; static images per size/theme; per-frame composite)
  // =====================================================================================================
  function computePeaks(buf) {
    return peaksFromArrays(buf.getChannelData(0), buf.numberOfChannels > 1 ? buf.getChannelData(1) : buf.getChannelData(0));
  }
  function peaksFromArrays(L, R) {
    if (!L || !R) return null;
    const len = L.length, N = Math.min(PEAK_BUCKETS, len);
    const mins = new Float32Array(N), maxs = new Float32Array(N);
    let gmax = 0;
    for (let i = 0; i < N; i++) {
      const a = Math.floor(i * len / N), b = Math.floor((i + 1) * len / N);
      let lo = 0, hi = 0;
      for (let k = a; k < b; k++) {
        const l = L[k], r = R[k];
        if (l > hi) hi = l;
        if (r > hi) hi = r;
        if (l < lo) lo = l;
        if (r < lo) lo = r;
      }
      mins[i] = lo;
      maxs[i] = hi;
      if (hi > gmax) gmax = hi;
      if (-lo > gmax) gmax = -lo;
    }
    return { mins, maxs, max: gmax || 1, len };
  }

  function buildWaveImages(W, H, dpr) {
    const C = colors();
    const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
    const base = mk(), played = mk();
    const gb = base.getContext('2d'), gp = played.getContext('2d');
    const tot = totalSec() || 1;
    const stripH = Math.round(3 * dpr);
    const top = stripH + Math.round(4 * dpr);
    const mid = top + (H - top) / 2;
    const amp = (H - top) / 2 - dpr;
    // loop region
    const lr = loopRegionSec();
    if (lr && S.loopOn) {
      gb.fillStyle = C.accent;
      gb.globalAlpha = 0.1;
      gb.fillRect(lr.ls / tot * W, top - dpr * 2, (lr.le - lr.ls) / tot * W, H - top + dpr * 2);
      gb.globalAlpha = 1;
    }
    // section strip
    if (S.song) {
      S.song.sections.forEach((s) => {
        const x0 = tickToSec(s.startTick) / tot * W, x1 = tickToSec(s.startTick + s.lengthTicks) / tot * W;
        gb.fillStyle = sectionColor(s);
        gb.fillRect(x0 + (s.startTick > 0 ? dpr : 0), 0, Math.max(dpr, x1 - x0 - (s.startTick > 0 ? dpr : 0)), stripH);
      });
    }
    // bars
    const P = S.peaks;
    const barW = Math.max(1, Math.round(2 * dpr)), gap = Math.max(1, Math.round(1 * dpr));
    const n = Math.max(1, Math.floor((W + gap) / (barW + gap)));
    gb.fillStyle = C.waveIdle;
    gp.fillStyle = C.accent;
    for (let j = 0; j < n; j++) {
      let hi = 0, lo = 0;
      if (P) {
        const a = Math.floor(j * P.maxs.length / n), b = Math.max(a + 1, Math.floor((j + 1) * P.maxs.length / n));
        for (let k = a; k < b && k < P.maxs.length; k++) { if (P.maxs[k] > hi) hi = P.maxs[k]; if (P.mins[k] < lo) lo = P.mins[k]; }
        hi /= P.max; lo /= P.max;
      }
      let y0 = mid - hi * amp, y1 = mid - lo * amp;
      if (y1 - y0 < 2 * dpr) { y0 = mid - dpr; y1 = mid + dpr; }
      const x = j * (barW + gap);
      gb.fillRect(x, y0, barW, y1 - y0);
      gp.fillRect(x, y0, barW, y1 - y0);
    }
    return { base, played, W, H, dpr };
  }

  function drawWave(pos) {
    const cv = el.waveCanvas;
    const w = Math.max(1, Math.floor(el.wave.clientWidth)), hh = Math.max(1, Math.floor(el.wave.clientHeight));
    const dpr = window.devicePixelRatio || 1;
    const W = Math.round(w * dpr), H = Math.round(hh * dpr);
    if (cv.width !== W) cv.width = W;
    if (cv.height !== H) cv.height = H;
    const g = cv.getContext('2d');
    g.clearRect(0, 0, W, H);
    if (!S.song || !S.peaks) return;
    if (!S.waveImg || S.waveImg.W !== W || S.waveImg.H !== H) S.waveImg = buildWaveImages(W, H, dpr);
    const img = S.waveImg;
    g.drawImage(img.base, 0, 0);
    const x = clamp(pos / (totalSec() || 1), 0, 1) * W;
    if (x > 0) g.drawImage(img.played, 0, 0, Math.ceil(x), H, 0, 0, Math.ceil(x), H);
    const C = colors();
    g.fillStyle = C.text;
    g.fillRect(Math.round(x - dpr), Math.round(6 * dpr), Math.max(1, Math.round(2 * dpr)), H - Math.round(6 * dpr));
  }

  function updateTimeUI(pos) {
    const t = fmtTime(pos), tot = fmtTime(totalSec());
    if (el.tCur.textContent !== t) el.tCur.textContent = t;
    if (el.tTot.textContent !== tot) el.tTot.textContent = tot;
    const now = String(Math.floor(pos));
    if (el.wave.getAttribute('aria-valuenow') !== now) {
      el.wave.setAttribute('aria-valuenow', now);
      el.wave.setAttribute('aria-valuetext', t + ' de ' + tot);
    }
  }

  // =====================================================================================================
  // Frame loop
  // =====================================================================================================
  function requestDraw() {
    if (!S.raf) S.raf = requestAnimationFrame(frame);
  }

  function frame(now) {
    S.raf = 0;
    const dt = S.lastFrame ? Math.min(0.1, (now - S.lastFrame) / 1000) : 0.016;
    S.lastFrame = now;
    const pos = S.dragging ? S.dragPos : currentPos();
    updateTimeUI(pos);
    drawWave(pos);
    updateArrCursor(pos);
    updateCurrent(pos);
    const metersActive = updateMeters(pos, dt);
    if (S.playing || S.dragging || metersActive) S.raf = requestAnimationFrame(frame);
  }

  function updateMeters(pos, dt) {
    let active = false;
    const meters = S.info && S.info.meters;
    if (!S.strips.length || S.tab !== 'mix') return false;
    const sr = S.info ? S.info.sampleRate : 44100;
    S.strips.forEach((e) => {
      let target = 0;
      const m = meters && meters.tracks && meters.tracks[e.tr.id];
      if (S.playing && m) {
        const i = Math.floor(pos * sr / (meters.hop || 1024));
        target = i >= 0 && i < m.length ? m[i] / 255 : 0;
      }
      const prev = S.meterLv[e.tr.id] || 0;
      const lv = target > prev ? target : Math.max(target, prev - dt * 1.6);
      S.meterLv[e.tr.id] = lv;
      if (lv > 0.002) active = true;
      e.mf.style.setProperty('--lvl', lv.toFixed(3));
    });
    return active;
  }

  // =====================================================================================================
  // Export
  // =====================================================================================================
  function download(data, mime, filename) {
    const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  function baseName() {
    return slug(S.song.title) + '_' + slug(S.song.seed || (S.params && S.params.seed) || 'semente');
  }

  function mixSuffix() {
    const ids = S.song.tracks.map((t) => t.id);
    const solos = ids.filter((id) => S.solo[id]);
    const mutes = ids.filter((id) => S.effMutes[id]);
    if (solos.length) return '_solo-' + solos.map(slug).join('-');
    if (mutes.length) return '_sem-' + mutes.map(slug).join('-');
    return '';
  }

  function exportWAV() {
    if (!S.song || !S.mods.export) return;
    if (!S.buffer && S.rawResult) ensureContext();
    const buf = S.buffer;
    if (!buf) return;
    try {
      const res = Object.assign({}, S.info, {
        sampleRate: buf.sampleRate, length: buf.length, durationSec: buf.length / buf.sampleRate,
        left: buf.getChannelData(0), right: buf.getChannelData(1),
      });
      download(Export.toWAV(res), 'audio/wav', baseName() + mixSuffix() + '.wav');
      toast(Object.keys(S.effMutes).length ? 'WAV baixado (sem as faixas silenciadas)' : 'WAV baixado');
    } catch (e) {
      console.error('[Compositor HD] WAV', e);
      toast('Não foi possível gerar o WAV.', { kind: 'error' });
    }
  }

  function exportMIDI() {
    if (!S.song || !MIDI) return;
    try {
      download(MIDI.fromSong(S.song), 'audio/midi', baseName() + '.mid');
      toast('MIDI baixado: uma faixa por instrumento, bateria no canal 10');
    } catch (e) {
      console.error('[Compositor HD] MIDI', e);
      toast('Não foi possível gerar o MIDI.', { kind: 'error' });
    }
  }

  function exportJSON() {
    if (!S.song) return;
    try {
      download(JSON.stringify(S.song, null, 2), 'application/json', baseName() + '.json');
      toast('Partitura (JSON) baixada');
    } catch (e) {
      console.error('[Compositor HD] JSON', e);
      toast('Não foi possível gerar o JSON.', { kind: 'error' });
    }
  }

  async function exportStems(grouped) {
    if (!S.song || !S.info || !Export || typeof Export.renderStems !== 'function') return;
    if (S.stemsJob) { toast('Os stems já estão sendo exportados…'); return; }
    const song = S.song;
    const token = { cancelled: false };
    S.stemsJob = token;
    updateTransportUI();
    const label = grouped ? 'Stems agrupados' : 'Stems por faixa';
    const t = toast(label + '… 0 %', { persistent: true, progress: 0, action: { label: 'Cancelar', fn: () => { token.cancelled = true; } } });
    const mix = mixState();
    try {
      const res = await Export.renderStems(song, {
        grouped: !!grouped, mutes: mix.mutes, trackOverrides: mix.trackOverrides,
        makeupDb: Number(S.info.makeupDb) || 0, instruments: Instruments, cancel: token,
        onProgress: (f) => t.update(label + '… ' + fmtPct(f), f),
      });
      if (token.cancelled) throw new Error('cancelled');
      if (!res || !res.zip) throw new Error('renderStems sem zip');
      download(res.zip, 'application/zip', slug(song.title) + '_' + slug(song.seed) + (grouped ? '_stems-agrupados' : '_stems') + '.zip');
      const n = Array.isArray(res.files) ? res.files.filter((f) => /\.wav$/i.test(f.name || '')).length : 0;
      t.update(label + ' baixados' + (n ? ' (' + n + ' arquivos)' : ''), 1);
      t.close(3000);
    } catch (e) {
      if (token.cancelled || (e && e.message === 'cancelled')) { t.update('Exportação de stems cancelada'); t.close(2500); }
      else {
        console.error('[Compositor HD] stems', e);
        t.close(0);
        toast('Não foi possível exportar os stems.', { kind: 'error' });
      }
    } finally {
      S.stemsJob = null;
      updateTransportUI();
    }
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext !== false) { await navigator.clipboard.writeText(text); return true; }
    } catch (e) { /* fall back */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '0';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }

  async function copyLink() {
    if (!S.params || !Share) return;
    writeHash(S.params);
    const url = location.href.split('#')[0] + Share.toHash(S.params);
    const ok = await copyText(url);
    toast(ok ? 'Link copiado' : 'Não deu para copiar: o link está na barra de endereços');
  }

  // ---- export menu ------------------------------------------------------------------------------------
  function menuItems() { return Array.from(el.exportMenu.querySelectorAll('[role="menuitem"]')); }
  function openMenu(focusFirst) {
    if (el.exportBtn.disabled) return;
    updateTransportUI();
    el.exportMenu.hidden = false;
    el.exportBtn.setAttribute('aria-expanded', 'true');
    if (focusFirst) { const f = menuItems().find((b) => !b.disabled); if (f) f.focus(); }
  }
  function closeMenu(refocus) {
    if (el.exportMenu.hidden) return;
    el.exportMenu.hidden = true;
    el.exportBtn.setAttribute('aria-expanded', 'false');
    if (refocus) el.exportBtn.focus();
  }
  function runExport(kind) {
    closeMenu(false);
    if (kind === 'wav') exportWAV();
    else if (kind === 'midi') exportMIDI();
    else if (kind === 'json') exportJSON();
    else if (kind === 'stems') exportStems(false);
    else if (kind === 'stems-grouped') exportStems(true);
    else if (kind === 'link') copyLink();
  }

  // ---- tabs ---------------------------------------------------------------------------------------------
  function selectTab(name, focus) {
    if (!el.views[name]) name = 'arr';
    S.tab = name;
    prefSet('tab', name);
    el.tabs.forEach((t) => {
      const on = t.getAttribute('aria-controls') === 'view-' + name;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    Object.keys(el.views).forEach((k) => { el.views[k].hidden = k !== name; });
    if (name === 'arr') { layoutArrangement(); drawLanes(); }
    S.strips.forEach((e) => { e.faderCtl.render(); e.panCtl.render(); });
    if (name === 'chords') paintChord(S.curChord);
    requestDraw();
  }

  // ---- help dialog --------------------------------------------------------------------------------------
  function openHelp() {
    closeMenu(false);
    if (el.help.open) return;
    if (typeof el.help.showModal === 'function') el.help.showModal();
    else el.help.setAttribute('open', '');
  }
  function closeHelp() {
    if (typeof el.help.close === 'function') el.help.close();
    else el.help.removeAttribute('open');
  }

  // =====================================================================================================
  // Events
  // =====================================================================================================
  function waveTime(e) {
    const r = el.wave.getBoundingClientRect();
    return clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1) * totalSec();
  }

  function bindEvents() {
    el.form.addEventListener('submit', (e) => { e.preventDefault(); generate({ user: true }); });
    el.dice.addEventListener('click', newSeedAndGenerate);
    el.seed.addEventListener('input', controlsChanged);
    el.tonic.addEventListener('change', controlsChanged);
    el.mode.addEventListener('change', controlsChanged);
    el.cx.addEventListener('input', controlsChanged);
    el.energy.addEventListener('input', () => { el.energyAuto.setAttribute('aria-pressed', 'false'); controlsChanged(); });
    el.bpm.addEventListener('input', () => { el.bpmAuto.setAttribute('aria-pressed', 'false'); controlsChanged(); });
    el.energyAuto.addEventListener('click', () => {
      el.energyAuto.setAttribute('aria-pressed', el.energyAuto.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
      controlsChanged();
    });
    el.bpmAuto.addEventListener('click', () => {
      el.bpmAuto.setAttribute('aria-pressed', el.bpmAuto.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
      controlsChanged();
    });
    el.advanced.addEventListener('toggle', () => prefSet('advOpen', el.advanced.open ? '1' : '0'));
    el.createToggle.addEventListener('click', () => {
      const open = el.createToggle.getAttribute('aria-expanded') !== 'true';
      el.createToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      el.create.classList.toggle('is-collapsed', !open);
      prefSet('createOpen', open ? '1' : '0');
    });

    el.themeBtn.addEventListener('click', cycleTheme);
    el.helpBtn.addEventListener('click', openHelp);
    el.helpClose.addEventListener('click', closeHelp);
    el.help.addEventListener('click', (e) => { if (e.target === el.help) closeHelp(); });
    el.bannerClose.addEventListener('click', () => hideBanner(false));

    el.shareBtn.addEventListener('click', copyLink);
    el.exportBtn.addEventListener('click', () => { if (el.exportMenu.hidden) openMenu(false); else closeMenu(false); });
    el.exportBtn.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); openMenu(true); }
    });
    el.exportMenu.addEventListener('click', (e) => {
      const b = e.target.closest('[role="menuitem"]');
      if (b && !b.disabled) runExport(b.dataset.export);
    });
    el.exportMenu.addEventListener('keydown', (e) => {
      const items = menuItems().filter((b) => !b.disabled);
      const i = items.indexOf(document.activeElement);
      let j = null;
      if (e.key === 'ArrowDown') j = (i + 1) % items.length;
      else if (e.key === 'ArrowUp') j = (i - 1 + items.length) % items.length;
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = items.length - 1;
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(true); return; }
      else if (e.key === 'Tab') { closeMenu(false); return; }
      if (j !== null && items.length) { e.preventDefault(); e.stopPropagation(); items[j].focus(); }
    });
    document.addEventListener('pointerdown', (e) => {
      if (!el.exportMenu.hidden && !e.target.closest('.menu-anchor')) closeMenu(false);
    });

    el.tabs.forEach((t, i) => {
      t.addEventListener('click', () => selectTab(t.getAttribute('aria-controls').replace('view-', '')));
      t.addEventListener('keydown', (e) => {
        let j = null;
        if (e.key === 'ArrowRight') j = (i + 1) % el.tabs.length;
        else if (e.key === 'ArrowLeft') j = (i - 1 + el.tabs.length) % el.tabs.length;
        else if (e.key === 'Home') j = 0;
        else if (e.key === 'End') j = el.tabs.length - 1;
        if (j === null) return;
        e.preventDefault();
        e.stopPropagation();
        selectTab(el.tabs[j].getAttribute('aria-controls').replace('view-', ''), true);
      });
    });

    el.play.addEventListener('click', togglePlay);
    el.stop.addEventListener('click', () => stopPlayback(false));
    el.loop.addEventListener('click', () => setLoop(!S.loopOn));
    el.volume.addEventListener('input', () => setVolume(Number(el.volume.value) / 100));
    el.volBtn.addEventListener('click', () => { S.volMuted = !S.volMuted; applyMasterGain(); });

    // waveform: click / drag = seek; arrows ±5 s
    el.wave.addEventListener('pointerdown', (e) => {
      if (!S.song || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.preventDefault();
      try { el.wave.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      S.dragging = true;
      S.dragPos = waveTime(e);
      el.wave.focus({ preventScroll: true });
      requestDraw();
    });
    el.wave.addEventListener('pointermove', (e) => { if (S.dragging) { S.dragPos = waveTime(e); requestDraw(); } });
    const endDrag = (e) => {
      if (!S.dragging) return;
      S.dragging = false;
      if (e.type !== 'pointercancel') S.dragPos = waveTime(e);
      seek(S.dragPos);
    };
    el.wave.addEventListener('pointerup', endDrag);
    el.wave.addEventListener('pointercancel', endDrag);
    el.wave.addEventListener('keydown', (e) => {
      if (!S.song) return;
      const p = currentPos();
      let n = null;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') n = p - 5;
      else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') n = p + 5;
      else if (e.key === 'PageDown') n = p - 15;
      else if (e.key === 'PageUp') n = p + 15;
      else if (e.key === 'Home') n = 0;
      else if (e.key === 'End') n = totalSec() - 1;
      if (n !== null) { e.preventDefault(); e.stopPropagation(); seek(n); }
    });

    // arrangement lanes: click = seek
    el.lanesWrap.addEventListener('click', (e) => {
      if (!S.song) return;
      const r = el.lanesWrap.getBoundingClientRect();
      const f = clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1);
      seek(tickToSec(f * S.song.totalTicks));
    });

    // Mouse clicks should not leave focus on buttons, so Space keeps meaning play/pause.
    document.addEventListener('click', (e) => {
      const b = e.target && e.target.closest ? e.target.closest('button') : null;
      if (b && e.detail > 0 && !b.closest('[role="radiogroup"]') && !b.closest('[role="menu"]') && b !== el.exportBtn) b.blur();
    });
    // The first gesture anywhere creates/unlocks the AudioContext (iOS), so an autoplay after rendering works.
    const unlock = () => { if (S.mods.audio && S.song) ensureContext(); };
    document.addEventListener('pointerdown', unlock, { capture: true, passive: true });
    document.addEventListener('keydown', unlock, { capture: true });

    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('hashchange', () => {
      if (!Share) return;
      const p = Share.fromHash(location.hash);
      if (!p || (S.params && Share.same(p, S.params))) return;
      if (!p.seed) p.seed = S.params ? S.params.seed : randomSeed();
      writeControls(p);
      generate({});
    });
    window.addEventListener('resize', scheduleLayout);
    window.addEventListener('scroll', queueFitPanel, { passive: true });
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(scheduleLayout);
      [el.lanesWrap, el.wave].forEach((n) => ro.observe(n));
    }
    const onScheme = () => { if (S.theme === 'auto') themeChanged(); };
    if (darkMQ.addEventListener) darkMQ.addEventListener('change', onScheme);
    else if (darkMQ.addListener) darkMQ.addListener(onScheme);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && S.ctx && S.playing && (S.ctx.state === 'suspended' || S.ctx.state === 'interrupted')) {
        const pr = S.ctx.resume();
        if (pr && pr.catch) pr.catch(() => {});
      }
    });
  }

  function isTypingTarget(t) {
    const tag = t.tagName;
    const type = (t.type || '').toLowerCase();
    return (tag === 'INPUT' && !['range', 'checkbox', 'radio', 'button', 'submit'].includes(type)) ||
      tag === 'TEXTAREA' || tag === 'SELECT' || !!t.isContentEditable;
  }

  function onKeyDown(e) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (el.help.open) return; // the dialog handles Esc / Tab itself
    const t = e.target || document.body;
    if (isTypingTarget(t)) return; // Enter in the seed field submits the form (= generate)
    const tag = t.tagName;
    const role = t.getAttribute ? t.getAttribute('role') || '' : '';
    const onControl = tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY';
    const ownsArrows = (tag === 'INPUT' && t.type === 'range') || role === 'slider' || role === 'radio' || role === 'tab' || role === 'menuitem';
    const key = e.key;
    if (key === 'Escape') {
      if (!el.exportMenu.hidden) { e.preventDefault(); closeMenu(true); }
      return;
    }
    if (key === ' ' || key === 'Spacebar') {
      if (onControl) return;
      e.preventDefault();
      togglePlay();
      return;
    }
    if (key === 'Enter') {
      if (onControl || tag === 'INPUT' || role === 'slider') return;
      e.preventDefault();
      generate({ user: true });
      return;
    }
    if ((key === 'ArrowLeft' || key === 'ArrowRight') && !ownsArrows) {
      if (!S.song) return;
      e.preventDefault();
      seek(currentPos() + (key === 'ArrowLeft' ? -5 : 5));
      return;
    }
    if (key === 'Home' && !ownsArrows) {
      if (!S.song) return;
      e.preventDefault();
      seek(0);
      return;
    }
    if (key === '?') { e.preventDefault(); openHelp(); return; }
    const dm = /^(Digit|Numpad)([1-9])$/.exec(e.code || '');
    if (dm && S.idx) {
      const tr = S.idx.tracks[parseInt(dm[2], 10) - 1];
      if (tr) {
        e.preventDefault();
        if (e.shiftKey) toggleSolo(tr.id); else toggleMute(tr.id);
        toast(e.shiftKey ? 'Solo ' + (S.solo[tr.id] ? 'ligado' : 'desligado') + ': ' + tr.name : (S.mute[tr.id] ? 'Mudo: ' : 'Som de volta: ') + tr.name, { duration: 1500 });
      }
      return;
    }
    const k = key.length === 1 ? key.toLowerCase() : '';
    if (k === 'l') { e.preventDefault(); setLoop(!S.loopOn); toast('Loop ' + (S.loopOn ? 'ligado' : 'desligado'), { duration: 1500 }); }
    else if (k === 'd') { e.preventDefault(); if (S.mods.compose) newSeedAndGenerate(); }
    else if (k === 's') { e.preventDefault(); stopPlayback(false); }
    else if (k === 'e') { e.preventDefault(); if (el.exportMenu.hidden) openMenu(true); else closeMenu(true); }
    else if (k === 't') { e.preventDefault(); cycleTheme(); }
  }

  // =====================================================================================================
  // Layout
  // =====================================================================================================
  let layoutPending = false;
  let lastLayoutSig = '';
  const desktopMQ = window.matchMedia ? window.matchMedia('(min-width: 1024px)') : { matches: true };

  /** Desktop: the sticky create panel fits between its current top and the player bar (keeps "Gerar" visible). */
  function fitPanel() {
    if (!desktopMQ.matches) { el.create.style.maxHeight = ''; return; }
    const top = Math.max(16, el.create.getBoundingClientRect().top);
    const playerH = document.getElementById('player').getBoundingClientRect().height || 72;
    el.create.style.maxHeight = Math.max(320, Math.floor(window.innerHeight - playerH - top - 16)) + 'px';
  }
  let panelQueued = false;
  function queueFitPanel() {
    if (panelQueued) return;
    panelQueued = true;
    requestAnimationFrame(() => { panelQueued = false; fitPanel(); });
  }
  function scheduleLayout() {
    if (layoutPending) return;
    layoutPending = true;
    requestAnimationFrame(() => {
      layoutPending = false;
      fitPanel();
      const sig = [el.lanesWrap.clientWidth, el.wave.clientWidth, el.wave.clientHeight, window.devicePixelRatio || 1, phoneMQ.matches].join(',');
      if (sig === lastLayoutSig) return;
      lastLayoutSig = sig;
      S.waveImg = null;
      layoutArrangement();
      drawLanes();
      S.strips.forEach((e) => { e.faderCtl.render(); e.panCtl.render(); });
      requestDraw();
    });
  }

  // =====================================================================================================
  // Init
  // =====================================================================================================
  function init() {
    applyTheme(S.theme, false);
    checkModules();
    el.volume.value = Math.round(S.volume * 100);
    applyMasterGain();
    el.loop.setAttribute('aria-pressed', S.loopOn ? 'true' : 'false');
    el.loop.setAttribute('aria-label', 'Loop ' + (S.loopOn ? 'ligado' : 'desligado') + ' (L)');
    if (prefGet('createOpen', '1') === '0') {
      el.create.classList.add('is-collapsed');
      el.createToggle.setAttribute('aria-expanded', 'false');
    }
    buildControls();
    bindEvents();
    selectTab(S.tab);
    const fromHash = Share ? Share.fromHash(location.hash) : null;
    const p = fromHash || normalizeParams({});
    if (!p.seed) p.seed = randomSeed();
    writeControls(p);
    if (prefGet('advOpen', '0') === '1') el.advanced.open = true;
    updateTransportUI();
    reportMissing();
    if (!S.mods.compose) {
      setState('missing');
      showSong(null);
      el.title.textContent = 'Compositor HD';
      el.pills.textContent = '';
      setSongStatus('');
      return;
    }
    generate({});
  }

  init();
})();
