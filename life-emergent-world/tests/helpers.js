// Loads the classic simulation scripts (js/sim/*.js) into Node; they register on globalThis.LIFE.
const path = require('path');
const ORDER = ['core', 'grid', 'noise', 'atmosphere', 'worldgen', 'climate', 'hydro', 'geology',
  'ledger', 'scheduler', 'tools', 'serialize', 'runtime'];
function load(...names) {
  const want = names.length ? names : ORDER;
  for (const n of ORDER) if (want.includes(n)) require(path.join(__dirname, '..', 'js', 'sim', n + '.js'));
  return globalThis.LIFE;
}
module.exports = { load };
