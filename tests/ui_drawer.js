// v0.45: the Settings & tools drawer uses most of the village view on narrow screens and never reaches below it
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  for (const [w, h] of [[390, 800], [360, 640], [749, 821]]) { const p = await b.newPage({ viewport: { width: w, height: h } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('file:///' + __dirname.replace(/\\/g, '/') + '/../index.html'); await p.evaluate(() => { localStorage.clear() }); await p.reload(); await p.waitForTimeout(700);
    await p.evaluate(() => { newWorld(777, { type: 'lakeland', size: 'standard' }); __sim.setSpeed(0); document.getElementById('drawer').classList.add('open') }); await p.waitForTimeout(250);
    const r = await p.evaluate(() => { const d = document.getElementById('drawer').getBoundingClientRect(), s = document.getElementById('stage').getBoundingClientRect(); return { top: d.top, bottom: d.bottom, h: d.height, sb: s.bottom, sh: s.height, sw: d.right <= innerWidth } });
    ok(r.bottom <= r.sb + 1 && r.top >= 0, w + ': drawer stays inside the village view ' + JSON.stringify(r)); ok(w > 400 || r.h >= r.sh * 0.78, w + ': drawer uses most of the height ' + JSON.stringify(r)); ok(r.sw, w + ': inside the width');
    ok(errs.length === 0, 'no errors'); await p.close() }
  await b.close(); console.log(fail ? 'FAILED ' + fail : 'ui_drawer passed'); process.exit(fail ? 1 : 0) })();
