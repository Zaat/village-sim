'use strict';
/* v0.54 (#327): the colony-only pacing harness. Founds a colony in a rich late village (checkpoint late_y105) and runs only the space step, so a colony's whole life takes seconds.
   Prints, for a few villages (well run, thin treasury, no ships at all) and a few seeds, the game years to stand alone and to the victory. Aim: independence about 20 to 25 years after founding; a colony with no ships fails.
   usage: node tools/colpace.js [runs]   (default 6 seeds per case) */
const { loadSim, loadCheckpoint } = require('../tests/lib');
const S = loadSim('mulberry32,World,CFG,TECHS,SPACE,SP,foundColony,spaceDay,deserializeWorld,colonyBlockers,COLSYS,COLTECH');
S.SPACE.max = 1; const runs = +process.argv[2] || 6, MAXD = 32 * 160;
function one(seed, kind) {
  const w = loadCheckpoint(S, 'late_y105'); w.rng = S.mulberry32(seed);
  for (const id of ['spaceflight', 'orbit', 'fusion', 'ai', 'offworld']) w.tech.known[id] = 1; w.proj.done.launchsite = true; const SPc = S.SP(w); SPc.m.probe = { day: 1, year: 1, tick: 1 }; SPc.body = 'the Moon';
  w.econ.treasury = 1e6; w.stock.food = 1e6; w.stock.wood = 1e6; w.stock.stone = 1e6; w.crowd.adults = 1e4; w.crowd.n = 1e4;
  if (S.colonyBlockers(w).length) return { err: S.colonyBlockers(w).join('; ') };
  const c = S.foundColony(w); if (!c) return { err: 'no colony' };
  const out = { stand: null, win: null, lost: null, techs: [], breaks: 0, minPop: c.pop, ssLost: 0 }; let was = false, d = 0;
  while (d++ < MAXD && !w.over && c.state !== 'lost') {
    w.tick += 1200;
    if (kind === 'thin') { w.econ.treasury = 600; w.stock.stone = 24 }
    if (kind === 'poor') { w.econ.treasury = 200; w.stock.stone = 8 }
    if (kind === 'none') { w.econ.treasury = 0 }
    S.spaceDay(w);
    if (c.state === 'self-sufficient' && !out.stand) out.stand = d; if (was && c.state !== 'self-sufficient') out.ssLost++; was = c.state === 'self-sufficient';
    out.minPop = Math.min(out.minPop, c.pop);
  }
  if (w.over) out.win = d; if (c.state === 'lost') out.lost = d; out.pop = Math.round(c.pop); out.tk = Object.keys(c.tk).length; out.lv = S.COLSYS.map(k => c.sys[k].lv).join(''); out.parts = Math.round(c.parts); out.state = c.state;
  return out;
}
const yr = d => d == null ? '  -  ' : (d / 32).toFixed(0).padStart(4) + 'y';
for (const kind of (process.argv[3] || 'rich,thin,none').split(',')) {
  const rows = []; for (let i = 0; i < runs; i++) rows.push(one(1000 + i * 7919, kind));
  console.log(`\n== ${kind}: stand-alone year / victory year / lost year / pop at end / levels air-water-food-power-work / techs`);
  for (const r of rows) console.log(r.err ? r.err : `${yr(r.stand)} ${yr(r.win)} ${yr(r.lost)}  pop ${String(r.pop).padStart(4)}  lv ${r.lv}  tech ${r.tk}  slips ${r.ssLost}  ${r.state}`);
  const wins = rows.filter(r => r.win).map(r => r.win / 32).sort((a, b) => a - b); console.log('victories', wins.length + '/' + rows.length, wins.length ? 'median ' + wins[wins.length >> 1].toFixed(0) + ' years, range ' + wins[0].toFixed(0) + '-' + wins[wins.length - 1].toFixed(0) : '');
}
