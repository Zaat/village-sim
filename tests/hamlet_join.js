// v0.53 (#335): a hamlet the town has grown round joins the city and keeps its name as a district
const { loadSim, loadCheckpoint } = require('./lib'); const S = loadSim('World,CFG,TECHS,hamletJoin,cityState,districtsBuild');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m) } };
const w = loadCheckpoint(S, 'late_y242'); const C = S.cityState(w); const ev = []; w.listeners.push((t, x) => { if (t === 'record') ev.push(x) });
ok(C.hamlets.length >= 0, 'city state loads');
// a hamlet right in the middle of the built-up town has to join, once
const h = { x: Math.round(w.cx + 4), y: Math.round(w.cy + 4), day: w.day - 100, dir: 'North', name: 'Testhamlet' }; C.hamlets.push(h);
for (let k = 0; k < 8; k++) S.hamletJoin(w); ok(h.joined === w.day, 'a hamlet inside the town joins'); ok(ev.some(x => /Testhamlet is now part of the city/.test(x)), 'with a record');
const before = ev.length; for (let k = 0; k < 4; k++) S.hamletJoin(w); ok(ev.filter(x => /Testhamlet/.test(x)).length === 1, 'and only once');
// a far-away hamlet does not
const far = { x: 5, y: 5, day: w.day - 100, dir: 'North', name: 'Faraway' }; C.hamlets.push(far); for (let k = 0; k < 4; k++) S.hamletJoin(w); ok(far.joined === undefined, 'a distant hamlet stays a hamlet');
// the district at its heart keeps the name
const D = S.districtsBuild(w); ok(D.list.some(d => d.name === 'Testhamlet'), 'the district keeps the hamlet name');
console.log(fail ? 'FAILED ' + fail : 'hamlet_join passed ' + pass); process.exit(fail ? 1 : 0);
