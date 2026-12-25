// v0.58 (#359): the disaster button is in Play only, a list with five kinds and three sizes, a click on the map starts it, a point is kept just before it, the card tells the sum; on a phone it is in the menu
const { chromium } = require('playwright'), fs = require('fs'), z = require('zlib');
let save = JSON.parse(z.gunzipSync(fs.readFileSync(__dirname + '/checkpoints/a12h0_y24.json.gz'))); if (save.world || save.save) save = save.world || save.save;
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  for (const [name, w, h] of [['desktop', 1280, 800], ['phone', 390, 780]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } }), errs = []; p.on('pageerror', e => errs.push(e.message)); const phone = name === 'phone', shown = id => p.evaluate(id => { const r = $(id).getBoundingClientRect(); return r.width > 0 && r.height > 0 }, id);
    await p.goto('file:///' + __dirname.replace(/\\/g, '/') + '/../index.html'); await p.waitForFunction(() => window.__sim); await p.evaluate(o => { localStorage.setItem('villagesim.tips', '{}'); adoptWorld(deserializeWorld(o)); __sim.setSpeed(0) }, save); await p.waitForTimeout(400);
    ok(!await shown('dzBtn') && !await shown('mn_dz'), name + ': no button while watching');
    await p.evaluate(() => { puMode(true); __sim.setSpeed(0); tipHide(); R.cam.x = world.cx * 16; R.cam.y = world.cy * 16; R.cam.z = 2 }); await p.waitForTimeout(300); ok(await shown('dzBtn') === !phone, name + ': in the bar only where there is room');
    const open = async () => { if (phone) { await p.click('#menuBtn'); await p.click('#mn_dz') } else await p.click('#dzBtn'); await p.waitForTimeout(150) };
    await open(); ok(await p.evaluate(() => $('dzMenu').querySelectorAll('[data-dz]').length === 5 && $('dzMenu').querySelectorAll('[data-dzs]').length === 3), name + ': five kinds, three sizes');
    ok(await p.evaluate(() => { const r = $('dzMenu').getBoundingClientRect(), s = $('stage').getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.bottom - 12); return r.left >= s.left - 1 && r.right <= s.right + 1 && r.bottom <= s.bottom && $('dzMenu').contains(t) }), name + ': the list fits and nothing covers it');
    await p.click('[data-dzs=large]'); await p.click('[data-dz=quake]'); ok(await p.evaluate(() => PU.tool === 'disaster' && $('dzMenu').style.display === 'none'), name + ': picked, now aim'); await p.keyboard.press('Escape'); ok(await p.evaluate(() => PU.tool === 'select' && !(world.cal && world.cal.cur)), name + ': Esc cancels');
    await open(); await p.click('[data-dz=quake]'); const c = await p.evaluate(() => { const r = cv.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }), day = await p.evaluate(() => world.tick); await p.mouse.click(c[0], c[1]); await p.waitForTimeout(900);
    ok(await p.evaluate(() => world.cal && world.cal.cur && world.cal.cur.k === 'quake' && world.cal.cur.mine && Math.abs(world.cal.cur.s - 0.92) < 1e-9), name + ': it strikes where the map was clicked, at the size picked'); ok(await p.evaluate(() => PU.tool === 'select'), name + ': one click, one disaster');
    ok(await p.evaluate(async () => (await rwList(world.uid)).some(r => r.kind === 'launch')), name + ': a point is kept');
    await p.evaluate(() => { __sim.setSpeed(0); for (let i = 0; i < 2600; i++) world.step() }); await p.waitForTimeout(500); ok(await p.evaluate(() => $('dzCard').style.display === 'block' && /homes? lost/.test($('dzCard').textContent)), name + ': the card tells the sum'); ok(await p.evaluate(() => { const r = $('dzCard').getBoundingClientRect(), s = $('stage').getBoundingClientRect(); return r.left >= s.left && r.right <= s.right }), name + ': the card fits');
    await p.click('#dzX'); ok(await p.evaluate(() => $('dzCard').style.display === 'none'), name + ': and can be closed');
    await p.evaluate(() => ttToggle(true)); await p.waitForTimeout(400); await p.click('#rwList button:has-text("Before the disaster you started")'); await p.waitForFunction(d => world.tick < d + 1500, day, { timeout: 20000 }).catch(() => { }); ok(Math.abs(await p.evaluate(() => world.tick) - day) < 1500 && await p.evaluate(() => !(world.cal && world.cal.cur) && !(world.cal && world.cal.last)), name + ': going back undoes it');
    ok(errs.length === 0, name + ': no page errors: ' + errs.slice(0, 3).join(' | ')); await p.close();
  }
  await b.close(); if (fail) { console.log(fail + ' failed'); process.exit(1) } console.log('ui_disaster passed');
})();
