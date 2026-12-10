#!/usr/bin/env node
/* tools/statehash.js - prove in seconds that a change did NOT change how the game plays (v0.47).
   Loads a few checkpoints, runs each for a number of days, and hashes the whole saved state (every stock, villager, building, the random generator).
   Two runs of the same code give the same hashes; a change that alters behaviour anywhere in these worlds changes a hash.
     node tools/statehash.js            print the hashes and compare them with tests/statehash.json (exit 1 if any differ)
     node tools/statehash.js --save     write the current hashes as the reference (do this when a behaviour change is wanted and checked)
     node tools/statehash.js --worlds=def12_y6:30,late_y105:2    use other checkpoints and day counts
   Use it for work that must not change behaviour: a dormant switch (CFG.ONE_BIRTH = 0), a refactor, or new text that draws no random numbers.
   It is NOT the golden test: the golden covers the first 30 days of fresh worlds; this covers older, bigger worlds. */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), lib = require('../tests/lib');
const REF = path.join(lib.ROOT, 'tests', 'statehash.json');
const args = process.argv.slice(2), save = args.includes('--save'), wf = args.find(a => a.startsWith('--worlds='));
const DEFAULT = 'def12_y6:24,def777_d110:16,cont351_y26:8,late_y105:2';
const worlds = (wf ? wf.slice(9) : DEFAULT).split(',').map(s => { const [n, d] = s.split(':'); return [n, +d || 8] });
const S = lib.loadSim('World,CFG,deserializeWorld,serializeWorld');
const ref = fs.existsSync(REF) ? JSON.parse(fs.readFileSync(REF, 'utf8')) : {}, now = {}; let bad = 0; const t00 = Date.now();
for (const [name, days] of worlds) {
  const t0 = Date.now(), w = lib.loadCheckpoint(S, name);
  for (let t = 0; t < S.CFG.TPD * days; t++) w.step();
  const d = S.serializeWorld(w); delete d.savedAt; delete d.appV; delete d.meta; for (const v of d.vills) delete v.mem; delete d.voices; delete d.stats; if (!d.absorb) delete d.absorb; delete d.rubble; delete d.decline; for (const b of d.buildings) delete b.empty;   // dormant records (v0.47): absorb, rubble, empty-home counters       // thoughts and their stats are display-only       // v0.47: memories are display-only and new, so they are left out of the equivalence check
  const h = crypto.createHash('sha1').update(JSON.stringify(d)).digest('hex').slice(0, 12), key = name + ':' + days; now[key] = h;
  const was = ref[key], tag = save ? 'saved' : was === undefined ? 'new (no reference)' : was === h ? 'same' : 'DIFFERENT (was ' + was + ')'; if (!save && was !== undefined && was !== h) bad++;
  console.log(`${key.padEnd(22)} ${h}  ${tag}  pop ${w.pop}  ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
if (save) { fs.writeFileSync(REF, JSON.stringify({ ...ref, ...now }, null, 1) + '\n'); console.log('wrote ' + path.relative(lib.ROOT, REF)) }
console.log(`${((Date.now() - t00) / 1000).toFixed(1)}s total` + (bad ? `, ${bad} DIFFERENT` : ''));
process.exit(bad ? 1 : 0);
