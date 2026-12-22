import { makeHandler } from './jobs.js';
const handle = makeHandler((m, transfer) => self.postMessage(m, transfer));
self.onmessage = (e) => { try { handle(e.data); } catch (err) { self.postMessage({ t: 'error', message: String((err && err.stack) || err), key: e.data.key, epoch: e.data.epoch }); } };
