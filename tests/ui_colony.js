// v0.50 (#222) the second world: the chip appears at the first landing, C switches worlds, the colony shows only its four tabs, it draws, and the village comes back as it was
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  const p = await b.newPage({ viewport: { width: 1400, height: 860 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  await p.goto('file:///' + __dirname.replace(/\\/g, '/') + '/../index.html'); await p.evaluate(() => { localStorage.clear() }); await p.reload(); await p.waitForTimeout(700);
  await p.evaluate(() => { newWorld(777, { type: 'lakeland', size: 'standard' }); __sim.setSpeed(0) });
  const vis = sel => p.evaluate(sel => { const e = document.querySelector(sel); if (!e) return false; const r = e.getBoundingClientRect(), s = getComputedStyle(e); return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0 }, sel);
  ok(!(await vis('#worldChip')), 'no world chip before there is a colony'); await p.keyboard.press('c'); ok(await p.evaluate(() => !document.body.classList.contains('col')), 'C does nothing without a colony');
  const home = await p.evaluate(() => ({ x: R.cam.x, y: R.cam.y, z: R.cam.z }));
  await p.evaluate(() => { window.stageCheck = () => {} });       // the winning screens have their own walkthrough; here they would cover the buttons
  await p.evaluate(() => { const w = world, S = SP(w); S.body = 'Mars'; S.colonies.push({ id: S.next++, name: 'New Hope', day: w.day, year: w.year, pop: 62, peak: 62, suff: 0.4, full: 0, state: 'growing', sup: 1, lastSupply: w.day, loyalty: 1, lost: 4, sent: 300, log: [], body: 'Mars', disc: [{ i: 1, k: 'cave', day: 1, year: 1 }], hist: [{ d: 1, p: 40, s: 0 }, { d: 9, p: 50, s: 10 }] }); updateUI() });
  await p.waitForTimeout(300); ok(await vis('#worldChip'), 'the chip appears once a colony exists'); ok(await p.evaluate(() => /New Hope/.test(document.getElementById('worldChip').textContent)), 'it names the colony');
  // switch with the key
  await p.keyboard.press('c'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => document.body.classList.contains('col') && world.awayView === true && !!R.col), 'C shows the colony and sets the village to run itself');
  ok(await vis('#colPanel') && !(await vis('#tabbar')) && !(await vis('#tab_village')) && !(await vis('#ptool')), 'only the colony panel shows; the village tabs and the Play bar are gone');
  ok(await p.evaluate(() => [...document.querySelectorAll('#colTabs button')].map(x => x.textContent).join() === 'Colony,Systems,Stats,Events'), 'four tabs: Colony, Systems, Stats, Events');
  ok(await p.evaluate(() => /Population 62/.test(document.getElementById('colBody').textContent)), 'the People tab shows the colony');
  const px = await p.evaluate(() => { const c = document.getElementById('cv'), g = c.getContext('2d'); const d = g.getImageData(c.width / 2, c.height / 2, 1, 1).data; return [d[0], d[1], d[2]] }); ok(px[0] > px[2] + 20, 'the canvas shows Martian ground (red over blue): ' + px.join());
  for (const [t, re] of [['stats', /Food sent from home/], ['events', /is founded by 40 people/], ]) { await p.click(`#colTabs [data-ct="${t}"]`); await p.waitForTimeout(150); ok(await p.evaluate(re => re.test(document.getElementById('colBody').textContent), re), t + ' tab has its content'); if (t === 'events') ok(await p.evaluate(() => document.getElementById('colBody').textContent.includes('Lava tube found')), 'the events list the find') }
  await p.click('#hudConcern'); await p.waitForTimeout(250);
  ok(await p.evaluate(() => getComputedStyle(document.getElementById('concernPanel')).display !== 'none' && !/Accidents are a risk/.test(document.getElementById('cnBody').textContent)), 'the flag opens the colony concerns, and a lava tube find removes the accident one');
  await p.click('#cnClose');
  // the minimap and the camera stay on the colony map
  ok(await p.evaluate(() => document.getElementById('mini').width === COL.W && R.cam.x <= COL.W * CFG.T && R.cam.y <= COL.H * CFG.T), 'the minimap and camera use the colony map');
  await p.mouse.move(400, 400); await p.mouse.down(); await p.mouse.move(100, 100, { steps: 4 }); await p.mouse.up(); await p.keyboard.down('d'); await p.waitForTimeout(300); await p.keyboard.up('d'); ok(await p.evaluate(() => R.cam.x >= 0 && R.cam.x <= COL.W * CFG.T), 'dragging and panning stay inside the map');
  // v0.50 (#304) the new look: pixel art on every world, day and night; finds that were made show their name on hover
  for (const [body, tag] of [['the Moon', 'Moon'], ['a moon of the outer planets', 'ice moon'], ['Mars', 'Mars']]) for (const tod of [0.3, 0.85]) {
    await p.evaluate(([b, t]) => { world.space.colonies[0].body = b; R.cam.z = 1.6; world.tick = Math.floor(world.tick / 1200) * 1200 + Math.floor(t * 1200) }, [body, tod]); await p.waitForTimeout(500);
    const info = await p.evaluate(() => { const c = document.getElementById('cv'), g = c.getContext('2d'), w = c.width, h = c.height, d = g.getImageData(w / 2 - 100, h / 2 - 100, 200, 200).data, cols = new Set(); for (let i = 0; i < d.length; i += 4) cols.add((d[i] >> 3) + ',' + (d[i + 1] >> 3) + ',' + (d[i + 2] >> 3)); return { n: cols.size, key: R.colKey, dark: world.tod } });
    ok(info.n >= 8, tag + ' at ' + tod + ': the colony draws detail, not flat colour (' + info.n + ' shades)');
  }
  await p.evaluate(() => { world.space.colonies[0].disc = [{ i: 0, k: 'ice', day: 1, year: 1 }]; R.cam.z = 1.6; const M = colonyMap(world, R.col), s = M.sites[0]; R.cam.x = (s.x + 0.5) * CFG.T; R.cam.y = (s.y + 0.5) * CFG.T; clampCam() }); await p.waitForTimeout(300);
  const at = await p.evaluate(() => { const M = colonyMap(world, R.col), s = M.sites[0], r = document.getElementById('cv').getBoundingClientRect(), z = R.cam.z; return { x: r.left + R.vw / 2 + ((s.x + 0.5) * CFG.T - R.cam.x) * z, y: r.top + R.vh / 2 + ((s.y + 0.5) * CFG.T - R.cam.y) * z } });
  await p.mouse.move(at.x - 60, at.y - 60); await p.mouse.move(at.x, at.y, { steps: 3 }); await p.waitForTimeout(100); ok(await p.evaluate(() => document.getElementById('cv').title === 'Ice deposit'), 'hovering a find that was made shows its name');
  await p.mouse.move(at.x + 120, at.y + 90, { steps: 3 }); await p.waitForTimeout(100); ok(await p.evaluate(() => document.getElementById('cv').title === ''), 'and the name goes when the pointer moves away');
  await p.evaluate(() => { world.space.colonies[0].disc = []; world.space.colonies[0].disc.push({ i: 1, k: 'cave', day: 1, year: 1 }); R.camCol = null });
  // time keeps going, the village keeps running while away, and Space still works
  const day0 = await p.evaluate(() => world.day); await p.evaluate(() => { for (let i = 0; i < 2400; i++) world.step() }); ok(await p.evaluate(d => world.day > d, day0), 'the world keeps simulating while the colony is shown');
  // back
  await p.keyboard.press('c'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !document.body.classList.contains('col') && !world.awayView && R.col === null), 'C goes back to the village'); ok(await vis('#tab_village') && await vis('#ptool'), 'the village tabs and Play bar are back');
  const back = await p.evaluate(() => ({ x: R.cam.x, y: R.cam.y, z: R.cam.z })); ok(Math.abs(back.x - home.x) < 1 && Math.abs(back.z - home.z) < 0.01, 'the village camera is where it was: ' + JSON.stringify([home, back]));
  ok(await p.evaluate(() => document.getElementById('mini').width === CFG.W), 'the minimap is the village again');
  // the chip button and the news dot
  await p.click('#worldChip'); ok(await p.evaluate(() => document.body.classList.contains('col')), 'the chip switches too'); await p.click('#worldChip'); ok(await p.evaluate(() => !document.body.classList.contains('col')), 'and switches back');
  await p.evaluate(() => { world.space.colonies[0].disc.push({ i: 0, k: 'ice', day: 5, year: 1 }); updateUI() }); await p.waitForTimeout(200); ok(await p.evaluate(() => !!document.querySelector('#worldChip .dot')), 'news at the colony puts a dot on the chip');
  await p.click('#worldChip'); await p.click('#worldChip'); ok(await p.evaluate(() => !document.querySelector('#worldChip .dot')), 'the dot goes once you have looked');
  // a second landing: a notice, a pulsing chip, and the notice takes you there
  await p.evaluate(() => { const w = world, S = SP(w); S.colonies[0].state = 'lost'; S.colonies.push({ id: S.next++, name: 'Tern', day: w.day, year: w.year, pop: 40, peak: 40, suff: 0, full: 0, state: 'founding', sup: 1, lastSupply: w.day, loyalty: 1, lost: 0, sent: 0, log: [], body: 'Mars', disc: [], hist: [] }); updateUI() }); await p.waitForTimeout(250);
  ok(await vis('.toast.colony') && await p.evaluate(() => document.getElementById('worldChip').classList.contains('pulse')), 'a new landing shows a notice and pulses the chip');
  await p.click('.toast.colony'); await p.waitForTimeout(300); ok(await p.evaluate(() => document.body.classList.contains('col') && document.activeElement === document.getElementById('worldChip') && !document.getElementById('worldChip').classList.contains('pulse')), 'the notice takes you to the colony and to the chip');
  // a phone
  const q = await b.newPage({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true }); await q.goto('file:///' + __dirname.replace(/\\/g, '/') + '/../index.html'); await q.waitForTimeout(600);
  await q.evaluate(() => { window.stageCheck = () => {} });
  await q.evaluate(() => { newWorld(5, { type: 'lakeland', size: 'standard' }); __sim.setSpeed(0); const w = world, S = SP(w); S.colonies.push({ id: S.next++, name: 'Landfall', day: 1, year: 1, pop: 50, peak: 50, suff: 0.2, full: 0, state: 'growing', sup: 1, lastSupply: 1, loyalty: 1, lost: 0, sent: 0, log: [], body: 'a moon of the outer planets', disc: [], hist: [] }); updateUI() }); await q.waitForTimeout(300);
  const fit = await q.evaluate(() => { const r = document.getElementById('ctl').getBoundingClientRect(), c = document.getElementById('worldChip').getBoundingClientRect(); return { l: r.left, r: r.right, w: innerWidth, chip: c.width > 0 } }); ok(fit.l >= -1 && fit.r <= fit.w + 1 && fit.chip, 'on a phone the bar still fits with the chip: ' + JSON.stringify(fit));
  await q.tap('#worldChip'); await q.waitForTimeout(300); ok(await q.evaluate(() => document.body.classList.contains('col')), 'tapping the chip switches on a phone');
  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fail ? 'FAILED ' + fail : 'ui_colony passed'); process.exit(fail ? 1 : 0);
})();
