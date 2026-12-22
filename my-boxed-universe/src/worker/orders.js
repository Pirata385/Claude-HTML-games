// Maps that were asked for and have not come yet. Several may be under way: whoever looks at one planet after another asks
// for each of them, and may come back to the first before it is done.
import { sizeOf } from '../world/worldgen.js';
export class Orders {
  constructor(send) { this.send = send; this.open = new Map(); this.last = 0; }
  get busy() { return this.open.size > 0; }
  ask(params) { const epoch = ++this.last; return new Promise((ok, no) => { const job = { t: 'gen', params, size: sizeOf(params.size), epoch }; this.open.set(epoch, { ok, no, job }); this.send(job); }); }
  done(epoch, macro) { const o = this.open.get(epoch); if (!o) return false; this.open.delete(epoch); o.ok(macro); return true; }
  fail(epoch, error) { const o = this.open.get(epoch); if (!o) return false; this.open.delete(epoch); o.no(error); return true; }
  // The workers were lost and new ones took over.
  again() { for (const o of this.open.values()) this.send(o.job); return this.busy; }
}
