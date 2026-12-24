'use strict';
/* v0.54 (#327): the colony runs on real systems. A colony from before (one number for self-sufficiency) is read into systems once; breakdowns need parts and kill people until mended; standing on its own can be lost and the
   victory days start over; supply ships are paid by the village; the council picks technologies (the player in Play); a well-run colony wins in decades, and the same seed gives the same story. */
const { loadSim, loadCheckpoint } = require('./lib');
const S = loadSim('World,CFG,TECHS,SPACE,SP,COLSYS,COLTECH,colInit,colFresh,colSim,colSuff,colCover,colonyDay,foundColony,spaceDay,victory,serializeWorld,deserializeWorld,mulberry32,respond,responseState');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m) } };
const mk = () => { const w = loadCheckpoint(S, 'late_y105'); for (const id of ['spaceflight', 'orbit', 'fusion', 'ai', 'offworld']) w.tech.known[id] = 1; w.proj.done.launchsite = true; S.SP(w).m.probe = { day: 1, year: 1, tick: 1 }; S.SP(w).body = 'the Moon'; w.econ.treasury = 50000; w.stock.food = 90000; w.stock.wood = 20000; w.stock.stone = 20000; return w };
const day = w => { w.tick += 1200; S.spaceDay(w) };
const old = (w, o) => { const c = Object.assign({ id: 1, name: 'Old Hope', day: w.day - 400, year: w.year, pop: 60, peak: 60, suff: 0, full: 0, state: 'growing', sup: 1, lastSupply: w.day, loyalty: 1, lost: 0, sent: 0, log: [], body: 'the Moon', disc: [], hist: [] }, o); S.SP(w).colonies.push(c); return c };
/* an older colony is read into systems, once */
{ const w = mk(); const a = old(w, { pop: 100, peak: 100, suff: 1, state: 'self-sufficient', full: 10 }), b = old(w, { id: 2, pop: 50, suff: 0.3 }), c = old(w, { id: 3, pop: 50, suff: 0.6 });
  for (const x of [a, b, c]) S.colInit(w, x);
  ok(S.COLSYS.every(k => a.sys[k].lv === 3) && S.COLSYS.every(k => a.tk[S.COLTECH[0].id]) && a.state === 'self-sufficient' && S.colSuff(a) === 1, 'a colony that stood alone has every system at the level its people need');
  ok(b.sys.food.lv === 1 && b.sys.work.lv === 0 && c.sys.work.lv === 1 && b.sys.air.lv === 1, 'one on its way has the food system and the workshop it had earned');
  const j = JSON.stringify(a.sys); S.colInit(w, a); ok(JSON.stringify(a.sys) === j, 'the reading happens once');
  const w2 = S.deserializeWorld(JSON.parse(JSON.stringify(S.serializeWorld(w)))); const a2 = w2.space.colonies[0]; ok(a2.sys && a2.sys.air.lv === 3 && a2.tk && a2.parts === a.parts, 'systems, techs and parts are saved');
  for (let d = 0; d < 40; d++) day(w); ok(w.space.colonies.every(x => x.sys && x.suff >= 0 && x.suff <= 1), 'old colonies run on the new rules'); }
/* a new colony arrives with air, water and power only */
{ const w = mk(), c = S.foundColony(w); ok(c.sys.air.lv === 1 && c.sys.water.lv === 1 && c.sys.power.lv === 1 && c.sys.food.lv === 0 && c.sys.work.lv === 0 && c.parts === S.SPACE.startParts && c.state === 'founding', 'the crew brings air, water and power, a few parts, and food for a while'); }
/* a broken system hurts people until it is mended; without parts nothing is mended */
{ const w = mk(), c = S.foundColony(w); c.parts = 0; c.sys.air.brk = 1; const p0 = c.pop; for (let d = 0; d < 6; d++) day(w);
  ok(c.sys.air.brk === 1 && c.pop < p0 - 2, 'without parts a broken air system is not mended and people die: ' + p0 + ' -> ' + c.pop.toFixed(1));
  c.parts = 6; const p1 = c.pop; for (let d = 0; d < 8; d++) day(w); ok(c.sys.air.brk === 0 && c.parts < 6, 'with parts it is mended in a few days'); }
