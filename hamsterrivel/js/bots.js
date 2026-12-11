// TEMP stub — replaced by the real bot AI.
(function (root) {
  'use strict';
  const HR = root.HR;
  const Bot = HR.Bot = {};
  Bot.think = function (world, h, p) {
    const f = Object.assign({}, HR.EMPTY_INPUT);
    if (!h) return f;
    p.bs = p.bs || { nJump: 0, t: 0 };
    p.bs.t += HR.C.DT;
    f.mx = 1;
    if (h.hitWall || Math.random() < 0.01) p.bs.nJump++;
    f.jump = true; f.nJump = p.bs.nJump;
    return f;
  };
  Bot.prefersHazard = () => true;
  Bot.choosePlacement = (world, type) => ({ x: world.level.w * 8, y: world.level.spawn.y - 40, rot: 0 });
})(typeof window !== 'undefined' ? window : globalThis);
