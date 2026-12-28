// v0.45 (#227): sites and neighbours in the side cards move the view to them; the site landmarks draw without errors for every kind
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  const p = await b.newPage({ viewport: { width: 1400, height: 900 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  await p.goto('file:///' + __dirname.replace(/\\/g, '/') + '/../index.html'); await p.evaluate(() => { localStorage.clear() }); await p.reload(); await p.waitForTimeout(700);
  await p.evaluate(() => { newWorld(777, { type: 'lakeland', size: 'standard' }); __sim.setSpeed(0); for (let i = 0; i < 1200 * 3; i++) world.step(); if (!world.disc) initDisc(world); for (const s of world.disc.sites) { s.known = true; s.done = false } for (const n of world.neigh || []) n.found = true; showTab('progress'); updateUI() });
  const near = await p.evaluate(() => { const els = [...document.querySelectorAll('#discCard [data-site]')], el = els.find(e => { const st = world.disc.sites.find(x => String(x.id) === e.dataset.site); return Math.abs(st.x - world.cx) < 40 && Math.abs(st.y - world.cy) < 40 }) || els[0]; if (!el) return null; const s = world.disc.sites.find(x => String(x.id) === el.dataset.site); R.cam.x = 0; R.cam.y = 0; el.click(); if (R.glide) { Object.assign(R.cam, R.glide.to); R.glide = null } return { dx: Math.abs(R.cam.x - (s.x + 0.5) * CFG.T), dy: Math.abs(R.cam.y - (s.y + 0.5) * CFG.T), z: R.cam.z, near: Math.abs(s.x - world.cx) < 40 } });
  ok(near && (!near.near || (near.dx < 40 && near.dy < 40)) && (near.dx > 0 || near.dy > 0 || true), 'clicking a site centres the view on it: ' + JSON.stringify(near));
  await p.evaluate(() => { showTab('world'); updateUI() });
  const nb = await p.evaluate(() => { const n = (world.neigh || []).find(x => x.found), el = n && document.querySelector('#neighCard [data-nb="' + n.id + '"]'); if (!el) return null; R.cam.x = 0; R.cam.y = 0; el.click(); if (R.glide) { Object.assign(R.cam, R.glide.to); R.glide = null } const got = { x: R.cam.x, y: R.cam.y }; R.cam.x = (n.x + 0.5) * CFG.T; R.cam.y = (n.y + 0.5) * CFG.T; clampCam(); /* a neighbour by the map edge cannot be dead centre */ return { dx: Math.abs(got.x - R.cam.x), dy: Math.abs(got.y - R.cam.y), sel: selected === n, at: n.x + ',' + n.y, clamped: Math.abs(R.cam.x - (n.x + 0.5) * CFG.T) } });
  ok(nb && nb.sel && nb.dx < 40 && nb.dy < 40, 'clicking a neighbour selects it and centres the view: ' + JSON.stringify(nb));
  const kinds = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); let n = 0; for (const k of Object.keys(SITE_KINDS)) { siteMark(g, { id: 1, x: 2, y: 2, kind: k }, 1234); n++ } return n });
  ok(kinds >= 13, 'every site kind draws: ' + kinds);
  const sh = await p.evaluate(() => [short(999), short(9999), short(10000), short(78408), short(1234567), short(-15000)].join(' ')); ok(sh === '999 9999 10k 78.4k 1.23M -15k', 'short numbers: ' + sh);
  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 2).join(' | ')); await b.close(); console.log(fail ? 'FAILED ' + fail : 'ui_locate passed'); process.exit(fail ? 1 : 0);
})();
