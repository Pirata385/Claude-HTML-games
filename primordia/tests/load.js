// Loads the game's logic scripts into Node (no DOM needed). They attach to globalThis.PR.
const vm = require('vm'), fs = require('fs'), path = require('path');
const FILES = ['rng', 'elements', 'chemistry', 'planet', 'climate', 'geochem', 'genome', 'life', 'abiogenesis', 'events', 'world', 'micro'];
let loaded = null;
module.exports = function load() {
  if (loaded) return loaded;
  for (const f of FILES) {
    const p = path.join(__dirname, '..', 'js', f + '.js');
    if (fs.existsSync(p)) vm.runInThisContext(fs.readFileSync(p, 'utf8'), { filename: p });
  }
  return (loaded = globalThis.PR);
};
