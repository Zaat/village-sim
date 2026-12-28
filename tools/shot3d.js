/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
/* tools/shot3d.js: pictures of the 3D view from a saved village, for checks and for the README.
   node tools/shot3d.js <save.json> <shots.json> <outdir> [width height ratio detail]
   A flight: shots.json = { "fps": 12, "season"?, "day"?, "steps"?: world steps a picture, "keys": [{ "t": seconds, "x", "y", "d", "turn", "tilt", "h", "up" }, ...] } gives f000.jpg, f001.jpg ...
   shots.json: [{ "n": name, "x", "y", "d": distance, "turn", "tilt": 0..1.5, "h": hour, "season"?, "over"?: true for names and bubbles }] */
const path = require('path'), fs = require('fs'), { chromium } = require('playwright');
const [, , save, list, out, W = 1200, H = 750, ratio = 1, detail = 'high'] = process.argv;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: +ratio })).newPage(); p.on('pageerror', e => console.log('PAGE ERROR', e.message)); p.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 900)) });
  await p.addInitScript(d => { try { localStorage.setItem('villagesim.3ddetail', d) } catch (e) { } }, detail); await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(800);
  await p.evaluate(s => { adoptWorld(deserializeWorld(JSON.parse(s))); speed = 0; document.body.classList.add('clean'); v3Toggle(true) }, fs.readFileSync(save, 'utf8')); await p.waitForFunction(() => V3.shown, null, { timeout: 280000 });
  await p.evaluate(() => { window.requestAnimationFrame = () => 0; R.vw = innerWidth; R.vh = innerHeight }); await p.waitForTimeout(400); fs.mkdirSync(out, { recursive: true });
  const J = JSON.parse(fs.readFileSync(list, 'utf8'));
  if (!Array.isArray(J)) {
    const K = J.keys, end = K[K.length - 1].t, N = Math.round(end * J.fps), at = (t, k) => { let i = 0; while (i < K.length - 2 && t > K[i + 1].t) i++; const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(K.length - 1, i + 2)], h = c.t - b.t, u = (t - b.t) / h, m0 = a === b ? 0 : (c[k] - a[k]) / (c.t - a.t) * h, m1 = d === c ? 0 : (d[k] - b[k]) / (d.t - b.t) * h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * b[k] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * c[k] + (u3 - u2) * m1 };
    for (let n = 0; n < N; n++) { const t = n / J.fps, o = {}; for (const k of ['x', 'y', 'd', 'turn', 'tilt', 'h', 'up']) o[k] = at(t, k);
      const url = await p.evaluate(([o, J, n]) => { const F = V3.view, q = { cam: R.cam, turn: false, speed: 1, frac: 0, vw: R.vw, vh: R.vh }; if (!n) for (const k of ['season', 'day']) if (J[k] !== undefined) Object.defineProperty(world, k, { value: J[k], configurable: true }); let now = performance.now(); for (let i = 0; i < (n ? 1 : 12); i++) { for (let j = 0; j < (J.steps || 1); j++) world.step(); F.place(o.x, o.y, o.d, o.turn, o.tilt, o.h, o.up); F.frame(world, null, now + i * 1500, n ? 1000 / J.fps : 100, q) } return V3.cv.toDataURL('image/jpeg', .93) }, [o, J, n]);
      fs.writeFileSync(path.join(out, 'f' + String(n).padStart(3, '0') + '.jpg'), Buffer.from(url.split(',')[1], 'base64')) } console.log(N + ' pictures'); await b.close(); return;
  }
  for (const s of J) {
    const url = await p.evaluate(s => { if (s.season !== undefined) Object.defineProperty(world, 'season', { value: s.season, configurable: true }); if (s.day) Object.defineProperty(world, 'day', { value: s.day, configurable: true }); let now = performance.now(); const F = V3.view; F.place(s.x, s.y, s.d, s.turn || 0, s.tilt || .9, s.h, s.up); for (let i = 0; i < (s.n2 || 3); i++) { now += 1500; F.frame(world, null, now, 100, { cam: R.cam, turn: false, speed: 0, frac: 0, vw: R.vw, vh: R.vh }); F.place(s.x, s.y, s.d, s.turn || 0, s.tilt || .9, s.h, s.up) } F.frame(world, null, now + 16, 16, { cam: R.cam, turn: false, speed: 0, frac: 0, vw: R.vw, vh: R.vh }); if (s.over) v3Over(world, null, now); const c = document.createElement('canvas'); c.width = V3.cv.width; c.height = V3.cv.height; const g = c.getContext('2d'); g.drawImage(V3.cv, 0, 0); if (s.over) g.drawImage(V3.over, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .92) }, s);
    fs.writeFileSync(path.join(out, s.n + '.jpg'), Buffer.from(url.split(',')[1], 'base64')); console.log(s.n);
  } await b.close();
})().catch(e => { console.error(e); process.exit(1) });
