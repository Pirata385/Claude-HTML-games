// Bundles src/ into dist/game.js: one classic script with the workers and fonts inside, so index.html also opens from disk.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), at = (p) => join(root, p), dev = process.argv.includes('--dev');
const common = { bundle: true, minify: !dev, target: 'es2020', legalComments: 'none', write: false, absWorkingDir: root };
const inner = {}; for (const [id, file] of [['worker-source', 'entry.js'], ['sounds-source', 'sounds.js']]) inner[id] = (await build({ ...common, entryPoints: [`src/worker/${file}`], format: 'iife' })).outputFiles[0].text;
const inlineWorker = { name: 'inline-worker', setup(b) { b.onResolve({ filter: /^(worker|sounds)-source$/ }, (a) => ({ path: a.path, namespace: 'inline' })); b.onLoad({ filter: /.*/, namespace: 'inline' }, (a) => ({ contents: `export default ${JSON.stringify(inner[a.path])}`, loader: 'js' })); } };
const main = await build({ ...common, entryPoints: ['src/main.js'], format: 'iife', plugins: [inlineWorker] });
const font = (file) => readFileSync(at(`node_modules/@fontsource/${file}`)).toString('base64');
const face = (name, weight, file) => `@font-face{font-family:'${name}';font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${font(file)}) format('woff2')}\n`;
const css = face('Saira Stencil One', 400, 'saira-stencil-one/files/saira-stencil-one-latin-400-normal.woff2') + face('IM Fell English', 400, 'im-fell-english/files/im-fell-english-latin-400-normal.woff2') + face('Barlow Semi Condensed', 500, 'barlow-semi-condensed/files/barlow-semi-condensed-latin-500-normal.woff2') + face('Barlow Semi Condensed', 700, 'barlow-semi-condensed/files/barlow-semi-condensed-latin-700-normal.woff2') + readFileSync(at('src/ui/style.css'), 'utf8');
mkdirSync(at('dist'), { recursive: true });
writeFileSync(at('dist/game.js'), `/* My Boxed Universe. Built from src/ with tools/build.mjs. Contains three.js (MIT, see licenses/). */\n${main.outputFiles[0].text}`);
writeFileSync(at('dist/game.css'), css);
console.log(`game.js ${(statSync(at('dist/game.js')).size / 1024).toFixed(0)} KB, game.css ${(css.length / 1024).toFixed(0)} KB`);
