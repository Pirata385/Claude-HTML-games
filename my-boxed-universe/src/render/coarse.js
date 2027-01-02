const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// The far body: fewer rings and sides, the colours of the flank instead of those nobody sees.
export const coarse = (g) => ({ ...g, rings: (g.rings || 1) * 0.5, sides: 5, head: { ...g.head, sides: 4 }, col: { ...g.col, ...(g.col.side ? { belly: mix(g.col.belly || g.col.side, g.col.side, 0.6), back: mix(g.col.back, g.col.side, 0.35) } : {}) }, parts: (g.parts || []).filter((p) => !p.fine).map((p) => (p.k === 'bell' ? { ...p, n: 5 } : p.k === 'crawlers' ? { ...p, n: 3 } : p)) });
