// v0.46: the City card lists the town services with coverage; Spanish names; no sideways scroll at phone width; the fire tip is translated
const { chromium } = require('playwright'); const { OLD_PACE } = require('./lib');
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  const p = await b.newPage({ viewport: { width: 1200, height: 800 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///' + __dirname.replace(/\\/g, '/') + '/../index.html'); await p.evaluate(() => { localStorage.clear() }); await p.reload(); await p.waitForTimeout(700);
  await p.evaluate(o => { Object.assign(CFG, o); newWorld(777, { type: 'lakeland', size: 'standard' }); __sim.setSpeed(0) }, OLD_PACE);
  await p.evaluate(() => { for (let i = 0; i < 1200 * 100; i++) { world.step(); if (i === 2400) for (const id of Object.keys(TECHS)) world.tech.known[id] = 24 } });
  const n = await p.evaluate(() => SVC_TYPES.filter(t => world.of(t).length).length); ok(n >= 3, 'the test town has services: ' + n);
  await p.evaluate(() => { renderCity() }); let txt = await p.evaluate(() => $('cityCard').textContent);
  ok(/Town services/.test(txt) && /% of people covered/.test(txt), 'the City card lists services with coverage: ' + txt.slice(0, 80));
  const bars = await p.evaluate(() => $('cityCard').querySelectorAll('.bar').length); ok(bars >= n, 'one bar per service: ' + bars);
  await p.evaluate(() => { langSet('es'); renderCity() }); await p.waitForTimeout(300); txt = await p.evaluate(() => $('cityCard').textContent);
  ok(/Servicios del pueblo/.test(txt) && /de la gente cubierta/.test(txt), 'Spanish: heading and coverage line');
  ok(/Escuela|Hospital|Enfermería|Guardia|Almacén|Teatro|Baños/.test(txt), 'Spanish: service names');
  ok(await p.evaluate(() => i18n('A fire has broken out, so the camera moved to it')) !== 'A fire has broken out, so the camera moved to it', 'Spanish: the fire tip');
  for (const w of [380, 749]) {
    await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(300);
    const ov = await p.evaluate(() => { const e = $('cityCard'); return e.scrollWidth - e.clientWidth }); ok(ov <= 1, 'no sideways scroll in the City card at ' + w + ': ' + ov);
  }
  ok(errs.length === 0, 'no page errors ' + errs.slice(0, 2).join('|'));
  await b.close(); console.log(fail ? 'FAILED ' + fail : 'ui_services passed'); process.exit(fail ? 1 : 0);
})();
