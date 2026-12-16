// v0.50 (#294, #296): Saves list icon buttons on one row with tooltips, Overwrite keeps the save's own name, no gap above the count; research pace info lives under Advanced in the New world dialog
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  const p = await b.newPage({ viewport: { width: 1400, height: 900 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  await p.goto('file:///' + __dirname.replace(/\\/g, '/') + '/../index.html'); await p.evaluate(async () => { localStorage.clear(); await new Promise(r => { const q = indexedDB.deleteDatabase('villagesim'); q.onsuccess = q.onerror = q.onblocked = () => r() }) }); await p.reload(); await p.waitForTimeout(700);
  await p.evaluate(() => { newWorld(781, { type: 'lakeland', size: 'standard' }); __sim.setSpeed(0) }); await p.waitForTimeout(300);
  await p.click('#menuBtn'); await p.click('#menu [data-mn=load]'); await p.waitForTimeout(400); await p.fill('#sv_name', 'Keeper'); await p.click('#sv_new'); await p.waitForTimeout(500);
  const rowInfo = () => p.evaluate(() => { const r = document.querySelector('#modal_b .saverow[data-id^="n"]'); const bs = [...r.querySelectorAll('.btnrow button')]; return { n: bs.length, ib: r.querySelectorAll('button.ib').length, tops: new Set(bs.map(x => Math.round(x.getBoundingClientRect().top))).size, titles: [...r.querySelectorAll('button.ib')].map(x => x.title), svg: [...r.querySelectorAll('button.ib')].every(x => x.querySelector('svg')), load: r.querySelector('[data-ld]').textContent, w: Math.max(...bs.map(x => x.getBoundingClientRect().right)) - r.getBoundingClientRect().left, rw: r.getBoundingClientRect().width } });
  let r = await rowInfo(); ok(r.n === 5 && r.ib === 4 && r.load === 'Load' && r.svg, 'Load stays text, four icon buttons: ' + JSON.stringify(r)); ok(r.tops === 1, 'all five on one row'); ok(['Download', 'Overwrite', 'Rename', 'Delete'].every((t, i) => r.titles[i] === t), 'each has its tooltip: ' + r.titles);
  ok(await p.evaluate(() => { const e = document.getElementById('sv_err'), c = document.querySelector('#modal_b .hint:not(#sv_err)'); return e.getBoundingClientRect().height < 6 }), 'no gap above the count');
  /* Overwrite keeps the name, even when the name box has been changed */
  await p.fill('#sv_name', 'Something else'); await p.evaluate(() => { __sim.run(1200) });
  await p.click('#modal_b [data-ov]'); ok(await p.evaluate(() => document.querySelector('#modal_b [data-ov]').textContent === 'Sure?'), 'overwrite asks first'); await p.click('#modal_b [data-ov]'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => [...document.querySelectorAll('#modal_b .sv_label')].some(x => x.textContent === 'Keeper') && ![...document.querySelectorAll('#modal_b .sv_label')].some(x => x.textContent === 'Something else')), 'overwrite keeps the save\'s own name');
  await p.setViewportSize({ width: 360, height: 740 }); await p.waitForTimeout(200); r = await rowInfo(); ok(r.tops === 1, 'still one row on a phone'); ok(await p.evaluate(() => { const m = document.getElementById('modal_b'); return m.scrollWidth <= m.clientWidth + 1 }), 'no sideways scroll on a phone');
  await p.evaluate(() => { const s = document.getElementById('set_lang'); s.value = 'es'; s.dispatchEvent(new Event('change')) }); await p.keyboard.press('Escape'); await p.click('#menuBtn'); await p.click('#menu [data-mn=load]'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => /Cargar/.test(document.querySelector('#modal_b [data-ld]').textContent)), 'Load in Spanish'); await p.evaluate(() => { const s = document.getElementById('set_lang'); s.value = 'en'; s.dispatchEvent(new Event('change')) });
  /* research pace under Advanced */
  await p.keyboard.press('Escape'); await p.setViewportSize({ width: 1400, height: 900 }); await p.evaluate(() => nwOpen()); await p.waitForTimeout(300);
  ok(await p.evaluate(() => { const a = document.querySelector('details.nwadv'), d = document.getElementById('nw_diff'); return a.contains(document.getElementById('nw_pace')) && /Research pace/.test(a.textContent) && !/Research pace/.test(d.textContent) && /Difficulty/.test(d.textContent) }), 'research pace is under Advanced; Difficulty stays outside');
  ok(!errs.length, 'no page errors ' + errs.join('|')); console.log(fail ? 'ui_saves_icons FAILED' : 'ui_saves_icons passed'); await b.close(); process.exit(fail ? 1 : 0);
})();