/* standing on its own can be lost, and independence slips back while it is */
{ const w = mk(), c = old(w, { pop: 130, peak: 130, suff: 1, state: 'self-sufficient', full: 20 }); S.colInit(w, c); c.ind = 0.5; w.econ.treasury = 0; c.parts = 0; for (const k of S.COLSYS) c.tk = c.tk || {}; c.sys.work.brk = 1; c.sys.work.lv = 3;
  for (let d = 0; d < S.SPACE.slipDays + 3; d++) day(w);
  ok(c.state === 'growing' && c.ind < 0.5 && c.ind > 0.4, 'a system that stays down takes the standing away and the bar falls gradually: ' + c.state + ' ' + c.ind); }
/* the Independence bar: starts when the colony stands on its own, rises while nothing needs home, holds the win at 100% */
{ const w = mk(), c = S.foundColony(w); day(w); ok(c.ind === undefined, 'no bar before the colony stands on its own');
  const x = old(w, { id: 9, pop: 100, peak: 100, suff: 1, state: 'self-sufficient' }); S.colInit(w, x); x.fd = 1000; day(w); const i0 = x.ind; for (let d = 0; d < 20; d++) day(w); ok(i0 >= 0 && x.ind > i0 && x.ind < 0.2, 'it fills slowly: ' + x.ind); x.ind = 0.9999; x.fd = 1000; for (const k of S.COLSYS) x.sys[k].brk = 0; day(w); ok(w.over && w.over.colony === x.name, 'full means the big victory'); }
/* supply ships: the village pays in coins and stone; without money none goes and the colony knows */
{ const w = mk(), c = S.foundColony(w); const t0 = w.econ.treasury, s0 = w.stock.stone; c.parts = 0; c.lastSupply = w.day - 20; day(w);
  ok(c.parts > 0 && w.econ.treasury < t0 && w.stock.stone < s0 && c.sentParts > 0, 'a supply ship brings parts and the village pays for them');
  const w2 = mk(), c2 = S.foundColony(w2); w2.econ.treasury = 0; c2.parts = 0; c2.lastSupply = w2.day - 20; day(w2); ok(c2.sup === 0 && c2.parts === 0, 'a poor village cannot send the ship'); }
/* the order: a supply ship now */
{ const w = mk(); ok(/no colony/i.test(S.responseState(w, 'ship_now').why), 'no ship order without a colony'); const c = S.foundColony(w); c.parts = 0; c.lastSupply = w.day; ok(S.responseState(w, 'ship_now').ok, 'the order is on offer'); S.respond(w, 'ship_now', null); ok(c.parts > 0 && c.lastSupply === w.day, 'the ship leaves at once with parts: ' + c.parts); }
/* research: the council picks; in Play, the player's pick comes first and the council waits a few days */
{ const w = mk(), c = S.foundColony(w); day(w); ok(c.tn && c.tn.id === S.COLTECH[0].id, 'the council picks the first technology');
  const w2 = mk(); w2.play = { on: true }; const c2 = S.foundColony(w2); c2.tp = 'recycle'; day(w2); ok(c2.tn && c2.tn.id === 'recycle', 'in Play the pick is followed');
  const w3 = mk(); w3.play = { on: true }; const c3 = S.foundColony(w3); day(w3); ok(!c3.tn, 'in Play the council waits for the player'); for (let d = 0; d < S.SPACE.pickWait + 1; d++) day(w3); ok(!!c3.tn, 'and picks for itself if nobody does'); }
/* a well-run colony wins in decades, and the same seed tells the same story */
{ const run = seed => { const w = mk(); w.rng = S.mulberry32(seed); S.SPACE.max = 1; const c = S.foundColony(w); let d = 0; while (!w.over && c.state !== 'lost' && d++ < 32 * 120) day(w); S.SPACE.max = 3; return { d, over: !!w.over, pop: Math.round(c.pop), st: c.state } };
  const a = run(4321), b = run(4321); ok(JSON.stringify(a) === JSON.stringify(b), 'same seed, same story');
  ok(a.over && a.d > 32 * 20 && a.d < 32 * 70, 'a well-supplied colony wins after ' + Math.round(a.d / 32) + ' game years'); }
console.log(fails ? fails + ' failed' : 'colony_systems ok'); process.exit(fails ? 1 : 0);
