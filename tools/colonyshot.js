#!/usr/bin/env node
/* A ready-made colony, photographed (#410): node tools/colonyshot.js [mars|moon|ice] [street|land|ring] [night,broken,build] [out.png]
   For looking at colony drawing without playing 30 years first. The setup is exported for page tests. */
const path = require('path'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..');
const BODIES = { mars: 'Mars', moon: 'the Moon', ice: 'an outer ice moon' };
function setup(o) {
  window.overCheck = () => {}; window.stageCheck = () => {}; newWorld(2, { type: 'lakeland', size: 'standard' }); __sim.setSpeed(0); const w = world, S = SP(w);
  const c = { id: 1, name: 'Ares', day: w.day, year: w.year, pop: SPACE.crew, peak: SPACE.crew, suff: 0, full: 0, state: 'founding', sup: 1, lastSupply: w.day, loyalty: 1, lost: 0, sent: 0, log: [], body: o.body, tier: 0, disc: [], hist: [] };
  colFresh(c, w.day); c.shape = o.shape; c.ord = c.mods.slice(); S.colonies.push(c); S.next = 2;
  for (let d = 0; d < (o.days || 1100); d++) { w.day++; colonyDay(w, c); if (c.parts < 20) c.parts += 2; if (c.fd < 200) c.fd += 20 }
  if (o.broken) { c.sys.water.brk = 1; c.sys.air.brk = 1 } else if (c.sys) for (const k of COLSYS) c.sys[k].brk = 0;
  if (o.build) c.bd = [{ k: 'food', to: c.sys.food.lv + 1, left: 3, tot: 8 }];
  openColony(1); R.cam.z = 1.5; if (o.night) { const L = (COL_DAYLEN[colonyMap(w, c).key] || 1) * CFG.TPD, t = (0.85 - c.id * 0.13 + 1) % 1; w.tick = Math.floor(w.tick / L) * L + Math.floor(t * L) } __sim.setSpeed(o.night ? 0 : 1);
}
module.exports = { setup, BODIES };
if (require.main === module) (async () => {
  const a = process.argv.slice(2), body = a[0] || 'mars', shape = a[1] || 'land', flags = (a[2] || '').split(','), out = a[3] || `/tmp/colony_${body}_${shape}.png`;
  const { chromium } = require(path.join(process.env.NODE_PATH || cp.execSync('npm root -g').toString().trim(), 'playwright'));
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1300, height: 850 } }); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 300)));
  await p.goto('file://' + ROOT + '/index.html'); await p.waitForTimeout(400);
  await p.evaluate(setup, { body: BODIES[body] || body, shape, night: flags.includes('night'), broken: flags.includes('broken'), build: flags.includes('build') });
  await p.waitForTimeout(1200); await p.screenshot({ path: out }); console.log(out); await b.close();
})();
