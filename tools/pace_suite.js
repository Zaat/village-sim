#!/usr/bin/env node
/* Pace suite (v0.47, #152): population per year from checkpoint worlds, for the birth model OFF (today) and ON (CFG.ONE_BIRTH), run two at a time.
   node tools/pace_suite.js [name:years,...] [--modes='0;1;1:CAPX=2'] [--cfg='{"COUPLE_TRY":0.1}'] [--jobs=2] [--save|--check]
   --save stores the table in tests/pace_ref.json for the current setting of CFG.ONE_BIRTH (mode 'cur'); --check compares the current code with that reference (within 15% at each year).
   Default worlds: isl555_d200 (353 people, the crowd regime) and def12_y6 (112, crossing the focus size) for 10 years. */
const { spawnSync, spawn } = require('child_process'), fs = require('fs'), path = require('path');
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d };
if (process.argv[2] === 'child') {
  const [, , , name, years, one, cfgx] = process.argv; const lib = require('../tests/lib'); const S = lib.loadSim('World,CFG,deserializeWorld');
  if (cfgx) Object.assign(S.CFG, JSON.parse(cfgx));
  { const [m, kv] = one.split(':'); if (m !== 'cur') S.CFG.ONE_BIRTH = +m; for (const p of (kv || '').split(',').filter(Boolean)) { const [k, v] = p.split('='); S.CFG[/^[A-Z_]+$/.test(k) && k in S.CFG ? k : 'ONE_BIRTH_' + k] = +v } }       // mode '1:CAPX=2,MULT=1.1' = single birth model with ONE_BIRTH_CAPX 2 and ONE_BIRTH_MULT 1.1
  const w = lib.loadCheckpoint(S, name), out = [w.pop], b0 = w.births; const DAYS = S.CFG.DPS * 4;
  for (let y = 1; y <= +years; y++) { for (let d = 0; d < DAYS; d++) for (let t = 0; t < S.CFG.TPD; t++) w.step(); out.push(w.pop); if (w.over) break }
  console.log(JSON.stringify({ name, one, pops: out, births: w.births - b0, order: +(w.order ?? 1).toFixed(2) })); process.exit(0);
}
const worlds = (process.argv.slice(2).find(a => !a.startsWith('--')) || 'isl555_d200:10,def12_y6:10').split(',').map(s => s.split(':'));
const modes = arg('modes', '0;1').split(';'), jobs = +arg('jobs', 2), cfgx = arg('cfg', '');
const todo = []; for (const [n, y] of worlds) for (const m of modes) todo.push([n, y || 10, m]);
const res = []; let running = 0, i = 0; const t0 = Date.now();
const next = () => {
  while (running < jobs && i < todo.length) {
    const [n, y, m] = todo[i++]; running++; const c = spawn(process.execPath, [__filename, 'child', n, y, m, cfgx], { stdio: ['ignore', 'pipe', 'inherit'] }); let o = '';
    c.stdout.on('data', d => o += d); c.on('close', () => { running--; try { res.push(JSON.parse(o.trim().split('\n').pop())) } catch (e) { console.log('FAILED', n, m, o.slice(0, 200)) } next(); if (!running && i >= todo.length) report() });
  }
};
const REF = path.join(__dirname, '..', 'tests', 'pace_ref.json');
function report() {
  console.log('pace suite ' + ((Date.now() - t0) / 1000).toFixed(0) + 's  (pop at the end of each year; mode 0 = today, 1 = single birth model)');
  let bad = 0; const tab = {};
  for (const [n, y] of worlds) for (const m of modes) { const r = res.find(r => r.name === n && r.one === m); if (!r) continue; tab[n + '/' + m] = r.pops; console.log((n + ' ' + m).padEnd(26), r.pops.join(' '), '| births', r.births, 'order', r.order) }
  for (const [n] of worlds) for (const m of modes) if (m !== '0') { const a = tab[n + '/0'], b = tab[n + '/' + m]; if (a && b) { const k = Math.min(a.length, b.length) - 1; console.log((n + ' ' + m + '/0').padEnd(26), a.map((v, j) => j <= k ? (b[j] / v).toFixed(2) : '').join(' ')) } }
  if (process.argv.includes('--save')) { const ref = fs.existsSync(REF) ? JSON.parse(fs.readFileSync(REF, 'utf8')) : {}; for (const k in tab) ref[k] = tab[k]; fs.writeFileSync(REF, JSON.stringify(ref)); console.log('reference saved') }
  if (process.argv.includes('--check')) { const ref = JSON.parse(fs.readFileSync(REF, 'utf8')); for (const k in tab) { const r = ref[k]; if (!r) { console.log('no reference for', k); bad++; continue } tab[k].forEach((v, j) => { if (r[j] && Math.abs(v / r[j] - 1) > 0.15 && Math.abs(v - r[j]) > 6) { bad++; console.log('PACE DRIFT', k, 'year', j, 'was', r[j], 'now', v) } }) } console.log(bad ? 'pace suite FAILED' : 'pace suite passed'); process.exit(bad ? 1 : 0) }
}
next();
