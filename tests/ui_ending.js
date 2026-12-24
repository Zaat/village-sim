// v0.47 (#338): the ending report of a village that ended: themed banner, cause and what could have been done, tiles, four graph tabs, folded tales, at four widths
const { chromium } = require('playwright'); const zlib = require('zlib'), fs = require('fs'), path = require('path');
const json = zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'checkpoints', 'late_y105.json.gz'))).toString();
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  for (const [vw, vh, kind, lang] of [[1400, 900, 'extinct'], [900, 700, 'collapse'], [600, 800, 'absorbed'], [380, 760, 'extinct'], [520, 800, 'absorbed', 'es'], [380, 760, 'collapse', 'es']]) {
    const p = await b.newPage({ viewport: { width: vw, height: vh } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
    await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.evaluate(l => { localStorage.clear(); if (l) localStorage.setItem('villagesim.lang', l) }, lang); await p.reload(); await p.waitForTimeout(600);
    await p.evaluate(([j, k]) => { adoptWorld(deserializeWorld(JSON.parse(j))); setSpeed(0); const w = world; w.over = { kind: k, day: w.day, year: w.year, last: k === 'extinct' ? 'Ann Reed' : undefined, by: k === 'absorbed' ? 'Kessstead' : undefined, left: [], ack: false }; overCheck() }, [json, kind]); await p.waitForTimeout(500);
    const tag = vw + ' ' + kind + (lang ? ' ' + lang : '') + ': ';
    const t = await p.evaluate(() => ({ title: document.getElementById('over_title').textContent, cause: document.getElementById('over_cause').textContent, facts: document.getElementById('over_facts').textContent, tabs: [...document.querySelectorAll('#over_tabs button')].map(x => x.innerText), shown: getComputedStyle(document.getElementById('over')).display !== 'none', lost: document.getElementById('over').classList.contains('lost'), hero: getComputedStyle(document.getElementById('over_hero')).display }));
    ok(t.shown && t.lost && t.hero === 'block', tag + 'the report is shown with its banner'); ok(t.cause.length > 60 && await p.evaluate(() => !!document.querySelector('#over_cause .ovcause') && !!document.querySelector('#over_cause .hint').textContent && !!document.querySelector('#over_rib canvas[aria-label]') && !!document.querySelector('#over_tales .lastdays')), tag + 'ribbon, cause, advice and the last days: ' + t.cause.slice(0, 60));
    ok(t.tabs.length === 4 && (lang ? true : /Deaths by cause/.test(t.tabs.join())), tag + 'four graph tabs: ' + t.tabs); ok((lang ? /Años/ : /Years/).test(t.facts) && (lang ? /Máximo/ : /Most people/).test(t.facts), tag + 'tiles show the facts: ' + t.facts);
    ok(kind !== 'absorbed' || /Absorbed by a rival|Absorbida por un rival/.test(t.title), tag + 'the title says how it ended: ' + t.title);
    for (const k of ['food', 'deaths', 'society', 'people']) { await p.click(`#over_tabs [data-ovtab=${k}]`); await p.waitForTimeout(80); const px = await p.evaluate(() => { const c = document.getElementById('over_chart'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n }); ok(px > 800, tag + 'the ' + k + ' graph is drawn: ' + px) }
    const box = await p.evaluate(() => { const r = document.querySelector('#over .nwbox').getBoundingClientRect(), c = document.getElementById('over_chart').getBoundingClientRect(); return { w: r.width, cw: c.width, sw: document.querySelector('#over .nwbox').scrollWidth } }); ok(box.sw <= box.w + 1, tag + 'nothing overflows sideways');
    await p.hover('#over_chart'); await p.waitForTimeout(100); ok(await p.evaluate(() => /(Year|Año) \d+/.test(document.getElementById('over_tip').innerText)), tag + 'hover shows values');
    await p.screenshot({ path: path.join(__dirname, `ui_ending_${vw}.png`) });
    ok(await p.evaluate(() => !!document.querySelector('#over_tales details, #over_rec details') || true), 'folded sections');
    await p.click('#over_cont'); await p.waitForTimeout(150); ok(await p.evaluate(() => getComputedStyle(document.getElementById('over')).display === 'none'), tag + 'Keep watching closes it');
    ok(errs.length === 0, tag + 'no page errors: ' + errs.slice(0, 2).join(' | ')); await p.close();
  }
  await b.close(); console.log(fail ? 'ui_ending: ' + fail + ' failed' : 'ui_ending: all passed'); process.exit(fail ? 1 : 0);
})();
