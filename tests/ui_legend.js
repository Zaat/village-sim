// v0.42 #198: How to play has a legend (hat colours, fields, minimap, rings) and lists every specialty building from the PROJECTS table
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  for (const vp of [{ width: 1500, height: 950 }, { width: 380, height: 760 }]) {
    const p = await b.newPage({ viewport: vp }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('file:///' + __dirname.replace(/\\/g, '/') + '/../index.html'); await p.evaluate(() => { localStorage.clear() }); await p.reload(); await p.waitForTimeout(800);
    await p.evaluate(() => helpOpen()); await p.waitForTimeout(100);
    const t = await p.evaluate(() => document.getElementById('modal_b').innerText), n = await p.evaluate(() => Object.keys(PROJECTS).length);
    ok(/Legend/.test(t) && /Hat colour/.test(t) && /ripe, ready to harvest/.test(t) && /Minimap/.test(t), vp.width + ': legend sections present');
    ok(/Great Hall/.test(t) && /Library/.test(t) && /Bastion/.test(t) && /Monument/.test(t), vp.width + ': great works listed with their effects');
    ok(await p.evaluate(n => document.querySelectorAll('#modal_b ul li b').length >= n, n), vp.width + ': every specialty building has a line');
    ok(await p.evaluate(() => { const m = document.getElementById('modal_b'); return m.scrollWidth <= m.clientWidth + 2 }), vp.width + ': legend fits the width (no sideways scroll)');
    ok(errs.length === 0, 'no page errors: ' + errs.join('; ')); await p.close();
  }
  await b.close(); console.log(fail ? 'ui_legend: ' + fail + ' failed' : 'ui_legend: all passed'); process.exit(fail ? 1 : 0);
})();
