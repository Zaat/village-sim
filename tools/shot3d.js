/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
/* tools/shot3d.js: pictures of the 3D view from a saved village, for checks and for the README.
   node tools/shot3d.js <save.json> <shots.json> <outdir> [width height ratio detail]
   shots.json: [{ "n": name, "x", "y", "d": distance, "turn", "tilt": 0..1.5, "h": hour, "season"?, "over"?: true for names and bubbles }] */
const path = require('path'), fs = require('fs'), { chromium } = require('playwright');
const [, , save, list, out, W = 1200, H = 750, ratio = 1, detail = 'high'] = process.argv;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: +ratio })).newPage(); p.on('pageerror', e => console.log('PAGE ERROR', e.message)); p.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 900)) });
  await p.addInitScript(d => { try { localStorage.setItem('villagesim.3ddetail', d) } catch (e) { } }, detail); await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(800);
  await p.evaluate(s => { adoptWorld(deserializeWorld(JSON.parse(s))); speed = 0; document.body.classList.add('clean'); v3Toggle(true) }, fs.readFileSync(save, 'utf8')); await p.waitForFunction(() => V3.shown, null, { timeout: 280000 });
  await p.evaluate(() => { window.requestAnimationFrame = () => 0; R.vw = innerWidth; R.vh = innerHeight }); await p.waitForTimeout(400); fs.mkdirSync(out, { recursive: true });
  for (const s of JSON.parse(fs.readFileSync(list, 'utf8'))) {
    const url = await p.evaluate(s => { if (s.season !== undefined) world.season = s.season; if (s.day) world.day = s.day; let now = performance.now(); const F = V3.view; F.place(s.x, s.y, s.d, s.turn || 0, s.tilt || .9, s.h, s.up); for (let i = 0; i < (s.n2 || 3); i++) { now += 1500; F.frame(world, null, now, 100, { cam: R.cam, turn: false, speed: 0, frac: 0, vw: R.vw, vh: R.vh }); F.place(s.x, s.y, s.d, s.turn || 0, s.tilt || .9, s.h, s.up) } F.frame(world, null, now + 16, 16, { cam: R.cam, turn: false, speed: 0, frac: 0, vw: R.vw, vh: R.vh }); if (s.over) v3Over(world, null, now); const c = document.createElement('canvas'); c.width = V3.cv.width; c.height = V3.cv.height; const g = c.getContext('2d'); g.drawImage(V3.cv, 0, 0); if (s.over) g.drawImage(V3.over, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .92) }, s);
    fs.writeFileSync(path.join(out, s.n + '.jpg'), Buffer.from(url.split(',')[1], 'base64')); console.log(s.n);
  } await b.close();
})().catch(e => { console.error(e); process.exit(1) });
