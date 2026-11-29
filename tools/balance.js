#!/usr/bin/env node
// tools/balance.js (v0.42, #197): run a world forward and report whether the economy stays healthy, with tick-time percentiles.
//   node tools/balance.js cp NAME [DAYS]          start from tests/checkpoints/NAME.json.gz   (e.g. late_y105)
//   node tools/balance.js seed SEED MAP [DAYS]    start a fresh world
//   node tools/balance.js file PATH [DAYS]        start from a save file (.json or .json.gz)
// Every SAMPLE days it records people, food, wood, stone, metal, trees, techs known. At the end it prints a table, tick-time percentiles (ms per tick,
// measured in whole-day batches of 1,200 ticks so the clock cost does not distort it), and PASS/WARN lines for the checks below.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const lib = require('../tests/lib'), S = lib.loadSim('World,CFG,TECHS,deserializeWorld,serializeWorld');
const args = process.argv.slice(2).filter(a => !a.startsWith('--')), mode = args[0];
let w, days;
if (mode === 'cp') { w = lib.loadCheckpoint(S, args[1]); days = +args[2] || 160 }
else if (mode === 'seed') { w = new S.World(+args[1], { map: args[2] || 'island' }); days = +args[3] || 320 }
else if (mode === 'file') { const raw = fs.readFileSync(args[1]); w = S.deserializeWorld(JSON.parse((args[1].endsWith('.gz') ? zlib.gunzipSync(raw) : raw).toString())); days = +args[2] || 160 }
else { console.log('usage: node tools/balance.js cp NAME [DAYS] | seed SEED MAP [DAYS] | file PATH [DAYS]'); process.exit(1) }
const SAMPLE = 16, rows = [], dayMs = [], total = Object.keys(S.TECHS).length, y = d => 'Y' + (Math.floor((d - 1) / 32) + 1);
const snap = () => ({ d: w.day, pop: w.pop, food: Math.round(w.stock.food), wood: Math.round(w.stock.wood), stone: Math.round(w.stock.stone), metal: Math.round(w.stock.metal || 0), trees: w.trees, known: Object.keys(w.tech.known).length });
rows.push(snap());
for (let d = 1; d <= days; d++) {
  const t0 = process.hrtime.bigint(); for (let t = 0; t < 1200; t++) w.step(); dayMs.push(Number(process.hrtime.bigint() - t0) / 1e6 / 1200);
  if (d % SAMPLE === 0) rows.push(snap());
}
const pct = (a, p) => { const s = [...a].sort((x, z) => x - z); return s[Math.min(s.length - 1, Math.floor(p * s.length))] };
console.log('day    year   pop   food   wood  stone  metal  trees  known');
for (const r of rows) console.log(String(r.d).padEnd(6), y(r.d).padEnd(6), String(r.pop).padStart(5), String(r.food).padStart(6), String(r.wood).padStart(6), String(r.stone).padStart(6), String(r.metal).padStart(6), String(r.trees).padStart(6), (r.known + '/' + total).padStart(8));
console.log(`\ntick time over ${days} days (ms per tick): mean ${(dayMs.reduce((a, b) => a + b, 0) / dayMs.length).toFixed(3)}  p50 ${pct(dayMs, 0.5).toFixed(3)}  p90 ${pct(dayMs, 0.9).toFixed(3)}  p99 ${pct(dayMs, 0.99).toFixed(3)}  max ${Math.max(...dayMs).toFixed(3)}`);
const a = rows[0], z = rows[rows.length - 1], yrs = Math.max(0.1, (z.d - a.d) / 32), techRate = (z.known - a.known) / yrs, checks = [];
const chk = (ok, name, detail) => checks.push((ok ? 'PASS ' : 'WARN ') + name + ': ' + detail);
chk(z.pop >= 0.7 * a.pop, 'population holds', `${a.pop} -> ${z.pop}`);
chk(z.food >= z.pop * 1.5, 'food cover', `${(z.food / Math.max(1, z.pop)).toFixed(1)} per person`);
chk(z.wood >= 0.3 * Math.min(a.wood, 200) || z.wood > 100, 'wood does not collapse', `${a.wood} -> ${z.wood}; trees ${a.trees} -> ${z.trees}`);
chk(z.trees >= 0.6 * a.trees, 'forest holds', `${a.trees} -> ${z.trees}`);
chk(z.stone > 0 || rows.every(r => r.stone === 0) === false, 'stone never stays at zero', `${a.stone} -> ${z.stone}`);
chk(techRate <= 12, 'research not runaway', `${techRate.toFixed(1)} techs a year (${a.known} -> ${z.known} of ${total})`);
chk(z.known === total || techRate >= 0.3, 'research not stalled', `${techRate.toFixed(1)} techs a year`);
chk(pct(dayMs, 0.99) < 8, 'tick time p99 under 8 ms', pct(dayMs, 0.99).toFixed(3) + ' ms');
console.log('\n' + checks.join('\n'));
// census (#225): who is standing where, from the same function the Diagnostics report uses
try { const C = lib.loadSim('dbgCensus'); const c = C.dbgCensus(w); console.log(`\ncensus: ${c.awake} awake focus villagers, ${c.lingering} idle or lingering, ${c.crowdedPlaces} crowded places (8+)`); for (const p of c.places.slice(0, 4)) console.log(`  ${p.type} at ${p.at}: ${p.people} here (${p.lingering} lingering): ${p.doing}`) } catch (e) { console.log('census unavailable: ' + e.message) }
