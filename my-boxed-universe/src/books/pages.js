// From a book to its pages: the text is broken into lines and the lines into pages, by whoever can measure them (a canvas on
// screen, plain counting in the tests). Page 0 is the title page; what is drawn on a page is one row for each line.
//   row: { y, k: 't' text, 'h' heading, 'q' set apart, 'v' verse, s: the words, w: how far the line is stretched, x }, or { k: 'p', ... } a picture
export const PAGE = { w: 1000, h: 1420, in: 112, out: 104, top: 128, foot: 150 }; // in the units of a page: margins at the back, at the edge, above and below
export const TYPE = { c: { size: 176, lead: 140 }, t: { size: 53, lead: 69 }, h: { size: 62, lead: 82 }, q: { size: 50, lead: 66 }, v: { size: 51, lead: 70 } };
// measure(text, kind) in page units. Returns [{ rows, at: marks on this page }]
export function layOut(blocks, measure) {
  const tall = (b) => (b.p === 'map' ? 640 : 400), W = PAGE.w - PAGE.in - PAGE.out, H = PAGE.h - PAGE.top - PAGE.foot, out = []; let page = { rows: [], at: [] }, y = 0; const turn = () => { if (page.rows.length) out.push(page); page = { rows: [], at: [] }; y = 0; }, room = (h) => y + h <= H;
  /* first: how far the first line stands in, big: a large first letter takes this much from the first two */ const lines = (text, k, first, wide, big = 0) => { const o = []; let l = '', n = 0; for (const w of text.split(' ')) { const s = l ? `${l} ${w}` : w; if (l && measure(s, k) > wide - (n ? 0 : first) - (n < 2 ? big : 0)) { o.push([l, true]); l = w; n++; } else l = s; } if (l) o.push([l, false]); return o; };
  let fresh = true, begun = false; for (const [i, b] of blocks.entries()) { const next = blocks[i + 1];
    if (b.h) { const L = lines(b.h, 'h', 0, W); if (page.rows.length && (b.new === 2 || (b.new && y > H * 0.42))) turn(); if (!room((page.rows.length ? 46 : 0) + L.length * TYPE.h.lead + (next && next.p ? tall(next) + 60 : TYPE.t.lead * 2.4))) turn(); if (page.rows.length) y += 46; for (const [s] of L) { page.rows.push({ k: 'h', y, s }); y += TYPE.h.lead; } y += 10; fresh = true; continue; }
    if (b.p) { const h = tall(b); if (!room(h + 34)) turn(); if (page.rows.length) y += 16; page.rows.push({ ...b, k: 'p', y, h }); y += h + 26; fresh = true; continue; }
    if (b.q) { const L = lines(b.q, 'q', 0, W * 0.82); if (!room(40 + L.length * TYPE.q.lead)) turn(); if (page.rows.length) y += 40; for (const [s] of L) { page.rows.push({ k: 'q', y, s }); y += TYPE.q.lead; } y += 12; continue; }
    if (b.v) { const L = b.v.flatMap((s) => lines(s, 'v', 0, W - 60).map(([q], n) => [q, n])); if (!room(Math.min(L.length, 5) * TYPE.v.lead)) turn(); for (const [s, n] of L) { if (!room(TYPE.v.lead)) turn(); page.rows.push({ k: 'v', y, s, x: n ? 100 : 40 }); y += TYPE.v.lead; } y += 34; continue; }
    const cap = !begun && fresh && /^[A-Z]\w/.test(b.t) && b.t.length > 150 ? b.t[0] : '', big = cap ? Math.max(90, measure(cap, 'c')) + 14 : 0, first = fresh ? 0 : 46, L = lines(cap ? b.t.slice(1) : b.t, 't', first, W, big); begun = true; if (b.at) page.at.push(b.at);
    L.forEach(([s, full], n) => { /* no line stands alone at the foot or at the head of a page */ const rest = L.length - n; if (!room(TYPE.t.lead) || (n === 0 && rest > 1 && !room(TYPE.t.lead * 2)) || (rest === 2 && L.length > 2 && !room(TYPE.t.lead * 2))) { turn(); if (b.at && !page.at.includes(b.at)) page.at.push(b.at); } const x = (n ? 0 : first) + (n < 2 ? big : 0); page.rows.push({ k: 't', y, s, x, w: full ? W - x : 0, ...(cap && !n ? { cap } : {}) }); y += TYPE.t.lead; }); fresh = false;
  }
  turn(); return out;
}
// Plain counting, for whoever has no canvas: the letters of the book are about so wide.
export const counted = (s, k) => s.length * TYPE[k].size * 0.405;
// What somebody hears who has the page read aloud.
export const spoken = (p) => p.rows.map((q) => (q.k === 'p' ? '' : (q.cap || '') + q.s)).filter(Boolean).join(' ').replace(/(?:\u2593+ ?)+/g, '… ');
