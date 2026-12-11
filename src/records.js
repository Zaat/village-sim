/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   records.js — v0.48 (#223): world records, one collapsed card in the Stats tab (no DOM here, no random numbers).
   The records come from what the village already counts: the space firsts (the five missions and the colony), the oldest villager ever alive, the tallest building, the biggest town in
   round numbers, plus the existing Stats records. The new ones are kept in w.stats.rec (inside the stats, so a saved game carries them and an old save starts empty).
   A handful of them are worth a Moment (a new kind of tower, a round population): each of those is announced once, as an 'record' event.
   ========================================================================== */
const REC_TALL = { 6: 'tower', 7: 'high-rise', 8: 'arcology' }, REC_POPS = [1000, 2000, 5000, 10000, 20000, 50000];
const recStore = w => { const S = w.stats; if (!S) return null; return S.rec || (S.rec = { v: 1, oldest: null, tall: 0, tallDay: 0, pops: 0 }) };
function recordsDay(w) {
  const R = recStore(w); if (!R || w.day % 4 !== 0) return;
  if (!R.seen) { R.seen = 1; while (R.pops < REC_POPS.length && w.pop >= REC_POPS[R.pops]) R.pops++; for (const b of w.buildings.values()) if (b.type === 'house' && b.style > R.tall && b.style <= 8) { R.tall = b.style; R.tallDay = w.day; R.tallYear = w.year } }      // a world that is already past these marks does not announce them
  let best = null; for (const v of w.vills) if (v.alive !== false && (!best || v.age > best.age)) best = v;
  if (best && (!R.oldest || best.age > R.oldest.age)) R.oldest = { age: best.age, name: best.name, day: w.day, year: w.year };
  let tall = 0, at = null; for (const b of w.buildings.values()) if (b.type === 'house' && b.style > tall && b.style <= 8) { tall = b.style; at = b }
  if (tall >= 6 && tall > R.tall) { R.tall = tall; R.tallDay = w.day; R.tallYear = w.year; w.emit('record', `A new record: the village raises its first ${REC_TALL[tall]}.`, at ? { at: { x: at.x + 1, y: at.y + 1 } } : undefined); statCount(w, 'record_tall', 1, 'First ' + REC_TALL[tall]) }
  else if (tall > R.tall) { R.tall = tall; R.tallDay = w.day; R.tallYear = w.year }
  while (R.pops < REC_POPS.length && w.pop >= REC_POPS[R.pops]) { const n = REC_POPS[R.pops++]; w.emit('record', `A new record: ${n >= 1000 ? n / 1000 + 'k' : n} people now live in the village.`); statCount(w, 'record_pop', 1, 'Population reached ' + n) }
}
/* the list the card shows: [{ label, text, year }] in the order a reader would want it */
function worldRecords(w) {
  const out = [], R = (w.stats && w.stats.rec) || {}, S = w.space, ys = d => d ? Math.floor((d - 1) / (CFG.DPS * 4)) + 1 : 0, YD = CFG.DPS * 4;
  if (typeof MISSIONS !== 'undefined' && S && S.m) for (const m of MISSIONS) { const r = S.m[m.id]; if (r) out.push({ label: m.name, text: r.year ? 'year ' + r.year : 'day ' + r.day, year: r.year || ys(r.day) }) }
  if (S && S.colonies && S.colonies.length) { const c = S.colonies[0]; out.push({ label: 'First colony', text: c.name + ', year ' + c.year, year: c.year }) }
  if (R.tall >= 6) out.push({ label: 'Tallest building', text: REC_TALL[R.tall], year: R.tallYear || ys(R.tallDay) });
  if (R.oldest) out.push({ label: 'Oldest villager', text: R.oldest.name + ', ' + Math.floor(R.oldest.age / YD) + ' years', year: R.oldest.year });
  return out;
}
