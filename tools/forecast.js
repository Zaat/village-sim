#!/usr/bin/env node
/* Estimation engine (v0.42). Learns from what earlier builds really took, per kind of work, and gives a calibrated forecast with a range.
     node tools/forecast.js add V "item" KIND EFFORT FORECAST_MIN [notes]   plan an item (kinds: extend | new-system | ui | balance | docs | mixed; effort: low | medium | high)
     node tools/forecast.js done V "item" [ACTUAL_MIN]                      record the real time (default: minutes since the previous done or the clock start in tests/.clock.json)
     node tools/forecast.js plan V                                          calibrated forecast for the release (items without an actual) + fixed test-gate time from tests/runlog.jsonl
     node tools/forecast.js report                                          ratios (actual / forecast) per kind and per release, trend, recent-weighted
   Data lives in docs/estimates.csv, one row per item. Rows seeded from older releases are coarse (one row for a whole release, kind "mixed"). */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), CSV = path.join(ROOT, 'docs', 'estimates.csv'), LOG = path.join(ROOT, 'tests', 'runlog.jsonl'), CLOCK = path.join(ROOT, 'tests', '.clock.json');
const HEAD = 'release,item,kind,effort,forecast_min,actual_min,notes';
const split = l => { const o = []; let c = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { o.push(c); c = '' } else c += ch } o.push(c); return o };
const q = s => /[",]/.test(s) ? '"' + String(s).replace(/"/g, '""') + '"' : s;
const load = () => !fs.existsSync(CSV) ? [] : fs.readFileSync(CSV, 'utf8').trim().split('\n').slice(1).filter(Boolean).map(l => { const c = split(l); return { release: c[0], item: c[1], kind: c[2], effort: c[3], f: c[4] === '' ? null : +c[4], a: c[5] === '' ? null : +c[5], notes: c[6] || '' } });
const save = R => fs.writeFileSync(CSV, HEAD + '\n' + R.map(r => [r.release, q(r.item), r.kind, r.effort, r.f ?? '', r.a ?? '', q(r.notes || '')].join(',')).join('\n') + '\n');
const vnum = v => { const m = /v?(\d+)\.(\d+)(?:\.(\d+))?/.exec(v) || []; return (+m[1] || 0) * 1e6 + (+m[2] || 0) * 1e3 + (+m[3] || 0) };
const med = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 };
const fmt = m => m == null ? '?' : m >= 90 ? (m / 60).toFixed(1) + ' h' : Math.round(m) + ' min';
const PRIOR_N = 3;          // how many real rows a kind needs before it outweighs the overall ratio

