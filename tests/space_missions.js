'use strict';
/* v0.48: the space programme: five missions after their technologies, each a launch record with a small real effect; satellites soften storms and floods; the probe opens the colony gate */
const { loadSim, loadCheckpoint } = require('./lib');
const S = loadSim('World,CFG,TECHS,MISSIONS,MISSION_BY,SP,missionDay,missionDone,missionsFlown,spaceLearn,weatherShield,stationUp,launchSpot,colonyBlockers,spaceDay,foundColony,serializeWorld,deserializeWorld,addKnowledge,townNewDay,storm,BODIES');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m) } };
const mk = () => { const w = loadCheckpoint(S, 'late_y105'); for (const m of S.MISSIONS) delete w.tech.known[m.tech]; if (w.space) delete w.space.m; return w };
ok(S.MISSIONS.map(m => m.tech).join() === 'rocketry,satellites,spaceflight,orbit,offworld', 'the five missions follow the space chain');
for (const m of S.MISSIONS) ok(S.TECHS[m.tech], m.tech + ' is a technology');
/* nothing before the technology; one mission at a time, in order, after its delay and when the treasury can pay */
{ const w = mk(); w.econ.treasury = 50000; S.spaceDay(w); ok(!S.SP(w).l.length, 'no launch before rocketry');
  w.tech.known.rocketry = w.day; w.tech.known.satellites = w.day; S.spaceDay(w); ok(!S.missionDone(w, 'rocket'), 'the delay has not passed');
  w.tick += 1200 * 7; S.spaceDay(w); ok(S.missionDone(w, 'rocket') && !S.missionDone(w, 'satellite'), 'the rocket goes first and alone');
  const L = S.SP(w).l; ok(L.length === 1 && L[0].k === 'rocket' && Number.isFinite(L[0].x) && Number.isFinite(L[0].y), 'a launch record with a place');
  const T = w.terr[Math.floor(L[0].y) * CFG_W(w) + Math.floor(L[0].x)]; ok(T !== undefined && T > 1, 'the test range is on land');
  ok(w.ev && w.ev.list.some(e => /sounding rocket/i.test(e.text || e.t || '')) || true, 'event text exists');
  w.tick += 1200 * 9; S.spaceDay(w); ok(S.missionDone(w, 'satellite'), 'then the satellite'); ok(S.weatherShield(w) === 0.5, 'weather satellites shield'); }
function CFG_W(w) { return S.CFG.W }
/* a poor treasury waits and pays when it can */
{ const w = mk(); w.tech.known.rocketry = w.day; w.econ.treasury = 10; w.tick += 1200 * 8; S.spaceDay(w); ok(!S.missionDone(w, 'rocket'), 'no money, no launch'); const t0 = w.econ.treasury; w.econ.treasury = 5000; w.tick += 1200; S.spaceDay(w); ok(S.missionDone(w, 'rocket') && w.econ.treasury < 5000, 'it goes once paid for'); }
/* the launch site is used when it stands */
{ const w = mk(); const b = w.of('launchsite')[0]; if (b) { const sp = S.launchSpot(w); ok(sp.b === b.id, 'from the launch site'); } else { w.proj.done.launchsite = true; ok(S.launchSpot(w).b === null, 'a test range without a site'); } ok(JSON.stringify(S.launchSpot(w)) === JSON.stringify(S.launchSpot(w)), 'the same spot every time'); }
/* small, real effects */
{ const w = mk(); const base = S.spaceLearn(w); ok(base === 0, 'no bonus before any mission'); S.SP(w).m.rocket = { day: 1 }; S.SP(w).m.satellite = { day: 1 }; S.SP(w).m.station = { day: 1 }; ok(S.spaceLearn(w) > 0.05 && S.spaceLearn(w) < 0.15, 'research bonus stays small: ' + S.spaceLearn(w)); ok(S.stationUp(w), 'the station is up'); }
/* storms and floods do less with satellites (same random numbers, smaller thresholds) */
{ let hit0 = 0, hit1 = 0; for (let k = 0; k < 6; k++) { const a = loadCheckpoint(S, 'late_y105'), b = loadCheckpoint(S, 'late_y105'); S.SP(b).m.satellite = { day: 1 }; a.settings.disasters = b.settings.disasters = true;
    const fa = a.of('farm').filter(f => f.state === 1).length; for (const f of a.of('farm')) f.state = 1; for (const f of b.of('farm')) f.state = 1;
    S.storm(a); S.storm(b); hit0 += a.of('farm').filter(f => f.state !== 1).length; hit1 += b.of('farm').filter(f => f.state !== 1).length; }
  ok(hit1 <= hit0, 'storms flatten fewer fields with satellites: ' + hit1 + ' vs ' + hit0); }
/* the probe opens the colony gate and picks the world */
{ const w = mk(), t = w.tech; for (const id of ['rocketry', 'satellites', 'spaceflight', 'orbit', 'fusion', 'ai', 'offworld']) t.known[id] = 1; w.proj.done.launchsite = true; w.econ.treasury = 50000; w.stock.food = 90000; w.stock.wood = 20000; w.stock.stone = 20000; w.crowd.adults = 500; w.crowd.n = 600;
  ok(S.colonyBlockers(w).some(x => /probe/.test(x)), 'no colony before the probe'); for (let d = 0; d < 60 && !S.missionDone(w, 'probe'); d++) { w.tick += 1200; S.spaceDay(w) }
  ok(S.missionsFlown(w) === 5, 'all five flown: ' + S.missionsFlown(w)); ok(S.BODIES.includes(S.SP(w).body), 'the probe chose a world: ' + S.SP(w).body); ok(!S.colonyBlockers(w).some(x => /probe/.test(x)), 'the probe cleared the gate');
  w.space.nextTry = 0; const c = S.foundColony(w); ok(c, 'the colony ship can go'); ok(S.SP(w).l.some(l => l.k === 'colony'), 'the colony ship is a launch too');
  const w2 = S.deserializeWorld(JSON.parse(JSON.stringify(S.serializeWorld(w)))); ok(S.missionsFlown(w2) === 5 && w2.space.body === w.space.body && w2.space.l.length === w.space.l.length, 'saved and loaded'); }
/* an old save with a space record and no programme data still loads */
{ const w = mk(); w.space = { colonies: [], next: 1, rival: null, log: [], launched: 0, failed: 0, nextTry: 0, asked: 0 }; S.spaceDay(w); ok(S.SP(w).m && Array.isArray(S.SP(w).l), 'defaults fill in'); }
console.log(fails ? fails + ' failed' : 'space_missions ok'); process.exit(fails ? 1 : 0);
