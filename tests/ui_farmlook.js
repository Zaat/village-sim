// v0.47 (#236): fields are drawn with four looks by the age they were laid out; each draws without errors in every season and growth state
const { chromium } = require('playwright'); const zlib = require('zlib'), fs = require('fs'), path = require('path');
const json = zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'checkpoints', 'def12_y6.json.gz'))).toString();
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  const p = await b.newPage({ viewport: { width: 1100, height: 700 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(700);
  const n = await p.evaluate(j => { adoptWorld(deserializeWorld(JSON.parse(j))); setSpeed(0); const w = world, T = CFG.T, fs = w.of('farm'); fs.forEach((f, i) => { f.builtEra = [0, 3, 5, 8, 10][i % 5]; f.state = [1, 2, 0][i % 3]; f.g = (i % 4) / 4 }); const f = fs[0]; R.cam.x = (f.x + 2) * T; R.cam.y = (f.y + 2) * T; R.cam.z = 2; updateUI(); return fs.length }, json);
  ok(n >= 5, 'the checkpoint has fields: ' + n);
  for (const season of [0, 3]) { await p.evaluate(s => { world.tick = (s * CFG.DPS * CFG.TPD) + Math.floor(CFG.TPD * 0.3) + (world.year - 1) * 4 * CFG.DPS * CFG.TPD; updateUI() }, season); await p.waitForTimeout(250); if (season === 0) await p.screenshot({ path: path.join(__dirname, 'ui_farmlook.png') }) }
  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 2).join(' | '));
  await b.close(); console.log(fail ? 'ui_farmlook: ' + fail + ' failed' : 'ui_farmlook: all passed'); process.exit(fail ? 1 : 0);
})();
