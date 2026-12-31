// The work itself, free of any worker plumbing, so that it can also run on the page when workers are not available.
import { generateMacro, sketchOf } from '../world/worldgen.js';
import { World } from '../world/world.js';
import { Edits } from '../world/edits.js';
import { Deep } from '../world/deep.js';
import { Marks } from '../life/marks.js';
import { buildTile, forget } from '../terrain/tile.js';
import { previewFrom, previewOf } from '../terrain/preview.js';
const buffers = (o) => { const l = []; for (const v of Object.values(o)) if (v && v.buffer instanceof ArrayBuffer) l.push(v.buffer); return l; };
export function makeHandler(post) {
  let world = null, epoch = 0, marks = new Marks();
  return (m) => {
    if (m.t === 'gen') {
      const N = 0; const macro = generateMacro(m.params, (name, H, bio) => { const n = Math.round(Math.sqrt(H.length)), z = m.size, p = previewFrom(H, n, z.side, z.relief, bio); post({ t: 'stage', name, preview: p, epoch: m.epoch }, buffers(p)); });
      post({ t: 'macro', macro, epoch: m.epoch }, []); void N;
    } else if (m.t === 'world') { const e = new Edits(); e.apply(m.patch); world = new World(m.macro, e); if (m.deep) world.deep = new Deep(m.deep); world.marks = marks = new Marks(); if (m.marks) marks.setAll(m.marks); epoch = m.epoch;
    } else if (m.t === 'sketch') { const s = sketchOf(m.params, m.n); post({ t: 'sketch', id: m.id, map: s }, buffers(s));
    } else if (m.t === 'patch') { if (world) { world.edits.apply(m.patch); } 
    } else if (m.t === 'marks') { marks.setAll(m.list);
    } else if (m.t === 'preview') { const p = previewOf(world); post({ t: 'preview', preview: p, epoch }, buffers(p));
    } else if (m.t === 'tile') {
      if (!world || m.epoch !== epoch) { post({ t: 'tile', key: m.key, tile: null, epoch: m.epoch }, []); return; }
      const t = buildTile(world, m.lvl, m.ix, m.iz, m.opt), l = buffers(t); if (t.water) l.push(t.water.pos.buffer, t.water.idx.buffer); t.stamp = m.stamp; t.opt = m.opt; post({ t: 'tile', key: m.key, tile: t, epoch }, l);
    } else if (m.t === 'rest') forget();
    else if (m.t === 'drop') world = null;
  };
}
