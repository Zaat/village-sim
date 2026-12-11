// UI overflow scan: loads the page at several widths in English and Spanish with a late-age, low-food world and reports text that is cut off,
// ellipsised, run together, or pushes the page sideways. Findings are compared with tests/uiscan_base.json (known and accepted ones), so only NEW ones fail.
// Usage: node tools/uiscan.js [--widths=1500,749,420] [--langs=en,es] [--world=late_y105] [--save]   (--save writes the current findings as the new baseline)
const { chromium } = require('playwright'); const zlib = require('zlib'), fs = require('fs'), path = require('path');
const SIM = path.resolve(__dirname, '..') + '/';
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d };
const WIDTHS = arg('widths', '1500x950,749x821,420x860').split(',').map(s => s.split('x').map(Number)), LANGS = arg('langs', 'en,es').split(','), WORLD = arg('world', 'late_y105');
const BASE = SIM + 'tests/uiscan_base.json';
const json = zlib.gunzipSync(fs.readFileSync(SIM + 'tests/checkpoints/' + WORLD + '.json.gz')).toString();
const SCAN = () => {
  const out = [], vw = innerWidth, vh = innerHeight;
  const path = e => { const a = []; while (e && e.nodeType === 1 && a.length < 4) { a.unshift(e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '')); e = e.parentElement } return a.join('>') };
  const vis = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0' };
  for (const e of document.querySelectorAll('body *')) {
    if (!vis(e) || /^(SCRIPT|STYLE|CANVAS|svg|path|rect|line|circle|g|I)$/i.test(e.tagName)) continue;
    const txt = (e.innerText || '').trim().replace(/\s+/g, ' '); if (!txt) continue;
    const cs = getComputedStyle(e), r = e.getBoundingClientRect();
    // own text node present?
    const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    if (own && e.scrollWidth > e.clientWidth + 1 && /hidden|clip/.test(cs.overflowX) && e.clientWidth > 0) out.push({ k: 'cut-x', p: path(e), t: txt.slice(0, 60), sw: e.scrollWidth, cw: e.clientWidth });
    if (own && e.scrollHeight > e.clientHeight + 2 && /hidden|clip/.test(cs.overflowY) && e.clientHeight > 0) out.push({ k: 'cut-y', p: path(e), t: txt.slice(0, 60), sh: e.scrollHeight, ch: e.clientHeight });
    if (own && cs.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1) out.push({ k: 'ellipsis', p: path(e), t: txt.slice(0, 60) });
    const par = e.parentElement; if (own && par && r.right > par.getBoundingClientRect().right + 2 && /hidden|clip|auto|scroll/.test(getComputedStyle(par).overflowX) === false && par !== document.body && par.getBoundingClientRect().width > 0 && getComputedStyle(par).overflowX === 'visible' && r.right > vw + 1) out.push({ k: 'off-screen', p: path(e), t: txt.slice(0, 60), right: Math.round(r.right), vw });
    // run-together: inline neighbours with text and no gap and no whitespace between
    const nx = e.nextElementSibling; if (own && nx && vis(nx) && (nx.innerText || '').trim()) {
      const a = r, b = nx.getBoundingClientRect(); const sameLine = Math.abs(a.top - b.top) < a.height * 0.6 && Math.abs(a.bottom - b.bottom) < a.height * 0.9;
      const between = e.nextSibling && e.nextSibling !== nx && e.nextSibling.nodeType === 3 && e.nextSibling.textContent.length > 0;
      const gap = b.left - a.right; if (sameLine && gap < 2 && gap > -2 && !between && getComputedStyle(e).display.startsWith('inline') && getComputedStyle(nx).display.startsWith('inline') && /[A-Za-z0-9)]$/.test((e.innerText || '').trim()) && /^[A-Za-z0-9(]/.test((nx.innerText || '').trim())) out.push({ k: 'no-gap', p: path(e), t: (e.innerText || '').trim().slice(0, 30) + ' | ' + (nx.innerText || '').trim().slice(0, 30), gap: Math.round(gap * 10) / 10 });
    }
  }
  if (document.documentElement.scrollWidth > vw + 1) out.push({ k: 'page-scroll-x', sw: document.documentElement.scrollWidth, vw });
  return out;
};
(async () => {
  const b = await chromium.launch(); const all = {}; const errs = new Set();
  for (const [vw, vh] of WIDTHS) for (const lang of LANGS) {
    const p = await b.newPage({ viewport: { width: vw, height: vh } }); p.on('pageerror', e => errs.add(e.message));
    await p.goto('file://' + SIM + 'index.html'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(700);
    await p.evaluate(j => { adoptWorld(deserializeWorld(JSON.parse(j))); setSpeed(0); const s = world.stock; s.food = 70; s.wood = 14; s.stone = 2400000; s.metal = 8400000; if ('fuel' in s) s.fuel = 30; for (let i = 0; i < 2400; i++) world.step() }, json);
    if (lang === 'es') await p.evaluate(() => langSet('es'));
    await p.waitForTimeout(600);
    for (const t of ['village', 'events', 'progress', 'society', 'stats', 'world']) {
      await p.evaluate(t => { try { showTab(t, true) } catch (e) { } }, t); await p.waitForTimeout(500);
      const r = await p.evaluate(SCAN);
      for (const x of r) { const key = [x.k, x.p, x.t || ''].join('|'); (all[key] = all[key] || { ...x, where: new Set() }).where.add(`${vw}${lang}:${t}`) }
    }
    await p.close();
  }
  await b.close();
  const rows = Object.values(all).map(x => ({ ...x, where: [...x.where].join(',') }));
  const keyOf = r => [r.k, r.p, r.t || ''].join('|');
  if (process.argv.includes('--save')) { fs.writeFileSync(BASE, JSON.stringify(rows.map(keyOf).sort(), null, 1)); console.log('baseline saved:', rows.length, 'findings'); return }
  const known = new Set(fs.existsSync(BASE) ? JSON.parse(fs.readFileSync(BASE, 'utf8')) : []);
  const fresh = rows.filter(r => !known.has(keyOf(r)));
  const by = {}; for (const r of rows) by[r.k] = (by[r.k] || 0) + 1;
  console.log('findings by kind', JSON.stringify(by), '| new:', fresh.length, '| page errors:', errs.size ? [...errs].slice(0, 3).join(' | ') : 'none');
  for (const r of fresh) console.log(' NEW', r.k, r.p, JSON.stringify(r.t || ''), '@', r.where);
  process.exit(fresh.length || errs.size ? 1 : 0);
})();
