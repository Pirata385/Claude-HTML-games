// Scrawl — things lying in the world to be picked up: soul shards (the currency), hearts,
// the soul cache left where the player died, and (later) items, tomes and keys.
(function () {
  'use strict';
  const G = window.G;
  const STAND = G.STAND;
  const COL = { shard: '#7fe8ff', cache: '#b8f4ff', heart: '#ff5a6a', item: '#ffd95a', tome: '#c27cff', key: '#fff2b0' };

  class Pickups {
    constructor() { this.list = []; this.magnet = 70; }
    add(kind, x, y, o) {
      o = o || {};
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
      const sp = o.still ? 0 : 50 + Math.random() * 70;
      const k = Object.assign({ kind, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: kind === 'cache' || kind === 'key' || kind === 'item' || kind === 'tome' ? Infinity : 90, value: 1, rest: false }, o);
      this.list.push(k);
      if (this.list.length > 400) this.list.splice(this.list.findIndex((q) => q.kind === 'shard'), 1);
      return k;
    }
    // Splits a sum into a few shards of 1, 5 and 25.
    shards(x, y, total) {
      let left = Math.max(0, Math.round(total));
      while (left > 0) {
        const v = left >= 50 ? 25 : left >= 10 ? 5 : 1;
        this.add('shard', x, y, { value: v });
        left -= v;
      }
    }
    update(dt, game) {
      const p = game.player, w = game.world;
      const mag = this.magnet * ((p && p.magnetMult) || 1);
      for (let i = this.list.length - 1; i >= 0; i--) {
        const k = this.list[i];
        k.t += dt;
        if (k.t > k.life) { this.list.splice(i, 1); continue; }
        let pulled = false;
        if (p && !p.dead && k.t > 0.35 && k.kind !== 'item' && k.kind !== 'tome' && k.kind !== 'key') {
          const dx = p.cx - k.x, dy = p.cy - k.y, d = Math.hypot(dx, dy);
          if (d < 9) { this.collect(game, p, k); this.list.splice(i, 1); continue; }
          if (d < mag) { pulled = true; const a = 900 / Math.max(10, d); k.vx += (dx / d) * a * dt * 60; k.vy += (dy / d) * a * dt * 60; k.vx *= 0.9; k.vy *= 0.9; k.rest = false; }
        }
        if (k.rest && !pulled) { if (!STAND[w.get(Math.round(k.x), Math.round(k.y) + 1)]) k.rest = false; else continue; }
        if (!pulled) k.vy += 420 * dt;
        const nx = k.x + k.vx * dt, ny = k.y + k.vy * dt;
        if (!pulled && STAND[w.get(Math.round(nx), Math.round(ny) + 1)]) {
          k.vy = -k.vy * 0.3; k.vx *= 0.5;
          if (Math.abs(k.vy) < 25) { k.vy = 0; k.vx = 0; k.rest = true; }
          if (STAND[w.get(Math.round(k.x), Math.round(k.y))]) k.y -= 1;
        } else { k.x = nx; k.y = ny; }
      }
    }
    collect(game, p, k) {
      if (k.kind === 'shard' || k.kind === 'cache') p.shards = (p.shards || 0) + k.value;
      if (k.kind === 'heart') p.hp = Math.min(p.maxHp, p.hp + k.value);
      game.emit('pickup', { who: p, kind: k.kind, value: k.value });
    }
    // Items, tomes and keys wait for the interact key.
    nearest(x, y, r, kinds) {
      let best = null, bd = r * r;
      for (const k of this.list) {
        if (kinds && !kinds.includes(k.kind)) continue;
        const d = (k.x - x) ** 2 + (k.y - y) ** 2;
        if (d < bd) { bd = d; best = k; }
      }
      return best;
    }
    remove(k) { const i = this.list.indexOf(k); if (i >= 0) this.list.splice(i, 1); }
    draw(ctx, camX, camY, light, time) {
      for (const k of this.list) {
        const x = Math.round(k.x - camX), y = Math.round(k.y - camY);
        if (x < -10 || y < -10 || x > ctx.canvas.width + 10 || y > ctx.canvas.height + 10) continue;
        const col = k.col || COL[k.kind] || '#fff';
        const bob = k.rest ? Math.round(Math.sin(time * 3 + k.x) * 1) : 0;
        const fade = k.life !== Infinity && k.life - k.t < 5 ? ((time * 8) | 0) % 2 : 1;
        if (!fade) continue;
        ctx.fillStyle = col;
        if (k.kind === 'shard') {
          const s = k.value >= 25 ? 2 : k.value >= 5 ? 1.5 : 1;
          ctx.fillRect(x, y - 1 - s + bob, 1, 1 + s * 2); ctx.fillRect(x - Math.floor(s), y + bob - 1, Math.floor(s) * 2 + 1, 1);
          if (light) light.addPoint(x, y, G.hex32(col), 0.25 + s * 0.15);
        } else if (k.kind === 'cache') {
          const a = time * 2;
          for (let i = 0; i < 5; i++) ctx.fillRect(Math.round(x + Math.cos(a + i * 1.256) * 4), Math.round(y - 4 + Math.sin(a + i * 1.256) * 4 + bob), 1, 1);
          ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y - 5 + bob, 2, 2);
          if (light) light.addPoint(x, y - 4, G.hex32(col), 1.5);
        } else if (k.kind === 'heart') {
          ctx.fillRect(x - 2, y - 3 + bob, 2, 2); ctx.fillRect(x + 1, y - 3 + bob, 2, 2); ctx.fillRect(x - 2, y - 2 + bob, 5, 2); ctx.fillRect(x - 1, y + bob, 3, 1); ctx.fillRect(x, y + 1 + bob, 1, 1);
          if (light) light.addPoint(x, y, G.hex32(col), 0.4);
        } else if (k.kind === 'key') {
          const by = y + bob - 2;
          ctx.fillStyle = '#1a1408'; ctx.fillRect(x - 3, by - 9, 7, 7); ctx.fillRect(x - 1, by - 3, 3, 9);
          ctx.fillStyle = '#ffd95a'; ctx.fillRect(x - 2, by - 8, 5, 5); ctx.fillRect(x, by - 3, 1, 8); ctx.fillRect(x + 1, by + 1, 2, 1); ctx.fillRect(x + 1, by + 3, 2, 1);
          ctx.fillStyle = '#fff6d0'; ctx.fillRect(x - 1, by - 7, 1, 1); ctx.fillStyle = '#1a1408'; ctx.fillRect(x, by - 6, 1, 1);
          if (light) light.addPoint(x, by - 5, G.rgb(255, 230, 150), 2.2);
        } else if (k.item && G.Items && G.hasDOM) {
          const sp = G.Items.sprite(k.item);
          if (k.item.kind === 'artifact') {
            const a = time * 3 + k.x;
            for (let i = 0; i < 6; i++) ctx.fillRect(Math.round(x + Math.cos(a + i * 1.047) * 3), Math.round(y - 5 + Math.sin(a + i * 1.047) * 3 + bob), 1, 1);
            ctx.fillStyle = '#fff'; ctx.fillRect(x, y - 5 + bob, 1, 1);
          } else if (sp) ctx.drawImage(sp.canvas, x - (sp.w >> 1), y - sp.h + bob);
          if (light) light.addPoint(x, y - 4, G.hex32(col), 0.9);
          if (((time * 4) | 0) % 2) { ctx.fillStyle = col; ctx.fillRect(x, y - (sp ? sp.h : 6) - 3 + bob, 1, 1); }
        } else if (k.icon) {
          ctx.drawImage(k.icon, x - (k.icon.width >> 1), y - k.icon.height + bob);
          if (light) light.addPoint(x, y - 4, G.hex32(col), 0.9);
        } else {
          ctx.fillRect(x - 2, y - 5 + bob, 5, 5);
          if (light) light.addPoint(x, y - 3, G.hex32(col), 0.9);
        }
      }
    }
  }
  G.Pickups = Pickups;
})();
