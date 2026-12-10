'use strict';
/* v0.44 (#152): small-town research price, the autopsy lesson, stats per age for buildings */
const { loadSim, loadCheckpoint } = require('./lib');
const S = loadSim('World,CFG,TECHS,RESEARCH,techCost,popFactor,autopsyYear,AUTOPSY,LESSONS,DEATH_KINDS,ERA_HP,ERA_WEAR,hpFactor,wearFactor,ST,statCount,initHistory,lesson');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m) } };
const mk = () => loadCheckpoint(S, 'isl777_d96');
/* the price of a late technology grows as the town shrinks below 4,000 */
{ const w = mk(), late = Object.keys(S.TECHS).find(id => S.TECHS[id].age === 9);
  w.tech.popAvg = 4000; const full = S.techCost(w, late); w.tech.popAvg = 1500; const small = S.techCost(w, late); w.tech.popAvg = 6000; const big = S.techCost(w, late);
  ok(Math.abs(small / full - Math.pow(4000 / 1500, S.RESEARCH.small.exp)) < 0.01, 'a town of 1,500 pays the dial price: ' + (small / full).toFixed(3)); ok(big === full, 'a town above 4,000 pays the plain price');
  w.tech.popAvg = 20; ok(S.techCost(w, late) / full <= S.RESEARCH.small.cap + 0.01, 'the price is capped');
  const early = Object.keys(S.TECHS).find(id => S.TECHS[id].age === 2); w.tech.popAvg = 1500; const e1 = S.techCost(w, early); w.tech.popAvg = 4000; ok(e1 === S.techCost(w, early), 'early ages are unchanged');
  w.settings = { ...(w.settings || {}), openKnowledge: 1 }; w.tech.popAvg = 1500; const o1 = S.techCost(w, late); w.tech.popAvg = 4000; ok(o1 === S.techCost(w, late), 'open knowledge ignores the small-town price'); }
/* the autopsy: a year that cut the village by a quarter, the worst cause becomes a lesson */
{ const w = mk(); S.initHistory(w); const y = w.year; w.chron.popStart = 100; w.dyr[y - 1 || 1] = { starved: 30, cold: 4, age: 20, adult: 54 };
  const real = w.year; w.dyr[real - 1] = { starved: 30, cold: 4, age: 20 }; w.vills.length = Math.min(w.vills.length, 60); if (w.crowd) { w.crowd.n = 0; w.crowd.kids = w.crowd.adults = w.crowd.elders = 0 }
  ok(w.pop <= 75, 'the village is now small: ' + w.pop); const before = S.lesson(w, 'famine'); const rec = S.autopsyYear(w);
  ok(rec && rec.top === 'starved' && rec.lesson === 'famine', 'hunger is named: ' + JSON.stringify(rec)); ok(S.lesson(w, 'famine') >= before + 0.3, 'the lesson grows by a full step'); ok(w.chron.autopsies.length === 1 && w.chron.events.some(e => e.kind === 'lesson' && /Autopsy of year/.test(e.text)), 'it is written in the chronicle');
  ok(S.autopsyYear(w) === null, 'a year that follows with no fall teaches nothing more'); }
{ const w = mk(); S.initHistory(w); w.chron.popStart = w.pop; ok(S.autopsyYear(w) === null && !(w.chron.autopsies || []).length, 'a steady year has no autopsy'); w.chron.popStart = 10; ok(S.autopsyYear(w) === null, 'a village under 30 people has none'); }
/* stats per age */
{ const hall = e => ({ type: 'hall', era: e }), house = { type: 'house', style: 2, era: 8 };
  ok(S.hpFactor(hall(6)) > S.hpFactor(hall(1)) && S.wearFactor(hall(6)) < S.wearFactor(hall(1)), 'a later age builds sturdier and slower to wear');
  ok(S.hpFactor(house) === 2 && S.wearFactor(house) === 1, 'houses keep their own style table'); ok(S.hpFactor({ type: 'hall' }) === 1 && S.wearFactor({ type: 'hall' }) === 1, 'a building with no age is as before'); }
console.log(fails ? fails + ' failed' : 'pace_lessons ok'); process.exit(fails ? 1 : 0);
