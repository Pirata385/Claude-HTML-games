// Copies the built game into desktop/app/, which is what goes inside the .exe. Run `npm run build` in the game folder first when src/ changed.
import { cpSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), game = join(here, '..'), out = join(here, 'app');
const version = (dir) => JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).version;
if (version(here) !== version(game)) throw new Error(`desktop is ${version(here)} but the game is ${version(game)}: set the same version in desktop/package.json`);
rmSync(out, { recursive: true, force: true });
for (const part of ['index.html', 'dist', 'licenses']) cpSync(join(game, part), join(out, part), { recursive: true });
console.log('desktop/app/ is ready');
