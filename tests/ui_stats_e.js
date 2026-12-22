// v0.55 Block E: Stats card (live numbers, legend, calm policy lines, folded Firsts), Shift pans faster, win-screen tales spread over the run
const { chromium } = require('playwright'); const zlib = require('zlib'), fs = require('fs'), path = require('path');
const json = zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'checkpoints', 'late_y105.json.gz'))).toString();
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  const p = await b.newPage({ viewport: { width: 1300, height: 900 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(700);
  // #354: a fresh world on day 1 shows its people in the Stats card
  const fresh = await p.evaluate(() => { setSpeed(0); const w = world; const sm = typeof renderStats === 'function' ? (renderStats(), document.getElementById('statSummary').textContent) : ''; return { pop: w.pop, days: w.stats.days.length, txt: sm } });
  ok(fresh.days === 0 && fresh.pop > 0 && fresh.txt.includes(String(fresh.pop)), 'day 1: the Stats card shows the live people (' + fresh.pop + ')');
  await p.evaluate(j => { adoptWorld(deserializeWorld(JSON.parse(j))); setSpeed(0) }, json); await p.waitForTimeout(300); await p.evaluate(() => renderStats());
  // #329: the legend key, no old sentence
  ok(await p.evaluate(() => !!document.querySelector('#statKey .kTri.g') && !!document.querySelector('#statKey .kTri.r') && !!document.querySelector('#statKey .kDash') && !/scaled to its own range/.test(document.getElementById('tab_stats').textContent)), 'the chart has a small visual key and the old sentence is gone');
  // calm policy lines: the smoothed line has no more turns than the raw one
  const calm = await p.evaluate(() => { const tv = a => { let n = 0; for (let i = 1; i < a.length; i++) n += Math.abs(a[i] - a[i - 1]); return n }, raw = seriesPoints(world, 'p_tax', 0), sm = statCalm('p_tax', raw); return { r: tv(raw.map(q => q[1])), s: tv(sm.map(q => q[1])), n: raw.length, same: statCalm('pop', [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]]).map(q => q[1]).join() } });
  ok(calm.n > 8 && calm.s <= calm.r && calm.same === '1,2,3,4,5', 'policy lines are calmed (movement ' + calm.r.toFixed(2) + ' to ' + calm.s.toFixed(2) + '), other lines untouched');
  // #355: Firsts is a folded list of real firsts, dated Y D
  const fi = await p.evaluate(() => { const d = document.getElementById('firstsCard'); return d ? { open: d.open, n: d.querySelectorAll('.evrow').length, sum: d.querySelector('summary').textContent, row: d.querySelector('.evrow').textContent, bad: /Conceptions|Stopped|day \d+, year/.test(d.textContent) } : null });
  ok(fi && !fi.open && fi.n >= 8 && /^Firsts · \d+$/.test(fi.sum) && /Y\d+ D\d+/.test(fi.row) && !fi.bad, 'Firsts is folded, one dated row each, no counters: ' + JSON.stringify(fi));
  // #356: Shift pans faster
  const pan = await p.evaluate(async () => { const c = R.cam; const run = async k => { c.x = 500; keys[k] = true; if (k === 'shift') keys['d'] = true; else keys['d'] = true; await new Promise(r => setTimeout(r, 400)); keys[k] = false; keys['d'] = false; const x = c.x - 500; return x }; keys['shift'] = false; const a = await run('d'); const b = await run('shift'); return { a, b } });
  ok(pan.a > 0 && pan.b > pan.a * 1.8, 'Shift pans faster (' + pan.a.toFixed(1) + ' vs ' + pan.b.toFixed(1) + ')');
  ok(await p.evaluate(() => KEY_ROWS.some(r => /Shift/.test(r[0]))), 'the keys list names Shift');
  // win-screen tales spread over the run
  const wt = await p.evaluate(() => { const t = winTales(world, 6); return t ? { n: t.length, sorted: t.every((q, i) => !i || q.d >= t[i - 1].d), span: t[t.length - 1].d - t[0].d, run: world.day, titles: t.map(q => q.title) } : null });
  ok(wt && wt.n >= 3 && wt.sorted && wt.span > wt.run * 0.3, 'win tales are in order and spread over the run: ' + JSON.stringify(wt));
  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 2).join(' | '));
  await b.close(); console.log(fail ? 'ui_stats_e: ' + fail + ' failed' : 'ui_stats_e: all passed'); process.exit(fail ? 1 : 0);
})();
