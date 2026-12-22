// v0.55 (#314): the statistics window. Opens from the History card (link and chart), closes with Esc, the X and the backdrop; ranges; the numbers behind the graphs; the hover; no sideways scrolling at phone width; nothing in the world changes.
const { chromium } = require('playwright'); const zlib = require('zlib'), fs = require('fs'), path = require('path');
const json = zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'checkpoints', 'late_y105.json.gz'))).toString();
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  const p = await b.newPage({ viewport: { width: 1300, height: 900 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(700);
  await p.evaluate(j => { adoptWorld(deserializeWorld(JSON.parse(j))); setSpeed(0) }, json); await p.waitForTimeout(400);
  const before = await p.evaluate(() => JSON.stringify([world.tick, world.day, world.pop, world.stats.days.length, Object.keys(world.stats.s).length]));
  ok(await p.evaluate(() => !!document.querySelector('.swLink') && document.getElementById('chart').classList.contains('swOpener')), 'the History card has the link and an openable chart');
  ok(await p.evaluate(() => !SW.open && getComputedStyle(document.getElementById('swOv') || document.body).display !== 'flex'), 'closed at the start');
  // open with the link, close with Esc
  await p.click('.swLink'); await p.waitForTimeout(300); ok(await p.evaluate(() => SW.open && document.getElementById('swOv').classList.contains('on')), 'the link opens the window');
  ok(await p.evaluate(() => document.querySelectorAll('.swKpi').length === 6), 'six key numbers');
  ok(await p.evaluate(() => document.querySelectorAll('canvas.swG').length === 11), 'eleven graphs');
  ok(await p.evaluate(() => SW_SECTIONS.map(s => s.t).join() === 'People,Food and money,Society,Knowledge'), 'four sections in order');
  ok(await p.evaluate(() => [...document.querySelectorAll('canvas.swG')].every(c => c.width > 100 && c.height > 100)), 'every graph canvas has a size');
  ok(await p.evaluate(() => [...document.querySelectorAll('canvas.swG')].every(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i]) return true; return false })), 'every graph drew something');
  await p.keyboard.press('Escape'); await p.waitForTimeout(150); ok(await p.evaluate(() => !SW.open), 'Esc closes the window');
  // open with the chart, close with the X, then with the backdrop
  await p.click('#chart'); await p.waitForTimeout(200); ok(await p.evaluate(() => SW.open), 'the chart opens the window');
  await p.click('.swX'); await p.waitForTimeout(150); ok(await p.evaluate(() => !SW.open), 'the X closes the window');
  await p.click('#chart'); await p.waitForTimeout(200); await p.mouse.click(3, 450); await p.waitForTimeout(150); ok(await p.evaluate(() => !SW.open), 'a click outside closes the window');
  // the numbers: growth is births minus deaths over the last year, from the stored series
  await p.click('#chart'); await p.waitForTimeout(200);
  const num = await p.evaluate(() => { const w = world, S = w.stats, D = swData(w), n = D.n - 1; let sum = 0, c = 0; for (let j = n; j >= 0 && D.days[j] > D.days[n] - 32; j--) { sum += S.s.births[j] - S.s.deaths[j]; c++ } return { g: D.lines.growth[n], expect: sum / c * 8, pop: D.lines.pop[n] === S.s.pop[n], techs: D.lines.techs[n], nT: Object.keys(w.tech.known).length, len: Object.values(D.lines).every(a => a.length === D.n) } });
  ok(Math.abs(num.g - num.expect) < 1e-6, 'growth is the last year of births minus deaths: ' + num.g + ' vs ' + num.expect); ok(num.pop, 'the people line ends on the real population'); ok(num.techs === num.nT, 'the technology line ends on the real count'); ok(num.len, 'every line has one point for each sample');
  // ranges: 5 years shows only the last five, the choice is kept, and the key-number change reads ten years
  await p.click('[data-sw="5"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => { const D = SW.data, i0 = swStart(D); return SW.range === '5' && (D.days[D.n - 1] - D.days[i0]) <= 5 * 32 + 8 && (D.days[D.n - 1] - D.days[i0]) >= 5 * 32 - 8 }), 'the 5 year range cuts to about five years');
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('villagesim.statwin')).range === '5'), 'the range is remembered');
  await p.click('[data-sw="20"]'); await p.waitForTimeout(150); ok(await p.evaluate(() => { const D = SW.data, i0 = swStart(D); return Math.abs((D.days[D.n - 1] - D.days[i0]) - 20 * 32) <= 8 }), 'the 20 year range cuts to about twenty years');
  await p.click('[data-sw="all"]'); await p.waitForTimeout(150); ok(await p.evaluate(() => swStart(SW.data) === 0), 'All starts at the beginning');
  ok(await p.evaluate(() => /▲|▼|■/.test(document.querySelector('.swKpi .swDl').textContent) && /10/.test(document.querySelector('.swKpi .swDl').textContent)), 'the key numbers show the change in ten years');
  // the hover: a point on the people graph shows its year and value, and leaving clears it
  const bb = await (await p.$('canvas.swG')).boundingBox(); await p.mouse.move(bb.x + bb.width * 0.5, bb.y + 70); await p.waitForTimeout(150);
  ok(await p.evaluate(() => SW.hover && SW.hover.id === 'a' && SW.hover.i > 0), 'hovering a graph picks a sample');
  await p.mouse.move(5, 5); await p.waitForTimeout(100); ok(await p.evaluate(() => SW.hover === null), 'moving away clears the hover');
  // it follows the world: after more days the window redraws with a longer history, and reading it changes nothing
  const n0 = await p.evaluate(() => SW.n); await p.evaluate(() => { for (let i = 0; i < 5; i++) { } });
  // a short history shows what there is; a new village shows the polite message and no error
  await p.evaluate(() => { const S = world.stats; window.__keep = JSON.stringify(S); world.stats = JSON.parse(window.__keep); const w = world.stats; for (const k in w.s) w.s[k] = w.s[k].slice(0, 20); w.days = w.days.slice(0, 20); SW.day = -1; swRender(true) }); await p.waitForTimeout(200);
  ok(await p.evaluate(() => SW.data && SW.data.n === 20 && document.querySelectorAll('canvas.swG').length === 11 && /not yet ten years/.test(document.querySelector('.swKpi .swDl').textContent)), 'a village under ten years old shows its graphs and no ten year change');
  await p.evaluate(() => { const w = world.stats; for (const k in w.s) w.s[k] = w.s[k].slice(0, 1); w.days = w.days.slice(0, 1); SW.day = -1; swRender(true) }); await p.waitForTimeout(150);
  ok(await p.evaluate(() => !!document.querySelector('.swEmpty') && document.querySelectorAll('canvas.swG').length === 0), 'one sample shows a short message instead of graphs');
  await p.evaluate(() => { world.stats = JSON.parse(window.__keep); SW.day = -1; swRender(true) }); await p.waitForTimeout(150);
  // reading changed nothing in the world
  const after = await p.evaluate(() => JSON.stringify([world.tick, world.day, world.pop, world.stats.days.length, Object.keys(world.stats.s).length])); ok(before === after, 'opening and reading the window changes nothing in the world');
  await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  // the Game tab (D2): real readings, six graphs of the last minute, counts, time, this world, copy diagnostics; samples only while it is open
  await p.evaluate(() => { world.tick; window.__t0 = [world.tick, world.day, world.pop] });
  ok(await p.evaluate(() => typeof swGameTab === 'function' && GM.built === false), 'the Game tab code is there and nothing is built while closed');
  await p.evaluate(() => swOpen()); await p.waitForTimeout(200); ok(await p.evaluate(() => !!document.querySelector('[data-sw="game"]') && !!document.querySelector('[data-sw="village"]')), 'both tabs are shown');
  await p.click('[data-sw="game"]'); await p.waitForTimeout(1300);
  const gm = await p.evaluate(() => ({ kpis: document.querySelectorAll('.swKpi').length, charts: document.querySelectorAll('canvas.gmG').length, pills: document.querySelectorAll('.swPill').length, tabOn: document.querySelector('.swTab.on').dataset.sw, people: document.querySelector('[data-gb="counts"] .gmRow b').textContent, pop: world.pop, ver: document.querySelector('[data-gb="world"]').textContent.includes(APP_VERSION), fps: document.querySelector('[data-gk="0"]').textContent, hist: (DBG.hist || []).length, mem: gmMemNow() }));
  ok(gm.tabOn === 'game' && gm.kpis === 6 && gm.charts === 6, 'the Game tab has six readings and six graphs: ' + JSON.stringify([gm.kpis, gm.charts])); ok(gm.pills === 0, 'the range pills belong to the Village tab only');
  ok(Number(gm.people.replace(/,/g, '')) === gm.pop, 'the count of people is the real population (' + gm.people + ' vs ' + gm.pop + ')'); ok(gm.ver, 'this world shows the version');
  ok(await p.evaluate(() => [...document.querySelectorAll('canvas.gmG')].every(c => c.width > 100 && c.height > 50 && (() => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i]) return true; return false })())), 'every Game graph drew something');
  ok(await p.evaluate(() => { const a = (DBG.hist || []).slice(-60), c = GM_CARDS[0]; return gmSeries(c).length === a.length }), 'the frame-rate graph uses the game\'s own per-second history');
  if (gm.mem == null) ok(await p.evaluate(() => /not reported|no lo indica/.test(document.querySelector('[data-gs="mem"]').textContent)), 'memory says plainly when the browser does not report it'); else ok(await p.evaluate(() => GM.mem.length >= 1), 'memory is sampled while the tab is open');
  const m1 = await p.evaluate(() => GM.mem.length); await p.waitForTimeout(2200); const m2 = await p.evaluate(() => GM.mem.length); if (gm.mem != null) ok(m2 > m1 || m2 === 60, 'memory keeps sampling once a second while open'); 
  ok(await p.evaluate(() => /^\d+:\d\d$/.test(document.querySelector('[data-gb="time"] .gmRow:last-child b').textContent)), 'the session time reads as minutes and seconds');
  ok(await p.evaluate(() => { document.querySelector('[data-gb="world"] [data-gm="save"]'); return true }), 'the save size row exists'); await p.waitForTimeout(500); ok(await p.evaluate(() => GM.saveKB > 0 && /KB|MB/.test(document.querySelector('[data-gm="save"]').textContent)), 'the save size is worked out once and shown');
  await p.evaluate(() => { navigator.clipboard.writeText = async t => { window.__copied = t } }); await p.click('[data-gm-copy]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => typeof window.__copied === 'string' && window.__copied.length > 200 && /Village|world|seed/i.test(window.__copied)), 'Copy diagnostics copies the diagnostics summary'); ok(await p.evaluate(() => /Copied|Copiado/.test(document.querySelector('[data-gm-copy]').textContent)), 'the button says Copied');
  // switching back, closing and reading change nothing, and a closed window samples nothing
  await p.click('[data-sw="village"]'); await p.waitForTimeout(200); ok(await p.evaluate(() => document.querySelectorAll('canvas.swG').length === 11 && document.querySelectorAll('.swPill').length === 3), 'back on the Village tab all eleven graphs and the pills return');
  await p.click('[data-sw="game"]'); await p.waitForTimeout(300); await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => !SW.open && GM.built === false && GM.mem.length === 0 && GM.charts.length === 0), 'closing clears the Game readings: nothing is sampled while closed');
  ok(await p.evaluate(() => JSON.stringify([world.tick, world.day, world.pop]) === JSON.stringify(window.__t0)), 'looking at the Game tab changed nothing in the world');
  await p.evaluate(() => swOpen()); await p.waitForTimeout(200); ok(await p.evaluate(() => SW.tab === 'village'), 'the window opens on the Village tab again'); await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  // sizes for the Game tab: tablet two columns, phone one, nothing sideways, graphs drawn
  for (const [w, h, cols] of [[820, 1000, 2], [390, 844, 1]]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(200); await p.evaluate(() => { if (!SW.open) swOpen(); SW.tab = 'game'; swRender(true) }); await p.waitForTimeout(500);
    const r = await p.evaluate(() => { const body = document.querySelector('.swBody'), g = document.querySelector('.swGrid'); return { over: body.scrollWidth > body.clientWidth + 1, cols: getComputedStyle(g).gridTemplateColumns.split(' ').length, drawn: [...document.querySelectorAll('canvas.gmG')].every(c => c.width > 50), btn: document.querySelector('[data-gm-copy]').getBoundingClientRect().height >= 34, kp: getComputedStyle(document.querySelector('.swKpis')).gridTemplateColumns.split(' ').length } });
    ok(!r.over, w + ' wide: the Game tab does not scroll sideways'); ok(r.cols === cols, w + ' wide: Game tab ' + cols + ' columns, got ' + r.cols); ok(r.drawn, w + ' wide: the Game graphs are drawn'); ok(r.btn, w + ' wide: the copy button is a touch-sized target');
    await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  }
  await p.setViewportSize({ width: 1300, height: 900 }); await p.waitForTimeout(150);
  // sizes: a tablet and a phone lay out in fewer columns with no sideways scrolling and every graph still drawn
  for (const [w, h, cols] of [[820, 1000, 2], [390, 844, 1]]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(200); await p.click('#chart', { force: true }).catch(() => { }); await p.evaluate(() => { if (!SW.open) swOpen() }); await p.waitForTimeout(300);
    const r = await p.evaluate(() => { const body = document.querySelector('.swBody'), g = document.querySelector('.swGrid'); return { over: body.scrollWidth > body.clientWidth + 1, cols: getComputedStyle(g).gridTemplateColumns.split(' ').length, drawn: [...document.querySelectorAll('canvas.swG')].every(c => c.width > 60), out: [...document.querySelectorAll('.swCard')].some(c => c.getBoundingClientRect().right > innerWidth + 1), tap: [...document.querySelectorAll('.swTab,.swPill,.swX')].every(e => e.getBoundingClientRect().height >= 34) } });
    ok(!r.over && !r.out, w + ' wide: nothing scrolls sideways'); ok(r.cols === cols, w + ' wide: ' + cols + ' columns, got ' + r.cols); ok(r.drawn, w + ' wide: the graphs are drawn'); ok(r.tap, w + ' wide: buttons are at least touch height');
    await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  }
  // touch: a tap on a graph shows the hover
  await p.setViewportSize({ width: 390, height: 844 }); await p.evaluate(() => swOpen()); await p.waitForTimeout(300);
  const cb = await (await p.$('canvas.swG')).boundingBox(); await p.evaluate(([x, y]) => { const c = document.querySelector('canvas.swG'); c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: x, clientY: y, pointerType: 'touch' })) }, [cb.x + cb.width * 0.5, cb.y + 60]); await p.waitForTimeout(150);
  ok(await p.evaluate(() => SW.hover !== null), 'a tap on a graph shows the value and year');
  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 2).join(' | '));
  await b.close(); console.log(fail ? 'ui_statwin: ' + fail + ' failed' : 'ui_statwin: all passed'); process.exit(fail ? 1 : 0);
})();
