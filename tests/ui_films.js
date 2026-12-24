// v0.57: every film in FILMS draws at any moment without errors, fits the standard length (docs/FILMS.md) and has its sound cues in time order and inside the film.
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.waitForTimeout(700);
  const r = await p.evaluate(() => Object.keys(FILMS).map(id => {
    const c = document.createElement('canvas'); c.width = CS_W; c.height = CS_H; const g = c.getContext('2d'); const f = FILMS[id], len = filmLen(id); let err = '';
    for (let T = 0; T <= len && !err; T += 250) { try { filmRender(g, id, T) } catch (e) { err = T + 'ms: ' + e.message } }
    const at = (f.cues || []).map(c => c[0]); return { id, len, err, cues: at.length, order: at.every((x, i) => x >= 0 && x < len && (!i || x >= at[i - 1])), name: !!(f.name && f.sub) };
  }));
  ok(r.length >= 5, 'films: ' + r.length);
  for (const f of r) { ok(!f.err, f.id + ' draws: ' + f.err); ok(f.len >= 14000 && f.len <= 22000, f.id + ' length ' + f.len); ok(f.cues >= 2 && f.order, f.id + ' sound cues'); ok(f.name, f.id + ' name') }
  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 2).join(' | '));
  await b.close(); console.log(fail ? 'ui_films: ' + fail + ' failed' : 'ui_films: all passed (' + r.length + ' films)'); process.exit(fail ? 1 : 0);
})();
