#!/usr/bin/env node
// tools/measure.js (v0.57, #400 #242): run fresh worlds forward and report what the player reads: which mood and growth words show and how often, how often the government changes,
// how far villages get for their size, and how often a village falls below five, recovers or ends.
//   node tools/measure.js [YEARS] [SEED:MAP ...] [--out FILE]
const fs = require('fs'), lib = require('../tests/lib'), S = lib.loadSim('World,CFG,TECHS,AGES,growthStatus');
const argv = process.argv.slice(2), oi = argv.indexOf('--out'), out = oi >= 0 ? argv.splice(oi, 2)[1] : null;
const years = +argv[0] || 40, specs = argv.slice(1).length ? argv.slice(1) : ['1:island', '2:lakeland', '3:valley', '4:island', '5:lakeland', '6:valley'];
const moodWord = m => m > 80 ? 'joyful' : m > 62 ? 'content' : m > 42 ? 'uneasy' : m > 25 ? 'unhappy' : 'miserable';
const add = (o, k) => o[k] = (o[k] || 0) + 1, share = o => { const t = Object.values(o).reduce((a, b) => a + b, 0) || 1; return Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round(100 * v / t)}%`).join(', ') };
const age = w => { let top = 0; for (const id in w.tech.known) top = Math.max(top, S.TECHS[id].age || 0); return top };
const lines = [], say = s => { lines.push(s); console.log(s); if (out) fs.writeFileSync(out, lines.join('\n') + '\n') };
const all = { mood: {}, person: {}, growth: {} };
for (const spec of specs) {
  const [seed, map] = spec.split(':'), w = new S.World(+seed, { map: map || 'island' }), mood = {}, growth = {}, person = {}, t0 = Date.now();
  let labels = 0, label = w.regime && w.regime.label, peak = w.pop, low = 0, recovered = 0, below = false, ageAt = [], last = 0;
  for (let d = 1; d <= years * 32 && !w.over; d++) {
    for (let t = 0; t < 1200; t++) w.step();
    if (w.regime && w.regime.label !== label) { labels++; label = w.regime.label }
    peak = Math.max(peak, w.pop); if (w.pop < 5 && !below) { below = true; low++ } else if (w.pop >= 8 && below) { below = false; recovered++ }
    const a = age(w); if (a > last) { last = a; ageAt.push(`${S.AGES[a] || a} Y${w.year} at ${w.pop}`) }
    if (w.vills.length) { const m = w.vills.reduce((s, v) => s + v.mood, 0) / w.vills.length; add(mood, moodWord(m)); add(all.mood, moodWord(m)); for (const v of w.vills) { add(person, moodWord(v.mood)); add(all.person, moodWord(v.mood)) } }
    if (d % (8 * 32) === 0 && out) fs.writeFileSync(out + '.now', `seed ${seed}, ${map}, year ${w.year}: ${w.pop} people (peak ${peak}), ${Math.round((Date.now() - t0) / 1000)} s\nvillage mood: ${share(mood)}\npeople: ${share(person)}\ngrowth: ${share(growth)}\ngovernment changes: ${labels}; below 5: ${low}, recovered: ${recovered}\nages: ${ageAt.join('; ')}\n`);
    if (w.flow) { const g = S.growthStatus(w); add(growth, g.state); add(all.growth, g.state) }
  }
  const yrs = Math.max(1, w.year);
  say(`\n## seed ${seed}, ${map}: ${w.over ? 'ended (' + w.over.kind + ') in year ' + w.year : 'year ' + w.year}, ${w.pop} people (peak ${peak}), ${Math.round((Date.now() - t0) / 1000)} s`);
  say(`village mood word, by day: ${share(mood)}`); say(`people's mood words: ${share(person)}`); say(`growth state, by day: ${share(growth)}`);
  say(`government label changes: ${labels} (${(labels * 10 / yrs).toFixed(1)} per 10 years)`); say(`fell below 5: ${low}, recovered to 8 or more: ${recovered}`); say(`ages: ${ageAt.join('; ') || 'none'}`);
}
say(`\n## all worlds\nvillage mood word: ${share(all.mood)}\npeople: ${share(all.person)}\ngrowth: ${share(all.growth)}`);
