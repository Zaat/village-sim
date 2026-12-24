/* v0.56 (#392, #393, #395): ages in years, the quarry pit off the roads, six records */
const { loadSim, loadCheckpoint } = require('./lib');
const S = loadSim('World,CFG,TERR,recordsDay,worldRecords,statsRecords,hillFind,hillDay,deserializeWorld');
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++ };
const w = loadCheckpoint(S, 'late_y105');
while (w.day % 4) w.step(); S.recordsDay(w);
const rec = S.worldRecords(w), old = rec.find(r => r.label === 'Oldest villager'), years = Math.floor(w.stats.rec.oldest.age * S.CFG.LIFE_BASE / (S.CFG.DPS * 4));
ok(old && old.text.endsWith(', ' + years + ' years'), 'the oldest villager is given in years: ' + (old && old.text));
ok(rec.every(r => !/\b(day|year) \d/.test(r.text)), 'world records use Y dates');
const R = S.statsRecords(w); ok(R.length === 6, 'six records: ' + R.map(r => r.label).join(', '));
const at = S.hillFind(w, 'quarry');
if (at) { w.road[(at.y + 2) * S.CFG.W + at.x + 2] = 1; const b = S.hillFind(w, 'quarry'); ok(!b || b.x !== at.x || b.y !== at.y, 'no pit where a road runs') } else ok(true, 'no free rock for a pit in this world');
w.hill = { works: [{ kind: 'quarry', x: 10, y: 10, w: 6, h: 5 }], next: 0 }; w.road[12 * S.CFG.W + 12] = 2; S.hillDay(w);
ok(w.road[12 * S.CFG.W + 12] === 0, 'an older pit clears the road across it');
process.exit(bad ? 1 : 0);
