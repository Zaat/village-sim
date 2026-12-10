#!/usr/bin/env node
// tools/probe_finals.js (v0.44, #204): how long would the final technologies take?  node tools/probe_finals.js FIXTURE [DAYS] [popTarget]
// Forgets the five finals (keeps everything else), builds the pilot sites, focuses the next final and measures research income a day over DAYS days in three set-ups:
// isolated (no neighbour partners), trading (the fixture's neighbours as they are) and following (every neighbour already knows the final). Then adds the chain up:
// days for each final = cost / income (never less than the write-up gap), in years of 32 days.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const lib = require('../tests/lib'), name = process.argv[2] || 'late_y242', days = +process.argv[3] || 10, popT = +process.argv[4] || 0;
const S = lib.loadSim('World,CFG,TECHS,FINALS,FINAL_IDS,RESEARCH,deserializeWorld,techCost,studyAdults,scholarCap,techWaiting,finalBoost');
function load() { const d = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, '..', 'tests', 'checkpoints', name + '.json.gz')))); const w = S.deserializeWorld(d); return w }
const modes = { isolated: w => { for (const n of w.neigh) { n.met = false; n.pact = 0; n.tradeCount = 0 } }, trading: w => { for (const n of w.neigh) { n.knows = (n.knows || []).filter(k => !S.FINALS[k]) } }, following: w => { for (const n of w.neigh) { n.met = true; n.pact = 2; n.tradeCount = 9; n.rel = Math.max(n.rel || 0, 80); for (const k of S.FINAL_IDS) if (!n.knows.includes(k)) n.knows.push(k) } } };
const res = {};
for (const mode of Object.keys(modes)) {
  const w = load(), t = w.tech; for (const id of S.FINAL_IDS) delete t.known[id]; for (const site of ['fusionplant', 'aicentre', 'launchsite']) w.proj.done[site] = true; modes[mode](w);
  if (popT && w.crowd && w.crowd.n) { const C = w.crowd, f = Math.max(0, popT - w.vills.length) / C.n; C.adults *= f; C.elders *= f; C.kids *= f; C.n = Math.round(C.n * f) }
  t.focus = 'fusion'; t.points = 0; t.lastDay = null; t.contrib = {}; const p0 = []; let sum = 0;
  for (let d = 0; d < days; d++) { const before = t.points; for (let k = 0; k < 1200; k++) w.step(); sum += t.points - before + (t.points < before ? 0 : 0) }
  const inc = sum / days, costs = S.FINAL_IDS.map(id => S.techCost(w, id)), boost = S.finalBoost(w, 'fusion');
  let total = 0; const per = costs.map(c => { const d = Math.max(c / inc, S.RESEARCH.flagship.gap); total += d; return +(d / 32).toFixed(1) });
  res[mode] = { pop: w.pop, income: Math.round(inc), boost: +boost.toFixed(2), years: per, total: +(total / 32).toFixed(0) };
  console.log(mode.padEnd(9), JSON.stringify(res[mode]));
}
