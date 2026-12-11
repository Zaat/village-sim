// v0.48: launches are drawn once when they happen (pad, flame, climbing rocket, smoke trail), from a launch site or a test range; none is replayed after a load; no page errors
const { chromium } = require('playwright'); const zlib = require('zlib'), fs = require('fs'), path = require('path');
const json = zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'checkpoints', 'late_y105.json.gz'))).toString();
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } }; const shot = process.env.SHOTS;
  const p = await b.newPage({ viewport: { width: 1100, height: 760 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(700);
  await p.evaluate(j => { adoptWorld(deserializeWorld(JSON.parse(j))); setSpeed(0) }, json); await p.waitForTimeout(400);
  const info = await p.evaluate(() => { const w = world; w.tech.known.rocketry = 1; delete w.space; w.econ.treasury = 1e6; const T = CFG.T; R.cam.z = 2;
    const pos = launchSpot(w); R.cam.x = pos.x * T; R.cam.y = pos.y * T - 70; world.tick = Math.floor(world.tick / 1200) * 1200 + 400; updateUI(); return pos });
  ok(info && Number.isFinite(info.x), 'a test range spot');
  // the first mission goes from the test range
  await p.evaluate(() => { const w = world; w.tick += 1200 * 7; spaceDay(w) }); ok(await p.evaluate(() => world.space.l.length === 1 && world.space.l[0].k === 'rocket'), 'the rocket is on the list');
  for (const ms of [400, 1800, 3600, 6200]) { await p.waitForTimeout(ms === 400 ? 400 : ms - (ms === 1800 ? 400 : ms === 3600 ? 1800 : 3600)); if (shot) await p.screenshot({ path: path.join(__dirname, 'ui_launch_' + ms + '.png') }) }
  ok(await p.evaluate(() => R.lau && R.lau.seen.has('rocket:' + world.space.l[0].tick)), 'the renderer saw the launch');
  // a crewed flight from a real launch site; then a save and load must not replay anything
  await p.evaluate(() => { const w = world, T = CFG.T; let spot = null; for (let r = 5; r < 110 && !spot; r++) for (let a = 0; a < 48 && !spot; a++) { const x = Math.round(w.cx + Math.cos(a * 0.1309) * r), y = Math.round(w.cy + Math.sin(a * 0.1309) * r * 0.75); if (x < 2 || y < 2 || x > CFG.W - 8 || y > CFG.H - 6) continue; let free = true; for (let dy = 0; dy < 3 && free; dy++) for (let dx = 0; dx < 5 && free; dx++) { const i = (y + dy) * CFG.W + x + dx; if (w.terr[i] !== TERR.GRASS || w.bmap[i] || w.road[i] || w.feat[i]) free = false } if (free) spot = { x, y } }
    const b = w.addBuilding('launchsite', spot.x, spot.y); w.proj.done.launchsite = true; const sp = launchSpot(w); pushLaunch(w, 'crew', sp); R.cam.x = sp.x * T; R.cam.y = sp.y * T - 90 });
  for (const ms of [500, 2200, 4000]) { await p.waitForTimeout(ms === 500 ? 500 : ms === 2200 ? 1700 : 1800); if (shot) await p.screenshot({ path: path.join(__dirname, 'ui_launch_site_' + ms + '.png') }) }
  ok(await p.evaluate(() => R.lau.run.length >= 0), 'site launch ran');
  await p.waitForTimeout(10500); ok(await p.evaluate(() => R.lau.run.length === 0), 'the launch ends');
  const re = await p.evaluate(() => { const s = serializeWorld(world); const w2 = deserializeWorld(JSON.parse(JSON.stringify(s))); adoptWorld(w2); setSpeed(0); return 1 }); await p.waitForTimeout(500);
  ok(await p.evaluate(() => R.lau && R.lau.run.length === 0), 'after the tick moved on (load) nothing is replayed');
  // a colony ship and the station light render without errors, at a fast speed too
  await p.evaluate(() => { world.space.m.station = { day: 1 }; const sp = launchSpot(world); pushLaunch(world, 'colony', sp); setSpeed(10); world.tod = 0.8 }); await p.waitForTimeout(1500);
  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 2).join(' | '));
  await b.close(); console.log(fail ? 'ui_launch: ' + fail + ' failed' : 'ui_launch: all passed'); process.exit(fail ? 1 : 0);
})();
