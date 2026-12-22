import * as THREE from 'three';
import { Gfx } from './render/gfx.js';
import { U } from './render/shaders.js';
import { bulbAt } from './render/sun.js';
import { Clouds } from './render/clouds.js';
import { Pool } from './worker/pool.js';
import { Terrain } from './terrain/manager.js';
import { World } from './world/world.js';
import { Edits } from './world/edits.js';
import { Deep, planDeep } from './world/deep.js';
import { sizeOf, GEN_VERSION } from './world/worldgen.js';
import { BIOMES } from './world/biomes.js';
import { Box, RIM } from './basement/box.js';
import { buildRoom, buildSlot, roomUniforms, slotX } from './basement/room.js';
import { PreviewMesh } from './basement/previewMesh.js';
import { GodCamera, homeD } from './god/camera.js';
import { Tools } from './god/tools.js';
import { Input } from './god/input.js';
import { Store } from './save/store.js';
import { packBox, unpackBox, cleanBox } from './save/file.js';
import { loadSettings, saveSettings, PRESETS, Pace } from './save/settings.js';
import { Living } from './life/living.js';
import { Sound } from './audio/sound.js';
import { Ui } from './ui/ui.js';
import { Rider } from './hero/rider.js';
import { bendTo, flatNow } from './render/bend.js';
import { clamp, smooth, lerp } from './core/noise.js';

import { SPECIES, enroll } from './creatures/species.js';
import { Bench } from './workshop/bench.js';
import { Shelf } from './workshop/shelf.js';
const TURN = Math.PI / 4, wait = (ms) => new Promise((r) => setTimeout(r, ms)), slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'box';

class App {
  constructor() {
    this.settings = loadSettings(); this.pace = new Pace(); this.gfx = new Gfx(document.getElementById('view')); this.q = { ...PRESETS[this.settings.quality] };
    this.pool = new Pool(clamp((navigator.hardwareConcurrency || 4) - 1, 1, this.q.workers), (m) => this.message(m)); this.terrain = new Terrain(this.pool, this.q); this.pool.onRestart = () => { if (this.genJob) this.pool.units[0].send(this.genJob); else this.terrain.resend(); };
    this.roomU = roomUniforms(); this.root = new THREE.Group(); this.root.matrixAutoUpdate = false; this.shellGroup = new THREE.Group(); this.root.add(this.shellGroup); this.room = buildRoom(this.roomU); this.root.add(this.room); this.slots = [];
    for (let i = 0; i < 3; i++) { const g = new THREE.Group(); g.position.x = slotX(i); g.rotation.y = -TURN; const box = new Box(this.roomU), mark = buildSlot(this.roomU), prev = new PreviewMesh(this.roomU); g.add(box.group, mark, prev.group); this.shellGroup.add(g); this.slots.push({ g, box, mark, prev, open: 0, want: 0, data: null }); }
    this.god = new GodCamera(this.gfx.cam); this.tools = new Tools(this); this.clouds = new Clouds(); this.living = new Living(this); this.sound = new Sound(this.settings.volume); this.store = new Store(); this.mode = 'boot'; this.sel = 1; this.fs = 1; this.yaw = 0; this.time = 9; this.cycle = true; this.bright = 1; this.world = null; this.menuD = 3; this.times = []; this.dirty = false; this.fadeIn = 0; this.rider = new Rider(this); this.shelf = new Shelf(this.store); this.bench = new Bench(this); this.ui = new Ui(this); this.input = new Input(this, this.gfx.canvas);
    this.applySettings(); window.addEventListener('resize', () => { this.gfx.resize(); this.ui.turned(); }); document.addEventListener('visibilitychange', () => { this.sound.pause(document.hidden); if (document.hidden && this.mode === 'play') this.save(false).catch(() => {}); if (document.hidden && this.mode === 'bench') this.ui.shop.commit(true); this.last = 0; }); window.addEventListener('pagehide', () => { if (this.mode === 'bench') this.ui.shop.commit(true); if (this.mode === 'play') this.save(false).catch(() => {}); });
  }
  async start() {
    await this.store.open(); this.shelf.load(); const all = (await this.store.all()).map((b) => (b ? cleanBox(b) : null)); all.forEach((b, i) => { this.slots[i].data = b; this._dress(i); }); const last = all.map((b, i) => [b ? b.played : 0, i]).sort((a, b) => b[0] - a[0])[0]; this.sel = last[0] ? last[1] : 1; this.fs = this.sel; this.mode = 'menu'; this.ui.menu(); if (!this.store.lasting) this.ui.toast('This browser blocks storage here. Boxes will be lost when you leave.', 9000); requestAnimationFrame((t) => this.loop(t));
  }
  _dress(i) { const s = this.slots[i], d = s.data; s.prev.dispose(); s.box.group.visible = !!d || s.temp; s.mark.visible = !d; s.want = d ? 1 : 0; if (d) { s.open = 1; if (d.preview) s.prev.show(d.preview); } }
  applySettings() {
    const s = this.settings; Object.assign(this.q, PRESETS[s.quality]); this.gfx.lines = this.q.lines; if (!s.auto || this.gfx.pixels !== s.pixels) { this.pace.reset(); this.gfx.scaleDown = 1; } this.gfx.pixels = s.pixels; this.gfx.resize(); const sh = s.shadows ? Math.max(this.q.shadow, s.pixels === 'ultra' ? 1536 : 0) : 0; if (this.gfx.shadowSize !== sh) this.gfx.setShadow(sh); U.uGrass.value = this.q.grassFar; this.sound.setVolume(s.volume); this.terrain.sig = -1; saveSettings(s);
  }

