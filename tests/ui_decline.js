// v0.47 (#247): rubble, overgrowth and empty homes are drawn without errors, and the inspector says how long a home has stood empty
const { chromium } = require('playwright'); const zlib = require('zlib'), fs = require('fs'), path = require('path');
const json = zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'checkpoints', 'def12_y6.json.gz'))).toString();
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  const p = await b.newPage({ viewport: { width: 1100, height: 700 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(700);
  const info = await p.evaluate(j => { adoptWorld(deserializeWorld(JSON.parse(j))); setSpeed(0); const w = world, hs = w.houses(), Y = CFG.DPS * 4; const pick = hs.slice(0, 4); pick.forEach(h => h.occ.length = 0);
    for (let i = 0; i < SHRINK.empty; i++) { w.tick += CFG.TPD; shrinkDay(w) }
    const free = []; for (let y = pick[0].y - 16; y < pick[0].y + 17; y++) for (let x = pick[0].x - 20; x < pick[0].x + 21; x++) { let c = true; for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) { const i = (y + dy) * CFG.W + x + dx; if (w.bmap[i] || w.road[i] || w.terr[i] <= TERR.SHALLOW) c = false } if (c && free.every(f => Math.abs(f.x - x) > 2 || Math.abs(f.y - y) > 2)) free.push({ x, y }) }
    const ages = [0, Y * 1.5, Y * 2.7]; w.rubble = free.slice(0, 3).map((f, i) => ({ x: f.x, y: f.y, w: 2, h: 2, d: w.day - ages[i], t: 'house' })); const c0 = w.rubble[0] || pick[0];
    R.cam.x = (c0.x + 1) * CFG.T; R.cam.y = (c0.y + 1) * CFG.T; R.cam.z = 2.5; selected = pick[0]; updateUI(); return { rub: w.rubble.length, n: pick.filter(isAbandoned).length, id: pick[0].id, x: pick[0].x, y: pick[0].y } }, json);
  ok(info.rub >= 2, 'free ground for rubble: ' + info.rub); ok(info.n === 4, 'four homes look abandoned: ' + info.n); await p.waitForTimeout(500);
  await p.screenshot({ path: path.join(__dirname, 'ui_decline.png') });
  await p.evaluate(({ x, y }) => { R.cam.x = (x + 1) * CFG.T; R.cam.y = (y + 1) * CFG.T; R.cam.z = 3; updateUI() }, info); await p.waitForTimeout(400); await p.screenshot({ path: path.join(__dirname, 'ui_decline2.png') });
  const txt = await p.evaluate(() => document.getElementById('sel').innerText);
  ok(/Empty for/.test(txt), 'the inspector shows how long the home has been empty: ' + txt.slice(0, 80));
  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 2).join(' | '));
  await b.close(); console.log(fail ? 'ui_decline: ' + fail + ' failed' : 'ui_decline: all passed'); process.exit(fail ? 1 : 0);
})();
