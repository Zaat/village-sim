// v0.51 (#302): "Look for new ground" really scouts: while the order is in force a party lifts the fog on unseen land every second day, and the council hears what was found when it ends
const L = require('./lib'); const S = L.loadSim('World,CFG,deserializeWorld,scoutDay,outpostDay,CN,exploredFrac,landRegions,OP,revealCircle,compass');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m) } };
const w = L.loadCheckpoint(S, 'a12h0_y24'); ok(w.fog && w.seen, 'the test world has fog of war');
w.seen.fill(0); S.revealCircle(w, w.cx, w.cy, 40); const notes = []; const emit = w.emit.bind(w); w.emit = (k, t, d) => { notes.push(t); return emit(k, t, d) };
const f0 = S.exploredFrac(w); S.scoutDay(w); ok(S.exploredFrac(w) === f0, 'no order, no scouting');
S.CN(w).orders.settle = w.day + 12; const d0 = w.day, T0 = w.tick; let first = null;
for (let k = 0; k < 14; k++) { w.tick = T0 + k * 1200; S.scoutDay(w); if (k === 0) first = S.exploredFrac(w); if (k === 11) var n11 = S.OP(w).scout && S.OP(w).scout.n }
ok(first > f0, 'the first party lifts some fog'); ok(S.exploredFrac(w) > first, 'more is found while the order runs');
ok(n11 >= 5 && n11 <= 7, 'a party goes out about every second day: ' + n11);
ok(S.OP(w).scout === null && notes.some(t => /The scouts are back/.test(t)), 'the council hears what was found when the order ends');
const f1 = S.exploredFrac(w); w.tick = T0 + 20 * 1200; S.scoutDay(w); ok(S.exploredFrac(w) === f1, 'nothing more after the order ends');
console.log(`scout_events: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
