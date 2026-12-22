// Brushes. While the pointer is held a stamp lands every few milliseconds; one press is one step to undo.
import { U } from '../render/shaders.js';
import { clamp } from '../core/noise.js';
import { B } from '../world/biomes.js';
export const TOOLS = [
  { id: 'hand', name: 'Move', hint: 'Drag to move, double tap to fly closer.' }, { id: 'raise', name: 'Raise', hint: 'Pull the ground up.' }, { id: 'lower', name: 'Lower', hint: 'Push the ground down. Below sea level it floods.' }, { id: 'smooth', name: 'Smooth', hint: 'Soften bumps and cliffs.' }, { id: 'flatten', name: 'Flatten', hint: 'Level the ground to where you start.' },
  { id: 'dig', name: 'Dig', hint: 'Carve real holes and open caves. Works up close.' }, { id: 'water', name: 'Water', hint: 'Paint pools. Drag downhill for a stream.' }, { id: 'drain', name: 'Drain', hint: 'Fill water in with land.' }, { id: 'biome', name: 'Biome', hint: 'Paint a climate over the land.' }, { id: 'forest', name: 'Forest', hint: 'Plant or clear trees.' },
];
const RATE = { dig: 0.2, water: 0.12, drain: 0.09, biome: 0.06, forest: 0.09 }, COL = { raise: [1, 0.86, 0.5], lower: [0.95, 0.6, 0.35], smooth: [0.9, 0.9, 0.8], flatten: [0.9, 0.9, 0.8], dig: [1, 0.45, 0.3], water: [0.4, 0.8, 1], drain: [0.9, 0.75, 0.45], biome: [0.75, 1, 0.55], forest: [0.45, 0.95, 0.5] }, SOUND = { raise: 'earth', lower: 'earth', smooth: 'earth', flatten: 'earth', dig: 'dig', water: 'water', drain: 'earth', biome: 'paint', forest: 'leaf' };
export class Tools {
  constructor(app) { this.app = app; this.id = 'hand'; this.size = 0.4; this.strength = 0.55; this.biome = B.FOREST; this.clear = false; this.down = false; this.wait = 0; this.ctx = null; this.at = null; this.strokes = 0; this.areas = []; }
  radius() { const D = this.app.god.cur.D, S = this.app.god.S, k = this.size * this.size * 0.55 + 0.012; return this.id === 'dig' ? clamp(k * D, 1.4, 22) : clamp(k * D, 3, S * 0.3); }
  begin(p) { if (!p || this.id === 'hand') return false; this.down = true; this.wait = 0; this.ctx = { biome: this.biome, clear: this.clear }; this.app.world.edits.begin(); this.area = null; this.at = p; return true; }
  move(p) { if (p) this.at = p; }
  end() { if (!this.down) return; this.down = false; if (this.app.world && this._commit()) { this.strokes++; this.app.changed(); } }
  _commit() { if (!this.app.world.edits.commit()) return false; this.areas.push(this.area); if (this.areas.length > 64) this.areas.shift(); return true; }
  cancel() { if (!this.down) return; this.down = false; if (this._commit()) this.undo(true); }
  undo(quiet) { const w = this.app.world; if (this.down || !w || !w.edits.undo()) return false; const b = this.areas.pop(); if (b) this.app.terrain.touch(b); else this.app.terrain.touchAll(); this.app.gfx.shadowDirty = true; this.app.changed(); if (!quiet) this.app.sound.play('undo'); return true; }
  update(dt) {
    if (!this.down) return; this.wait -= dt; if (this.wait > 0 || !this.at) return; this.wait = RATE[this.id] || 0.075; const w = this.app.world, r = this.radius(), p = this.at; let box;
    if (this.id === 'dig') { const c = this.app.gfx.cam.position, k = r * 0.45 / Math.max(1, Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z)); box = w.edits.dig(p.x + (c.x - p.x) * k, p.y + (c.y - p.y) * k, p.z + (c.z - p.z) * k, r); if (p.y < w.floor + 1.5 && !this.told) { this.told = true; this.app.ui.toast('You reached the cardboard floor.'); } } else box = w.edits.stamp(w, this.id, p.x, p.z, r, this.strength, this.ctx);
    if (box) { const a = this.area; this.area = a ? { x0: Math.min(a.x0, box.x0), z0: Math.min(a.z0, box.z0), x1: Math.max(a.x1, box.x1), z1: Math.max(a.z1, box.z1) } : { x0: box.x0, z0: box.z0, x1: box.x1, z1: box.z1 }; this.app.terrain.touch(box); if ((this.beat = (this.beat || 0) + 1) % 3 === 1) this.app.sound.play(SOUND[this.id], this.strength); this.app.gfx.shadowDirty = true; } this.repick = true;
  }
  ring(p) { const u = U.uBrush.value; if (!p || this.id === 'hand') { u.w = 0; return; } u.set(p.x, p.z, this.radius(), 1); U.uBrushCol.value.set(...COL[this.id]); }
}
