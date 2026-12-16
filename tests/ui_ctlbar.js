// v0.50 (#298) control bar: pause/resume always visible and pulsing while paused, the speed menu under the speed label,
// Follow in the Inspector (and F), and the bar still fits a phone
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  const p = await b.newPage({ viewport: { width: 1400, height: 900 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  await p.goto('file:///' + __dirname.replace(/\\/g, '/') + '/../index.html'); await p.evaluate(() => { localStorage.clear() }); await p.reload(); await p.waitForTimeout(700);
  await p.evaluate(() => { newWorld(777, { type: 'lakeland', size: 'standard' }); __sim.setSpeed(10); for (let i = 0; i < 1200 * 6; i++) world.step() });
  const vis = sel => p.evaluate(sel => { const e = document.querySelector(sel); if (!e) return false; const r = e.getBoundingClientRect(), s = getComputedStyle(e); return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0 }, sel);
  const anim = () => p.evaluate(() => getComputedStyle(document.getElementById('playBtn')).animationName);
  // pause and resume
  ok(await vis('#playBtn'), 'the pause button is in the bar'); ok((await anim()) === 'none', 'it does not pulse while the village runs');
  await p.click('#playBtn'); ok(await p.evaluate(() => speed === 0), 'it pauses'); ok((await anim()) === 'resumePulse', 'while paused the resume button pulses: ' + await anim());
  await p.emulateMedia({ reducedMotion: 'reduce' }); ok((await anim()) === 'none', 'it stays steady (no pulse) when the system asks for reduced motion');
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await p.click('#playBtn'); ok(await p.evaluate(() => speed > 0), 'it resumes');
  // the speed menu
  ok(!(await vis('#spMenu')), 'the speed menu starts closed'); ok(!(await vis('.presets button[data-sp="30"]')), 'the six speed buttons are not on the bar');
  await p.click('#spLabel'); ok(await vis('#spMenu'), 'clicking the speed opens the menu'); ok(await p.evaluate(() => document.querySelectorAll('#spMenu [data-sp]').length === 6), 'it offers six speeds');
  await p.click('#spMenu [data-sp="30"]'); ok(await p.evaluate(() => speed === 30 && document.getElementById('spLabel').textContent === '30×'), 'a choice sets the speed'); ok(!(await vis('#spMenu')), 'and closes the menu');
  await p.click('#spLabel'); await p.keyboard.press('Escape'); ok(!(await vis('#spMenu')), 'Esc closes the menu');
  await p.click('#spLabel'); await p.mouse.click(300, 400); ok(!(await vis('#spMenu')), 'a click elsewhere closes it');
  await p.keyboard.press('3'); ok(await p.evaluate(() => speed === 10), 'the number keys still work');
  // Follow lives in the Inspector
  ok(!(await vis('#fol')), 'no Follow button in the bar');
  await p.evaluate(() => __sim.select(world.vills[0])); await p.waitForTimeout(150); ok(await vis('#sel [data-follow]'), 'a selected villager has a Follow button in the Inspector');
  await p.click('#sel [data-follow]'); await p.waitForTimeout(100); ok(await p.evaluate(() => follow === true && !!document.querySelector('#sel [data-follow].on')), 'it turns Follow on and shows it');
  await p.keyboard.press('f'); await p.waitForTimeout(100); ok(await p.evaluate(() => follow === false), 'F turns it off again');
  await p.evaluate(() => __sim.select(world.houses()[0])); await p.waitForTimeout(150); ok(!(await vis('#sel [data-follow]')), 'a building has no Follow button');
  // clean layout keeps pause and the speed label
  await p.evaluate(() => { document.body.dataset.layout = 'clean' }); ok(await vis('#playBtn') && await vis('#spLabel'), 'the clean view still shows pause and the speed'); await p.evaluate(() => { document.body.dataset.layout = '' });
  // a phone
  const q = await b.newPage({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true }); await q.goto('file:///' + __dirname.replace(/\\/g, '/') + '/../index.html'); await q.waitForTimeout(800);
  const fits = await q.evaluate(() => { const c = document.getElementById('ctl'), r = c.getBoundingClientRect(), pb = document.getElementById('playBtn').getBoundingClientRect(), sp = document.getElementById('spLabel').getBoundingClientRect(); return { left: r.left, right: r.right, w: innerWidth, pb: pb.width > 0, sp: sp.width > 0 } });
  ok(fits.left >= -1 && fits.right <= fits.w + 1 && fits.pb && fits.sp, 'the bar fits a phone and shows pause and the speed: ' + JSON.stringify(fits));
  await q.tap('#spLabel'); ok(await q.evaluate(() => { const m = document.getElementById('spMenu'); if (!m.classList.contains('open')) return false; const r = m.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth }), 'the speed menu opens fully on screen on a phone');
  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 2).join(' | '));
  await b.close(); console.log(fail ? 'FAILED ' + fail : 'ui_ctlbar passed'); process.exit(fail ? 1 : 0);
})();
