#!/usr/bin/env node
// tools/probe_pace.js (v0.42, #189): measure research income by source for each late age on a fixture, and days per discovery.
//   node tools/probe_pace.js FIXTURE [DAYS] [AGES]      e.g.  node tools/probe_pace.js late_y105 30 8,9,10
// For each age A it takes the fixture world, forgets every technology of age A and later (keeping the earlier ones), then runs DAYS days and reports points a day
// from daily study, culture, old writings, neighbour teaching and rank gifts; discoveries, days per discovery, and the share of days the discovery gap binds.
const fs = require('fs'), vm = require('vm'), path = require('path'), zlib = require('zlib');
const lib = require('../tests/lib'), name = process.argv[2] || 'late_y105', days = +process.argv[3] || 30, ages = (process.argv[4] || '8,9,10').split(',').map(Number), popT = +process.argv[5] || 0;
const code = lib.SRC.map(f => fs.readFileSync(path.join(__dirname, '..', 'src', f + '.js'), 'utf8')).join('\n') + '\n;Object.assign(globalThis,{World,CFG,TECHS,RESEARCH,deserializeWorld,techCost,techAvailable,studyAdults,scholarCap,villageAge});';
function fresh() { const ctx = { console: { log() { }, error() { } }, Buffer, performance }; vm.createContext(ctx); vm.runInContext(code, ctx); return ctx }
const raw = lib.checkpoint ? null : null;
for (const A of ages) {
  const ctx = fresh(), S = ctx, d = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, '..', 'tests', 'checkpoints', name + '.json.gz')))), w = S.deserializeWorld(d), t = w.tech;
  for (const id of Object.keys(t.known)) if (S.TECHS[id].age >= A) delete t.known[id];
  const pin = () => { if (popT && w.crowd && w.crowd.n) { const C = w.crowd, f = Math.max(0, popT - w.vills.length) / C.n; C.adults *= f; C.elders *= f; C.kids *= f; C.n = Math.round(C.n * f) } }   // optional 5th argument: hold the crowd so the town stays at about this many people (the crowd otherwise regrows to the housing within days)
  pin();
  t.points = 0; t.focus = null; t.lastDay = null; t.lostIds = []; t.contrib = {}; t.log = [];
  const src = { study: 0, culture: 0, lore: 0, teach: 0, rank: 0 };
  vm.runInContext(`(function(){const wrap=(n,k)=>{const f=globalThis[n];globalThis[n]=function(...a){const t0=w_.tech.points;const r=f.apply(this,a);__acc[k]+=w_.tech.points-t0;return r}};globalThis.__w=null;})`, ctx);
  ctx.w_ = w; ctx.__acc = src;
  const wrap = (n, k) => { const f = ctx[n]; if (typeof f !== 'function') return; vm.runInContext(`globalThis.__orig_${n}=${n}; ${n}=function(...a){const t0=w_.tech.points;const r=__orig_${n}.apply(this,a);__acc.${k}+=w_.tech.points-t0;return r}`, ctx) };
  vm.runInContext('globalThis.__acc=__acc', ctx); for (const [n, k] of [['addKnowledge', 'study'], ['scienceDay', 'culture'], ['loreFind', 'lore'], ['teachVisit', 'teach'], ['giveReward', 'rank']]) { try { wrap(n, k) } catch (e) { } }
  const found = []; let gapDays = 0, lastCount = Object.keys(t.known).length; const start = w.day;
  for (let dd = 0; dd < days; dd++) {
    pin();
    for (let k = 0; k < 1200; k++) w.step();
    const nk = Object.keys(t.known).length; if (nk > lastCount) { found.push(w.day); lastCount = nk }
    if (t.focus && t.points >= S.techCost(w, t.focus) * 0.999 && t.lastDay != null && w.day - t.lastDay < (S.RESEARCH.gap[S.TECHS[t.focus].age] || 0)) gapDays++;
  }
  const tot = Object.values(src).reduce((a, b) => a + b, 0), per = v => (v / days).toFixed(0), mix = v => tot ? Math.round(100 * v / tot) + '%' : '-';
  const next = Object.keys(S.TECHS).filter(id => S.TECHS[id].age === A && !t.known[id]).slice(0, 3).map(id => S.techCost(w, id));
  const gaps = found.slice(1).map((d, i) => d - found[i]);
  console.log(`${name} age ${A}: pop ${w.pop}, studyAdults ${S.studyAdults(w).toFixed(0)}, ${days} days`);
  console.log(`  income a day: study ${per(src.study)} (${mix(src.study)}), culture ${per(src.culture)} (${mix(src.culture)}), old writings ${per(src.lore)} (${mix(src.lore)}), teaching ${per(src.teach)} (${mix(src.teach)}), rank ${per(src.rank)} (${mix(src.rank)}); total ${per(tot)}`);
  const avgc=next.length?next.reduce((a,b)=>a+b,0)/next.length:0; console.log(`  days per tech by cost/income: ${tot?(avgc/(tot/days)).toFixed(0):'-'} (target ${({8:30,9:52,10:82})[A]})`);
  console.log(`  discoveries ${found.length}${found.length ? ', days between ' + (gaps.length ? gaps.join(',') : 'n/a') : ''}; days the gap binds ${gapDays}; example costs now ${next.join(', ')}`);
}