function ratios(R) {       // rows with both numbers, newest release first; weight 0.7 per release step back
  const done = R.filter(r => r.f > 0 && r.a >= 10)   /* under 10 minutes is too small to measure against a forecast */, rel = [...new Set(done.map(r => r.release))].sort((a, b) => vnum(b) - vnum(a));
  return done.map(r => ({ ...r, ratio: Math.min(3, Math.max(0.15, r.a / r.f)), w: Math.pow(0.7, rel.indexOf(r.release)) }));   // clamped so one tiny or runaway item cannot swing the model
}
const wmean = a => { const w = a.reduce((s, x) => s + x.w, 0); return w ? a.reduce((s, x) => s + x.ratio * x.w, 0) / w : null };
function model(R) {
  const D = ratios(R), overall = wmean(D) ?? 0.6, byKind = {};
  for (const k of new Set(D.map(r => r.kind))) { const a = D.filter(r => r.kind === k), r = wmean(a); byKind[k] = { n: a.length, raw: r, use: (a.length * r + PRIOR_N * overall) / (a.length + PRIOR_N), lo: Math.min(...a.map(x => x.ratio)), hi: Math.max(...a.map(x => x.ratio)) } }
  const rels = [...new Set(D.map(r => r.release))].sort((a, b) => vnum(a) - vnum(b)), per = rels.map(v => { const a = D.filter(r => r.release === v); return { v, ratio: a.reduce((s, x) => s + x.a, 0) / a.reduce((s, x) => s + x.f, 0), n: a.length } });
  const logs = D.map(r => Math.log(r.ratio)), mu = logs.reduce((s, x) => s + x, 0) / (logs.length || 1), sd = logs.length > 2 ? Math.sqrt(logs.reduce((s, x) => s + (x - mu) ** 2, 0) / (logs.length - 1)) : 0.4;
  return { overall, byKind, per, spread: Math.min(0.7, Math.max(0.2, sd)), n: D.length };
}
function gates() {
  const runs = fs.existsSync(LOG) ? fs.readFileSync(LOG, 'utf8').trim().split('\n').map(l => { try { return JSON.parse(l) } catch (e) { return null } }).filter(Boolean) : [];
  const full = runs.filter(r => r.kind === 'node' && r.n >= 28 && !r.failed).slice(-3).map(r => r.wall / 60), pages = runs.filter(r => r.kind === 'pages' && r.n >= 5 && !r.failed).slice(-3).map(r => r.wall / 60);
  return { full: med(full) ?? 16.4, pages: med(pages) ?? 10, src: full.length ? 'runlog' : 'default' };
}
const [, , cmd, a1, a2, a3, a4, a5, a6] = process.argv;
if (cmd === 'add') { const R = load(); if (!a1 || !a2 || !a5) { console.log('usage: add V "item" KIND EFFORT FORECAST_MIN [notes]'); process.exit(1) } R.push({ release: a1, item: a2, kind: a3 || 'mixed', effort: a4 || 'medium', f: +a5, a: null, notes: a6 || '' }); save(R); console.log('added', a1, a2) }
else if (cmd === 'done') {
  const R = load(), r = R.find(x => x.release === a1 && x.item === a2); if (!r) { console.log('no such item'); process.exit(1) }
  let m = a3 != null ? +a3 : null, c = null; try { c = JSON.parse(fs.readFileSync(CLOCK, 'utf8')) } catch (e) {}
  if (m == null) { if (!c) { console.log('no clock and no minutes given'); process.exit(1) } const last = (c.marks.filter(x => x.done).slice(-1)[0] || { t: c.start }).t; m = Math.max(1, Math.round((Date.now() - new Date(last)) / 60000)) }
  r.a = m; save(R); if (c) { c.marks.push({ t: new Date().toISOString(), label: 'done: ' + a2, done: true }); fs.writeFileSync(CLOCK, JSON.stringify(c, null, 1)) } console.log(a2, 'actual', m, 'min, forecast', r.f, 'ratio', r.f ? (m / r.f).toFixed(2) : '-')
}
else if (cmd === 'plan') {
  const R = load(), M = model(R), open = R.filter(r => r.release === a1 && r.a == null && r.f > 0), done = R.filter(r => r.release === a1 && r.a > 0), g = gates();
  if (!open.length && !done.length) { console.log('nothing planned for', a1); process.exit(0) }
  let tot = 0, lo = 0, hi = 0; const rows = open.map(r => { const k = M.byKind[r.kind], u = k ? k.use : M.overall, e = r.f * u; tot += e; lo += e * Math.exp(-M.spread); hi += e * Math.exp(M.spread); return [r.item, r.kind, r.effort, fmt(r.f), u.toFixed(2), fmt(e)] });
  for (const r of rows) console.log(r.join(' | '));
  const spent = done.reduce((s, r) => s + r.a, 0), gate = g.full + g.pages, gHi = g.full * 2 + g.pages * 2;
  console.log(`\nraw forecast ${fmt(open.reduce((s, r) => s + r.f, 0))}  calibrated build ${fmt(tot)} (range ${fmt(lo)} to ${fmt(hi)}), already spent ${fmt(spent)}`);
  console.log(`fixed gates (${g.src}): full run ${g.full.toFixed(1)} min + pages ${g.pages.toFixed(1)} min = ${fmt(gate)} (a second round: ${fmt(gHi)})`);
  console.log(`release total: ${fmt(spent + tot + gate)} typical, ${fmt(spent + lo + gate)} to ${fmt(spent + hi + gHi)}`)
}
else if (cmd === 'report') {
  const R = load(), M = model(R); console.log(`rows ${R.length}, with actuals ${M.n}; overall ratio (recent-weighted) ${M.overall.toFixed(2)}; spread ${M.spread.toFixed(2)} (log)`);
  for (const k in M.byKind) { const x = M.byKind[k]; console.log(`  kind ${k}: n=${x.n} raw ${x.raw.toFixed(2)} used ${x.use.toFixed(2)} (observed ${x.lo.toFixed(2)} to ${x.hi.toFixed(2)})`) }
  for (const p of M.per) console.log(`  release ${p.v}: actual/forecast ${p.ratio.toFixed(2)} over ${p.n} row(s)`);
  if (M.per.length > 1) { const a = M.per[M.per.length - 1].ratio, b = M.per[M.per.length - 2].ratio; console.log('  trend:', a < b * 0.9 ? 'estimates are getting more cautious than reality (ratio falling)' : a > b * 1.1 ? 'builds are taking relatively longer than forecast (ratio rising)' : 'steady') }
}
else console.log('usage: node tools/forecast.js add|done|plan|report')
