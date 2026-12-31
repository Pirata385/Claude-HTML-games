// Seasons of one day or of three: years stay years, days stay days.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './_world.mjs';
import * as T from '../src/life/calendar.js';
import { HOURS_PER_YEAR, seasonOf } from '../src/life/eras.js';
import { Life } from '../src/life/life.js';
import { dweller } from '../src/life/people.js';
import { culOf } from '../src/life/races.js';
import { FLOWS, rateOf } from '../src/life/living.js';
import { STAY, stays } from '../src/life/nomads.js';
import { dayOf, holds, phaseOf, runDay } from '../src/life/derby.js';
import { Works } from '../src/mortal/heat.js';
import { isShorn, shear, REGROWS } from '../src/mortal/fleece.js';
import { CROPS, ripeOf, sow } from '../src/mortal/fields.js';
import { calledOn, dayOf as dutyDay, hourOf } from '../src/mortal/career.js';
import { ride } from '../src/life/couriers.js';
import { stockOf } from '../src/mortal/trade.js';
import { cleanBox } from '../src/save/file.js';
const long = (f) => () => { T.keepTime(3); try { return f(); } finally { T.keepTime(1); } }, W = makeWorld('moss', 'medium'), box = (o) => cleanBox({ name: 'A', params: { seed: 'a', size: 'small' }, ...o });
test('a box is opened with one or the other, and one from before has seasons of a day', () => { assert.equal(box({}).season, 1); assert.equal(box({ season: 3 }).season, 3); for (const v of [0, 2, 7, '3', null, NaN]) assert.equal(box({ season: v }).season, 1); assert.deepEqual([T.LONG, T.DAYS, T.HOURS, HOURS_PER_YEAR, T.DAY, T.SECS], [1, 4, 96, 96, 0.25, 5760]); T.keepTime(3); assert.deepEqual([T.LONG, T.DAYS, T.HOURS, HOURS_PER_YEAR, T.SECS], [3, 12, 288, 288, 17280]); T.keepTime(undefined); assert.deepEqual([T.LONG, T.HOURS, HOURS_PER_YEAR], [1, 96, 96]); });
test('twelve days, three in each season', long(() => { const S = []; for (let d = 0; d < 12; d++) S.push([seasonOf((d + 0.5) / 12), T.dayOfSeason((d + 0.5) / 12)]); assert.deepEqual(S, [0, 1, 2, 3].flatMap((s) => [1, 2, 3].map((n) => [s, n]))); assert.equal(T.dayIn(5) - T.dayIn(4), 12); assert.equal(T.dayOfSeason(7), 1); }));
test('whoever lives there is as old after ten years as anywhere, and has seen three times as many days', () => {
  const run = (n) => { T.keepTime(n); const l = new Life(W); l.seed({ peoples: 'few', beasts: 'few', hyrans: true }); l.opt.calm = true; let h = 0; while (l.year < 10) { l.advance(8 / T.HOURS); h += 8; } T.keepTime(1); return { l, days: h / 24 }; }, a = run(1), b = run(3); assert.ok(Math.abs(a.days - 40) < 1 && Math.abs(b.days - 120) < 1, `${a.days} ${b.days}`); assert.ok(Math.abs(a.l.months - b.l.months) <= 1, 'the same months have passed');
  const age = (l) => { const t = l.towns[0]; return Array.from({ length: 6 }, (_, i) => { const w = dweller(l, t, i); return [w.name, Math.floor(w.age)].join(); }); }; const A = age(a.l), B = age(b.l); assert.ok(A.filter((q, i) => q === B[i]).length >= 4, `${A} | ${B}`); assert.ok(Math.abs(a.l.population - b.l.population) < a.l.population * 0.15, `${a.l.population} ${b.l.population}`); assert.ok(STAY === 7 && stays);
});
test('what is counted in days takes as many days as before', () => {
  const measure = () => { const o = {}, sheep = { type: 'b', spec: 'sheep', key: 'p4.1' }, shorn = {}; shear(shorn, sheep, 5); let d = 0; while (isShorn(shorn, sheep, 5 + d / T.DAYS) && d < 99) d += 0.25; o.wool = d; const f = { i: 0, k: '', y: 0, w: 0 }; sow(f, 'wheat', 5); d = 0; while (ripeOf(f, 5 + d / T.DAYS) < 1 && d < 99) d += 0.25; o.wheat = d; o.duty = [dutyDay(5.0001 + 2 / T.DAYS) - dutyDay(5.0001), Math.round(hourOf(5 + 7 / T.HOURS))]; o.call = calledOn({ a: 'legion', r: 0, call: 5 }, 5 + 0.6 / T.DAYS) && !calledOn({ a: 'legion', r: 0, call: 5 }, 5 + 0.4 / T.DAYS); const w = new Works(); void w; return o; }; const a = measure(); T.keepTime(3); const b = measure(); T.keepTime(1); assert.deepEqual(a, b); assert.ok(Math.abs(a.wool - REGROWS) <= 0.25); assert.ok(Math.abs(a.wheat - CROPS.wheat.hours / 24) <= 0.3);
});
test('a courier needs as many hours for the same road', () => { const go = () => { const l = new Life(W); l.seed({ peoples: 'many', beasts: 'none', epoch: 3 }); for (let i = 0; i < 60; i++) l.advance(1 / 12); for (const t of l.towns) l.ensure(t); for (const a of l.towns) for (const b of l.towns) if (a !== b) { const r = ride(l, a, b); if (r) return [(r.y1 - r.y0) * T.HOURS, Math.hypot(a.x - b.x, a.z - b.z)]; } return null; }; const a = go(); T.keepTime(3); const b = go(); T.keepTime(1); assert.ok(a && b); const pace = (q) => q[1] / q[0]; assert.ok(pace(b) > pace(a) * 0.5 && pace(b) < pace(a) * 2, `${pace(a)} ${pace(b)}`); });
test('merchants have something new every morning, not once in a season', long(() => { const p = { key: 'k3', job: 'trader' }, S = (y) => JSON.stringify(stockOf(null, p, 3, y)); let n = 0; for (let d = 0; d < 11; d++) if (S((d + 0.2) / 12) !== S((d + 1.2) / 12)) n++; assert.ok(n > 6, `${n}`); assert.equal(S(0.2 / 12), S(0.8 / 12)); }));
test('the Hyrans run once in summer and once in autumn, on the first day of the season', long(() => { assert.deepEqual(Array.from({ length: 24 }, (_, d) => d).filter(runDay), [3, 6, 15, 18]); const l = new Life(W); l.seed({ peoples: 'few', beasts: 'none', hyrans: true }); for (let i = 0; i < 72; i++) l.advance(1 / 36); const t = l.towns.find((q) => q.cul === culOf('hyran')); assert.ok(holds(t)); assert.ok(t.run && runDay(t.run.d) && dayOf(l) - t.run.d <= 12); let n = 0; for (let d = dayOf(l) + 1; d < dayOf(l) + 13; d++) { l.clock = () => 14; const was = l.year; l.year = (d + 1e-4 - 1 / 24) / 12; if (phaseOf(l, t, 14) === 'gather') n++; l.year = was; l.clock = null; } assert.equal(n, 2); }));
test('a season and a year take no longer to look at', () => { const secs = (i) => 60 * (i === 3 ? T.HOURS / 4 : T.HOURS) / rateOf(i), a = [3, 4].map(secs), day = rateOf(1); assert.deepEqual(a, [12, 2.5]); T.keepTime(3); assert.deepEqual([3, 4].map(secs), a); assert.equal(rateOf(1), day); assert.equal(rateOf(2), FLOWS[2].rate); T.keepTime(1); });
