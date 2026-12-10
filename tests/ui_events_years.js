// v0.45: the Years card lists recent years one by one and older years in whole decades; a 250-year world is about 35 rows, no centuries (left out on purpose until seen in play)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  const p = await b.newPage({ viewport: { width: 1400, height: 900 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///' + __dirname.replace(/\\/g, '/') + '/../index.html'); await p.evaluate(() => { localStorage.clear() }); await p.reload(); await p.waitForTimeout(700);
  await p.evaluate(() => { newWorld(777, { type: 'lakeland', size: 'standard' }); __sim.setSpeed(0) });
  for (const n of [15, 60, 250]) {
    const r = await p.evaluate(n => { const rows = []; for (let y = n; y >= 1; y--) rows.push({ year: y, start: 10 + y, end: 11 + y, births: 3, deaths: 2, arrivals: 1, left: 0, big: [], spark: [1, 2], current: y === n }); window.evYears = () => rows; renderEvYears(); const el = document.getElementById('yearsCard'); return { top: [...el.children].filter(c => c.tagName === 'DETAILS').length, cent: [...el.children].filter(c => c.dataset.k && c.dataset.k[0] === 'c').length, nested: el.querySelectorAll('details[data-k^=c] details').length, txt: [...el.querySelectorAll(':scope > details > summary > b')].map(x => x.textContent).slice(-3) } }, n);
    console.log(n, JSON.stringify(r)); ok(r.top <= 40, n + ' years: the list stays readable: ' + r.top); ok(r.cent === 0, n + ' years: no century folds');
    if (n === 250) ok(r.top >= 30 && r.top <= 40, 'a 250-year world is the ten-year list: ' + r.top);
  }
  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 2).join(' | '));
  await b.close(); console.log(fail ? 'FAILED ' + fail : 'ui_events_years passed'); process.exit(fail ? 1 : 0);
})();
