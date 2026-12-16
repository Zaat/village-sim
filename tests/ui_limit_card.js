// v0.50 (#291): the "is not expanding" card in the Concerns window: titled by size, one cause, muted, "Got it" folds it, on a phone too
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  const p = await b.newPage({ viewport: { width: 1400, height: 860 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  await p.goto('file:///' + __dirname.replace(/\\/g, '/') + '/../index.html'); await p.evaluate(() => { localStorage.clear() }); await p.reload(); await p.waitForTimeout(700);
  await p.evaluate(() => { newWorld(778, { type: 'lakeland', size: 'standard' }); __sim.setSpeed(0) });
  const txt = () => p.evaluate(() => document.getElementById('cnBody').textContent);
  await p.click('#hudConcern'); await p.waitForTimeout(200);
  ok(!/is not expanding/.test(await txt()), 'no card while nothing holds the village back');
  await p.evaluate(() => { const C = world.concerns; C.limit = { id: 'wood', text: 'The woods are cut and the village is out of timber.', todo: 'Boats would let woodcutters fetch timber from far shores. Or start a new world with more forest.', size: 'Town', since: world.day, got: false, gone: 0, pend: null }; renderConcerns(true) });
  ok(/Town is not expanding/.test(await txt()) && /out of timber/.test(await txt()) && /new world/.test(await txt()), 'the card has a title by size, the cause and what to do');
  ok(await p.evaluate(() => { const c = document.querySelector('.cnlim'); return !!c && c.querySelectorAll('button').length === 1 && c.querySelector('button').textContent === 'Got it' }), 'the only button is Got it (no fix buttons)');
  ok(await p.evaluate(() => document.getElementById('hudConcern').textContent.trim() === '⚑ 0'), 'the card is not counted as a concern');
  await p.click('.cnlim button'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => world.concerns.limit.got === true && !!document.querySelector('.cnlim.folded') && !document.querySelector('.cnlim button')), 'Got it folds the card to one line');
  await p.click('.cnlim.folded summary'); ok(await p.evaluate(() => document.querySelector('.cnlim.folded').open && /timber/.test(document.querySelector('.cnlim.folded').textContent)), 'the folded card can be opened again');
  // saved with the game
  const kept = await p.evaluate(() => { const s = serializeWorld(world), w2 = deserializeWorld(JSON.parse(JSON.stringify(s))); return !!(w2.concerns && w2.concerns.limit && w2.concerns.limit.id === 'wood' && w2.concerns.limit.got) }); ok(kept, 'the card and its Got it survive a save');
  // Spanish
  await p.evaluate(() => { const s = document.getElementById('set_lang'); s.value = 'es'; s.dispatchEvent(new Event('change')); world.concerns.limit.got = false; renderConcerns(true) }); await p.waitForTimeout(150); ok(/no está creciendo/.test(await txt()) && /Entendido/.test(await txt()), 'the title and the button are in Spanish');
  await p.evaluate(() => { const s = document.getElementById('set_lang'); s.value = 'en'; s.dispatchEvent(new Event('change')) });
  // a phone
  await p.setViewportSize({ width: 360, height: 740 }); await p.evaluate(() => renderConcerns(true)); await p.waitForTimeout(200);
  ok(await p.evaluate(() => { const c = document.querySelector('.cnlim'); if (!c) return false; const r = c.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth + 1 }), 'the card fits a phone');
  ok(!errs.length, 'no page errors ' + errs.join('|')); console.log(fail ? 'ui_limit_card FAILED' : 'ui_limit_card passed'); await b.close(); process.exit(fail ? 1 : 0);
})();
