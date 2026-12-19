// End-to-end check of the game page (Playwright + Chromium), over http:// (Web Worker) and file:// (the
// simulation runs on the main thread). Run: node tests/e2e.mjs
import { createRequire } from 'module';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'tests', 'out');
fs.mkdirSync(OUT, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const failures = [];

async function run(label, url, expectHost) {
  const fail = (m) => failures.push(`[${label}] ${m}`);
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  const step = async (name, fn) => { try { await fn(); } catch (e) { fail(`${name}: ${String(e.message || e).split('\n')[0]}`); } };
  const app = (expr) => page.evaluate(expr);

  await page.goto(url);
  await step('diálogo de novo mundo abre', () => page.waitForSelector('#dlgNew[open]', { timeout: 20000 }));
  await step('cria mundo', async () => {
    await page.click('#presetList button[data-preset="terra-atual"]');
    await page.selectOption('#newForm select[name=level]', '4');
    await page.fill('#newForm input[name=spin]', '1');
    await page.click('#btnCreate');
    await page.waitForFunction(() => window.lifeApp && window.lifeApp.grid && window.lifeApp.snap, null, { timeout: 60000 });
  });
  const host = await app(() => window.lifeApp && window.lifeApp.host.kind);
  if (host !== expectHost) fail(`simulação rodando em "${host}", esperado "${expectHost}"`);

  await step('canvas não vazio', async () => {
    const px = await app(() => {
      const a = window.lifeApp, r = a.renderer;
      r.render(a.cam, a.view(performance.now()));
      const gl = r.gl, c = r.canvas, out = [];
      for (const [fx, fy] of [[0.5, 0.5], [0.45, 0.55], [0.55, 0.45]]) { const p = new Uint8Array(4); gl.readPixels(Math.round(c.width * fx), Math.round(c.height * fy), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); out.push(p[0] + p[1] + p[2]); }
      return out;
    });
    if (!(Math.max(...px) > 30)) throw new Error('planeta não aparece no centro: ' + px);
  });

  await step('velocidade avança o relógio', async () => {
    const t0 = await app(() => window.lifeApp.snap.t);
    await page.click('#speeds button[data-speed="5"]');
    await page.waitForFunction((t) => window.lifeApp.snap.t > t + 10 * 86400, t0, { timeout: 15000 });
  });

  await step('clique abre o inspetor', async () => {
    await page.click('#speeds button[data-speed="0"]');
    await page.mouse.click(640, 400);
    await page.waitForFunction(() => document.querySelector('#tab-regiao.on') && /Temperatura/.test(document.querySelector('#tab-regiao').textContent), null, { timeout: 10000 });
  });

  await step('pausado, redimensionar a janela redesenha a imagem', async () => {
    await page.setViewportSize({ width: 1000, height: 700 });
    await page.waitForTimeout(400);
    const w = await app(() => window.lifeApp.renderer.canvas.width);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.waitForTimeout(400);
    if (w !== 1000) throw new Error('canvas com ' + w + ' px de largura depois de redimensionar para 1000');
  });

  await step('ferramenta aquecer aplica e explica', async () => {
    await page.click('#toolList button[data-tool="aquecer"]');
    await page.mouse.move(600, 380); await page.mouse.click(600, 380);
    await page.waitForFunction(() => [...document.querySelectorAll('.toast')].some((t) => /Aquecimento/.test(t.textContent)), null, { timeout: 10000 });
    await page.keyboard.press('Escape');
  });

  await step('mapas trocam a legenda', async () => {
    await page.click('#mapList button[data-map="temp"]');
    const u = await page.textContent('#legUnit');
    if (!/°C/.test(u)) throw new Error('legenda: ' + u);
    await page.screenshot({ path: path.join(OUT, `e2e-${label}-temp.png`) });
    await page.click('#mapList button[data-map="visual"]');
  });

  await step('salvar e carregar pela interface', async () => {
    await page.waitForFunction(() => window.lifeApp.speed === 0);
    await page.waitForTimeout(300);
    const t0 = await app(() => window.lifeApp.snap.t);
    await page.click('.menu button[data-act="saves"]');
    await page.fill('#saveName', 'Teste e2e');
    await page.click('#btnSave');
    await page.waitForFunction(() => [...document.querySelectorAll('#slotList li b')].some((b) => b.textContent === 'Teste e2e'), null, { timeout: 15000 });
    await page.click('#dlgSaves button[data-close]');
    await page.click('#speeds button[data-speed="6"]');
    await page.waitForFunction((t) => window.lifeApp.snap.t > t + 86400 * 30, t0, { timeout: 15000 });
    await page.click('#speeds button[data-speed="0"]');
    await page.click('.menu button[data-act="saves"]');
    const btn = page.locator('#slotList li', { hasText: 'Teste e2e' }).locator('button[data-do="load"]');
    await btn.click();
    await page.waitForFunction((t) => window.lifeApp.snap && window.lifeApp.snap.t === t && window.lifeApp.speed === 0, t0, { timeout: 30000 });
  });

  await page.screenshot({ path: path.join(OUT, `e2e-${label}.png`) });
  if (errors.length) fail('erros no console: ' + errors.slice(0, 3).join(' | '));
  await page.close();
}

await run('http', `http://localhost:${server.address().port}/index.html`, 'worker');
await run('file', pathToFileURL(path.join(ROOT, 'index.html')).href, 'local');
await browser.close();
server.close();
if (failures.length) { console.log('FALHOU:\n- ' + failures.join('\n- ')); process.exit(1); }
console.log('ok (http com worker, file:// na thread principal)');
