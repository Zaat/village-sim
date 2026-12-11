// v0.47 (#238): a discovered site (the yellow-flag places) can be clicked and reads as itself, not as "Grass"
const { chromium } = require('playwright'); const zlib = require('zlib'), fs = require('fs'), path = require('path');
const json = zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'checkpoints', 'def12_y6.json.gz'))).toString();
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  for (const [vw, vh] of [[1500, 950], [380, 800]]) {
    const p = await b.newPage({ viewport: { width: vw, height: vh } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
    await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(700);
    const tag = `${vw}px: `;
    const pt = await p.evaluate(j => {
      adoptWorld(deserializeWorld(JSON.parse(j))); setSpeed(0); const w = world, T = CFG.T; initDisc(w);
      const s = addSite(w, 'ruin', w.cx + 4, w.cy + 3, { day: w.day - 2 }); s.known = true;
      R.cam.x = (s.x + 0.5) * T; R.cam.y = (s.y + 0.5) * T - 4; R.cam.z = 2; updateUI();
      const r = document.getElementById('cv').getBoundingClientRect(); return { x: r.left + R.vw / 2, y: r.top + R.vh / 2, id: s.id };
    }, json);
    await p.mouse.click(pt.x, pt.y); await p.waitForTimeout(250);
    ok(await p.evaluate(id => selected && selected.id === id && !selected.tile, pt.id), tag + 'clicking the flagged place selects the site, not the ground');
    const txt = await p.evaluate(() => document.getElementById('sel').innerText);
    ok(/Place of interest/i.test(txt) && /ruins of an older people/i.test(txt), tag + 'the panel names the place: ' + txt.slice(0, 60).replace(/\n/g, ' '));
    ok(/tiles/.test(txt) && /Centre the map/.test(txt), tag + 'distance and the centre button show');
    ok(!/Grass/.test(txt), tag + 'it does not say Grass');
    await p.click('#sel [data-siteloc]'); await p.waitForTimeout(150);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), tag + 'no sideways scroll');
    await p.evaluate(() => { const s = selected; world.disc.exped.push({ id: 99, site: s.id, state: 'pending', mode: 'foot' }); updateUI() });
    ok(/waiting for someone to lead/.test(await p.evaluate(() => document.getElementById('sel').innerText)), tag + 'a planned expedition shows');
    await p.screenshot({ path: path.join(__dirname, vw > 600 ? 'ui_sites.png' : 'ui_sites_phone.png') });
    ok(errs.length === 0, tag + 'no page errors: ' + errs.slice(0, 2).join(' | ')); await p.close();
  }
  await b.close(); console.log(fail ? 'ui_sites: ' + fail + ' failed' : 'ui_sites: all passed'); process.exit(fail ? 1 : 0);
})();
