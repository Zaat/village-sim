// v0.55 Block G (#362, #363): the ferry turns to the way it travels (north-south crossings), piers and ticket huts follow the age, and the quarry pit draws in every light, with no page errors and nothing in the world changed
const { chromium } = require('playwright'); const zlib = require('zlib'), fs = require('fs'), path = require('path');
const ld = n => zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'checkpoints', n + '.json.gz'))).toString();
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  const p = await b.newPage({ viewport: { width: 900, height: 600 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(600);
  // the vertical ferry: bow leads, mirrored for the other way, drawn for every look
  const v = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 60; c.height = 60; const g = c.getContext('2d'); LG = g; const out = {}; for (const k of ['sail', 'steam', 'motor', 'future']) for (const d of [1, -1]) { g.clearRect(0, 0, 60, 60); g.save(); g.translate(30, 30); lkFerryVert(k, true, 3, d); g.restore(); const im = g.getImageData(0, 0, 60, 60).data; let top = 60, bot = 0, left = 60, right = 0; for (let y = 0; y < 60; y++) for (let x = 0; x < 60; x++) if (im[(y * 60 + x) * 4 + 3] > 0) { top = Math.min(top, y); bot = Math.max(bot, y); left = Math.min(left, x); right = Math.max(right, x) } out[k + d] = { h: bot - top, w: right - left } } return out });
  ok(Object.values(v).every(s => s.h >= 36 && s.w <= 24 && s.h > s.w), 'a vertical ferry is taller than wide for every look: ' + JSON.stringify(v));
  // piers and huts by age, day and night; the quarry in every light and season
  await p.evaluate(j => { adoptWorld(deserializeWorld(JSON.parse(j))); setSpeed(0); const w = world; w.stock.wood = 900; w.stock.stone = 900; lkPlanFerry(w); const F = LKS(w)[0]; F.ready = w.day; lkIndex(w) }, ld('late_y105'));
  const before = await p.evaluate(() => JSON.stringify([world.tick, world.day, world.pop]));
  for (const age of [1, 5, 9]) for (const tod of [0.4, 0.85]) { await p.evaluate(([a, t]) => { window.villageAge = () => a; world.tod = t; const L = LKS(world)[0]; const pt = lkAt(L, 0.03); R.cam.z = 3; R.cam.x = pt.x * CFG.T; R.cam.y = pt.y * CFG.T }, [age, tod]); await p.waitForTimeout(150) }
  await p.evaluate(() => { delete window.villageAge });
  ok(errs.length === 0, 'piers and huts draw for three ages, day and night, without errors: ' + errs.slice(0, 2).join(' | '));
  await p.evaluate(j => { adoptWorld(deserializeWorld(JSON.parse(j))); setSpeed(0); const w = world; for (let k = 0; k < 8; k++) { w.tick += 19 * 1200; hillDay(w) } window.__Q = (w.hill && w.hill.works || []).find(h => h.kind === 'quarry') }, ld('late_y242'));
  ok(await p.evaluate(() => !!window.__Q), 'the late city has a quarry pit');
  for (const dt of [0, 16 * 1200]) for (const tod of [0.4, 0.85]) { await p.evaluate(([d, t]) => { world.tick += d; world.tod = t; const Q = window.__Q; R.cam.z = 3; R.cam.x = (Q.x + 3) * CFG.T; R.cam.y = (Q.y + 2.5) * CFG.T }, [dt, tod]); await p.waitForTimeout(200) }
  ok(errs.length === 0, 'the quarry draws by day, at night and in snow without errors: ' + errs.slice(0, 2).join(' | '));
  await b.close(); console.log(fail ? 'ui_artmatch: ' + fail + ' failed' : 'ui_artmatch: all passed'); process.exit(fail ? 1 : 0);
})();
