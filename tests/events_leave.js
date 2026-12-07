'use strict';
/* v0.44: fire text names up to three people, then counts them by age (#219); departures are counted per year and shown on the Years card (#220) */
const { loadSim } = require('./lib');
const S = loadSim('World,CFG,whoWord,evYears,departVillager,periodSummary,fire');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m) } };
const w = new S.World(12); for (let i = 0; i < S.CFG.TPD * S.CFG.DPS * 3; i++) w.step();
const vs = w.vills.slice(); ok(vs.length >= 6, 'enough villagers');
ok(S.whoWord(w, []) === '', 'nobody: no text'); ok(S.whoWord(w, [vs[0].id]) === vs[0].name, 'one person by name');
ok(S.whoWord(w, vs.slice(0, 3).map(v => v.id)).split(',').length === 2 && /and /.test(S.whoWord(w, vs.slice(0, 3).map(v => v.id))), 'three by name');
const many = S.whoWord(w, vs.slice(0, 5).map(v => v.id)); ok(/^5 people \(/.test(many) && !vs.slice(0, 5).some(v => many.includes(v.name)), 'five as a count with ages, no names: ' + many);
const y0 = S.evYears(w)[0]; ok(y0.left === 0, 'no one has left yet');
const gone = vs.filter(v => !v.isChild()).slice(0, 4); for (const v of gone) S.departVillager(w, v);
const y1 = S.evYears(w)[0]; ok(y1.left === 4, 'four departures counted on the year row: ' + y1.left);
ok(S.periodSummary(w, 1, w.day).left === 4, 'the run summary counts them too');
console.log(fails ? fails + ' failed' : 'events_leave ok'); process.exit(fails ? 1 : 0);
