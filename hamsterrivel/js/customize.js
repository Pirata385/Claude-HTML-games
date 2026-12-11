// Hamsterrível — player profile (nickname + look), settings and their persistence.
(function (root) {
  'use strict';
  const HR = root.HR;
  const Prof = HR.Profile = {};
  const KEY = 'hamsterrivel.profile.v1', SKEY = 'hamsterrivel.settings.v1';

  Prof.NAMES = ['Bolota', 'Pipoca', 'Torresmo', 'Amendoim', 'Fofura', 'Nhoque', 'Paçoca', 'Biscoito', 'Farofa', 'Pudim', 'Coxinha', 'Brigadeiro', 'Quindim', 'Tapioca', 'Pastel', 'Bolinho', 'Pamonha', 'Cocada', 'Jujuba', 'Torrada'];
  Prof.BOT_NAMES = ['Roberto Roedor', 'Dona Bochecha', 'Sr. Pelúcia', 'Cap. Semente', 'Tia Serragem', 'Jorginho Roda', 'Mestre Amêndoa', 'Lady Rabicó', 'Dr. Petisco', 'Vovó Girassol', 'Zé Gaiola', 'Baronesa Pança'];

  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
  };

  Prof.load = function () {
    let p = store.get(KEY);
    if (!p || !p.look) {
      const seed = (Math.random() * 1e9) | 0;
      p = { name: '', look: HR.Spr.defaultLook(seed), created: Date.now() };
    }
    p.look = Prof.sanitizeLook(p.look);
    p.name = Prof.cleanName(p.name || '');
    Prof.data = p;
    return p;
  };
  Prof.save = function () { store.set(KEY, Prof.data); };
  Prof.randomName = () => Prof.NAMES[Math.floor(Math.random() * Prof.NAMES.length)] + (Math.random() < 0.4 ? ' ' + (1 + Math.floor(Math.random() * 99)) : '');
  Prof.cleanName = (s) => String(s || '').replace(/[<>&"]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12);

  // Keep only known values (looks come over the network from other players).
  Prof.sanitizeLook = function (l) {
    const S = HR.Spr;
    const pick = (v, list, def) => (list.some((x) => x.id === v) ? v : def);
    l = l || {};
    return {
      fur: pick(l.fur, S.FURS, 'dourado'), pattern: pick(l.pattern, S.PATTERNS, 'liso'), eye: pick(l.eye, S.EYES, 'preto'),
      hat: pick(l.hat, S.HATS, 'none'), glasses: pick(l.glasses, S.GLASSES, 'none'), outfit: pick(l.outfit, S.OUTFITS, 'none'),
      cloth: HR.clamp((l.cloth | 0), 0, S.CLOTH.length - 1), boots: !!l.boots,
    };
  };

  Prof.DEFAULT_SETTINGS = { volume: 0.7, music: 0.4, sharp: 'media', gore: 1, blood: 'sangue', shake: true, hamScale: 1 };
  Prof.loadSettings = function () {
    Prof.settings = Object.assign({}, Prof.DEFAULT_SETTINGS, store.get(SKEY) || {});
    return Prof.settings;
  };
  Prof.saveSettings = function () { store.set(SKEY, Prof.settings); };
  Prof.VIEW_H = { grande: 270, media: 330, fina: 400 };
})(typeof window !== 'undefined' ? window : globalThis);
