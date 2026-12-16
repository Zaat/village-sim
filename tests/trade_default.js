// v0.50 (#299): the council's default for a trading voyage. A clearly good voyage (ratio of 3 or more) is sent even when the village is only mildly keen; a poor one or a wary village still waits
const L = require('./lib'); const S = L.loadSim('World,CFG,deserializeWorld,proposeTrip,tradeAppetite,NEIGH_KINDS,relLabel,money');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m) } };
const w = L.loadCheckpoint(S, 'late_y105'), n = w.neigh[0]; let got = null; S.ask = (w_, req) => { got = req; return true };
const plan = ratio => ({ n, label: 'cargo boat', sell: { wood: 10 }, buy: { food: 10 }, net: 20, gain: 30, days: 5, ratio, cb: { total: 4, ratio }, la: 'sea', mode: 'sea', route: [], lane: 'sea' });
const def = (app, ratio) => { S.tradeAppetite = () => app; got = null; S.proposeTrip(w, plan(ratio)); return got && got.default };
ok(def(0.55, 12) === 'send', 'a clearly good voyage is sent when the village is mildly keen: ' + def(0.55, 12));
ok(def(0.55, 1.8) === 'wait', 'a poor one waits');
ok(def(0.3, 12) === 'wait', 'a wary village waits even for a good one');
ok(def(1.0, 1.8) === 'send', 'a keen village sends an ordinary one');
ok(def(1.5, 2.5) === 'standing', 'an eager village makes a good one a standing route');
console.log(`trade_default: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
