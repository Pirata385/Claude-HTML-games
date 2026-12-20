// Scrawl — falling-sand simulation. Only chunks with a dirty rect are processed,
// bottom row of chunks first, alternating horizontal direction every tick.
// Powders fall and pile, liquids fall and spread, gases rise and fade, fire burns and spreads,
// lava and acid react with their neighbours.
(function () {
  'use strict';
  const G = window.G;
  const M = G.M, S = G.S;
  const STATE = G.STATE, DENS = G.DENS, FLAM = G.FLAM, VISC = G.VISC, BURN = G.BURN, HARD = G.HARD;
  const SOLID = S.SOLID, POWDER = S.POWDER, LIQUID = S.LIQUID, GAS = S.GAS, FIRE = S.FIRE;
  const NX = [1, -1, 0, 0], NY = [0, 0, 1, -1];

  let W = null;
  let tk = 1;
  let rs = 0x9e3779b9;
  function rand() {
    rs ^= rs << 13; rs ^= rs >>> 17; rs ^= rs << 5;
    return (rs >>> 0) / 4294967296;
  }

  function get(x, y) { return W.chunk(x >> 6, y >> 6).mat[((y & 63) << 6) | (x & 63)]; }

  function setCell(x, y, m, aux) {
    const c = W.chunk(x >> 6, y >> 6);
    const i = ((y & 63) << 6) | (x & 63);
    c.mat[i] = m;
    c.aux[i] = aux === undefined ? G.LIFE[m] : aux;
    c.shade[i] = (rand() * 4) | 0;
    c.upd[i] = tk;
    c.modified = true;
    W.wake(x, y);
  }

  function move(c1, i1, x1, y1, x2, y2) {
    const c2 = W.chunk(x2 >> 6, y2 >> 6);
    const i2 = ((y2 & 63) << 6) | (x2 & 63);
    let t = c1.mat[i1]; c1.mat[i1] = c2.mat[i2]; c2.mat[i2] = t;
    t = c1.shade[i1]; c1.shade[i1] = c2.shade[i2]; c2.shade[i2] = t;
    t = c1.aux[i1]; c1.aux[i1] = c2.aux[i2]; c2.aux[i2] = t;
    c1.upd[i1] = tk;
    c2.upd[i2] = tk;
    c1.modified = true;
    c2.modified = true;
    W.wake(x1, y1);
    W.wake(x2, y2);
  }

  function powderCanEnter(t, d) {
    if (t === 0) return true;
    const st = STATE[t];
    return (st === LIQUID || st === GAS || st === FIRE) && DENS[t] < d;
  }
  function liquidCanEnter(t, d) {
    if (t === 0) return true;
    const st = STATE[t];
    if (st === GAS || st === FIRE) return true;
    return st === LIQUID && DENS[t] < d - 0.05;
  }

  function powder(c, i, x, y, m) {
    const d = DENS[m];
    if (powderCanEnter(get(x, y + 1), d)) return move(c, i, x, y, x, y + 1);
    const s = rand() < 0.5 ? -1 : 1;
    if (powderCanEnter(get(x + s, y + 1), d) && powderCanEnter(get(x + s, y), d)) return move(c, i, x, y, x + s, y + 1);
    if (powderCanEnter(get(x - s, y + 1), d) && powderCanEnter(get(x - s, y), d)) return move(c, i, x, y, x - s, y + 1);
  }

  function reactLava(x, y) {
    if (rand() > 0.5) return false;
    const r = (rand() * 4) | 0;
    const nx = x + NX[r], ny = y + NY[r];
    const t = get(nx, ny);
    if (t === M.WATER || t === M.SNOW || t === M.ICE) {
      if (t === M.WATER) { setCell(x, y, rand() < 0.6 ? M.OBSIDIAN : M.STONE); setCell(nx, ny, M.STEAM); return true; }
      setCell(nx, ny, M.WATER);
      return false;
    }
    if (FLAM[t] > 0 && rand() < 0.5) setCell(nx, ny, M.FIRE, BURN[t] || 30);
    else if (t === M.SAND && rand() < 0.03) setCell(nx, ny, M.GLASS);
    else if (t === 0 && NY[r] === -1 && rand() < 0.004) setCell(nx, ny, M.SMOKE);
    return false;
  }

  function reactAcid(x, y) {
    if (rand() > 0.3) return false;
    const r = (rand() * 4) | 0;
    const nx = x + NX[r], ny = y + NY[r];
    const t = get(nx, ny);
    if (t === 0 || t === M.ACID || t === M.GLASS || t === M.BEDROCK || t === M.HOLY) return false;
    const st = STATE[t];
    if (st === GAS || st === FIRE) return false;
    if (rand() < 30 / (HARD[t] + 30)) {
      setCell(nx, ny, rand() < 0.12 ? M.POISON : 0);
      if (rand() < 0.3) { setCell(x, y, 0); return true; }
    }
    return false;
  }

  function liquid(c, i, x, y, m) {
    if (m === M.LAVA) { if (reactLava(x, y)) return; }
    else if (m === M.ACID) { if (reactAcid(x, y)) return; }
    const v = VISC[m];
    if (v > 1 && ((tk + x) % v) !== 0) { W.chunk(x >> 6, y >> 6).wakeLocal(x & 63, y & 63); return; }
    const d = DENS[m];
    if (liquidCanEnter(get(x, y + 1), d)) return move(c, i, x, y, x, y + 1);
    const s = rand() < 0.5 ? -1 : 1;
    if (liquidCanEnter(get(x + s, y + 1), d)) return move(c, i, x, y, x + s, y + 1);
    if (liquidCanEnter(get(x - s, y + 1), d)) return move(c, i, x, y, x - s, y + 1);
    const disp = m === M.WATER ? 4 : m === M.OIL || m === M.ACID || m === M.BLOOD ? 3 : 2;
    for (let pass = 0; pass < 2; pass++) {
      const dir = pass === 0 ? s : -s;
      let nx = x;
      for (let k = 1; k <= disp; k++) {
        const t = get(x + dir * k, y);
        if (t === 0 || STATE[t] === GAS) nx = x + dir * k;
        else break;
      }
      if (nx !== x) return move(c, i, x, y, nx, y);
    }
  }

  function gas(c, i, x, y, m) {
    const life = c.aux[i];
    if (life <= 1) {
      setCell(x, y, m === M.STEAM && rand() < 0.1 ? M.WATER : 0);
      return;
    }
    if ((tk & 3) === 0) c.aux[i] = life - 1;
    const s = rand() < 0.5 ? -1 : 1;
    if (rand() < 0.75 && get(x, y - 1) === 0) return move(c, i, x, y, x, y - 1);
    if (get(x + s, y - 1) === 0) return move(c, i, x, y, x + s, y - 1);
    if (rand() < 0.5 && get(x + s, y) === 0) return move(c, i, x, y, x + s, y);
    c.wakeLocal(x & 63, y & 63);
  }

  function fire(c, i, x, y, m) {
    const r = (rand() * 4) | 0;
    const nx = x + NX[r], ny = y + NY[r];
    const t = get(nx, ny);
    if (t === M.WATER) { setCell(x, y, M.STEAM); return; }
    if (FLAM[t] > 0 && rand() < FLAM[t] * 6) setCell(nx, ny, M.FIRE, BURN[t] || 30);
    else if (t === M.ICE || t === M.SNOW) setCell(nx, ny, M.WATER);
    let life = c.aux[i];
    if (rand() < 0.6) life--;
    if (life <= 0) {
      const up = get(x, y - 1);
      setCell(x, y, rand() < 0.2 ? M.ASH : up === 0 && rand() < 0.5 ? M.SMOKE : 0);
      return;
    }
    c.aux[i] = life;
    if (rand() < 0.12 && get(x, y - 1) === 0 && get(x, y + 1) === 0) return move(c, i, x, y, x, y - 1);
    c.wakeLocal(x & 63, y & 63);
  }

  function stepChunk(c, dir) {
    const bx = c.cx << 6, by = c.cy << 6;
    const mat = c.mat, upd = c.upd;
    const x0 = c.x0, x1 = c.x1;
    for (let ly = c.y1; ly >= c.y0; ly--) {
      const row = ly << 6;
      for (let k = x0; k <= x1; k++) {
        const lx = dir ? k : x1 - (k - x0);
        const i = row | lx;
        const m = mat[i];
        if (m === 0 || upd[i] === tk) continue;
        const st = STATE[m];
        if (st === SOLID) continue;
        const x = bx + lx, y = by + ly;
        if (st === POWDER) powder(c, i, x, y, m);
        else if (st === LIQUID) liquid(c, i, x, y, m);
        else if (st === GAS) gas(c, i, x, y, m);
        else if (st === FIRE) fire(c, i, x, y, m);
      }
    }
  }

  G.Sim = {
    // Simulates every awake chunk overlapping the world rect [x0..x1] x [y0..y1] once.
    step(world, x0, y0, x1, y1) {
      W = world;
      world.tick++;
      tk = (world.tick % 255) + 1;
      const cx0 = x0 >> 6, cx1 = x1 >> 6, cy0 = y0 >> 6, cy1 = y1 >> 6;
      for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
        const c = world.chunk(cx, cy);
        c.x0 = c.nx0; c.y0 = c.ny0; c.x1 = c.nx1; c.y1 = c.ny1;
        c.nx0 = 64; c.ny0 = 64; c.nx1 = -1; c.ny1 = -1;
      }
      const dir = world.tick & 1;
      let active = 0;
      for (let cy = cy1; cy >= cy0; cy--) {
        for (let k = 0; k <= cx1 - cx0; k++) {
          const cx = dir ? cx0 + k : cx1 - k;
          const c = world.chunk(cx, cy);
          if (c.x1 < 0) continue;
          active++;
          stepChunk(c, dir);
        }
      }
      return active;
    },
    rand,
  };
})();
