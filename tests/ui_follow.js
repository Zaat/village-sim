// v0.46: follow the big event: a new fire moves the camera, pauses or slows the game, shows the card (v0.59, #435); Watch slows to 1x on Automatic; "Keep playing" does nothing
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  const p = await b.newPage({ viewport: { width: 1200, height: 800 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///' + __dirname.replace(/\\/g, '/') + '/../index.html'); await p.evaluate(() => { localStorage.clear() }); await p.reload(); await p.waitForTimeout(700);
  await p.evaluate(() => { newWorld(777, { type: 'lakeland', size: 'standard' }); __sim.setSpeed(0); for (let i = 0; i < 1200 * 20; i++) world.step() });
  const spark = () => p.evaluate(() => { world.of('house').forEach(h => { delete h.fire }); const h = world.houses()[Math.floor(world.houses().length / 2)]; folUI.pending = null; world.emit('event', 'Fire! test', { kind: 'fire', at: h, bid: h.id, start: true }); R.cam.x = 50; R.cam.y = 50; R.cam.z = 1; clampCam(); window.__c0 = { x: R.cam.x, y: R.cam.y }; return { x: (h.x + (h.w >> 1) + 0.5) * CFG.T, y: (h.y + (h.h >> 1) + 0.5) * CFG.T } });
  const state = () => p.evaluate(() => { followRender(); if (R.glide) { Object.assign(R.cam, R.glide.to); R.glide = null } return { x0: window.__c0.x, x: R.cam.x, y: R.cam.y, z: R.cam.z, speed, tip: $('dzCard').style.display } });
  // Watch + Automatic: the camera goes there and the game slows to 1x
  await p.evaluate(() => { playSet(world, 'on', false); alertPrefs.follow = 'auto'; setSpeed(3); $('dzCard').style.display = 'none' }); let c = await spark(); let s = await state();
  ok(Math.abs(s.x - c.x) < 2 && s.speed === 1, 'Watch with Automatic goes to the fire and slows to 1x: ' + JSON.stringify([s, c]));
  // Play + Automatic: camera, pause, card
  await p.evaluate(() => { playSet(world, 'on', true); setSpeed(3) }); c = await spark(); s = await state();
  ok(Math.abs(s.x - c.x) < 2 && Math.abs(s.y - c.y) < 2 && s.z >= 2.2, 'Play moves the camera to the fire: ' + JSON.stringify([s, c]));
  ok(s.speed === 0, 'and pauses'); ok(s.tip === 'block', 'and shows the card'); ok(await p.evaluate(() => /Fire/.test($('dzCard').textContent) && !!$('dzGo')), 'the card says what it is and lets the game go on');
  // Slow
  await p.evaluate(() => { alertPrefs.follow = 'slow'; setSpeed(10); $('dzCard').style.display = 'none' }); await spark(); s = await state(); ok(s.speed === 1, 'Slow drops to 1x: ' + s.speed);
  // Off
  await p.evaluate(() => { alertPrefs.follow = 'off'; setSpeed(10) }); await spark(); s = await state(); ok(Math.abs(s.x - s.x0) < 1 && s.speed === 10, 'Keep playing does nothing: ' + JSON.stringify(s));
  // the setting is on the card and saved
  const sel = await p.evaluate(() => { const e = $('followMode'); return e ? [...e.options].map(o => o.value).join() : null }); ok(sel === 'auto,pause,slow,off', 'the setting is under Auto-pause: ' + sel);
  ok(errs.length === 0, 'no page errors ' + errs.slice(0, 2).join('|'));
  await b.close(); console.log(fail ? 'FAILED ' + fail : 'ui_follow passed'); process.exit(fail ? 1 : 0);
})();
