// Draws android/icon.svg in every size the Android app needs: node tools/icon.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '../android'), { chromium } = createRequire(import.meta.url)('playwright'), svg = readFileSync(join(root, 'icon.svg'), 'utf8');
const b = await chromium.launch(), p = await b.newPage();
// ic_front lies on the colour of the night (res/mipmap-anydpi-v26). ic_launcher is for launchers before Android 8: the inner part, on a ground of its own.
for (const [d, k] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) for (const [name, s, box, css] of [['ic_front', 108 * k, '0 0 108 108', ''], ['ic_launcher', 48 * k, '18 18 72 72', 'background:#04090f;border-radius:20%']]) {
  await p.setViewportSize({ width: s, height: s }); await p.setContent(`<style>body{margin:0}svg{display:block;width:${s}px;height:${s}px;${css}}</style>${svg.replace('0 0 108 108', box)}`); await p.screenshot({ path: join(root, `res/mipmap-${d}/${name}.png`), omitBackground: true });
}
await b.close(); console.log('android/res/mipmap-*');
