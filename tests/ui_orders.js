// v0.47 orders UI (#237): icons, "in force" chips, Gentle shows one big suggested order, Normal/Harsh up to three icon buttons, Orders panel collapsed and labelled, no sideways scroll on a phone
const { chromium } = require('playwright'); const zlib = require('zlib'), fs = require('fs'), path = require('path');
const json = zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'checkpoints', 'def12_y6.json.gz'))).toString();
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  for (const [vw, vh] of [[1500, 950], [380, 800]]) {
    const p = await b.newPage({ viewport: { width: vw, height: vh } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
    await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(700);
    const setup = hard => p.evaluate(([j, hard]) => { adoptWorld(deserializeWorld(JSON.parse(j))); setSpeed(0); const w = world; w.settings.hardship = hard; w.settings.raids = true; const n = w.neigh.find(x => x.kind === 'raiders'); n.met = true; n.found = true; n.rel = -60; n.grudge = 0.5; n.tribute = 0; n.strength = 45; w.war.rolls = {}; w.war.away = []; w.stock.food = 900; w.stock.wood = 600; w.stock.stone = 400; cnUI.ordersOpen = false; concernsDay(w); toggleConcerns(true); renderConcerns(true) }, [json, hard]);
    const tag = `${vw}px: `;
    await setup(1); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !!document.querySelector('#cnBody .cn .cnh')), tag + 'a concern is listed (poorly defended)');
    ok(await p.evaluate(() => /poorly defended/i.test(document.getElementById('cnBody').innerText)), tag + 'it is the defence concern');
    ok(await p.evaluate(() => { const n = document.querySelectorAll('#cnBody .cn .cnr .oib').length; return n >= 1 && n <= 3 }), tag + 'Normal: one to three order buttons');
    ok(await p.evaluate(() => document.querySelectorAll('#cnBody .cn .oib.big').length === 0), tag + 'Normal: no large suggested button');
    ok(await p.evaluate(() => [...document.querySelectorAll('#cnBody .cn .oib')].every(b => b.querySelector('svg.ic'))), tag + 'every order button has a drawn icon');
    ok(await p.evaluate(() => { const d = document.getElementById('cnOrders'); return d && !d.open && /Give an order/.test(d.querySelector('summary').textContent) && !/suggested/.test(d.querySelector('summary').textContent) }), tag + 'Orders panel is closed, labelled "Give an order", and does not suggest on Normal');
    ok(await p.evaluate(() => { const c = document.querySelector('#cnBody .cn'), o = document.getElementById('cnOrders'); return !!(c && o && (c.compareDocumentPosition(o) & Node.DOCUMENT_POSITION_FOLLOWING)) }), tag + 'the Orders panel comes after the concern list');
    ok(await p.evaluate(() => /Call the muster/.test(document.querySelector('#cnBody .cn').innerText)), tag + 'the muster is among the fitting orders');
    await p.click('#cnBody .cn button[data-resp="muster"]'); await p.waitForTimeout(250);
    ok(await p.evaluate(() => ordersOf(world).muster), tag + 'the muster was given');
    ok(await p.evaluate(() => !!document.querySelector('#cnBody .cnchip') && /Call the muster/.test(document.querySelector('#cnBody .cnchip').textContent) && /In force:/.test(document.getElementById('cnBody').innerText)), tag + 'the order shows as in force with a chip');
    await p.evaluate(() => { const d = document.getElementById('cnOrders'); d.open = true; d.dispatchEvent(new Event('toggle')) }); await p.waitForTimeout(100);
        ok(await p.evaluate(() => /defence/i.test(document.getElementById('cnOrders').innerText) && /Fortify/.test(document.getElementById('cnOrders').innerText) && /Buy peace/.test(document.getElementById('cnOrders').innerText) && /Build defences/.test(document.getElementById('cnOrders').innerText)), tag + 'the panel lists the four defence orders');
    await p.screenshot({ path: path.join(__dirname, vw > 600 ? 'ui_orders_normal.png' : 'ui_orders_phone.png') });
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), tag + 'no sideways scroll');
    await setup(0); await p.waitForTimeout(300);
    ok(await p.evaluate(() => document.querySelectorAll('#cnBody .cn .cnr .oib.big').length === 1 && document.querySelectorAll('#cnBody .cn .cnr .oib').length === 1), tag + 'Gentle: exactly one large suggested order');
    ok(await p.evaluate(() => /suggested/.test(document.getElementById('cnOrders').querySelector('summary').textContent)), tag + 'Gentle: the panel names the suggested order');
    await p.screenshot({ path: path.join(__dirname, vw > 600 ? 'ui_orders_gentle.png' : 'ui_orders_gentle_phone.png') });
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), tag + 'Gentle: no sideways scroll');
    ok(errs.length === 0, tag + 'no page errors: ' + errs.slice(0, 2).join(' | ')); await p.close();
  }
  await b.close(); console.log(fail ? 'ui_orders: ' + fail + ' failed' : 'ui_orders: all passed'); process.exit(fail ? 1 : 0);
})();
