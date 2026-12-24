const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///' + __dirname.replace(/\\/g, '/') + '/../index.html'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800);
  await p.evaluate(() => { newWorld(12); __sim.setSpeed(0) });
  await p.evaluate(() => { for (let i = 0; i < 1200 * 32 * 1; i++) world.step() });
  await p.evaluate(() => showTab('events')); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !document.getElementById('momCard')), 'no separate Moments card');
  await p.click('#feedCard button:text-is("Moments")'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.querySelectorAll('#feedCard .mom').length > 0), 'Moments album lists scenes');
  ok(await p.evaluate(() => document.querySelectorAll('#feedCard .mq').length > 0), 'scenes carry voices');
  const d0 = await p.evaluate(() => world.day);
  await p.selectOption('#runTo', 'season'); await p.waitForFunction(() => document.getElementById('sumCard').style.display !== 'none', null, { timeout: 60000 });
  const r = await p.evaluate(() => ({ day: world.day, DPS: CFG.DPS, spd: speed, txt: document.getElementById('sumCard').innerText }));
  ok(r.spd === 0, 'paused at the target'); ok(r.day > d0 && (r.day - 1) % r.DPS === 0, 'stopped at a season start: day ' + r.day); ok(/what happened/i.test(r.txt), 'summary shown');
  await p.screenshot({ path: 'tests/ui_moments.png' }); ok(!errs.length, 'no page errors ' + errs.join('|'));
  console.log(fail ? fail + ' failed' : 'moments ui ok'); await b.close(); process.exit(fail ? 1 : 0);
})();
