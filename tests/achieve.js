'use strict';
/* v0.50 (#287, #284): achievements. Each is earned once and keeps its year, an old save starts with what it already has and says nothing, the two tiers worth a Moment announce themselves, and saves keep the list. */
const { loadSim, loadCheckpoint } = require('./lib');
const S = loadSim('World,CFG,TECHS,FINAL_IDS,SPACE,SP,achieveDay,achGot,ACH,ACH_BY,achTierLines,evTotal,techEra,serializeWorld,deserializeWorld,victory');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m) } };
/* day is read from the tick (day = tick/1200 + 1); move forward only, to the next day the check runs on (day % 4 === 1) */
const at = (w, d) => { d = Math.max(d, w.day + 1); while (d % 4 !== 1) d++; w.tick = (d - 1) * 1200 + 10 };
const step = (w, n) => { for (let i = 0; i < n; i++) { w.tick += 1200; S.achieveDay(w) } };
/* ids are unique and each has the words the Stats list needs */
{ const ids = new Set(S.ACH.map(a => a.id)); ok(ids.size === S.ACH.length && S.ACH.length >= 20 && S.ACH.every(a => a.name && a.text && a.g && typeof a.test === 'function'), 'the list is well formed: ' + S.ACH.length) }
/* an old game starts with what it has and says nothing */
{ const w = loadCheckpoint(S, 'late_y105'); const ev = []; const em = w.emit; w.emit = function (t, ...r) { ev.push(t); return em.apply(this, [t, ...r]) }; at(w, w.day + 1); S.achieveDay(w); const n = S.achGot(w).length;
  ok(n >= 6, 'an old game has earned several already: ' + n); ok(!ev.includes('achieve') && !ev.includes('record'), 'and says nothing about them'); at(w, w.day + 4); S.achieveDay(w); ok(S.achGot(w).length === n, 'nothing is earned twice'); }
/* a new one is earned once, with its year, and announced */
{ const w = loadCheckpoint(S, 'late_y105'); at(w, w.day + 1); S.achieveDay(w); const ev = []; const em = w.emit; w.emit = function (t, ...r) { ev.push([t, r[0]]); return em.apply(this, [t, ...r]) };
  w.stats.ach.got = w.stats.ach.got.filter(g => g.id !== 'trips'); const wasTrips = S.ACH_BY.trips.test(w); at(w, w.day + 4); S.achieveDay(w);
  ok(wasTrips, 'the late checkpoint has made ten trading trips'); if (wasTrips) { ok(S.achGot(w).some(g => g.id === 'trips' && g.year === w.year), 'earned with its year'); ok(ev.some(e => e[0] === 'achieve' && /trading road/i.test(e[1])), 'announced as an achievement') } }
/* all knowledge is a Moment (a record) and a tier line in the ending report */
{ const w = loadCheckpoint(S, 'late_y105'); at(w, w.day + 1); S.achieveDay(w); for (const id of Object.keys(S.TECHS)) w.tech.known[id] = true; const ev = []; const em = w.emit; w.emit = function (t, ...r) { ev.push([t, r[0]]); return em.apply(this, [t, ...r]) };
  at(w, w.day + 4); S.achieveDay(w); ok(S.achGot(w).some(g => g.id === 'all_knowledge'), 'every technology known: All knowledge'); ok(ev.some(e => e[0] === 'record' && /every technology/.test(e[1])), 'a Moment for it'); ok(S.achTierLines(w).some(l => /^All knowledge, year /.test(l)), 'and a line in the ending report') }
/* first to the stars: the victory gives the tier, second gives its own */
for (const second of [false, true]) { const w = loadCheckpoint(S, 'late_y105'); at(w, w.day + 1); S.achieveDay(w); const sp = S.SP(w); sp.mine = { day: w.day, year: w.year, second }; at(w, w.day + 4); S.achieveDay(w);
  const ids = S.achGot(w).map(g => g.id); ok(ids.includes(second ? 'second_stars' : 'first_stars') && !ids.includes(second ? 'first_stars' : 'second_stars'), 'stars tier, second=' + second); ok(S.achTierLines(w).some(l => /stars, year /.test(l)), 'ending line, second=' + second) }
/* the list is saved with the world */
{ const w = loadCheckpoint(S, 'late_y105'); at(w, w.day + 1); S.achieveDay(w); const n = S.achGot(w).length; const w2 = S.deserializeWorld(JSON.parse(JSON.stringify(S.serializeWorld(w)))); ok(S.achGot(w2).length === n && w2.stats.ach.seeded, 'a save keeps the list') }
console.log(fails ? fails + ' failed' : 'achieve ok'); process.exit(fails ? 1 : 0);
