// v0.45: the question card (answer, let the council decide, Keep playing) and the Play buttons on the neighbour card
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  const p = await b.newPage({ viewport: { width: 1400, height: 900 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  await p.goto('file:///' + __dirname.replace(/\\/g, '/') + '/../index.html'); await p.evaluate(() => { localStorage.clear() }); await p.reload(); await p.waitForTimeout(700);
  await p.evaluate(() => { newWorld(777, { type: 'lakeland', size: 'standard' }); __sim.setSpeed(0); for (let i = 0; i < 1200 * 60; i++) world.step(); playSet(world, 'on', true); const n = world.neigh[0]; initNeighbour(world, n); n.found = true; n.met = true; world.stock.food = 400; world.stock.wood = 400; alertPrefs.mode = 'pause'; decisionsRender() });
  ok(await p.evaluate(() => world.askOn === true), 'asking is on in Play with Pause alerts');
  // a question arrives
  const q = await p.evaluate(() => { window.__ans = []; ask(world, { kind: 'diplomacy', player: true, topic: 'Test question?', options: [{ id: 'a', text: 'Say yes' }, { id: 'b', text: 'Say no' }], default: 'b', apply: (id, sp, r, src) => window.__ans.push(id + ':' + src) }); decisionsRender(); const el = document.querySelector('#toasts .decide'); return el ? { text: el.textContent, btns: el.querySelectorAll('button').length } : null });
  ok(q && /Test question/.test(q.text) && q.btns === 3, 'the question card shows with two options and the council button: ' + JSON.stringify(q));
  await p.click('#toasts .decide [data-opt="a"]'); ok(JSON.stringify(await p.evaluate(() => window.__ans)) === '["a:player"]', 'clicking an option answers it as the player'); ok(await p.evaluate(() => !document.querySelector('#toasts .decide')), 'the card goes away');
  // let the council decide
  await p.evaluate(() => { world.dec.rest = 0; window.__ans = []; ask(world, { kind: 'diplomacy', player: true, topic: 'Second?', options: [{ id: 'a', text: 'Yes' }, { id: 'b', text: 'No' }], default: 'b', apply: (id, sp, r, src) => window.__ans.push(id + ':' + src) }); decisionsRender() });
  await p.click('#toasts .decide [data-council]'); ok(JSON.stringify(await p.evaluate(() => window.__ans)) === '["b:rules"]', 'Let the council decide applies the default');
  // Keep playing: nothing asks
  const quiet = await p.evaluate(() => { alertPrefs.mode = 'off'; decisionsRender(); world.dec.rest = 0; window.__ans = []; ask(world, { kind: 'diplomacy', player: true, topic: 'Third?', options: [{ id: 'a', text: 'Yes' }, { id: 'b', text: 'No' }], default: 'b', apply: (id, sp, r, src) => window.__ans.push(id) }); decisionsRender(); return { ans: window.__ans, card: !!document.querySelector('#toasts .decide') } });
  ok(quiet.ans.length === 1 && !quiet.card, 'Keep playing never asks: ' + JSON.stringify(quiet));
  // the neighbour card buttons
  await p.evaluate(() => { showTab('world'); updateUI(); renderNeigh() });
  const mv = await p.evaluate(() => [...document.querySelectorAll('#neighCard .movebar button')].map(b => b.dataset.move + (b.disabled ? '!' : '')));
  ok(mv.length >= 4 && mv.length % 4 === 0, 'four move buttons per met neighbour on a met neighbour in Play: ' + mv);
  const f0 = await p.evaluate(() => world.stock.food); await p.click('#neighCard [data-move="gift"]'); ok(await p.evaluate(f => world.stock.food < f, f0), 'the gift button spends food'); ok(await p.evaluate(() => document.querySelector('#neighCard [data-move="gift"]').disabled), 'and goes on cooldown');
  await p.evaluate(() => { playSet(world, 'on', false); renderNeigh() }); ok(await p.evaluate(() => !document.querySelector('#neighCard .movebar')), 'no buttons in Watch');
  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 2).join(' | '));
  await b.close(); console.log(fail ? 'FAILED ' + fail : 'ui_decisions passed'); process.exit(fail ? 1 : 0);
})();
