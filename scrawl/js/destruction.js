// Scrawl — terrain-changing effects used by powers, bosses and the environment:
// carving craters (with flying debris), explosions, heating, freezing, transmuting,
// spraying materials, pulling loose matter, resonance and lightning paths.
(function () {
  'use strict';
  const G = window.G;
  const M = G.M, S = G.S;
  const PF = G.PF;

  function cellColor(world, x, y, m) {
    const c = world.chunk(x >> 6, y >> 6);
    return G.PAL[m * 4 + c.shade[((y & 63) << 6) | (x & 63)]];
  }
  function circle(r, fn) {
    const r2 = r * r, ri = Math.ceil(r);
    for (let dy = -ri; dy <= ri; dy++) for (let dx = -ri; dx <= ri; dx++) {
      const d2 = dx * dx + dy * dy;
      if (d2 <= r2) fn(dx, dy, Math.sqrt(d2));
    }
  }

  const D = (G.Destroy = {
    cellColor,
    // Removes cells softer than `power` inside a ragged circle; chips fly outward.
    carve(world, parts, x, y, r, power, opts) {
      opts = opts || {};
      const debrisP = opts.debris === undefined ? 0.4 : opts.debris;
      const fireP = opts.fire || 0;
      const speed = opts.speed || 160;
      let removed = 0;
      x = Math.round(x); y = Math.round(y);
      circle(r + 1.5, (dx, dy, d) => {
        const wx = x + dx, wy = y + dy;
        const edge = r + (G.hashf(wx, wy, 31) - 0.5) * 2.4;
        if (d > edge) return;
        const m = world.get(wx, wy);
        if (m === 0) { if (fireP && Math.random() < fireP * 0.4) world.set(wx, wy, M.FIRE); return; }
        const st = G.STATE[m];
        if (st === S.GAS || st === S.FIRE) return;
        if (st === S.LIQUID) {
          if (opts.splash !== false && Math.random() < 0.5) {
            const a = Math.atan2(dy, dx) + (Math.random() - 0.5);
            parts.spawn(wx, wy, Math.cos(a) * speed * 0.8, Math.sin(a) * speed * 0.8 - 60, cellColor(world, wx, wy, m), m, 2.5, 1, PF.COLLIDE);
            world.set(wx, wy, 0);
          }
          return;
        }
        const fall = 1 - (d / Math.max(1, r)) * 0.5;
        if (G.HARD[m] > power * fall) return;
        const col = cellColor(world, wx, wy, m);
        world.set(wx, wy, fireP && Math.random() < fireP ? M.FIRE : opts.fill || 0);
        removed++;
        if (Math.random() < debrisP) {
          const a = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.8;
          const sp = speed * (0.4 + Math.random() * 0.8);
          parts.spawn(wx + 0.5, wy + 0.5, Math.cos(a) * sp, Math.sin(a) * sp - 40, col,
            Math.random() < 0.5 ? G.DEBRIS[m] : 0, 1.5 + Math.random() * 2.5, 1, PF.COLLIDE);
        }
      });
      return removed;
    },
    explode(world, parts, x, y, r, power, opts) {
      opts = opts || {};
      const n = D.carve(world, parts, x, y, r, power, Object.assign({ speed: 120 + r * 10, fire: 0.06 }, opts));
      const sparks = Math.min(90, 10 + r * 5);
      for (let i = 0; i < sparks; i++) {
        const a = Math.random() * G.TAU, sp = 60 + Math.random() * (100 + r * 12);
        const col = opts.color || G.rgb(255, 160 + Math.random() * 90, 40 + Math.random() * 60);
        parts.spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp, col, 0, 0.25 + Math.random() * 0.5, 0.3, PF.GLOW | PF.DRAG);
      }
      for (let i = 0; i < r; i++) {
        const a = Math.random() * G.TAU, rr = Math.random() * r;
        const sx = Math.round(x + Math.cos(a) * rr), sy = Math.round(y + Math.sin(a) * rr);
        if (world.get(sx, sy) === 0 && Math.random() < 0.5) world.set(sx, sy, M.SMOKE);
      }
      return n;
    },
    // fn(m) returns the new material or -1 to leave the cell alone.
    transmute(world, x, y, r, fn, chance) {
      let n = 0;
      x = Math.round(x); y = Math.round(y);
      circle(r, (dx, dy) => {
        if (chance !== undefined && Math.random() > chance) return;
        const m = world.get(x + dx, y + dy);
        const t = fn(m);
        if (t >= 0 && t !== m) { world.set(x + dx, y + dy, t); n++; }
      });
      return n;
    },
    spray(world, x, y, r, mat, count) {
      let n = 0;
      for (let i = 0; i < count * 3 && n < count; i++) {
        const a = Math.random() * G.TAU, rr = Math.sqrt(Math.random()) * r;
        const sx = Math.round(x + Math.cos(a) * rr), sy = Math.round(y + Math.sin(a) * rr);
        const m = world.get(sx, sy);
        if (m === 0 || G.isGas(m)) { world.set(sx, sy, mat); n++; }
      }
      return n;
    },
    heat(world, x, y, r, intensity) {
      return D.transmute(world, x, y, r, (m) => {
        if (m === M.WATER) return M.STEAM;
        if (m === M.ICE || m === M.SNOW) return M.WATER;
        if (G.FLAM[m] > 0) return Math.random() < 0.6 ? M.FIRE : -1;
        if (m === M.SAND && Math.random() < 0.15 * intensity) return M.GLASS;
        if ((m === M.STONE || m === M.OBSIDIAN) && intensity >= 3 && Math.random() < 0.08) return M.LAVA;
        if (m === 0 && Math.random() < 0.05 * intensity) return M.FIRE;
        return -1;
      }, 0.8);
    },
    freeze(world, x, y, r) {
      return D.transmute(world, x, y, r, (m) => {
        if (m === M.WATER || m === M.BLOOD || m === M.SLIME || m === M.MUD) return M.ICE;
        if (m === M.LAVA) return M.OBSIDIAN;
        if (m === M.FIRE) return 0;
        if (m === M.STEAM) return M.SNOW;
        if (m === M.ACID) return M.GLASS;
        if (m === 0 && Math.random() < 0.04) return M.SNOW;
        return -1;
      });
    },
    // Loose cells inside r become particles drawn toward (x, y); with erase, cells near
    // the centre (below hardness 200) simply vanish, as in a black hole.
    pull(world, parts, x, y, r, strength, maxCells, erase) {
      let n = 0;
      for (let k = 0; k < maxCells * 4 && n < maxCells; k++) {
        const a = Math.random() * G.TAU, rr = Math.sqrt(Math.random()) * r;
        const sx = Math.round(x + Math.cos(a) * rr), sy = Math.round(y + Math.sin(a) * rr);
        const m = world.get(sx, sy);
        if (m === 0) continue;
        const st = G.STATE[m];
        const loose = st === S.POWDER || st === S.LIQUID || st === S.GAS;
        if (erase && rr < r * 0.35 && G.HARD[m] < 200) { world.set(sx, sy, 0); n++; continue; }
        if (!loose && !(erase && G.HARD[m] < 40 && Math.random() < 0.3)) continue;
        const col = cellColor(world, sx, sy, m);
        world.set(sx, sy, 0);
        const dx = x - sx, dy = y - sy, d = Math.max(1, Math.hypot(dx, dy));
        const sp = strength * (0.5 + 0.5 * (1 - d / r));
        parts.spawn(sx, sy, (dx / d) * sp, (dy / d) * sp, col, erase ? 0 : m, Math.min(2, d / sp + 0.2), 0.1, PF.COLLIDE);
        n++;
      }
      return n;
    },
    resonance(world, parts, x, y, r, hmin, hmax) {
      let n = 0;
      x = Math.round(x); y = Math.round(y);
      circle(r, (dx, dy) => {
        const m = world.get(x + dx, y + dy);
        if (m === 0 || G.STATE[m] !== S.SOLID) return;
        const h = G.HARD[m];
        if (h < hmin || h > hmax) return;
        const col = cellColor(world, x + dx, y + dy, m);
        world.set(x + dx, y + dy, 0);
        n++;
        if (Math.random() < 0.3) parts.spawn(x + dx, y + dy, (Math.random() - 0.5) * 80, (Math.random() - 0.5) * 80 - 30, col, G.DEBRIS[m], 2, 1, PF.COLLIDE);
      });
      return n;
    },
    // Cells reachable from (x, y) through conductive material (water, metal, gold...).
    conduct(world, x, y, maxCells) {
      const seen = new Set(), out = [], q = [];
      x = Math.round(x); y = Math.round(y);
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        if (G.isConductive(world.get(x + dx, y + dy))) { const k = (x + dx) + ',' + (y + dy); if (!seen.has(k)) { seen.add(k); q.push([x + dx, y + dy]); } }
      }
      while (q.length && out.length < maxCells) {
        const p = q.shift();
        out.push(p);
        for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = p[0] + ox, ny = p[1] + oy, k = nx + ',' + ny;
          if (seen.has(k)) continue;
          seen.add(k);
          if (G.isConductive(world.get(nx, ny))) q.push([nx, ny]);
        }
      }
      return out;
    },
    // Casts a ray through the world; returns the first standable cell hit or null.
    raycast(world, x0, y0, x1, y1, solidOnly) {
      const dx = x1 - x0, dy = y1 - y0;
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
      for (let s = 1; s <= steps; s++) {
        const x = x0 + (dx * s) / steps, y = y0 + (dy * s) / steps;
        const m = world.get(Math.floor(x), Math.floor(y));
        if (m !== 0 && (G.STAND[m] || (!solidOnly && G.isLiquid(m)))) return { x, y, m, px: x0 + (dx * (s - 1)) / steps, py: y0 + (dy * (s - 1)) / steps };
      }
      return null;
    },
  });
})();
