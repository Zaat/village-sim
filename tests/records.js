'use strict';
/* v0.48 (#223): world records: space firsts, oldest villager, tallest building, round populations (announced once), kept in the saved stats; an old save starts empty */
const { loadSim, loadCheckpoint } = require('./lib');
const S = loadSim('World,CFG,MISSIONS,SP,recordsDay,worldRecords,serializeWorld,deserializeWorld');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m) } };
const w = loadCheckpoint(S, 'late_y105'); delete (w.stats || {}).rec; if (w.space) delete w.space.m;
ok(!S.worldRecords(w).some(r => /rocket/i.test(r.label)), 'no space record before a launch');
S.SP(w).m.rocket = { day: 40, year: 3, tick: 1 }; S.SP(w).m.crew = { day: 900, year: 20, tick: 1 };
while (w.day % 4 !== 0) w.tick += S.CFG.TPD; S.recordsDay(w); ok(w.ev.list.filter(e => /A new record/.test(e.s || '')).length === 0, 'a world already past the marks announces nothing'); w.stats.rec.pops = 0; w.stats.rec.tall = 0; const nEv = w.ev.list.length; S.recordsDay(w);
const R = w.stats.rec, L = S.worldRecords(w); ok(R && R.oldest && R.oldest.age > 0, 'the oldest villager is kept');
ok(L.some(r => r.label === 'Sounding rocket') && L.some(r => r.label === 'First crewed flight'), 'the missions show as records: ' + L.map(r => r.label).join());
ok(L.some(r => r.label === 'Oldest villager'), 'oldest villager listed');
ok(w.ev.list.length > nEv || R.pops > 0, 'a round population is announced once'); const n1 = w.ev.list.filter(e => /A new record/.test(e.s || '')).length; S.recordsDay(w); ok(w.ev.list.filter(e => /A new record/.test(e.s || '')).length === n1, 'nothing is announced twice');
ok(w.ev.list.some(e => /A new record/.test(e.s || '') && e.t === 2), 'a record is a big event (a Moment)');
const w2 = S.deserializeWorld(JSON.parse(JSON.stringify(S.serializeWorld(w)))); ok(w2.stats.rec && w2.stats.rec.oldest && w2.stats.rec.oldest.age === R.oldest.age, 'records survive a save');
delete w2.stats.rec; S.recordsDay(w2); ok(w2.stats.rec, 'an old save starts its records fresh');
console.log(fails ? 'records: ' + fails + ' failed' : 'records ok'); process.exit(fails ? 1 : 0);
