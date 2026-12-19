// Web Worker entry: loads the simulation scripts and runs the step loop off the main thread.
/* global importScripts, LIFE */
importScripts('core.js', 'grid.js', 'noise.js', 'atmosphere.js', 'worldgen.js', 'climate.js', 'hydro.js', 'geology.js',
  'ledger.js', 'scheduler.js', 'tools.js', 'serialize.js', 'runtime.js');

const rt = new LIFE.Runtime((msg, transfer) => self.postMessage(msg, transfer || []));
self.onmessage = (e) => rt.handle(e.data);

// Zero-delay loop through a MessageChannel (setTimeout(0) is clamped to 4 ms); idle when paused.
const ch = new MessageChannel();
function loop() {
  const running = rt.tick(14);
  if (running) ch.port2.postMessage(0); else setTimeout(loop, 30);
}
ch.port1.onmessage = loop;
self.postMessage({ type: 'boot' });
loop();
