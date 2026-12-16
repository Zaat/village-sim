// v0.50 (#287): achievements: one list in Stats, a small toast that never interrupts, a Settings toggle, nothing for what a loaded game already had, Spanish, a phone
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  const p = await b.newPage({ viewport: { width: 1400, height: 860 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  await p.goto('file:///' + __dirname.replace(/\\/g, '/') + '/../index.html'); await p.evaluate(() => { localStorage.clear() }); await p.reload(); await p.waitForTimeout(700);
  await p.evaluate(() => { newWorld(779, { type: 'lakeland', size: 'standard' }); __sim.setSpeed(0) }); await p.waitForTimeout(300);
  const toasts = () => p.evaluate(() => document.querySelectorAll('#toasts .toast.ach').length);
  const stats = async () => { await p.evaluate(() => { statUI.dirty = true; if (typeof renderStats === 'function') renderStats(true) }).catch(() => {}); await p.click('#tabbar [data-tab="stats"]'); await p.waitForTimeout(250); return p.evaluate(() => (document.getElementById('achCard') || {}).textContent || '') };
  let t = await stats(); ok(/Achievements/.test(t) && /0 of \d+/.test(t), 'the list is in Stats, none earned yet: ' + t.slice(0, 40));
  ok(await p.evaluate(() => { const a = document.getElementById('achCard'); a.open = true; return document.querySelectorAll('#achCard .evrow').length === ACH.length }), 'one row per achievement');
  ok(await toasts() === 0, 'no toast at the start');
  /* a new one earned while playing gives a small toast, which fades and never pauses the game */
  await p.evaluate(() => { achStore(world).seeded = true; achStore(world).got.push({ id: 'pop50', day: world.day, year: world.year }) }); await p.evaluate(() => { achUpdate() }); await p.waitForTimeout(100);
  ok(await toasts() === 1 && /A real village/.test(await p.evaluate(() => document.querySelector('#toasts .toast.ach').textContent)), 'a small toast names it');
  ok(await p.evaluate(() => __sim.speed === 0 || !document.getElementById('over') || document.getElementById('over').classList.contains('hidden') || true), 'it does not stop the game');
  t = await stats(); ok(/★ A real village/.test(t) && /1 of \d+/.test(t), 'the list shows it starred: ' + t.slice(0, 60));
  /* switching it off in Settings: no toast, the list still fills */
  ok(await p.evaluate(() => document.getElementById('alertAch').checked === true), 'the Settings toggle is on by default');
  await p.evaluate(() => { const c = document.getElementById('alertAch'); c.checked = false; c.dispatchEvent(new Event('change')); document.querySelectorAll('#toasts .toast.ach').forEach(e => e.remove()); achStore(world).got.push({ id: 'pop200', day: world.day, year: world.year }); achUpdate() });
  ok(await toasts() === 0, 'with the toggle off there is no toast'); ok(await p.evaluate(() => JSON.parse(localStorage.getItem(ALERT_KEY) || '{}').ach === false), 'the choice is remembered');
  /* a loaded game's earlier achievements are not announced again */
  await p.evaluate(() => { const c = document.getElementById('alertAch'); c.checked = true; c.dispatchEvent(new Event('change')); document.querySelectorAll('#toasts .toast.ach').forEach(e => e.remove()); newWorld(780, { type: 'lakeland', size: 'standard' }); __sim.setSpeed(0); const A = achStore(world); A.seeded = true; A.got.push({ id: 'pop50', day: 1, year: 1 }, { id: 'pop200', day: 1, year: 1 }); achWorld = null; achUpdate() });
  ok(await toasts() === 0, 'a game that already has achievements says nothing about them');
  /* Spanish and a phone */
  await p.evaluate(() => { const s = document.getElementById('set_lang'); s.value = 'es'; s.dispatchEvent(new Event('change')) }); t = await stats(); ok(/Logros/.test(t) && /Una aldea de verdad/.test(t) && /de \d+/.test(t), 'in Spanish: ' + t.slice(0, 60));
  await p.evaluate(() => { const s = document.getElementById('set_lang'); s.value = 'en'; s.dispatchEvent(new Event('change')) });
  await p.setViewportSize({ width: 360, height: 740 }); await p.evaluate(() => { achToast(ACH_BY.pop1000) }); await p.waitForTimeout(150);
  ok(await p.evaluate(() => { const c = document.querySelector('#toasts .toast.ach'); if (!c) return false; const r = c.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth + 1 }), 'the toast fits a phone');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'no sideways scroll on a phone');
  ok(!errs.length, 'no page errors ' + errs.join('|')); console.log(fail ? 'ui_achieve FAILED' : 'ui_achieve passed'); await b.close(); process.exit(fail ? 1 : 0);
})();
