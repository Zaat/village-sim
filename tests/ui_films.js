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
  // v0.57: a supply ship leaving for a colony is shown lifting off on the map
  const sup = await p.evaluate(() => { const w = world; w.space = w.space || { colonies: [], log: [], l: [], m: {} }; const c = { id: 1, sent: 10 }; const was = w.space.colonies; w.space.colonies = [c]; R.lau = null; R.speed = 1; launchStep(w, 1000); const quiet = R.lau.run.length; c.sent = 20; launchStep(w, 1100); const run = R.lau.run.map(r => r.L.k); w.space.colonies = was; return { quiet, run } });
  ok(sup.quiet === 0 && sup.run.join() === 'supply', 'a supply ship is seen leaving: ' + JSON.stringify(sup));
  // two files giving a top-level function the same name silently replace one another (it once cut the nose shell of two films in half)
  const fs = require('fs'), src = path.join(__dirname, '..', 'src'), seen = {}, twice = [];
  for (const f of fs.readdirSync(src).filter(f => f.endsWith('.js'))) for (const m of fs.readFileSync(path.join(src, f), 'utf8').matchAll(/^(?:async )?function (\w+)/gm)) { if (seen[m[1]] && seen[m[1]] !== f) twice.push(m[1] + ' in ' + seen[m[1]] + ' and ' + f); seen[m[1]] = f }
  ok(!twice.length, 'one name, one function: ' + twice.join(', '));
  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 2).join(' | '));
  await b.close(); console.log(fail ? 'ui_films: ' + fail + ' failed' : 'ui_films: all passed (' + r.length + ' films)'); process.exit(fail ? 1 : 0);
})();
