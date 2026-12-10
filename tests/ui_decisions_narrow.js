// v0.45: the decision card and the move buttons at phone and tablet widths: inside the screen, below the speed bar, buttons reachable
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  for (const [W, H] of [[375, 700], [749, 821], [1400, 900]]) {
    const p = await b.newPage({ viewport: { width: W, height: H } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('file:///' + __dirname.replace(/\\/g, '/') + '/../index.html'); await p.evaluate(() => { localStorage.clear() }); await p.reload(); await p.waitForTimeout(700);
    await p.evaluate(() => { newWorld(777, { type: 'lakeland', size: 'standard' }); __sim.setSpeed(0); for (let i = 0; i < 1200 * 60; i++) world.step(); playSet(world, 'on', true); const n = world.neigh[0]; initNeighbour(world, n); n.found = true; n.met = true; world.stock.food = 400; alertPrefs.mode = 'pause'; decisionsRender() });
    await p.evaluate(() => { ask(world, { kind: 'diplomacy', player: true, topic: 'A long question from the neighbours about whether the two peoples should share the river fishing grounds this year?', options: [{ id: 'a', text: 'Agree to share the fishing grounds for a season' }, { id: 'b', text: 'Refuse politely and keep the river' }], default: 'b', apply: () => {} }); decisionsRender(); });
    const r = await p.evaluate(() => { const c = document.querySelector('#toasts .decide'); if (!c) return null; const a = c.getBoundingClientRect(), sb = document.querySelector('#speedBar, .speedbar, #ctl'), s = sb ? sb.getBoundingClientRect() : null; return { l: a.left, r: a.right, t: a.top, b: a.bottom, vw: innerWidth, vh: innerHeight, sbBottom: s ? s.bottom : 0, btns: [...c.querySelectorAll('button')].map(x => { const q = x.getBoundingClientRect(); return q.right <= innerWidth + 1 && q.left >= -1 && q.bottom <= innerHeight && q.height > 10 }) } });
    ok(r, W + ': the card shows'); if (r) { ok(r.l >= -1 && r.r <= r.vw + 1, W + ': card inside the width ' + JSON.stringify(r)); ok(r.b <= r.vh, W + ': card inside the height'); ok(r.btns.length === 3 && r.btns.every(Boolean), W + ': three reachable buttons ' + r.btns); ok(r.t >= r.sbBottom - 1, W + ': card sits below the speed bar (' + r.t + ' vs ' + r.sbBottom + ')') }
    await p.screenshot({ path: __dirname + '/ui_decisions_' + W + '.png' });
    await p.evaluate(() => { document.querySelector('#toasts .decide [data-council]').click(); showTab('world'); updateUI(); renderNeigh() });
    const m = await p.evaluate(() => { const bars = [...document.querySelectorAll('#neighCard .movebar')]; if (!bars.length) return null; const bb = bars[0].getBoundingClientRect(); return { right: bb.right, vw: innerWidth, over: document.documentElement.scrollWidth > innerWidth + 1, n: bars[0].children.length } });
    ok(m && m.n === 4, W + ': four move buttons'); if (m) ok(!m.over, W + ': page does not scroll sideways ' + JSON.stringify(m));
    ok(errs.length === 0, W + ': no page errors ' + errs.slice(0, 2).join('|')); await p.close();
  }
  await b.close(); console.log(fail ? 'FAILED ' + fail : 'ui_decisions_narrow passed'); process.exit(fail ? 1 : 0);
})();
