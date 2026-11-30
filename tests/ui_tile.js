// v0.42 #194: any tile can be read: bare grass, rock face, water, a rock outcrop, with what it gives and the nearest depot
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///' + __dirname.replace(/\\/g, '/') + '/../index.html'); await p.evaluate(() => { localStorage.clear() }); await p.reload(); await p.waitForTimeout(800);
  await p.evaluate(() => { newWorld(778); __sim.setSpeed(0); for (let i = 0; i < 1200 * 20; i++) world.step() });
  const clickTile = async (kind) => {
    const pos = await p.evaluate(kind => {
      const w = world, T = CFG.T; let found = null;
      for (let y = 4; y < CFG.H - 4 && !found; y++) for (let x = 4; x < CFG.W - 4 && !found; x++) { const i = y * CFG.W + x;
        const ok = kind === 'grass' ? w.terr[i] === TERR.GRASS && !w.feat[i] && !w.bmap[i] && !w.bpAt.get(i) && !w.road[i] : kind === 'stone' ? w.feat[i] === FEAT.STONE && w.res[i] > 0 : kind === 'rock' ? w.terr[i] === TERR.ROCK && !w.feat[i] && !w.bmap[i] : kind === 'water' ? w.terr[i] === TERR.DEEP : false;
        if (ok) found = { x, y } }
      if (!found) return null; R.cam.x = (found.x + 0.5) * T; R.cam.y = (found.y + 0.5) * T; R.cam.z = 2; clampCam(); R.speed = 0;
      return { x: R.vw / 2 + ((found.x + 0.5) * T - R.cam.x) * R.cam.z, y: R.vh / 2 + ((found.y + 0.5) * T - R.cam.y) * R.cam.z, tx: found.x, ty: found.y };
    }, kind);
    if (!pos) return null; await p.evaluate(pp => { pick(pp.x, pp.y) }, pos); await p.waitForTimeout(100);
    return { pos, text: await p.evaluate(() => document.getElementById('sel').innerText), sel: await p.evaluate(() => !!(selected && selected.tile)) };
  };
  for (const [kind, re, what] of [['grass', /Open grass/, 'bare grass'], ['stone', /Gives stone/, 'a rock outcrop'], ['rock', /Bare rock/, 'rock face'], ['water', /Deep water/, 'deep water']]) {
    const r = await clickTile(kind); if (!r) { console.log('skip', kind, '(none on this map)'); continue }
    ok(r.sel, kind + ' tile is selected'); ok(re.test(r.text), what + ' card says what it is: ' + r.text.replace(/\n/g, ' | ').slice(0, 160));
  }
  const st = await clickTile('stone'); if (st) ok(/Nearest (mining camp|store)/.test(st.text) || /No depot yet/.test(st.text), 'outcrop card names the nearest depot or says none');
  // #196: a click on a resource row opens its reference sheet; the hover tip stays short
  await p.evaluate(() => { updateUI() }); const tip = await p.evaluate(() => { const r = document.querySelector('.res[data-rid="wood"]'); return r ? r.dataset.tip : null });
  ok(tip && tip.length < 140, 'resource hover tip is short: ' + tip);
  await p.evaluate(() => document.querySelector('.res[data-rid="wood"]').click()); await p.waitForTimeout(100);
  ok(await p.evaluate(() => /Used for/.test(document.getElementById('modal_b').innerText) && /Instead of it/.test(document.getElementById('modal_b').innerText)), 'click on a resource row opens the reference sheet');
  ok(errs.length === 0, 'no page errors: ' + errs.join('; ')); await b.close(); console.log(fail ? 'ui_tile: ' + fail + ' failed' : 'ui_tile: all passed'); process.exit(fail ? 1 : 0);
})();
