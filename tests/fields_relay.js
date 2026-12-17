'use strict';
/* v0.52 (#236): fields keep the look of the age they were laid out in; when the age moves on the council re-lays the oldest first, a few every season, for a little wood. And the shared look helper. */
const { loadSim, loadCheckpoint } = require('./lib');
const S = loadSim('deserializeWorld,CFG,farmTier,eraBuilt,techEra');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m) } };
ok(S.farmTier(0) === 0 && S.farmTier(3) === 1 && S.farmTier(5) === 2 && S.farmTier(7) === 2 && S.farmTier(8) === 3 && S.farmTier(10) === 3, 'four field looks by age');
const w = loadCheckpoint(S, 'late_y105'), F = w.of('farm'); F.forEach((f, i) => { f.builtEra = i % 2 ? 2 : 6 });
const old = () => w.of('farm').filter(f => S.farmTier(S.eraBuilt(w, f)) < S.farmTier(S.techEra(w))).length, n0 = old();
ok(n0 === F.length && n0 > 40, 'all old fields are old: ' + n0);
w.stock.wood = 400; for (let i = 0; i < S.CFG.TPD * S.CFG.DPS * 2; i++) { w.step(); if (w.stock.wood < 300) w.stock.wood = 300 }
const n1 = old(); ok(n1 < n0 - 10, 'the council re-laid fields: ' + n0 + ' -> ' + n1);
ok(w.of('farm').filter(f => f.relaid).every(f => f.builtEra === S.techEra(w)), 'a re-laid field takes the look of the present age');
console.log(fails ? fails + ' failed' : 'fields relay ok'); process.exit(fails ? 1 : 0);
