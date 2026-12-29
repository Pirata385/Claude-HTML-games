// Puts the first picture of the opening into index.html, where it stands until the game has loaded: node tools/opening.mjs
// Run it after `npm run build` when the basement, the box or the first moment of src/basement/intro.js looks different.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright'), page = new URL('../index.html', import.meta.url);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1300, height: 520 } }); await p.goto(page.href); await p.waitForFunction(() => window.__mbu && __mbu.mode === 'intro');
// As wide as any screen: the opening is framed by the height, so what is cut off at the sides is what a narrower one does not see.
const url = await p.evaluate(async () => { const a = __mbu; a.loop = () => {}; a.settings.pixels = 'normal'; a.gfx.resize(); a.intro.t = 0; a.tick(0); const c = new OffscreenCanvas(a.gfx.w, a.gfx.h); c.getContext('2d').drawImage(a.gfx.canvas, 0, 0); const q = new Uint8Array(await (await c.convertToBlob({ type: 'image/webp', quality: 0.72 })).arrayBuffer()); let t = ''; for (const v of q) t += String.fromCharCode(v); return `data:image/webp;base64,${btoa(t)}`; });
await b.close(); const s = readFileSync(page, 'utf8'), n = s.replace(/(#boot \{[^}]*?url\()[^)]*\)/, (_, k) => `${k}${url})`); if (!n.includes(url)) throw new Error('no place for the picture in index.html'); writeFileSync(page, n); console.log(`index.html, the picture takes ${(url.length / 1024).toFixed(0)} KB`);
