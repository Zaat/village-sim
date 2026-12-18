// v0.44 UI: the tech card says why a final technology waits, the space card, the victory screen, the difficulty estimate; also at narrow widths
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  for (const vw of [1400, 390]) {
    const p = await b.newPage({ viewport: { width: vw, height: vw > 800 ? 900 : 800 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
    await p.goto('file:///' + __dirname.replace(/\\/g, '/') + '/../index.html'); await p.evaluate(() => { localStorage.clear() }); await p.reload(); await p.waitForTimeout(700);
    await p.evaluate(() => { newWorld(777, { type: 'lakeland', size: 'standard' }); __sim.setSpeed(0); for (let i = 0; i < 1200 * 5; i++) world.step(); const t = world.tech; for (const id of Object.keys(TECHS)) if (!FINALS[id]) t.known[id] = 1; for (const id of ['offworld', 'orbit']) delete t.known[id]; t.known.spaceflight = 1; t.focus = 'offworld'; t.points = 5; updateUI() });
    const html = await p.evaluate(() => techWaitHtml(world, 'offworld') + '|' + spaceCardHtml(world));
    ok(/needs a launch site to be built/.test(html), 'the card says it needs a launch site: ' + html.slice(0, 160)); ok(/final technologies learned/.test(html), 'the space card counts the finals');
    await p.evaluate(() => { world.proj.done.launchsite = true; SP(world).m.probe = { day: 1, year: 1, tick: 1 }; const t = world.tech; t.known.offworld = 1; t.known.orbit = 1; t.known.fusion = 1; t.known.ai = 1; world.econ.treasury = 20000; world.stock.food = 9e4; world.stock.wood = 2e4; world.stock.stone = 2e4; world.crowd = world.crowd || { n: 0, adults: 0, kids: 0, elders: 0 }; world.crowd.adults = 400; world.crowd.n = Math.max(world.crowd.n, 400); foundColony(world); world.space.colonies[0].suff = 0.4; updateUI() });
    const card = await p.evaluate(() => spaceCardHtml(world)); ok(/New Hope/.test(card) && /self-sufficiency 40%/.test(card), 'the colony shows: ' + card.slice(0, 200));
    await p.evaluate(() => { const c = world.space.colonies[0]; c.pop = 130; c.peak = 130; c.full = 63; c.state = 'self-sufficient'; c.ssEver = true; c.fd = 500; c.parts = 20; for (const k of COLSYS) { c.sys[k].lv = 3; c.sys[k].brk = 0 } c.tk = {}; for (const t of COLTECH) c.tk[t.id] = 1; for (let i = 0; i < 1200 * 2; i++) world.step(); __sim.setSpeed(10) }); await p.waitForTimeout(900);
    ok(await p.evaluate(() => world.over && world.over.kind === 'victory'), 'victory'); ok(await p.evaluate(() => getComputedStyle(document.getElementById('over')).display !== 'none'), 'the victory screen shows');
    ok(await p.evaluate(() => /a new world/i.test(document.getElementById('over_title').innerText) && /New Hope/.test(document.getElementById('over_text').innerText) && /the way here/i.test(document.getElementById('over_why').innerText) && document.getElementById('over_facts').children.length === 6 && document.getElementById('over').classList.contains('win')), 'victory wording');
    ok(await p.evaluate(() => { const r = document.getElementById('over').querySelector('.card, div > div') || document.getElementById('over'); return document.getElementById('over').scrollWidth <= window.innerWidth + 2 }), 'no sideways scroll at ' + vw);
    await p.screenshot({ path: 'tests/ui_space_' + vw + '.png' }); await p.click('#over_cont'); await p.waitForTimeout(200);
    await p.evaluate(() => nwOpen()); const diff = await p.evaluate(() => document.getElementById('nw_diff').innerText + ' ' + document.getElementById('nw_pace').textContent);       /* v0.50 (#296): the research pace text sits under Advanced */ ok(/Difficulty: (Gentle|Moderate|Demanding|Harsh)/.test(diff) && /Research pace/.test(diff), 'the new-world dialog shows a difficulty: ' + diff.slice(0, 80));
    await p.evaluate(() => { nwHard = 2; nwRender() }); ok(await p.evaluate(() => /harsh hardship/.test(document.getElementById('nw_diff').innerText)), 'harsh hardship is named'); ok(await p.evaluate(() => document.getElementById('nw').scrollWidth <= window.innerWidth + 2), 'the dialog fits at ' + vw);
    await p.evaluate(() => { I18N.lang = 'es'; nwRender() }); ok(await p.evaluate(() => /Dificultad/.test(document.getElementById('nw_diff').innerText)), 'Spanish difficulty');
    ok(errs.length === 0, 'no page errors at ' + vw + ': ' + errs.slice(0, 2).join(' | ')); await p.close();
  }
  await b.close(); console.log(fail ? 'FAILED ' + fail : 'ui_space passed'); process.exit(fail ? 1 : 0);
})();
