// v0.47 (#252, #253): one game menu holds new world, scenarios, saves and files; replacing a village that has played asks first and always keeps a backup
const { chromium } = require('playwright'); const zlib = require('zlib'), fs = require('fs'), path = require('path');
const json = zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'checkpoints', 'def12_y6.json.gz'))).toString();
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  for (const vw of [1300, 380]) {
    const p = await b.newPage({ viewport: { width: vw, height: 800 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) }); const tag = vw + ': ';
    await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(700);
    const dup = await p.evaluate(() => { const ids = [...document.querySelectorAll('[id]')].map(e => e.id), d = ids.filter((x, i) => ids.indexOf(x) !== i); return d }); ok(dup.length === 0, tag + 'no duplicate ids: ' + dup);
    await p.evaluate(() => toggleDrawer(true)); await p.waitForTimeout(200);
    const dr = await p.evaluate(() => [...document.querySelectorAll('#drawer h3, #drawer summary')].map(e => e.textContent.trim())); ok(!dr.some(t => /^Save & load|^World$/.test(t)), tag + 'the drawer has no Save & load or World card: ' + dr.join('|')); await p.evaluate(() => toggleDrawer(false));
    await p.evaluate(() => document.getElementById('menuBtn').click()); const items = await p.evaluate(() => [...document.querySelectorAll('#menu button')].filter(x => x.offsetParent).map(x => x.textContent.trim()));
    ok(['Save', 'Saves', 'Find', 'Time travel', 'New world', 'Scenarios', 'Settings', 'How to play', 'About'].every((t, i) => items.indexOf(t) >= 0 && (i === 0 || items.indexOf(t) > items.indexOf(['Save', 'Saves', 'Find', 'Time travel', 'New world', 'Scenarios', 'Settings', 'How to play', 'About'][i - 1]))), tag + 'the menu lists them in one place and in order: ' + items.join('|'));
    ok(!items.includes('The ending report'), tag + 'no ending entry while the village lives'); await p.evaluate(() => document.getElementById('menuBtn').click());
    // a fresh village is replaced without a question
    await p.evaluate(() => nwOpen()); await p.waitForTimeout(150); ok(await p.evaluate(() => /Seed|seed/.test(document.getElementById('worldLine').textContent) || document.getElementById('worldLine').textContent.length > 10), tag + 'the New world dialog shows the current world line');
    await p.click('#nw_go'); await p.waitForTimeout(600); ok(await p.evaluate(() => getComputedStyle(document.getElementById('modal')).display === 'none'), tag + 'a fresh village is replaced without a question');
    // a village that has played asks first
    await p.evaluate(j => { adoptWorld(deserializeWorld(JSON.parse(j))); setSpeed(0) }, json); const seed0 = await p.evaluate(() => world.seed);
    await p.evaluate(() => nwOpen()); await p.fill('#nw_seed', '4242'); await p.click('#nw_go'); await p.waitForTimeout(250);
    ok(await p.evaluate(() => /Start a new village\?/.test(document.getElementById('modal_t').textContent)), tag + 'it asks first'); ok(await p.evaluate(s => world.seed === s, seed0), tag + 'nothing has changed yet');
    await p.click('#rep_no'); await p.waitForTimeout(150); ok(await p.evaluate(s => world.seed === s, seed0), tag + 'Keep this village keeps it');
    await p.evaluate(() => nwOpen()); await p.fill('#nw_seed', '4242'); await p.click('#nw_go'); await p.waitForTimeout(250); await p.click('#rep_go'); await p.waitForTimeout(900);
    ok(await p.evaluate(() => world.seed === 4242), tag + 'Start a new village replaces it');
    const bk = await p.evaluate(async s => { const r = await savesGet('backup'); return r ? { ok: JSON.parse(r.text).seed === s } : null }, seed0); ok(bk && bk.ok, tag + 'the old village is kept as the Backup');
    // an ended village: no question, and the ending report can be opened from the menu
    await p.evaluate(j => { adoptWorld(deserializeWorld(JSON.parse(j))); world.over = { kind: 'collapse', day: world.day, year: world.year, left: [], ack: true } }, json);
    await p.evaluate(() => document.getElementById('menuBtn').click()); ok(await p.evaluate(() => getComputedStyle(document.getElementById('mn_end')).display !== 'none'), tag + 'the ending entry shows for an ended village'); await p.click('#mn_end'); await p.waitForTimeout(400);
    ok(await p.evaluate(() => getComputedStyle(document.getElementById('over')).display !== 'none'), tag + 'it reopens the ending report'); await p.click('#over_new'); await p.waitForTimeout(200); await p.click('#nw_go'); await p.waitForTimeout(500);
    ok(await p.evaluate(() => getComputedStyle(document.getElementById('modal')).display === 'none'), tag + 'an ended village is replaced without a question');
    await p.evaluate(() => scenariosOpen()); await p.waitForTimeout(150); await p.evaluate(j => { adoptWorld(deserializeWorld(JSON.parse(j))); setSpeed(0); modalClose(); scenariosOpen() }, json); await p.click('#modal_b [data-scen]'); await p.waitForTimeout(250);
    ok(await p.evaluate(() => /Start a new village\?/.test(document.getElementById('modal_t').textContent)), tag + 'a scenario asks first too');
    ok(errs.length === 0, tag + 'no page errors: ' + errs.slice(0, 2).join(' | ')); await p.close();
  }
  await b.close(); console.log(fail ? 'ui_menu_saves: ' + fail + ' failed' : 'ui_menu_saves: all passed'); process.exit(fail ? 1 : 0);
})();
