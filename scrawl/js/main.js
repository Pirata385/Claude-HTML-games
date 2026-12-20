// Temporary milestone-1 viewer: free camera over the world, click to blast, right click to pour water.
(function () {
  'use strict';
  const G = window.G;
  const canvas = document.getElementById('game');
  const R = new G.Renderer(canvas);
  R.resize();
  window.addEventListener('resize', () => R.resize());
  const seed = +(new URLSearchParams(location.search).get('seed') || 12345);
  const gen = new G.Overworld(seed);
  const world = new G.World(seed, gen);
  const parts = new G.Particles();
  const q = new URLSearchParams(location.search); window.BRIGHT = q.has('bright');
  const cam = { x: +(q.get('x') || 0), y: +(q.get('y') || gen.surfaceAt(+(q.get('x') || 0)) - 60) };
  const keys = {};
  addEventListener('keydown', (e) => (keys[e.code] = true));
  addEventListener('keyup', (e) => (keys[e.code] = false));
  let mouse = { x: 0, y: 0, b: -1 };
  canvas.addEventListener('pointerdown', (e) => { mouse.b = e.button; });
  addEventListener('pointerup', () => (mouse.b = -1));
  canvas.addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.DEV = { world, gen, cam, parts, R };
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const sp = keys.ShiftLeft ? 900 : 300;
    if (keys.KeyA) cam.x -= sp * dt; if (keys.KeyD) cam.x += sp * dt;
    if (keys.KeyW) cam.y -= sp * dt; if (keys.KeyS) cam.y += sp * dt;
    const camX = Math.floor(cam.x - R.vw / 2), camY = Math.floor(cam.y - R.vh / 2);
    const wx = camX + mouse.x / R.scale, wy = camY + mouse.y / R.scale;
    if (mouse.b === 0) G.Destroy.explode(world, parts, wx, wy, 10, 60);
    if (mouse.b === 2) G.Destroy.spray(world, wx, wy, 6, G.M.WATER, 30);
    G.Sim.step(world, camX - 64, camY - 64, camX + R.vw + 64, camY + R.vh + 64);
    parts.update(dt, world);
    const B = G.BIOMES[gen.biomeAt(Math.round(cam.x))];
    const env = { skyTop: G.hex32(B.sky[0]), skyBot: G.hex32(B.sky[1]), night: 0, daylight: 1, ambient: [1, 0.97, 0.92], heaven: !!window.BRIGHT };
    R.drawWorld(world, camX, camY, env);
    parts.draw(R.buf, R.vw, R.vh, camX, camY, R.light);
    R.putWorld();
    R.buildAmbient(gen, camX, camY, env);
    R.applyLighting();
    R.present(0, 0);
    world.unloadFar(cam.x, cam.y, 14);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
