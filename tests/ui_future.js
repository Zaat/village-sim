// v0.48: the late-age look: street lamps, solar roofs, glass towers with turbines, delivery drones, the maglev train and the launch site beacon draw in day and night, at several zooms, without errors
const { chromium } = require('playwright'); const zlib = require('zlib'), fs = require('fs'), path = require('path');
const json = zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'checkpoints', 'late_y105.json.gz'))).toString();
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } }; const shot = process.env.SHOTS;
  const p = await b.newPage({ viewport: { width: 1100, height: 760 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(700);
  const n = await p.evaluate(j => { adoptWorld(deserializeWorld(JSON.parse(j))); setSpeed(0); const w = world; w.tech.known.renewables = 1; w.tech.known.drones = 1; w.tech.known.automation = 1;
    const hs = [...w.buildings.values()].filter(b => b.type === 'house'); hs.slice(0, 30).forEach((h, i) => { h.style = 3 + (i % 3); h.builtEra = 7 + (i % 4) });
    let lamps = 0; for (let y = 0; y < CFG.H; y++) for (let x = 0; x < CFG.W; x++) if (lampAt(w, x, y)) lamps++; return { lamps, hs: hs.length } }, json);
  ok(n.lamps > 20, 'the roads have lamps: ' + n.lamps);
  for (const [name, tod, z] of [['day3', 0.3, 3], ['night3', 0.82, 3], ['day1', 0.3, 1], ['night15', 0.85, 1.5]]) {
    await p.evaluate(([tod, z]) => { const w = world, T = CFG.T, h = [...w.buildings.values()].find(b => b.type === 'house' && b.style >= 3 && b.style <= 5); const base = Math.floor(w.tick / 1200) * 1200; w.tick = base + Math.floor(tod * 1200); R.cam.x = (h ? h.x : w.cx) * T; R.cam.y = (h ? h.y : w.cy) * T; R.cam.z = z; updateUI() }, [tod, z]); await p.waitForTimeout(700);
    if (shot) await p.screenshot({ path: path.join(__dirname, 'ui_future_' + name + '.png') });
  }
  const strip = await p.evaluate(() => { const w = world; w.tech.known.rocketry = 1; S_ = w.space; if (typeof SP === 'function') SP(w).m.rocket = { day: 5, year: 1, tick: 1 }; const h = spaceCardHtml(w); const r = typeof worldRecords === 'function' ? worldRecords(w) : []; return { strip: /skystrip/.test(h), lit: /1 of 5 missions flown/.test(h), rec: r.some(x => x.label === 'Sounding rocket') } });
  ok(strip.strip && strip.lit, 'the Space card shows the sky strip with one mission flown'); ok(strip.rec, 'the rocket is a world record');
  await p.evaluate(() => { const w = world; if (!w.of('launchsite').length) { w.addBuilding('launchsite', w.cx + 3, w.cy + 3) } const L = w.of('launchsite')[0]; R.cam.x = L.x * CFG.T; R.cam.y = L.y * CFG.T; R.cam.z = 3; w.tick = Math.floor(w.tick / 1200) * 1200 + 1000 }); await p.waitForTimeout(600);
  if (shot) await p.screenshot({ path: path.join(__dirname, 'ui_future_site.png') });
  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 2).join(' | '));
  await b.close(); console.log(fail ? 'ui_future: ' + fail + ' failed' : 'ui_future: all passed'); process.exit(fail ? 1 : 0);
})();
