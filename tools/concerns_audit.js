#!/usr/bin/env node
// tools/concerns_audit.js (v0.53, #344): how much of the time is each kind of concern up, and could anything the council can order help?
//   node tools/concerns_audit.js cp NAME [DAYS]          start from tests/checkpoints/NAME.json.gz
//   node tools/concerns_audit.js file PATH [DAYS]        start from a save (.json or .json.gz)
//   node tools/concerns_audit.js seed SEED MAP [DAYS]    start a fresh world
// MEASURES ONLY: it changes nothing in the game. Per concern kind (the key before ':') it prints days up as a share of the run, how many times it came up,
// the longest stand, how it ended (itself / the council / you), and on how many of its days no listed order could be given (RESPONSES.can says why not).
// A kind that is up most of the time, or has no order that can work, is a candidate for a notice instead of a concern; decide with Albert before changing any.
const fs = require('fs'), zlib = require('zlib'), lib = require('../tests/lib');
const S = lib.loadSim('World,CFG,deserializeWorld,CN,RESPONSES');
const args = process.argv.slice(2), mode = args[0]; let w, days;
if (mode === 'cp') { w = lib.loadCheckpoint(S, args[1]); days = +args[2] || 160 }
else if (mode === 'seed') { w = new S.World(+args[1], { map: args[2] || 'island' }); days = +args[3] || 320 }
else if (mode === 'file') { const raw = fs.readFileSync(args[1]); w = S.deserializeWorld(JSON.parse((args[1].endsWith('.gz') ? zlib.gunzipSync(raw) : raw).toString())); days = +args[2] || 160 }
else { console.log('usage: concerns_audit.js cp NAME [DAYS] | file PATH [DAYS] | seed SEED MAP [DAYS]'); process.exit(1) }
const K = {}, kind = k => String(k).split(':')[0], get = k => K[k] || (K[k] = { up: 0, nofix: 0, ep: 0, cur: 0, long: 0, ids: new Set(), by: {} });
const C0 = S.CN(w), start = w.day, seenId = new Set(); let logN = C0.log.length;
for (let d = 1; d <= days; d++) {
  for (let t = 0; t < 1200; t++) w.step();
  const C = S.CN(w), now = new Set();
  for (const c of C.list) {
    const k = get(kind(c.key)); now.add(kind(c.key)); k.up++;
    if (!seenId.has(c.id)) { seenId.add(c.id); k.ep++ }
    const fixes = c.fix || []; if (!fixes.length || fixes.every(id => !S.RESPONSES[id] || S.RESPONSES[id].can(w))) k.nofix++;
  }
  for (const k in K) { if (now.has(k)) K[k].cur++; else { K[k].long = Math.max(K[k].long, K[k].cur); K[k].cur = 0 } }
  while (C.log.length > logN) { const e = C.log[logN++]; get(kind(e.key)).by[e.by || '?'] = (get(kind(e.key)).by[e.by || '?'] || 0) + 1 }
  if (logN > C.log.length) logN = C.log.length;
}
for (const k in K) K[k].long = Math.max(K[k].long, K[k].cur);
const rows = Object.entries(K).sort((a, b) => b[1].up - a[1].up);
console.log(`world seed ${w.seed}, ${days} days from day ${start} (pop ${w.pop})`);
console.log('kind'.padEnd(14), 'days up'.padStart(8), 'share'.padStart(6), 'times'.padStart(6), 'longest'.padStart(8), 'no order can work'.padStart(18), '  ended by');
for (const [k, v] of rows) console.log(k.padEnd(14), String(v.up).padStart(8), (Math.round(100 * v.up / days) + '%').padStart(6), String(v.ep).padStart(6), String(v.long).padStart(8), (v.up ? Math.round(100 * v.nofix / v.up) + '% of days' : '-').padStart(18), ' ', Object.entries(v.by).map(([a, b]) => `${a} ${b}`).join(', '));
console.log('flags:'); let any = false;
for (const [k, v] of rows) { const f = []; if (v.up / days > 0.5) f.push('up more than half the time'); if (v.up && v.nofix / v.up > 0.6) f.push('no order can work on most days'); if (f.length) { any = true; console.log(' ', k + ':', f.join('; ')) } }
if (!any) console.log('  none');
