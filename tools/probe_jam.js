#!/usr/bin/env node
// tools/probe_jam.js (v0.42, read-only): door-jam and assign-idle checks from the Village Builder research, on a checkpoint.
//   node tools/probe_jam.js late_y105 [DAYS]
// Door jam: how many awake villagers stand within 2 tiles of one building at a sampling moment, and how many of them have not moved for 300 ticks while holding a path or job.
// Assign-idle: how many villagers are Idle, and how many keep the same job label for 400 ticks without finishing (a loop that is drafted again and again), plus buildings under 20% hp.
const lib = require('../tests/lib'), S = lib.loadSim('World,CFG,deserializeWorld'), name = process.argv[2] || 'late_y105', days = +process.argv[3] || 10;
const w = lib.loadCheckpoint(S, name), T = 1200, track = new Map(); let worstPile = { n: 0 }, worstStuck = 0, idleMax = 0, loopMax = 0, samples = 0, sumIdle = 0, sumStuck = 0;
for (let d = 0; d < days; d++) for (let t = 0; t < T; t++) {
  w.step();
  if (t % 100 !== 0 || d < 1) continue; samples++;
  const awake = w.vills.filter(v => !v.sleeping && v.alive !== false); let idle = 0, loops = 0, stuck = 0; const near = new Map();
  for (const v of awake) {
    const k = track.get(v.id), lab = v.label || 'none', pos = Math.round(v.x * 4) + ',' + Math.round(v.y * 4);
    if (lab === 'Idle') idle++;
    if (k && k.pos === pos && k.lab === lab) { k.n += 100; if (k.n >= 300 && lab !== 'Idle' && (v.path && v.path.length || v.cur)) stuck++; if (k.n >= 400 && lab !== 'Idle') loops++ } else track.set(v.id, { pos, lab, n: 0 });
    for (const b of w.buildings.values()) if (Math.hypot(b.x + b.w / 2 - v.x, b.y + b.h / 2 - v.y) < 2 + b.w / 2) { near.set(b.id, (near.get(b.id) || 0) + 1); break }
  }
  for (const [id, n] of near) if (n > worstPile.n) { const b = w.buildings.get(id); worstPile = { n, type: b.type, at: b.x + ',' + b.y, day: w.day } }
  worstStuck = Math.max(worstStuck, stuck); idleMax = Math.max(idleMax, idle); loopMax = Math.max(loopMax, loops); sumIdle += idle; sumStuck += stuck;
}
let weak = 0, total = 0; for (const b of w.buildings.values()) { if (b.maxHp) { total++; if (b.hp / b.maxHp < 0.2) weak++ } }
console.log(`${name}: ${days} days, ${w.vills.length} focus villagers, pop ${w.pop}`);
console.log(`door jam: worst pile ${worstPile.n} at one building (${worstPile.type || '-'} ${worstPile.at || ''}, day ${worstPile.day || '-'}); most stuck-with-a-path at once ${worstStuck}, mean ${(sumStuck / samples).toFixed(1)}`);
console.log(`assign-idle: idle at most ${idleMax}, mean ${(sumIdle / samples).toFixed(1)}; same job and place for 400+ ticks at most ${loopMax}; buildings under 20% hp: ${weak} of ${total}`);
