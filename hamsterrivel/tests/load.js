// Loads the game's logic scripts into an isolated vm context (no browser) and returns HR.
const vm = require('vm');
const fs = require('fs');
const path = require('path');

const FILES = ['core', 'physics', 'damage', 'hamster', 'world', 'obstacles', 'levels', 'lobby', 'modes', 'bots', 'net', 'customize'];

module.exports = function load(extra) {
  const ctx = { console, Math, Date, performance: { now: () => Date.now() }, setTimeout, clearTimeout, setInterval, clearInterval, URLSearchParams };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of FILES.concat(extra || [])) {
    const file = path.join(__dirname, '..', 'js', f + '.js');
    vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
  }
  return ctx.HR;
};
