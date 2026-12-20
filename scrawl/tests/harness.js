// Loads the game's classic scripts into a fresh vm context, like a browser would,
// and returns the shared G namespace. Only logic files are loaded in tests.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const JS = path.join(__dirname, '..', 'js');

function load(files) {
  const ctx = { console, performance: { now: () => Date.now() }, setTimeout, clearTimeout };
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const f of files) {
    const src = fs.readFileSync(path.join(JS, f + '.js'), 'utf8');
    vm.runInContext(src, ctx, { filename: f + '.js' });
  }
  return ctx.G;
}

// A tiny flat test world: stone floor from y >= floorY, air above.
function flatGen(G, floorY) {
  return {
    fill(c) {
      for (let ly = 0; ly < 64; ly++) for (let lx = 0; lx < 64; lx++) {
        const y = c.cy * 64 + ly;
        c.mat[(ly << 6) | lx] = y >= floorY ? G.M.STONE : G.M.AIR;
      }
    },
    surfaceAt() { return floorY; },
  };
}

function count(world, x0, y0, x1, y1, m) {
  let n = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (world.get(x, y) === m) n++;
  return n;
}

module.exports = { load, flatGen, count };
