// v0.49 (#281): the "test player". Opens the game, plays a few years, then clicks through every button the player can see, at a desktop and a phone size,
// and reports errors, buttons that do nothing and anything that overflows the screen. REPORT ONLY: it never fails a release (exit 0 unless the page cannot start).
// Run it once per x.y release near the end of a build:  node tools/run.js crawler   (not part of the default full run)
const { chromium } = require('playwright'); const { OLD_PACE } = require('./lib');
const SKIP = /(start new village|start a village|^start$|same world again|new world|restart|delete|clear|reset|erase|import|export|load|replace|rewind|time travel|^ok$|^cancel$|keep watching)/i;
(async () => {
  const b = await chromium.launch(), report = [];
  for (const [label, vp] of [['desktop', { width: 1400, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
    const p = await b.newPage({ viewport: vp }), errs = [], cons = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') cons.push(m.text().slice(0, 160)) });
    await p.goto('file:///' + __dirname.replace(/\\/g, '/') + '/../index.html'); await p.evaluate(() => { localStorage.clear() }); await p.reload(); await p.waitForFunction(() => window.__sim);
    await p.evaluate(o => { Object.assign(CFG, o); newWorld(2468, { type: 'archipelago', size: 'standard', hardship: 0 }); __sim.setSpeed(0); for (let i = 0; i < 1200 * 32 * 6; i++) world.step() }, OLD_PACE);
    // a queue of controls: every click may reveal more (a tab, a menu, a dialog), so look again after each one; each control is tried once
    const seen = new Set(); let did = 0, total = 0; const nothing = [], bad = [];
    const collect = () => p.evaluate(() => [...document.querySelectorAll('button, [role=tab], summary')].filter(e => e.offsetParent && e.getBoundingClientRect().width > 4).map(e => { const k = (e.id || '') + '|' + (e.textContent || e.title || '').replace(/\s+/g, ' ').trim().slice(0, 40) + '|' + (e.dataset.mn || e.dataset.tab || e.dataset.t || ''); if (!e.hasAttribute('data-crawl')) e.setAttribute('data-crawl', k); return { k, t: (e.textContent || e.title || e.id || '').trim().slice(0, 40), id: e.id } }));
    for (let round = 0; round < 6 && did < 140; round++) {
      const items = (await collect()).filter(it => !seen.has(it.k)); if (!items.length) break;
      for (const it of items) {
        seen.add(it.k); total++;
        if (SKIP.test(it.t) || /^(restart|nw_go|over_|rep_go|set_lang)/.test(it.id) || did >= 140) continue;
        const before = await p.evaluate(() => document.body.innerHTML.length + '|' + document.title);
        try { await p.click(`[data-crawl="${it.k.replace(/"/g, '\\"')}"]`, { timeout: 700 }) } catch (e) { continue }
        did++; await p.waitForTimeout(30);
        const st = await p.evaluate(() => ({ after: document.body.innerHTML.length + '|' + document.title, wide: document.documentElement.scrollWidth > innerWidth + 4 }));
        if (st.after === before) nothing.push(it.t || it.id); if (st.wide) bad.push('wider than the screen after "' + (it.t || it.id) + '"');
        await p.keyboard.press('Escape'); await p.evaluate(() => { for (const id of ['modal', 'nw', 'over']) { const e = document.getElementById(id); if (e) e.style.display = 'none' } });
      }
    }
    const items = { length: total };
    report.push(`${label}: ${items.length} controls seen, ${did} clicked; ${errs.length} page errors${errs.length ? ' (' + [...new Set(errs)].slice(0, 3).join(' | ') + ')' : ''}; ${cons.length} console errors${cons.length ? ' (' + [...new Set(cons)].slice(0, 3).join(' | ') + ')' : ''}; no visible change after: ${[...new Set(nothing)].slice(0, 12).join(', ') || 'none'}${bad.length ? '; ' + [...new Set(bad)].slice(0, 4).join('; ') : ''}`);
    await p.close();
  }
  await b.close(); console.log('crawler report (information only):\n  ' + report.join('\n  ')); process.exit(0);
})().catch(e => { console.log('crawler could not run:', e.message); process.exit(1) });
