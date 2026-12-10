'use strict';
/* v0.44 (#221): a district counts as having a square when one is built or planned within reach, so neighbouring districts do not each book another */
const { loadSim } = require('./lib');
const S = loadSim('squareCovered,DESIGN');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m) } };
const d = { cx: 100, cy: 60 }, w = { buildings: new Map(), bps: [] };
ok(!S.squareCovered(w, d), 'no square anywhere: not covered');
w.buildings.set(1, { type: 'plaza', x: 114, y: 60 }); ok(S.squareCovered(w, d), 'a square placed at a side site 14 tiles away covers the district (it did not before)');
w.buildings.clear(); w.bps.push({ type: 'plaza', x: 90, y: 66 }); ok(S.squareCovered(w, d), 'a planned square counts');
w.bps.length = 0; w.buildings.set(2, { type: 'plaza', x: 140, y: 60 }); ok(!S.squareCovered(w, d), 'a square 40 tiles off does not cover it');
w.buildings.set(3, { type: 'market', x: 101, y: 60 }); ok(!S.squareCovered(w, d), 'a market is not a square');
console.log(fails ? fails + ' failed' : 'design_square ok'); process.exit(fails ? 1 : 0);