  // ---- basement
  select(i) { if (this.mode !== 'menu') return; const n = clamp(i, 0, 2); if (n !== this.sel) { this.sel = n; this.sound.play('click'); this.ui.menu(); } }
  menuDrag(dx) { this.yaw = clamp((this.yaw || 0) - dx * 0.004, -0.55, 0.55); }
  menuTap(nx) { if (this.mode !== 'menu') return; if (nx < -0.62) this.select(this.sel - 1); else if (nx > 0.62) this.select(this.sel + 1); }
  // ---- the corner where creatures are made
  async workshop() { if (this.mode !== 'menu') return; await this.shelf.ready; if (this.mode !== 'menu') return; this.mode = 'bench'; this.sound.play('lamp'); this.ui.shop.home(); }
  leaveBench() { if (this.mode !== 'bench') return; this.ui.shop.stop(); this.bench.close(); this.living.portraits.forget(); this.ui.root.classList.remove('benching'); this.mode = 'menu'; this.ui.menu(); }
  // Creatures on their way to a closed box.
  async send(i, q, n) { const d = this.slots[i].data, was = d.guests; d.guests = [...(was || []), { f: q.f, g: q.g, n }].slice(-40); try { await this.store.put(i, d); } catch (e) { d.guests = was; throw e; } }
  async create(form) {
    const i = this.sel, s = this.slots[i]; if (this.mode !== 'menu' || s.data) return; const box = cleanBox({ name: form.name, params: form, peoples: form.peoples, beasts: form.beasts, past: form.past, time: 8.5, created: Date.now(), played: Date.now(), gen: GEN_VERSION }); this.mode = 'gen'; this.ui.busy('Unfolding the box'); s.temp = true; s.box.group.visible = true; s.mark.visible = false; s.open = 0; this.time = 8.5; this.cycle = true; this.bright = 1; await wait(450); s.want = 1; this.sound.play('flaps'); this.stages = []; const done = this._generate(box.params, true); await wait(900); this.sound.play('lamp'); s.lit = true;
    const words = { land: 'Raising the land', erode: 'Letting the rivers cut', done: 'Growing the forests' }; let finished = false; done.then(() => { finished = true; }, () => { finished = true; }); while (!finished || this.stages.length) { const st = this.stages.shift(); if (!st) { await wait(60); continue; } this.ui.busy(words[st.name] || 'Forming the world'); s.prev.show(st.preview, true); this.sound.play('earth', 1); await wait(820); }
    let macro; try { macro = await done; } catch (e) { this._fail(i, e); return; } box.edits = new Edits().serialize(); await this._enter(i, box, macro, true);
  }
  _fail(i, e) { console.error(e); const s = this.slots[i]; s.temp = false; s.lit = false; this.terrain.clear(); this.living.clear(); this.world = null; this._dress(i); this.mode = 'menu'; this.ui.menu(); this.ui.toast('The box could not be opened. Try a smaller size.', 7000); }
  _generate(params) { this.epochGen = (this.epochGen || 0) + 1; const e = this.epochGen; return new Promise((ok, no) => { this.genDone = { ok, no, e }; this.genJob = { t: 'gen', params, size: sizeOf(params.size), epoch: e }; this.pool.units[0].send(this.genJob); }); }
  message(m) {
    if (m.t === 'tile') this.terrain.receive(m); else if (m.t === 'stage') { if (this.genDone && m.epoch === this.genDone.e && this.stages) this.stages.push(m); } else if (m.t === 'macro') { if (this.genDone && m.epoch === this.genDone.e) { this.genJob = null; this.genDone.ok(m.macro); } } else if (m.t === 'preview') { if (this.previewDone) this.previewDone(m.preview); }
    else if (m.t === 'error') { console.error(m.message); if (this.genJob) { this.genJob = null; this.genDone.no(new Error(m.message)); } else if (m.key) { const n = this.terrain.lookup(m.key); if (n) n.pending = false; } }
  }
  async open(i = this.sel) {
    const s = this.slots[i]; if (this.mode !== 'menu' || !s.data) return; this.mode = 'gen'; this.ui.busy('Looking inside'); this.sound.play('lamp'); this.stages = null; try { const macro = await this._generate(s.data.params); await this._enter(i, s.data, macro, false); } catch (e) { this._fail(i, e); }
  }
  async _enter(i, box, macro, fresh) {
    await this.shelf.ready;     this.box = { ...box }; const world = this.world = new World(macro, Edits.parse(box.edits)), s = this.slots[i]; U.uSide.value = macro.side; if (!this.box.deep) this.box.deep = planDeep(world, box.life && Array.isArray(box.life.towns) ? box.life.towns : []); world.deep = new Deep(this.box.deep); const old = !fresh && !box.life; if (!this.living.begin(world, box.life)) { this.ui.busy('Waking the beasts'); await wait(30); await this.living.found(this.box, (y) => this.ui.busy(`Year ${Math.floor(y)} goes by`)); this.box.life = this.living.life.serialize(); } enroll(this.shelf.list.map((e) => e.q)); const guests = this.living.life.welcome(this.box.guests), came = [...new Set(guests.map((h) => SPECIES[h.s].plural))], lost = [...new Set((this.box.guests || []).map((q) => q.f.plural))].filter((n) => !came.includes(n)); this.box.guests = []; this.slot = i; this.rider.dressUp(box.hero && box.hero.look); this.time = box.time; this.cycle = box.cycle; this.bright = box.bright; this.god.setWorld(world); this.tools.id = 'hand'; const D = this.god.home(); this.god.set({ x: 0, z: 0, D, yaw: TURN + this.yaw, pitch: 0.7 }, true); this.terrain.setWorld(world); this.living.show(box.sky, box.grove, box.mortal); this.clouds.setWorld(world); this.warm = true; const t0 = performance.now(); await wait(80); while (performance.now() - t0 < 9000 && !(this.terrain.ready && performance.now() - t0 > 350)) await wait(50);
    this.warm = false; s.temp = false; s.lit = false; s.prev.group.visible = false; this.mode = 'play'; this.ui.play(); this.shadowKick = true; this.lastSave = performance.now(); if (fresh) { this.god.set({ D: D * 0.9 }); await this.save(true).catch(() => this.ui.toast('This world could not be saved. Storage may be full.', 8000)); s.data = this.box; this.ui.toast(this.ui.root.classList.contains('touch') ? 'One finger moves, two fingers zoom and turn. Tap anybody to meet them. The arrows on the left speed up time.' : 'Drag to move, scroll to zoom, right-drag to turn. Click anybody to meet them. The arrows on the left speed up time.', 8000); }
    else { await wait(250); this.god.set(box.cam); if (guests.length) { const h = guests[0]; this.god.set({ x: h.x, z: h.z, D: Math.min(60, 20 + SPECIES[h.s].big * 9), pitch: 0.55 }); this.ui.toast(`${came.slice(0, 3).join(', ')}${came.length > 3 ? ' and others' : ''} step out of the box flap and look around.${lost.length ? ` ${lost.slice(0, 2).join(' and ')} found no place to live here.` : ''}`, 7000); this.save(false).catch(() => {}); } else if (lost.length) this.ui.toast(`${lost.slice(0, 3).join(', ')} found no place to live here and went back to the shelf.`, 7000); else if (old) this.ui.toast('Life has found its way into this box while you were away.', 7000); else if (this.living.life.came) this.ui.toast('Creatures nobody has seen before have come out of hiding in this box.', 7000); }
  }
  changed() { this.dirty = true; }
  _preview() { return new Promise((ok) => { const t = setTimeout(() => ok(null), 4000); this.previewDone = (p) => { clearTimeout(t); this.previewDone = null; ok(p); }; const u = this.pool.units[0]; u.send({ t: 'preview' }); }); }
  async save(withPreview) {
    if (!this.world || !this.box) return; const g = this.god.goal, now = performance.now(), b = this.box; b.minutes += Math.min(10, (now - (this.lastSave || now)) / 60000); this.lastSave = now; Object.assign(b, { time: this.time, cycle: this.cycle, bright: this.bright, cam: { ...g }, played: Date.now(), edits: this.world.edits.serialize(), life: this.living.life.serialize(), sky: this.living.sky.serialize(), grove: this.living.woods.grove.serialize(), mortal: this.rider.page() }); if (withPreview) { const p = await this._preview(); if (p) { p.homes = this.living.previewHomes(); b.preview = p; } } this.dirty = false; await this.store.put(this.slot, { ...b });
  }
  async close() {
    if (this.mode !== 'play') return; this.rider.rise(true); this.tools.end(); this.mode = 'leave'; this.ui.busy('Closing the box'); this.god.set({ x: 0, z: 0, D: this.god.home(), pitch: 0.7, yaw: TURN + Math.round((this.god.goal.yaw - TURN) / (2 * Math.PI)) * 2 * Math.PI }); U.uBrush.value.w = 0; let ok = true; const min = wait(1100); try { await this.save(true); } catch (e) { ok = false; } await min;
    const s = this.slots[this.slot]; s.data = { ...this.box }; this._dress(this.slot); s.prev.group.visible = true; this.yaw = 0; this.terrain.clear(); this.living.clear(); this.world = null; this.mode = 'menu'; this.ui.menu(); if (!ok) this.ui.toast('Saving failed. Storage may be full; export the box to keep it.', 9000);
  }
  async rename(i, name) { const d = this.slots[i].data; if (!d) return; d.name = cleanBox({ ...d, name }).name; await this.store.put(i, d); if (this.box && this.mode === 'play') this.box.name = d.name; this.ui.menu(); }
  async remove(i) { this.slots[i].data = null; await this.store.remove(i); this._dress(i); this.sound.play('flaps'); this.ui.menu(); }
  async exportBox(i) { try { const d = this.slots[i].data, buf = await packBox(d), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([buf], { type: 'application/octet-stream' })); a.download = `${slug(d.name)}.mbu`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); this.ui.toast(`Exported ${a.download}`); } catch (e) { this.ui.toast('The export failed.'); } }
  async importBox(i, file) { try { const d = await unpackBox(await file.arrayBuffer()); Edits.parse(d.edits); d.played = Date.now(); await this.store.put(i, d).catch(() => { throw new Error('No storage left for this box. Throw another one away or free some space.'); }); this.slots[i].data = d; this._dress(i); this.ui.menu(); this.sound.play('flaps'); this.ui.toast(`“${d.name}” is on the table.`); } catch (e) { this.ui.toast(/box/.test(e.message) ? e.message : 'This box file is damaged.', 6000); } }
  inspect(x, y) { const [nx, ny] = this.input.ndc(x, y), p = this.living.pick(nx, ny, this.god.pick(nx, ny)); if (p) this.sound.play('click'); this.ui.showCard(p); }
  goHome() { this.living.follow = null; this.god.set({ x: 0, z: 0, D: this.god.home() * 0.9, pitch: 0.7 }); }

  // ---- frame
  loop(t) { requestAnimationFrame((q) => this.loop(q)); if (document.hidden) return; const raw = this.last ? (t - this.last) / 1000 : 0.016; this.last = t; const s = performance.now(); this.tick(Math.min(raw, 0.1)); this.cpu = (this.cpu || 0) * 0.93 + (performance.now() - s) * 0.07; this._pace(raw * 1000); }
  _pace(ms) {
    if (!(ms > 0 && ms < 500)) return; this.times.push(ms); if (this.times.length < 45) return; const avg = this.times.reduce((a, b) => a + b, 0) / this.times.length; this.fps = 1000 / avg; this.times.length = 0; if (this.settings.auto && (this.mode === 'play' || this.mode === 'bench')) { if (this.pace.feel(avg, performance.now() / 1000)) { this.gfx.scaleDown = this.pace.scale; this.gfx.resize(); } } this.ui.stats();
  }
  tick(dt) {
    U.uTime.value = (U.uTime.value + dt) % 3600; if (this.mode === 'bench') { this.bench.tick(dt); this.ui.shop.frame(); this.sound.update({ inside: 0, day: 0.5, sea: 0, green: 0, high: 0, cold: 0 }); return; } const play = this.mode === 'play' || this.mode === 'leave', S = play ? this.world.m.side : 1; if (this.mode === 'play') { const dh = this.living.tick(dt); if (this.cycle && this.living.flow < 4) this.time = (this.time + dh) % 24; else if (this.cycle && this.living.flow === 4) { let d = 10.5 - this.time; if (d < -12) d += 24; this.time = (this.time + d * Math.min(1, dt * 1.6) + 24) % 24; } this.input.update(dt); this.tools.update(dt); }
    const act = play ? this.slot : this.sel; this.fs += (act - this.fs) * (play ? 1 : 1 - Math.exp(-dt * 7)); if (Math.abs(act - this.fs) < 1e-4) this.fs = act; if (!play && !this.input.pts.size) this.yaw *= Math.exp(-dt * 1.4);
    // Camera
    let yaw; if (play) { if (this.rider.on || this.rider.coming) this.rider.update(dt); else this.god.update(dt); yaw = this.god.cur.yaw; this._seam(); } else { bendTo(null); yaw = this._menuCam(dt); } const inside = play ? this.god.inside : 0, spin = TURN; this.root.matrix.makeScale(S, S, S).multiply(new THREE.Matrix4().makeRotationY(spin)).multiply(new THREE.Matrix4().makeTranslation(-slotX(this.fs), 0, 0)); this.root.matrixWorldNeedsUpdate = true;
    // Bulbs
    const ru = this.roomU; ru.uUnit.value = S; let sun = null; this.slots.forEach((s, i) => {
      const here = play && i === this.slot, live = here || (this.mode === 'gen' && i === this.sel), hour = live ? this.time : s.data ? s.data.time : 0, on = live ? !s.temp || s.lit : !!s.data, b = bulbAt(on ? hour : 0, live ? this.bright : s.data ? s.data.bright : 1); s.level = (s.level || 0) + ((on ? 1 : 0) - (s.level || 0)) * (1 - Math.exp(-dt * 9)); if (!on || s.level < 0.98) for (const k of ['sun', 'glow', 'glass']) b[k] = b[k].map((v) => v * s.level); if (!play && s.data) { const f = Math.max(0.35, b.on); if (b.on < 0.35) { b.on = f; b.ember = 1; b.glass = [0.42, 0.2, 0.08]; b.glow = [0.2, 0.09, 0.035]; b.sun = [0.62, 0.3, 0.13]; } }
      s.open += clamp(s.want - s.open, -dt * 0.75, dt * 0.62); const rel = here ? yaw : yaw + 0; s.box.shape(s.open, rel, here ? lerp(1, 0, inside) : 1); s.box.light(b, here ? 1 - inside : s.open > 0.6 ? 0.9 : 0, here ? lerp(1, 0.9, inside) : 1); s.prev.update(dt); s.box.group.visible = !!s.data || !!s.temp || here; s.box.lamp.visible = !(here && this.god.cur.pitch > 1.05 && this.god.cur.D > S * 0.75); s.box.cone.visible = s.box.cone.visible && s.box.lamp.visible; const p = s.box.bulbPos.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -TURN).add(s.g.position).applyMatrix4(this.root.matrix); ru.uLamp.value[i].set(p.x, p.y, p.z, 1); ru.uLampCol.value[i].set(...b.sun).multiplyScalar(here ? 1.25 : 1.35); if (here) { sun = b; U.uBulb.value.copy(p); }
    });
    for (const s of this.slots) { s.box.group.visible = true; s.box.shell.visible = !!s.data || !!s.temp || (play && s === this.slots[this.slot]); s.box.cone.visible = s.box.cone.visible && s.box.shell.visible; }
    const g = this.gfx; this.room.visible = inside < 0.98; this.slots.forEach((s, i) => { s.g.visible = !(play && i !== this.slot && inside > 0.7); }); ru.uRoomFog.value = inside * lerp(0.62, 1, smooth(1000, 8000, S));
    if (play) this._drawWorld(dt, sun, inside, S); else { g.skyU.uInside.value = 0; g.skyU.uNight.value = 0; U.uGlow.value.set(0, 0, 0); if (this.warm) { this._menuWarm(dt); } g.r.info.reset(); g.postU.uVig.value = 0.75; g.frame((cam, sky) => { sky(); g.r.render(this.root, cam); }); }
    this.sound.update({ inside, day: play ? sun.on : 0.4, sea: this.near ? this.near.sea : 0, green: this.near ? this.near.green : 0, high: this.near ? this.near.high : 0, cold: this.near ? this.near.cold : 0, ...(play ? this.living.noise() : {}) }); if (play) this.ui.frame(dt); if (this.mode === 'play' && performance.now() - this.lastSave > 60000 && !this.tools.down) { this.save(false).catch(() => this.ui.toast('Autosave failed. Storage may be full.', 6000)); }
  }
  // Whoever goes over the seam of a round world is put back at the other side of the map, with everything around.
  _seam() { const w = this.world, r = this.rider; if (!w || !w.wrap) return; const p = r.on ? r.hero : this.god.cur, H = w.half + 6, S = w.m.side, dx = p.x > H ? -S : p.x < -H ? S : 0, dz = p.z > H ? -S : p.z < -H ? S : 0; if (!dx && !dz) return; this.terrain.shift(dx, dz); this.living.shift(dx, dz); this.clouds.shift(dx, dz); r.shift(dx, dz); this.god.shift(dx, dz); if (r.on) bendTo(w, r.hero.x, r.hero.z, this.gfx.cam.position.y); this.shadowKick = true; }
  // The label card covers part of the screen, so the box is framed in what is left of it.
  _menuCam(dt) {
    const cam = this.gfx.cam, menu = this.mode === 'menu', W = window.innerWidth, H = window.innerHeight, card = menu && document.querySelector('.label'), r = card ? card.getBoundingClientRect() : null, side = r && r.left > W * 0.45; const freeH = r && !side ? Math.max(0.42, (r.top + 14) / H) : 1, freeW = r && side ? Math.max(0.5, r.left / W) : 1; this.shift = this.shift || [0, 0]; const k = 1 - Math.exp(-dt * 5); this.shift[0] += ((freeW - 1) - this.shift[0]) * k; this.shift[1] += ((1 - freeH) - this.shift[1]) * k;
    const D = homeD(cam, freeW, lerp(1, freeH, 0.8)), yaw = TURN + this.yaw, pitch = 0.7, y = 0.02; this.menuD += (D - this.menuD) * k; const d = this.menuD, cp = Math.cos(pitch); cam.position.set(Math.sin(yaw) * cp * d, Math.sin(pitch) * d + y, Math.cos(yaw) * cp * d); cam.lookAt(0, y, 0); cam.near = 0.05; cam.far = 30; this._lens(cam); return yaw;
  }
  _lens(cam) { cam.updateProjectionMatrix(); const e = cam.projectionMatrix.elements; e[8] = -this.shift[0]; e[9] = -this.shift[1]; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld(); }
  _menuWarm(dt) { const cam = this.gfx.cam, keep = [cam.position.clone(), cam.quaternion.clone()]; this.god.update(dt); this.terrain.update(cam, this.gfx.lod, dt, 0); cam.position.copy(keep[0]); cam.quaternion.copy(keep[1]); cam.near = 0.05; cam.far = 30; this._lens(cam); }
  _drawWorld(dt, sun, inside, S) {
    sun = this.living.mood(sun, inside, dt); const g = this.gfx, c = this.god.cur, w = this.world, vex = U.uVex.value, day = sun.on; const dim = lerp(0.62, 1, inside); U.uSun.value.set(...sun.sun); U.uSky.value.set(...sun.sky).multiplyScalar(dim); U.uGnd.value.set(...sun.gnd).multiplyScalar(dim); if (day < 0.02) { U.uSun.value.set(0.1, 0.13, 0.23).multiplyScalar(1 - day * 50); U.uBulb.value.set(-S * 1.4, S * 1.5, S * 0.9); }
    U.uDetail.value = lerp(0.35, 1, 1 - smooth(120, 900, c.D)); const range = Math.max(clamp(S * 0.9, 480, 7000), c.D * 4.4) / (1 + this.living.haze); U.uFog.value.set(...sun.hor.map((v) => v * 1), 1 / range); U.uFogMax.value = 0.92 * inside; U.uGlow.value.set(...sun.glow).multiplyScalar(0.55); const su = g.skyU; su.uZen.value.set(...sun.zen); su.uHor.value.set(...sun.hor); su.uInside.value = inside; su.uNight.value = sun.night * (1 - sun.ember) * inside;
    const bulb = this.slots[this.slot].box; if (day < 0.02) { su.uInside.value = inside; } void bulb; const near = c.D < 150 ? this.q.vol : 0; this.terrain.update(g.cam, g.lod, dt, near); if (this.rider.on) this.rider.mood(sun, su); this.clouds.update(this.living.flow ? dt : 0, this.god, sun, this.q, this.living.sky); this.living.frame(dt, g.cam); U.uLamps.value = clamp((1 - day) * 1.15 - (this.time > 0.5 && this.time < 4.5 ? 0.62 : 0), 0, 1);
    if (!this.rider.on && this.input.hover && this.tools.id !== 'hand' && (this.input.mode === '' || this.input.mode === 'tool') && !this.ui.modal) { const p = this.input.pick(...this.input.hover); this.tools.ring(p); if (this.tools.down && p) this.tools.move(p); } else this.tools.ring(null);
    const ext = clamp(c.D * 0.8, 42, S * 0.72), relief = w.m.relief * vex; g.r.info.reset(); const curve = U.uBend.value.z; flatNow(); if (!this.terrain.buried) g.shadows(this.god.target, ext, -relief * 0.2, Math.min(relief * 1.3, ext * 1.2 + relief * 0.4), (cam) => { this.terrain.shadowPass(g.r, cam, this.god.target, ext); this.living.shadow(g.r, cam, ext); }, this.shadowKick ? 0 : this.q.every); U.uBend.value.z = curve; this.shadowKick = false; this.shadowCalls = g.r.info.render.calls; g.postU.uVig.value = lerp(0.7, 0.35, inside);
    g.frame((cam, sky) => { const far = inside < 0.9; if (far) { sky(); g.r.render(this.root, cam); } this.living.render(g.r, cam); this.terrain.render(g.r, cam); if (!far) { sky(); g.r.render(this.root, cam); } this.terrain.water(g.r, cam); if (!this.terrain.buried) g.r.render(this.clouds.mesh, cam); this.living.late(g.r, cam); }); this.calls = g.r.info.render.calls; this.tris = g.r.info.render.triangles;
    if ((this.senseAt = (this.senseAt || 0) - dt) < 0) { this.senseAt = 0.5; const s = w.sample(c.x, c.z, 4), b = BIOMES[w.landBiome(c.x, c.z, 4)]; let sea = 0; for (let a = 0; a < 8; a++) { const q = w.sample(c.x + Math.cos(a * 0.785) * (20 + c.D * 0.3), c.z + Math.sin(a * 0.785) * (20 + c.D * 0.3), 4); if (q.water > q.h) sea += 0.125; } const k = 1 - smooth(60, 700, this.god.alt); this.near = { sea: sea * k, green: Math.min(1, b.density * 1.2 + b.grass * 0.3) * k, high: smooth(20, 400, this.god.alt) * 0.6 + smooth(0.3, 0.9, s.h / w.m.relief) * 0.4, cold: w.m.T[s.mi] < -30 ? 1 : 0 }; }
  }
}
void RIM;
const fail = (e) => { console.error(e); const d = document.createElement('div'); d.className = 'fatal'; d.textContent = 'This browser cannot draw the game. It needs WebGL 2; try an up-to-date Chrome, Firefox, Edge or Safari.'; document.body.append(d); };
try { const app = new App(); window.__mbu = app; app.start().catch(fail); } catch (e) { fail(e); }
