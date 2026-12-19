// Renderer check (Playwright + Chromium): every map mode draws a planet, modes change the image, picking
// returns a cell, and the console stays free of errors. Screenshots go to tests/out/ (git-ignored).
// Run: node tests/render-check.mjs
import { createRequire } from 'module';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'tests', 'out');
fs.mkdirSync(OUT, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mjs': 'text/javascript' };
const server = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const port = server.address().port;

const fail = [];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 480 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`http://localhost:${port}/tests/render.html?preset=terra-atual&level=4&spin=2`);
await page.waitForFunction(() => window.renderReady === true || false, null, { timeout: 60000 }).catch(() => fail.push('página não ficou pronta'));

const modes = ['visual', 'temp', 'pres', 'umid', 'chuva', 'agua', 'gelo', 'relevo', 'geo', 'insol', 'vento', 'nuvens'];
const centre = {};
for (const m of modes) {
  centre[m] = await page.evaluate((mm) => window.draw(mm, { wind: mm === 'vento', cell: mm === 'visual' ? 100 : null, brush: 0.15 }), m);
  await page.screenshot({ path: path.join(OUT, `render-${m}.png`) });
  const [r, g, b] = centre[m];
  if (r + g + b < 15) fail.push(`modo ${m}: centro do planeta escuro (${centre[m]})`);
}
const distinct = new Set(Object.values(centre).map((c) => c.slice(0, 3).join(','))).size;
if (distinct < 6) fail.push(`os modos mudam pouco a imagem (${distinct} cores distintas no centro)`);
// close-up near the surface (horizon tilt) and the night side
await page.evaluate(() => window.draw('visual', { dist: 1.25, pitch: 0.2 }));
await page.screenshot({ path: path.join(OUT, 'render-perto.png') });
await page.evaluate(() => window.draw('visual', { dist: 3.4, yaw: 0.6 + Math.PI, pitch: 0.3 }));
await page.screenshot({ path: path.join(OUT, 'render-noite.png') });
await page.evaluate(() => window.draw('visual', { dist: 3.4, yaw: 0.6, pitch: 0.35 }));
const cell = await page.evaluate(() => window.pickAt(320, 240));
if (!(cell >= 0)) fail.push('clique no centro não encontrou célula');
const miss = await page.evaluate(() => window.pickAt(3, 3));
if (miss !== -1) fail.push('clique fora do planeta retornou célula');
if (errors.length) fail.push('erros no console: ' + errors.slice(0, 3).join(' | '));

await browser.close();
server.close();
console.log(`modos: ${modes.length}, cores distintas no centro: ${distinct}, célula no centro: ${cell}`);
if (fail.length) { console.log('FALHOU:\n- ' + fail.join('\n- ')); process.exit(1); }
console.log('ok');
