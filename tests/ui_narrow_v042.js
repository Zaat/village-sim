// v0.42: the new screens fit narrow windows (749x821 and 380x760): ⚑ badge always shown and inside the window, concerns panel with Orders, tile card, legend, resource sheet
const { chromium } = require('playwright'); const { OLD_PACE } = require('./lib');
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  for (const vp of [{ width: 749, height: 821 }, { width: 380, height: 760 }]) {
    const p = await b.newPage({ viewport: vp }); const errs = []; p.on('pageerror', e => errs.push(e.message)); const tag = vp.width + 'px: ';
    await p.goto('file:///' + __dirname.replace(/\\/g, '/') + '/../index.html'); await p.evaluate(() => { localStorage.clear() }); await p.reload(); await p.waitForFunction(() => window.__sim);
    await p.evaluate(o => { Object.assign(CFG, o); newWorld(778, { type: 'island', size: 'standard' }); __sim.setSpeed(0); for (let i = 0; i < 1200 * 30; i++) world.step(); updateUI(); renderConcerns(true) }, OLD_PACE); await p.waitForTimeout(300);
    const box = s => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), disp: cs.display } }, s);
    const sw = () => p.evaluate(() => document.documentElement.scrollWidth);
    let hb = await box('#hudConcern'); ok(hb && hb.disp !== 'none', tag + 'badge is shown even with no concerns'); ok(hb && hb.l >= 0 && hb.r <= vp.width, tag + 'badge inside the window: ' + JSON.stringify(hb));
    await p.evaluate(() => { world.stock.food = 3; concernsDay(world); renderConcerns(true) }); await p.click('#hudConcern'); await p.waitForTimeout(200);
    const pn = await box('#concernPanel'); ok(pn && pn.l >= -1 && pn.r <= vp.width + 1, tag + 'concerns panel fits the width: ' + JSON.stringify(pn));
    ok(await p.evaluate(() => /Give an order/.test(document.getElementById('cnBody').innerText)), tag + 'Orders section is in the panel');
    ok(await p.evaluate(() => { const o = document.getElementById('cnBody'); return o.scrollWidth <= o.clientWidth + 2 }), tag + 'panel body has no sideways scroll');
    ok(await p.evaluate(() => !!document.querySelector('#cnBody button[data-loc]')), tag + 'Locate button is offered');
    await p.click('#cnClose'); await p.waitForTimeout(100);
    await p.evaluate(() => { const T = CFG.T; let f = null; for (let y = 4; y < CFG.H - 4 && !f; y++) for (let x = 4; x < CFG.W - 4 && !f; x++) { const i = y * CFG.W + x; if (world.terr[i] === TERR.GRASS && !world.feat[i] && !world.bmap[i]) f = { x, y } } __sim.select({ tile: true, x: f.x, y: f.y }) }); await p.waitForTimeout(150);
    ok(await p.evaluate(() => /Open grass/.test(document.getElementById('sel').innerText)), tag + 'tile card reads');
    ok(await p.evaluate(() => { const s = document.getElementById('sel'); return s.scrollWidth <= s.clientWidth + 2 }), tag + 'tile card has no sideways scroll');
    await p.evaluate(() => helpOpen()); await p.waitForTimeout(100);
    ok(await p.evaluate(() => { const m = document.getElementById('modal_b'); return m.scrollWidth <= m.clientWidth + 2 }), tag + 'legend fits');
    await p.evaluate(() => modalClose()); ok(await sw() <= vp.width + 1, tag + 'page has no sideways scroll: ' + await sw());
    await p.screenshot({ path: `tests/ui_narrow_v042_${vp.width}.png` });
    ok(errs.length === 0, tag + 'no page errors: ' + errs.slice(0, 2).join(' | ')); await p.close();
  }
  await b.close(); console.log(fail ? 'FAILED ' + fail : 'ui_narrow_v042 passed'); process.exit(fail ? 1 : 0);
})();
