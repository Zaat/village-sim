'use strict';
/* v0.44 (#204, #153): the last-age tree needs pilot sites, trade speeds it, neighbours follow late; colonies, rivals and the off-world victory */
const { loadSim, loadCheckpoint } = require('./lib');
const S = loadSim('World,CFG,TECHS,FINALS,FINAL_IDS,RESEARCH,techCost,techWaiting,finalBoost,techDay,neighbourTechDay,PROJECTS,SPACE,SP,colonyBlockers,foundColony,colonyDay,spaceDay,rivalDay,gameoverDay,serializeWorld,deserializeWorld,projBuilt,discover');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m) } };
const mk = () => loadCheckpoint(S, 'late_y105');
ok(FINAL_IDS_ok(), 'five finals in order'); function FINAL_IDS_ok() { return S.FINAL_IDS.join() === 'fusion,ai,spaceflight,orbit,offworld' }
for (const id of S.FINAL_IDS) { ok(S.TECHS[id], id + ' exists'); ok(S.PROJECTS[S.FINALS[id].site] && S.PROJECTS[S.FINALS[id].site].pilot, id + ' has a pilot site project') }
ok(S.TECHS.offworld.req.includes('orbit') && S.TECHS.orbit.req.includes('spaceflight'), 'the chain: spaceflight, orbit, off-world');
/* a final technology waits for its pilot site */
{ const w = mk(), t = w.tech; for (const r of S.TECHS.fusion.req) t.known[r] = 1; delete t.known.fusion; t.focus = 'fusion'; t.lastDay = null; t.points = S.techCost(w, 'fusion') * 1.2; delete w.proj.done.fusionplant;
  ok(S.techWaiting(w, 'fusion').some(x => x.kind === 'site'), 'the card says it needs a fusion plant'); S.techDay(w);
  ok(!t.known.fusion, 'no discovery without the site'); ok(t.points <= S.techCost(w, 'fusion') * S.RESEARCH.bank + 1, 'the points wait in the bank, they do not pile up');
  w.proj.done.fusionplant = true; ok(!S.techWaiting(w, 'fusion').some(x => x.kind === 'site'), 'the reason is gone once the site stands'); S.techDay(w); ok(t.known.fusion, 'the site stands: the tech is learned'); }
/* an ordinary technology still keeps its write-up gap */
{ const w = mk(), t = w.tech, id = Object.keys(S.TECHS).find(i => S.TECHS[i].age === 9 && !t.known[i] && S.TECHS[i].req.every(r => t.known[r]) && !S.FINALS[i]); if (id) { const g = S.techWaiting(w, id); ok(Array.isArray(g), 'ordinary waiting list is a list') } }
/* trade speeds the finals, and a neighbour that already knows speeds them more */
{ const w = mk(); w.neigh.forEach(n => { n.met = true; n.pact = 0; n.tradeCount = 0; n.knows = (n.knows || []).filter(k => k !== 'fusion') }); const base = S.finalBoost(w, 'fusion'); ok(base === 1, 'no partners, no boost');
  w.neigh.forEach((n, i) => { n.pact = i < 2 ? 2 : 0; n.tradeCount = i < 2 ? 9 : 0; n.rel = 90 }); const trade = S.finalBoost(w, 'fusion'); ok(trade > 1.2, 'partners speed it: ' + trade.toFixed(2)); w.neigh[0].knows.push('fusion'); ok(S.finalBoost(w, 'fusion') > trade, 'a teacher speeds it more'); w.neigh.forEach(n => { n.pact = 2; n.tradeCount = 9 });
  w.neigh.forEach(n => { n.knows.push('fusion') }); ok(S.finalBoost(w, 'fusion') <= S.RESEARCH.final.boostCap, 'the boost is capped'); ok(S.finalBoost(w, 'hybrids') === 1, 'ordinary technologies get no boost'); }
/* neighbours come late to the finals */
{ const w = mk(); const n = w.neigh[0]; n.knows = Object.keys(S.TECHS).filter(i => !S.FINALS[i]); n.colony = false; w.tick = 1200 * 3200; let g = 0; while (!n.knows.includes('fusion') && g++ < 400) { w.tick += 1200 * 10; S.neighbourTechDay(w) }
  ok(n.knows.includes('fusion'), 'a neighbour learns fusion in the end'); ok(!n.knows.includes('offworld') || w.day > 6000, 'but not the last one at once'); ok(n.space >= 1, 'its space counter counts'); }
/* a colony */
{ const w = mk(), t = w.tech; for (const id of ['spaceflight', 'orbit', 'fusion', 'ai', 'offworld']) t.known[id] = 1; w.proj.done.launchsite = true; S.SP(w).m.probe = { day: 1, year: 1, tick: 1 }; w.econ.treasury = 20000; w.stock.food = 90000; w.stock.wood = 20000; w.stock.stone = 20000;
  ok(S.colonyBlockers(w).length === 0, 'ready: ' + S.colonyBlockers(w).join('; ')); const pop0 = w.crowd.adults, c = S.foundColony(w); ok(c && c.pop === S.SPACE.crew && w.crowd.adults === pop0 - S.SPACE.crew, 'the crew leaves the crowd'); ok(S.colonyBlockers(w).some(x => /finding its feet/.test(x)), 'one at a time');
  let d = 0; while (!w.over && d++ < 5000) { w.tick += 1200; S.spaceDay(w); } ok(w.over && w.over.kind === 'victory', 'a supplied colony ends in victory: day ' + d + ' ' + JSON.stringify(c && { s: c.state, p: Math.round(c.pop), suff: +c.suff.toFixed(2) })); ok(d < 3600 && d > 400, 'about ' + (d / 32).toFixed(0) + ' years after founding');
  const j = JSON.stringify(S.serializeWorld(w)), w2 = S.deserializeWorld(JSON.parse(j)); ok(w2.over && w2.over.kind === 'victory' && w2.space.colonies.length >= 1 && w2.space.colonies.length <= S.SPACE.max, 'the victory is saved: ' + JSON.stringify(w2.over) + ' ' + (w2.space && w2.space.colonies.length)); S.gameoverDay(w2); ok(w2.over.kind === 'victory', 'a victory is never turned into a defeat'); }
{ const w = mk(), t = w.tech; for (const id of ['spaceflight', 'orbit', 'fusion', 'ai', 'offworld']) t.known[id] = 1; w.proj.done.launchsite = true; S.SP(w).m.probe = { day: 1, year: 1, tick: 1 }; w.econ.treasury = 20000; w.stock.food = 90000; w.stock.wood = 20000; w.stock.stone = 20000; const c = S.foundColony(w); w.stock.food = 0; w.stock.stone = 0; w.econ.treasury = 0; let d = 0;
  while (c.state !== 'lost' && d++ < 6000) { w.tick += 1200; S.spaceDay(w) } ok(c.state === 'lost' && !w.over, 'with no supplies the colony fails, and that is not a defeat for the village: day ' + d); }
/* the rival */
{ const w = mk(); w.neigh[0].knows = Object.keys(S.TECHS); w.neigh[0].space = 5; w.tech.known.spaceflight = 1; for (let d = 0; d < 400; d++) { w.tick += 1200; if (w.day % 10 === 0) S.rivalDay(w) } ok(w.space && w.space.rival && w.space.rival.name === w.neigh[0].name, 'a neighbour that knows everything founds a colony in the end'); }
console.log(fails ? fails + ' failed' : 'lastage_space ok'); process.exit(fails ? 1 : 0);
