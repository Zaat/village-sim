// v0.53 (#336): who works at a building, and the one-line summary
const { loadSim, loadCheckpoint } = require('./lib'); const S = loadSim('World,CFG,TECHS,tradeOf,workersAt,workLine,TRADES');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m) } };
const w = loadCheckpoint(S, 'late_y242');
const shops = [...w.buildings.values()].filter(b => ['workshop', 'market', 'tavern', 'plaza', 'logcamp', 'minecamp', 'lodge'].includes(b.type));
ok(shops.length > 0, 'the checkpoint has workplaces'); let total = 0, withWorkers = 0;
for (const b of shops) { const ws = S.workersAt(w, b), L = S.workLine(w, b); total += ws.length; if (ws.length) withWorkers++; ok(!L || L.n === ws.length, 'the line agrees with the list'); if (L) ok(L.mood >= 0 && L.mood <= 100 && L.tired >= 0 && L.tired <= 100, 'mood and tiredness are percentages') }
ok(total > 0 && withWorkers > 0, 'someone works somewhere: ' + total + ' in ' + withWorkers);
const ws = [...w.buildings.values()].filter(b => b.type === 'workshop'); if (ws.length > 1) { const all = ws.flatMap(b => S.workersAt(w, b).map(v => v.id)); ok(new Set(all).size === all.length, 'a craftsman belongs to one workshop') }
const house = [...w.buildings.values()].find(b => b.type === 'house'); ok(S.workLine(w, house) === null, 'homes have no workers line');
console.log(fail ? 'FAILED ' + fail : 'workers_line passed ' + pass); process.exit(fail ? 1 : 0);
