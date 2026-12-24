/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   statwin.js — v0.55 (#314) the statistics window. A full-screen window opened from the History card: key numbers on top, then graphs in four sections (People, Food and money,
   Society, Knowledge), with 5 years / 20 years / All. The old Stats tab stays as it is (the full list). It reads world.stats only and draws only while it is open.
   Everything it shows is DATA: SW_KPIS (the six key numbers) and SW_SECTIONS (the sections, each a list of graphs) are the one place to change a graph, add one, or reorder them.
   Derived series (growth, per person, deaths per year) are worked out here when drawn, never stored, so saves do not change.
   The Game tab (D2: frame rate, memory, counts, copy diagnostics) is swGameTab(el, build) below; it reads only what the game already keeps (DBG, the tick timer) or the browser reports, and samples only while it is open.
   ========================================================================== */
const SW_COL = { pop: '#7fe8c4', gr: '#9fd35a', food: '#f0c060', mood: '#ffd36a', wealth: '#e8a0ff', gini: '#ff8f8f', tech: '#7fc4e8', tre: '#ffe08a', order: '#7fe8c4', prosp: '#f0c060', age: '#7aa8e8', ill: '#e8805a', oth: '#c04a6a', wood: '#c49a5a', stone: '#a8b0b8', metal: '#e8805a' };
const SW_YEAR = 32;                                           // days in a year (CFG.DPS * 4)
/* smoothing and yearly sums, over the samples the stats keep (one per 4 days, older ones thinned in pairs, so everything works from the days, not the sample count) */
const swSm = (a, k) => a.map((_, i) => { let t = 0, n = 0; for (let j = Math.max(0, i - k); j <= Math.min(a.length - 1, i + k); j++) { t += a[j]; n++ } return t / n });
function swPerYear(a, days) {                                 // a holds counts per 4 days; give the count per year, taking the last year's samples
  const o = new Array(a.length); let j0 = 0, sum = 0;
  for (let i = 0; i < a.length; i++) { sum += a[i]; while (days[j0] <= days[i] - SW_YEAR) { sum -= a[j0]; j0++ } o[i] = sum / (i - j0 + 1) * (SW_YEAR / 4) }
  return o;
}
/* the derived lines, by name; D is { n, days, s (the stored series), ... } */
const SW_DERIVED = {
  growth: D => swPerYear(D.s.births.map((b, i) => b - D.s.deaths[i]), D.days),
  foodpp: D => swSm(D.s.food.map((f, i) => f / Math.max(1, D.s.pop[i])), 3),
  trepp: D => swSm(D.s.treasury.map((t, i) => t / Math.max(1, D.s.pop[i])), 3),
  dAge: D => swPerYear(D.s.d_age, D.days),
  dIll: D => swPerYear(D.s.d_illness, D.days),
  dOth: D => swPerYear(D.s.d_other.map((x, i) => x + D.s.d_hunger[i] + D.s.d_cold[i]), D.days),
  mood: D => swSm(D.s.mood, 4), wealth: D => swSm(D.s.wealth, 4), gini: D => swSm(D.s.gini, 4), order: D => swSm(D.s.order, 4), prosp: D => swSm(D.s.prosp, 4),
  wood: D => swSm(D.s.wood, 3), stone: D => swSm(D.s.stone, 3), metal: D => swSm(D.s.metal, 3),
  pop: D => D.s.pop, techs: D => D.s.techs, treasury: D => D.s.treasury
};
/* the six key numbers: label, line, unit, number format, colour */
const SW_KPIS = [
  { t: 'People', line: 'pop', c: SW_COL.pop }, { t: 'Growth', line: 'growth', unit: '/yr', sign: 1, c: SW_COL.gr }, { t: 'Food / person', line: 'foodpp', c: SW_COL.food },
  { t: 'Mood', line: 'mood', unit: '/100', round: 1, c: SW_COL.mood }, { t: 'Treasury', line: 'treasury', unit: 'coins', c: SW_COL.tre }, { t: 'Technologies', line: 'techs', unit: 'of {n}', round: 1, c: SW_COL.tech }
];
/* the sections and graphs. span: columns taken on a wide screen (2 or 3); h: height in pixels; lines: what is drawn (line = a name in SW_DERIVED, n = its name in the hover, c = colour, fill = shaded);
   stack: lines piled up; zero: draw a zero line (the numbers go below it); min, max: fixed range; eras: 1 dotted lines at each age, 2 the age names too; multi: all from zero */
const SW_SECTIONS = [
  { t: 'People', cards: [
    { id: 'a', t: 'People', s: 'how many live in the village', span: 2, h: 150, lines: [{ line: 'pop', n: 'people', c: SW_COL.pop, fill: 1 }], eras: 1 },
    { id: 'b', t: 'Growth', s: 'births minus deaths each year', h: 150, lines: [{ line: 'growth', n: 'growth', c: SW_COL.gr, fill: 1 }], zero: 1 },
    { id: 'd', t: 'How people die', s: '<b style="color:#7aa8e8">old age</b> · <b style="color:#e8805a">illness</b> · <b style="color:#c04a6a">hunger, cold, other</b> (per year)', span: 2, h: 150, stack: [{ line: 'dAge', n: 'old age', c: SW_COL.age }, { line: 'dIll', n: 'illness', c: SW_COL.ill }, { line: 'dOth', n: 'hunger, cold, other', c: SW_COL.oth }] },
    { id: 'e', t: 'Mood', s: 'how content people are (0 to 100)', h: 150, lines: [{ line: 'mood', n: 'mood', c: SW_COL.mood }], min: 40, max: 100 }] },
  { t: 'Food and money', cards: [
    { id: 'c', t: 'Food in store per person', s: 'how many people\'s share is in the stores', h: 130, lines: [{ line: 'foodpp', n: 'food per person', c: SW_COL.food, fill: 1 }] },
    { id: 'j', t: 'Treasury per person', s: 'coins the town holds, per head', h: 130, lines: [{ line: 'trepp', n: 'coins per person', c: SW_COL.tre, fill: 1 }] },
    { id: 'o', t: 'What the stores hold', s: '<b style="color:#c49a5a">wood</b> · <b style="color:#a8b0b8">stone</b> · <b style="color:#e8805a">metal</b>', h: 130, lines: [{ line: 'wood', n: 'wood', c: SW_COL.wood }, { line: 'stone', n: 'stone', c: SW_COL.stone }, { line: 'metal', n: 'metal', c: SW_COL.metal }] }] },
  { t: 'Society', cards: [
    { id: 'f', t: 'Wealth', s: 'average per adult', h: 130, lines: [{ line: 'wealth', n: 'wealth', c: SW_COL.wealth, fill: 1 }] },
    { id: 'g', t: 'Inequality', s: 'gap between rich and poor (0 to 1)', h: 130, lines: [{ line: 'gini', n: 'inequality', c: SW_COL.gini }] },
    { id: 'p', t: 'Peace and prosperity', s: '<b style="color:#7fe8c4">order</b> · <b style="color:#f0c060">prosperity</b> (what speeds or slows growth)', h: 130, lines: [{ line: 'order', n: 'order', c: SW_COL.order }, { line: 'prosp', n: 'prosperity', c: SW_COL.prosp }], multi: 1 }] },
  { t: 'Knowledge', cards: [
    { id: 'h', t: 'Technologies known', s: 'the ages are marked along the bottom', span: 3, h: 150, lines: [{ line: 'techs', n: 'technologies', c: SW_COL.tech, fill: 1 }], eras: 2 }] }
];
const SW_NEEDS = ['pop', 'food', 'wood', 'stone', 'metal', 'treasury', 'mood', 'wealth', 'gini', 'order', 'prosp', 'techs', 'births', 'deaths', 'd_age', 'd_illness', 'd_other', 'd_hunger', 'd_cold'];
const SW = { open: false, range: 'all', tab: 'village', day: -1, n: -1, hover: null, win: null, draws: [], ro: null };
try { const s = JSON.parse(localStorage.getItem('villagesim.statwin') || 'null'); if (s && ['5', '20', 'all'].includes(s.range)) SW.range = s.range } catch (e) { }
const swSave = () => { try { localStorage.setItem('villagesim.statwin', JSON.stringify({ range: SW.range })) } catch (e) { } };
const swF = v => { const a = Math.abs(v); if (!Number.isFinite(v)) return '–'; if (a < 1e-9) return '0'; return a >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : a >= 1e4 ? Math.round(v / 1e3) + 'k' : a >= 1e3 ? (v / 1e3).toFixed(1) + 'k' : a >= 100 ? Math.round(v) + '' : a >= 10 ? v.toFixed(0) : v.toFixed(a < 1 ? 2 : 1) };
const swFx = v => { const a = Math.abs(v); return a >= 1e4 ? swF(v) : a >= 100 ? Math.round(v).toLocaleString('en') : swF(v) };         // the exact-ish number in the hover
const swYear = d => (d - 1) / SW_YEAR + 1;
/* all the lines for the world, whole history; then the range cuts the front off when drawing */
function swData(w) {
  const S = w.stats; if (!S || S.days.length < 2) return null;
  const D = { n: S.days.length, days: S.days, s: {}, lines: {}, eras: (S.eras || []).map(e => ({ day: e.day, name: swEra(e.text) })) };
  for (const k of SW_NEEDS) D.s[k] = S.s[k] || new Array(D.n).fill(0);
  for (const k in SW_DERIVED) D.lines[k] = SW_DERIVED[k](D);
  return D;
}
const swSub = html => html.replace(/(^|>)([^<]+)/g, (m, a, t) => { const k = /^(\s*)(.*?)(\s*)$/.exec(t); return a + k[1] + (k[2] && /[A-Za-z]{3}/.test(k[2]) ? i18n(k[2]) : k[2]) + k[3] });          // translate the words of a subtitle, keep its spaces and dots
const swEra = t => { const m = /the (.*?)\.?$/.exec(t || ''); return (m ? m[1] : t || '').replace(/ Age$/, '') };
function swStart(D) { if (SW.range === 'all') return 0; const from = D.days[D.n - 1] - (SW.range === '5' ? 5 : 20) * SW_YEAR; let i = 0; while (i < D.n - 2 && D.days[i] < from) i++; return i }
/* nice ticks for the years along the bottom */
function swTicks(y0, y1, room) {
  const want = Math.max(2, Math.floor(room / 70)), span = Math.max(1, y1 - y0); let step = 1;
  for (const s of [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000]) { step = s; if (span / s <= want) break }
  const out = []; for (let y = Math.ceil((y0 - 1) / step) * step; y <= y1 + 1e-9; y += step) if (y >= y0 - 1e-9) out.push(y); return out;
}
/* v0.57 (#398): lows and highs, shown only in the readout under a finger or the mouse. Session is since this village was loaded here; all time is its whole record. */
function swExtent(a, from, to) { let lo = Infinity, hi = -Infinity; for (let j = Math.max(0, from); j < to; j++) if (Number.isFinite(a[j])) { lo = Math.min(lo, a[j]); hi = Math.max(hi, a[j]) } return lo <= hi ? [lo, hi] : null }
const swSpan = x => x ? swFx(x[0]) + ' – ' + swFx(x[1]) : '–';
function swRecords(c, D) {                                    // the rows: a header, then one low to high line for each line of the graph (the total of a pile)
  const per = { growth: 1, dAge: 1, dIll: 1, dOth: 1 }, ser = c.stack ? [{ n: 'total', v: D.lines[c.stack[0].line].map((_, j) => c.stack.reduce((t, s) => t + D.lines[s.line][j], 0)) }] : c.lines.map(s => ({ n: s.n, c: s.c, v: D.lines[s.line] }));
  let first = 0; if (per[(c.stack || c.lines)[0].line]) while (first < D.n - 1 && D.days[first] < D.days[0] + SW_YEAR) first++;       // a yearly rate means nothing before its first year
  let now = 0; const since = (world && world.seenFrom) || 0; while (now < D.n && D.days[now] < since) now++;
  const ses = now < D.n, rows = [[null, ['', ...(ses ? [i18n('this session')] : []), i18n('all time')], '#7d97ab']];
  for (const s of ser) rows.push([s.c, [ser.length > 1 ? i18n(s.n) : i18n('low – high'), ...(ses ? [swSpan(swExtent(s.v, Math.max(now, first), D.n))] : []), swSpan(swExtent(s.v, first, D.n))]]);
  return rows;
}
/* the readout box: rows of [colour, cells, colour of the other cells]; the first cell sits left, the rest line up on the right. A row with fewer cells puts its last one at the far right. */
function swBox(g, rows, hx, cw, by) {
  g.font = '11px ui-monospace,Menlo,Consolas,monospace';
  const n = Math.max(...rows.map(r => r[1].length)), W = Array.from({ length: n }, (_, k) => Math.max(0, ...rows.map(r => { const at = k && r[1].length < n ? (k === n - 1 ? r[1].length - 1 : -1) : k; return at < 0 || r[1][at] === undefined ? 0 : g.measureText(r[1][at]).width })));
  const bw = W.reduce((s, x) => s + x, 0) + (n - 1) * 14 + 16, bh = rows.length * 14 + 8;
  let bx = hx + 10; if (bx + bw > cw - 2) bx = hx - 10 - bw; bx = Math.max(2, bx);
  g.fillStyle = 'rgba(6,12,20,.94)'; g.fillRect(bx, by, bw, bh); g.strokeStyle = '#2b5a6a'; g.strokeRect(bx + .5, by + .5, bw, bh);
  rows.forEach((r, i) => { const ty = by + 15 + i * 14, cells = r[1]; g.fillStyle = r[0] || '#e8f4ff'; g.fillText(cells[0], bx + 8, ty); g.fillStyle = r[2] || '#e8f4ff';
    let x = bx + bw - 8; for (let k = cells.length - 1; k > 0; k--) { g.fillText(cells[k], x - g.measureText(cells[k]).width, ty); x -= W[n - cells.length + k] + 14 } });
}
function swDrawCard(cv, c, D, i0, hov) {
  const dpr = window.devicePixelRatio || 1, cw = cv.parentElement.clientWidth - 24, h = c.h; if (cw < 40) return;
  if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(cw * dpr); cv.height = Math.round(h * dpr); cv.style.height = h + 'px' }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, cw, h);
  const padL = 36, padR = 8, padT = 6, padB = c.eras === 2 ? 44 : 20, pw = cw - padL - padR, ph = h - padT - padB, N = D.n, day0 = D.days[i0], day1 = D.days[N - 1], span = Math.max(1, day1 - day0);
  const ser = c.stack || c.lines, A = ser.map(s => D.lines[s.line]);
  let ymax = 0, ymin = 0;
  if (c.stack) { for (let j = i0; j < N; j++) { let t = 0; A.forEach(a => t += a[j]); ymax = Math.max(ymax, t) } } else A.forEach(a => { for (let j = i0; j < N; j++) { ymax = Math.max(ymax, a[j]); ymin = Math.min(ymin, a[j]) } });
  if (!c.zero && ymin >= 0) ymin = 0; if (c.multi) ymin = 0; if (c.min !== undefined) ymin = c.min; ymax = c.max !== undefined ? c.max : (ymax * 1.08 || 1); if (ymax - ymin < 1e-9) ymax = ymin + 1;
  const X = j => padL + (D.days[j] - day0) / span * pw, V = v => padT + ph - (v - ymin) / (ymax - ymin) * ph;
  g.font = '10px ui-monospace,Menlo,Consolas,monospace'; g.lineJoin = 'round';
  g.strokeStyle = '#15283a'; g.lineWidth = 1; g.fillStyle = '#5d7a90';
  (ymin < 0 ? [0, (0 - ymin) / (ymax - ymin), 1] : [0, .5, 1]).forEach((f, ix) => { const yy = Math.round(padT + ph * (1 - f)) + .5; g.beginPath(); g.moveTo(padL, yy); g.lineTo(padL + pw, yy); g.stroke(); const v = ymin < 0 && ix === 1 ? 0 : ymin + (ymax - ymin) * f, t = swF(v); g.fillText(t, padL - 6 - g.measureText(t).width, yy + 3) });
  swTicks(swYear(day0), swYear(day1), pw).forEach(y => { const xx = padL + ((y - 1) * SW_YEAR + 1 - day0) / span * pw; if (xx < padL - 1 || xx > padL + pw + 1) return; g.fillStyle = '#5d7a90'; g.fillText('Y' + Math.round(y), Math.min(xx, padL + pw - 22), padT + ph + 12) });
  if (c.eras) { g.setLineDash([2, 4]); D.eras.forEach((e, i) => { if (e.day < day0) return; const ex = padL + (e.day - day0) / span * pw; g.strokeStyle = 'rgba(127,232,196,.25)'; g.beginPath(); g.moveTo(ex, padT); g.lineTo(ex, padT + ph); g.stroke(); if (c.eras === 2 && ex < padL + pw - 20) { g.fillStyle = '#7d97ab'; g.fillText(i18n(e.name), ex + 3, padT + ph + 22 + (i % 2) * 11) } }); g.setLineDash([]) }
  if (ymin < 0) { g.strokeStyle = '#3a5a70'; g.beginPath(); g.moveTo(padL, V(0)); g.lineTo(padL + pw, V(0)); g.stroke() }
  if (c.stack) { const base = new Array(N).fill(0); ser.forEach((s, k) => { const a = A[k]; g.beginPath(); for (let j = i0; j < N; j++) { const t = base[j] + a[j]; j > i0 ? g.lineTo(X(j), V(t)) : g.moveTo(X(j), V(t)) } for (let j = N - 1; j >= i0; j--) g.lineTo(X(j), V(base[j])); g.closePath(); g.fillStyle = s.c + 'bb'; g.fill(); for (let j = i0; j < N; j++) base[j] += a[j] }) }
  else ser.forEach((s, k) => {
    const a = A[k], path = () => { g.beginPath(); for (let j = i0; j < N; j++) j > i0 ? g.lineTo(X(j), V(a[j])) : g.moveTo(X(j), V(a[j])) };
    if (s.fill) { path(); const b = V(Math.max(0, ymin)); g.lineTo(X(N - 1), b); g.lineTo(X(i0), b); g.closePath(); const gr = g.createLinearGradient(0, padT, 0, padT + ph); gr.addColorStop(0, s.c + '55'); gr.addColorStop(1, s.c + '05'); g.fillStyle = gr; g.fill() }
    path(); g.strokeStyle = s.c; g.lineWidth = 1.8; g.shadowColor = s.c; g.shadowBlur = 5; g.stroke(); g.shadowBlur = 0;
    g.fillStyle = s.c; g.beginPath(); g.arc(X(N - 1), V(a[N - 1]), 2.6, 0, 6.3); g.fill();
  });
  if (hov != null && hov >= i0 && hov < N) {                  // the hover: a vertical line, a dot on each line and a small box with the year and the values
    const hx = X(hov); g.strokeStyle = 'rgba(200,230,245,.5)'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(hx, padT); g.lineTo(hx, padT + ph); g.stroke(); g.setLineDash([]);
    const rows = []; let tot = 0; ser.forEach((s, k) => { const v = A[k][hov]; tot += v; rows.push([s.c, i18n(s.n), v]) });
    if (c.stack) { let base = 0; ser.forEach((s, k) => { base += A[k][hov]; g.fillStyle = s.c; g.beginPath(); g.arc(hx, V(base), 3, 0, 6.3); g.fill() }) } else ser.forEach((s, k) => { g.fillStyle = s.c; g.beginPath(); g.arc(hx, V(A[k][hov]), 3.2, 0, 6.3); g.fill() });
    const out = [[null, [i18n('Year') + ' ' + Math.floor(swYear(D.days[hov]))]]].concat(rows.map(r => [r[0], [r[1], swFx(r[2])]])); if (c.stack) out.push([null, [i18n('total'), swFx(tot)]]);
    swBox(g, out.concat(swRecords(c, D)), hx, cw, padT + 2);
  }
}
function swSpark(cv, arr, col) {
  const w = 70, h = 28, dpr = window.devicePixelRatio || 1; cv.width = w * dpr; cv.height = h * dpr; cv.style.width = w + 'px'; cv.style.height = h + 'px'; const g = cv.getContext('2d'); g.scale(dpr, dpr);
  const step = Math.max(1, Math.floor(arr.length / 60)), a = arr.filter((_, i) => i % step === 0 || i === arr.length - 1); if (a.length < 2) return;
  const mx = Math.max(...a), mn = Math.min(...a); g.strokeStyle = col; g.lineWidth = 1.5; g.lineJoin = 'round'; g.beginPath(); a.forEach((v, i) => { const x = i / (a.length - 1) * (w - 2) + 1, y = h - 3 - (v - mn) / (mx - mn || 1) * (h - 6); i ? g.lineTo(x, y) : g.moveTo(x, y) }); g.stroke();
}
const swCss = `
#swOv{position:fixed;inset:0;z-index:8000;display:none;background:rgba(3,6,10,.78);align-items:flex-start;justify-content:center}
#swOv.on{display:flex}
.swWin{position:relative;width:min(1280px,100vw);max-height:100vh;height:100%;display:flex;flex-direction:column;background:#0a1019;background-image:linear-gradient(rgba(127,232,196,.035) 1px,transparent 1px),linear-gradient(90deg,rgba(127,232,196,.035) 1px,transparent 1px);background-size:24px 24px;border:1px solid #1f3a4d;box-shadow:0 0 0 1px #05080d,0 0 40px rgba(127,232,196,.08);color:#cfe3f2;font:13px/1.3 system-ui,sans-serif}
.swWin *{box-sizing:border-box}
.swMono{font-family:ui-monospace,Menlo,Consolas,monospace;font-variant-numeric:tabular-nums}
.swTop{display:flex;align-items:center;gap:14px;padding:12px 20px;border-bottom:1px solid #1f3a4d;background:rgba(8,16,26,.95);flex-wrap:wrap}
.swTitle{font-weight:700;letter-spacing:.18em;font-size:14px;color:#7fe8c4}.swTitle small{color:#5d7a90;font-weight:400;letter-spacing:.12em;margin-left:10px}
.swTabs{display:flex;gap:4px;margin-left:16px}
.swTab,.swPill,.swX{font:inherit;cursor:pointer;background:#0c1520;border:1px solid #1f3a4d;color:#7d97ab;text-transform:uppercase}
.swTab{padding:8px 18px;letter-spacing:.12em;font-size:11px;min-height:36px}.swTab.on{color:#06231b;background:#7fe8c4;border-color:#7fe8c4;font-weight:700}
.swPills{margin-left:auto;display:flex;gap:4px}.swPill{padding:6px 12px;font-size:11px;letter-spacing:.08em;min-height:36px}.swPill.on{color:#7fe8c4;border-color:#7fe8c4;background:rgba(127,232,196,.08)}
.swX{margin-left:6px;width:40px;height:36px;font-size:18px;text-transform:none}
.swTab:hover,.swPill:hover,.swX:hover{border-color:#7fe8c4;color:#cfeee4}.swTab.on:hover{color:#06231b}
.swTab:focus-visible,.swPill:focus-visible,.swX:focus-visible{outline:2px solid #7fe8c4;outline-offset:1px}
.swBody{padding:16px 20px 22px;overflow-y:auto;flex:1;min-height:0}
.swKpis{display:grid;grid-template-columns:repeat(6,1fr);gap:12px;margin-bottom:8px}
.swKpi{position:relative;padding:10px 12px 8px;border:1px solid #1f3a4d;background:rgba(10,20,32,.85);min-width:0}
.swLab{font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:#6d8aa0}
.swBig{font-size:26px;font-weight:600;color:#e8f4ff;margin:2px 0 0}.swBig small{font-size:12px;color:#7d97ab;margin-left:4px;font-weight:400}
.swDl{font-size:11px}.swUp{color:#7fe8c4}.swDn{color:#ff8f8f}.swFl{color:#9fb0c0}.swDl span{color:#5d7a90}
.swKpi canvas{position:absolute;right:8px;top:12px;opacity:.95}
.swSec{display:flex;align-items:center;gap:10px;margin:22px 0 10px;font-size:11px;letter-spacing:.22em;text-transform:uppercase;color:#5d7a90}.swSec:after{content:"";flex:1;height:1px;background:linear-gradient(90deg,#1f3a4d,transparent)}
.swGrid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
.swCard{position:relative;border:1px solid #1f3a4d;background:rgba(10,20,32,.88);padding:10px 12px 8px;min-width:0}
.swCard:before,.swCard:after{content:"";position:absolute;width:8px;height:8px;border:1px solid #7fe8c4;opacity:.7}
.swCard:before{left:-1px;top:-1px;border-right:0;border-bottom:0}.swCard:after{right:-1px;bottom:-1px;border-left:0;border-top:0}
.swSpan2{grid-column:span 2}.swSpan3{grid-column:span 3}
.swCh{display:flex;justify-content:space-between;align-items:baseline;gap:8px}.swCt{font-weight:600;font-size:13px;color:#e8f4ff}.swCv{font-size:13px;font-weight:600}
.swCs{font-size:11px;color:#6d8aa0;margin:1px 0 4px;min-height:15px}.swCs b{font-weight:600}
.swCard canvas.swG{display:block;width:100%;touch-action:pan-y;cursor:crosshair}
.swBtn{font:inherit;cursor:pointer;background:#0c1520;border:1px solid #2f4a5a;color:#9fc4d8;padding:8px 16px;min-height:38px;letter-spacing:.06em}.swBtn:hover{border-color:#7fe8c4;color:#cfeee4}.swBtn:focus-visible{outline:2px solid #7fe8c4;outline-offset:1px}
.gmVerdict{font-size:12px;color:#8fb0c6;margin:2px 0 4px;min-height:16px}.gmNote{margin-left:12px;font-size:11px;color:#5d7a90}
.gmBox{margin-top:6px}.gmRow{display:flex;justify-content:space-between;gap:10px;padding:5px 0;border-bottom:1px solid #12222f;font-size:12px}.gmRow:last-child{border:0}.gmRow span{color:#7d97ab}.gmRow b{color:#e8f4ff;font-weight:600;text-align:right;overflow-wrap:anywhere}
.swNote{margin-top:14px;font-size:11px;color:#5d7a90;letter-spacing:.06em}
.swEmpty{padding:40px 10px;text-align:center;color:#6d8aa0}
.swLink{font:inherit;font-size:11px;float:right;background:none;border:1px solid #2f4a5a;color:#9fc4d8;border-radius:4px;padding:1px 8px;cursor:pointer}.swLink:hover{border-color:#7fe8c4;color:#cfeee4}
#chart.swOpener{cursor:pointer}
@media (max-width:980px){.swGrid{grid-template-columns:repeat(2,1fr);grid-auto-flow:dense}.swSpan3{grid-column:span 2}.swKpis{grid-template-columns:repeat(3,1fr)}}
@media (min-width:621px) and (max-width:980px){.swGrid>.swCard:last-child:nth-child(odd):not(.swSpan2):not(.swSpan3){grid-column:span 2}}
@media (max-width:620px){.swTitle small{display:block;margin:2px 0 0}.swTitle{min-width:0}.swTabs{margin-left:auto}.swTab{padding-left:10px;padding-right:10px}.swX{margin-left:0;flex:none}.swGrid{grid-template-columns:1fr}.swSpan2,.swSpan3{grid-column:span 1}.swKpis{grid-template-columns:repeat(2,1fr)}.swTop{padding:10px 12px;gap:8px}.swPills{margin-left:0;order:5;width:100%}.swPill{flex:1}.swBody{padding:12px 12px 20px}.swWin{border:0}.swBig{font-size:22px}}@media (max-width:400px){.swTitle{font-size:12px;letter-spacing:.08em}.swTitle small{margin-left:0}.swTab{padding-left:7px;padding-right:7px;letter-spacing:.02em}}
`;
function swBuild() {
  if (SW.win) return;
  const st = document.createElement('style'); st.textContent = swCss; document.head.appendChild(st);
  const ov = document.createElement('div'); ov.id = 'swOv'; ov.innerHTML = '<div class="swWin" role="dialog" aria-modal="true" aria-label="Statistics"><div class="swTop"></div><div class="swBody"></div></div>'; document.body.appendChild(ov);
  SW.win = ov; ov.addEventListener('pointerdown', e => { if (e.target === ov) swClose() });
  ov.addEventListener('click', e => {
    const b = e.target.closest('[data-sw]'); if (!b) return; const k = b.dataset.sw;
    if (k === 'close') swClose(); else if (k === 'village' || k === 'game') { SW.tab = k; SW.day = -1; swRender(true) } else { SW.range = k; swSave(); SW.day = -1; swRender(true) }
  });
  ov.addEventListener('pointermove', swPointer); ov.addEventListener('pointerdown', swPointer); ov.addEventListener('pointerleave', e => { if (e.pointerType === 'touch') return; if (SW.hover) { SW.hover = null; swDrawAll() } if (GM.hover) { GM.hover = null; swGameDraw() } });       // a tapped readout stays until the next tap
  document.addEventListener('keydown', e => { if (SW.open && e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); swClose() } }, true);
  if (typeof ResizeObserver === 'function') { SW.ro = new ResizeObserver(() => { if (SW.open) { swDrawAll(); if (SW.tab === 'game') swGameDraw() } }); SW.ro.observe(ov.firstChild) }
}
function swPointer(e) {
  if (SW.tab === 'game') { gmPointer(e); return }
  const cv = e.target.closest && e.target.closest('canvas.swG'); if (!cv || !SW.data) { if (SW.hover) { SW.hover = null; swDrawAll() } return }
  const D = SW.data, i0 = SW.i0, r = cv.getBoundingClientRect(), padL = 36, padR = 8, x = e.clientX - r.left, f = (x - padL) / (r.width - padL - padR);
  if (f < -0.02 || f > 1.02) { if (SW.hover) { SW.hover = null; swDrawAll() } return }
  const day = D.days[i0] + Math.min(1, Math.max(0, f)) * (D.days[D.n - 1] - D.days[i0]); let lo = i0, hi = D.n - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (D.days[m] < day) lo = m + 1; else hi = m } if (lo > i0 && day - D.days[lo - 1] < D.days[lo] - day) lo--;
  if (!SW.hover || SW.hover.id !== cv.dataset.id || SW.hover.i !== lo) { SW.hover = { id: cv.dataset.id, i: lo }; swDrawAll() }
}
function gmPointer(e) {
  const cv = e.target.closest && e.target.closest('canvas.gmG'), c = cv && GM.charts.find(x => x[0] === cv);
  if (!c || !c[1].length) { if (GM.hover) { GM.hover = null; swGameDraw() } return }
  const r = cv.getBoundingClientRect(), pw = r.width - 44, at = Math.round((e.clientX - r.left - 36) / pw * 59), ago = Math.min(c[1].length - 1, Math.max(0, 59 - at));
  GM.hover = { id: cv.dataset.gid, ago }; swGameDraw();
}
function swDrawAll() {
  const D = SW.data; if (!D || SW.tab !== 'village' || !SW.win) return; SW.i0 = swStart(D);
  for (const [cv, c] of SW.draws) swDrawCard(cv, c, D, SW.i0, SW.hover && SW.hover.id === c.id ? SW.hover.i : null);
}
function swTop(w) {
  const yr = Math.floor(swYear(w.day)), tabs = typeof swGameTab === 'function' ? `<button class="swTab${SW.tab === 'village' ? ' on' : ''}" data-sw="village">${i18n('Village')}</button><button class="swTab${SW.tab === 'game' ? ' on' : ''}" data-sw="game">${i18n('Game')}</button>` : `<button class="swTab on" data-sw="village">${i18n('Village')}</button>`;
  const pills = SW.tab === 'village' ? [['5', '5 years'], ['20', '20 years'], ['all', 'All']].map(([k, t]) => `<button class="swPill${SW.range === k ? ' on' : ''}" data-sw="${k}">${i18n(t)}</button>`).join('') : '';
  SW.win.querySelector('.swTop').innerHTML = `<div class="swTitle swMono">${i18n('STATISTICS')}<small>${i18n('YEAR')} ${yr}</small></div><div class="swTabs">${tabs}</div><div class="swPills">${pills}</div><button class="swX" data-sw="close" title="${i18n('Close')}" aria-label="${i18n('Close')}">✕</button>`;
}
function swRender(force) {
  const w = world; if (!w || !SW.win) return;
  if (SW.tab === 'game' && typeof swGameTab === 'function') { if (force) { swTop(w); SW.data = null; SW.draws = []; SW.day = -1; GM.built = false } swGameTab(SW.win.querySelector('.swBody'), !!force); return }
  const S = w.stats, n = S ? S.days.length : 0, day = S ? S.days[n - 1] : 0;
  if (!force && SW.day === day && SW.n === n) return; SW.day = day; SW.n = n; swTop(w);
  const body = SW.win.querySelector('.swBody'); SW.draws = [];
  const D = swData(w); SW.data = D;
  if (!D) { body.innerHTML = `<div class="swEmpty">${i18n('The village is too young for graphs. Come back in a few years.')}</div>`; return }
  const i0 = swStart(D), N = D.n, last = N - 1, tenAgo = D.days[last] - 10 * SW_YEAR, nT = typeof TECHS === 'object' ? Object.keys(TECHS).length : 0;
  let h = '<div class="swKpis">';
  SW_KPIS.forEach((k, ix) => {
    const a = D.lines[k.line], v = a[last], past = D.days[0] <= tenAgo ? (() => { let j = last; while (j > 0 && D.days[j] > tenAgo) j--; return a[j] })() : null, d = past == null ? null : v - past;
    const cls = d == null || Math.abs(d) < 1e-9 ? 'swFl' : d > 0 ? 'swUp' : 'swDn', val = k.round ? Math.round(v) : swF(v), unit = k.unit ? i18n(k.unit, { n: nT }) : '';
    h += `<div class="swKpi"><div class="swLab">${i18n(k.t)}</div><div class="swBig swMono">${k.sign && v > 0 ? '+' : ''}${val}<small>${unit}</small></div><div class="swDl swMono ${cls}">${d == null ? `<span>${i18n('not yet ten years')}</span>` : `${d > 1e-9 ? '▲' : d < -1e-9 ? '▼' : '■'} ${swF(Math.abs(d))} <span>${i18n('in 10 years')}</span>`}</div><canvas data-sp="${ix}"></canvas></div>`;
  });
  h += '</div>';
  for (const sec of SW_SECTIONS) {
    h += `<div class="swSec">${i18n(sec.t)}</div><div class="swGrid">`;
    for (const c of sec.cards) { const ln = c.stack || c.lines, val = c.stack ? c.stack.reduce((s, x) => s + D.lines[x.line][last], 0) : D.lines[c.lines[0].line][last]; h += `<div class="swCard${c.span === 2 ? ' swSpan2' : c.span === 3 ? ' swSpan3' : ''}"><div class="swCh"><div class="swCt">${i18n(c.t)}</div><div class="swCv swMono" style="color:${ln[0].c}">${swF(val)}</div></div><div class="swCs">${swSub(c.s)}</div><canvas class="swG" data-id="${c.id}"></canvas></div>` }
    h += '</div>';
  }
  h += `<div class="swNote">${i18n('Tap or hover a graph for the exact value and the year. Scroll for more.')}</div>`;
  const keep = body.scrollTop; body.innerHTML = h; body.scrollTop = keep;
  body.querySelectorAll('canvas[data-sp]').forEach(cv => { const k = SW_KPIS[+cv.dataset.sp]; swSpark(cv, D.lines[k.line].slice(i0), k.c) });
  const byId = {}; SW_SECTIONS.forEach(s => s.cards.forEach(c => byId[c.id] = c)); body.querySelectorAll('canvas.swG').forEach(cv => SW.draws.push([cv, byId[cv.dataset.id]]));
  swDrawAll();
}
function swOpen() { if (!world || !world.stats) return; swBuild(); SW.open = true; SW.tab = 'village'; SW.hover = null; SW.win.classList.add('on'); swRender(true); const x = SW.win.querySelector('.swX'); if (x) x.focus({ preventScroll: true }); SW.poll = setInterval(() => { if (SW.open) swRender(false) }, 1000) }
function swClose() { if (!SW.open) return; SW.open = false; SW.win.classList.remove('on'); clearInterval(SW.poll); SW.hover = null; SW.data = null; SW.draws = []; gmReset(); const c = document.getElementById('chart'); if (c && c.focus) try { c.blur() } catch (e) { } }
/* the doors into the window: a small link in the History card, and a click or tap on its chart */
function swHook() {
  const chart = document.getElementById('chart'); if (!chart || chart.dataset.sw) return; chart.dataset.sw = 1; chart.classList.add('swOpener'); chart.title = i18n('Open the statistics window');
  chart.addEventListener('click', swOpen); const h3 = chart.parentElement && chart.parentElement.querySelector('h3');
  if (h3) { const b = document.createElement('button'); b.className = 'swLink'; b.type = 'button'; b.textContent = i18n('Statistics') + ' ▸'; b.onclick = swOpen; h3.appendChild(b); if (!document.getElementById('swCssEarly')) { const st = document.createElement('style'); st.id = 'swCssEarly'; st.textContent = '.swLink{font:inherit;font-size:11px;float:right;background:none;border:1px solid #2f4a5a;color:#9fc4d8;border-radius:4px;padding:1px 8px;cursor:pointer}.swLink:hover{border-color:#7fe8c4;color:#cfeee4}#chart.swOpener{cursor:pointer}'; document.head.appendChild(st) } }
}
/* ---- The Game tab (D2): real readings of how the page is running. Only numbers the game already keeps (DBG, the world's tick timer) or the browser reports; memory only where the browser says. Built once when the tab opens, then updated in place every second; nothing is sampled while the window is closed or on the other tab. ---- */
const GM = { mem: [], saveKB: null, built: false, win: null, charts: [], hover: null };
/* v0.57 (#398): each reading's low and high, this session and ever in this browser. Fed once a second by ui.js while the game runs on screen. */
const GMR = { session: {}, all: {}, w: null, n: 0, saved: 0, dirty: false, key: 'villagesim.perfrec' };
try { GMR.all = JSON.parse(localStorage.getItem(GMR.key) || '{}') || {} } catch (e) { }
function gmRecord(h) {
  if (!h || !(h.speed > 0) || document.visibilityState !== 'visible') return;
  if (GMR.w !== world) { GMR.w = world; GMR.n = 0 }
  if (++GMR.n < 4) return;                                   // the first seconds after a load are not typical
  let fresh = false;
  for (const c of GM_CARDS) {
    const v = c.own === 'mem' ? gmMemNow() : c.get(h); if (v == null || !Number.isFinite(v) || v < 0) continue;
    for (const R of [GMR.session, GMR.all]) { const x = R[c.id]; if (!x) { R[c.id] = [v, v]; fresh = true } else if (v < x[0] || v > x[1]) { x[0] = Math.min(x[0], v); x[1] = Math.max(x[1], v); fresh = true } }
  }
  if (fresh) GMR.dirty = true;
  if (GMR.dirty && performance.now() - GMR.saved > 10000) { GMR.dirty = false; GMR.saved = performance.now(); try { localStorage.setItem(GMR.key, JSON.stringify(GMR.all)) } catch (e) { } }
}
const GM_CARDS = [                       // one list: id, title, unit, colour, where the 60 second series comes from, and how to say the number
  { id: 'fps', t: 'Frame rate', u: 'fps', c: '#7fe8c4', get: h => h.drawn, f: v => v.toFixed(0), min: 0 },
  { id: 'draw', t: 'Drawing time', u: 'ms', c: '#ffb86b', get: h => h.renderMs, f: v => v.toFixed(1), min: 0 },
  { id: 'step', t: 'Simulation time per frame', u: 'ms', c: '#6bb8ff', get: h => h.stepMs, f: v => v.toFixed(1), min: 0 },
  { id: 'tps', t: 'Ticks per second', u: '', c: '#c49bff', get: h => h.tps > 1e5 ? NaN : h.tps, f: v => v.toFixed(0), min: 0 },
  { id: 'busy', t: 'Busy', u: '%', c: '#ff8f8f', get: h => Math.min(100, (h.renderMs + h.stepMs) * h.calls / 10), f: v => v.toFixed(0), min: 0, max: 100 },
  { id: 'mem', t: 'Memory', u: 'MB', c: '#e8d96b', own: 'mem', f: v => v.toFixed(0) },
];
const gmMemNow = () => (typeof performance !== 'undefined' && performance.memory) ? performance.memory.usedJSHeapSize / 1048576 : null;
const gmClock = s => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0') };
function gmChart(cv, a, c) {
  const dpr = window.devicePixelRatio || 1, cw = cv.parentElement.clientWidth - 24, h = 90; if (cw < 40) return;
  if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(cw * dpr); cv.height = Math.round(h * dpr); cv.style.height = h + 'px' }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, cw, h);
  const padL = 36, padR = 8, padT = 6, padB = 16, pw = cw - padL - padR, ph = h - padT - padB; let mx = c.max !== undefined ? c.max : Math.max(1e-9, ...a) * 1.15, mn = c.min !== undefined ? c.min : Math.min(...a, 0);
  if (c.id === 'mem') { const lo = Math.min(...a), hi = Math.max(...a), pad = Math.max(2, (hi - lo) * 0.3); mn = Math.max(0, lo - pad); mx = hi + pad }
  if (mx - mn < 1e-9) mx = mn + 1; g.font = '10px ui-monospace,Menlo,Consolas,monospace'; g.fillStyle = '#5d7a90'; g.strokeStyle = '#15283a'; g.lineWidth = 1;
  [0, .5, 1].forEach(f => { const yy = Math.round(padT + ph * (1 - f)) + .5; g.beginPath(); g.moveTo(padL, yy); g.lineTo(padL + pw, yy); g.stroke(); const t = swF(mn + (mx - mn) * f); g.fillText(t, padL - 6 - g.measureText(t).width, yy + 3) });
  g.fillText(i18n('60 s ago'), padL, h - 3); const tn = i18n('now'); g.fillText(tn, padL + pw - g.measureText(tn).width, h - 3);
  if (a.length < 2) return; const x0 = padL + (60 - a.length) / 59 * pw, Xi = i => x0 + i / (a.length - 1) * (padL + pw - x0), Y = v => padT + ph - (v - mn) / (mx - mn) * ph;
  g.beginPath(); a.forEach((v, i) => i ? g.lineTo(Xi(i), Y(v)) : g.moveTo(Xi(i), Y(v))); g.lineTo(Xi(a.length - 1), padT + ph); g.lineTo(Xi(0), padT + ph); g.closePath(); const gr = g.createLinearGradient(0, padT, 0, padT + ph); gr.addColorStop(0, c.c + '55'); gr.addColorStop(1, c.c + '05'); g.fillStyle = gr; g.fill();
  g.beginPath(); a.forEach((v, i) => i ? g.lineTo(Xi(i), Y(v)) : g.moveTo(Xi(i), Y(v))); g.strokeStyle = c.c; g.lineWidth = 1.6; g.lineJoin = 'round'; g.stroke(); g.fillStyle = c.c; g.beginPath(); g.arc(Xi(a.length - 1), Y(a[a.length - 1]), 2.4, 0, 6.3); g.fill();
  if (GM.hover && GM.hover.id === c.id) {                     // the readout: that second's value, then the session and all time records
    const i = Math.max(0, a.length - 1 - GM.hover.ago), hx = Xi(i), span = x => x ? c.f(x[0]) + ' – ' + c.f(x[1]) : '–';
    g.fillStyle = c.c; g.beginPath(); g.arc(hx, Y(a[i]), 3.2, 0, 6.3); g.fill();
    swBox(g, [[null, [i < a.length - 1 ? i18n('{n} s ago', { n: a.length - 1 - i }) : i18n('now'), c.f(a[i]) + (c.u ? ' ' + c.u : '')]], [null, ['', i18n('this session'), i18n('all time')], '#7d97ab'], [c.c, [i18n('low – high'), span(GMR.session[c.id]), span(GMR.all[c.id])]]], hx, cw, padT);
  }
}
function gmSeries(c) { return (c.own === 'mem' ? GM.mem.slice(-60) : (DBG.hist || []).slice(-60).map(c.get)).filter(Number.isFinite) }       // a world swap makes one impossible ticks-per-second sample; it is left out
const gmRow = (k, v, id) => `<div class="gmRow"><span>${i18n(k)}</span><b class="swMono"${id ? ` data-gm="${id}"` : ''}>${v}</b></div>`;
function gmRows(w) {
  const sp = typeof speed === 'number' ? speed : 0, d = w.dbg || {}, m = gmMemNow(), crowd = w.crowd ? w.crowd.n : 0;
  return {
    counts: [['People', w.pop], ['Followed one by one', w.vills.length], ['In the crowd', crowd], ['Animals', w.animals.length], ['Buildings', w.buildings.size], ['Boats', (w.boats || []).length]].map(([k, v]) => gmRow(k, Math.round(v).toLocaleString('en'))).join(''),
    time: [['Day', w.day], ['Year', Math.floor(swYear(w.day))], ['Season', i18n(SEASONS[w.season] || '')], ['Speed', sp > 0 ? '×' + sp : i18n('paused')], ['Ticks run', w.tick.toLocaleString('en')], ['This session', gmClock(performance.now() / 1000)]].map(([k, v]) => gmRow(k, v)).join(''),
    world: [['Version', typeof APP_VERSION !== 'undefined' ? APP_VERSION : '?'], ['Seed', w.seed], ['Map', (w.settings && w.settings.map || w.arch || '?') + ' ' + CFG.W + '×' + CFG.H], ['Save size', GM.saveKB == null ? '…' : GM.saveKB >= 1024 ? (GM.saveKB / 1024).toFixed(1) + ' MB' : GM.saveKB + ' KB', 'save'], ['Window', innerWidth + '×' + innerHeight + ' @' + (window.devicePixelRatio || 1)], ['Language', typeof I18N !== 'undefined' ? I18N.lang : '?']].map(([k, v, id]) => gmRow(k, v, id)).join(''),
    kpi: { fps: DBG.fps, frame: DBG.frameMs, tick: d.ticks ? d.tickMs / d.ticks : null, tps: DBG.tps, mem: m, busy: (() => { const h = (DBG.hist || [])[(DBG.hist || []).length - 1]; return h ? Math.min(100, (h.renderMs + h.stepMs) * h.calls / 10) : 0 })(), target: CFG.TPS * sp }
  };
}
function gmBuild(el, w) {
  const R = gmRows(w), K = R.kpi, none = i18n('not reported by this browser');
  const kp = [['Frame rate', K.fps.toFixed(0), 'fps'], ['Frame time', K.frame.toFixed(1), 'ms'], ['Per tick', K.tick == null ? '–' : K.tick.toFixed(2), 'ms'], ['Ticks / s', K.tps.toFixed(0), K.target ? i18n('of {n}', { n: Math.round(K.target) }) : ''], ['Memory', K.mem == null ? '–' : K.mem.toFixed(0), K.mem == null ? '' : 'MB'], ['Busy', K.busy.toFixed(0), '%']];
  let h = `<div class="swKpis">${kp.map(([t, v, u], i) => `<div class="swKpi"><div class="swLab">${i18n(t)}</div><div class="swBig swMono"><span data-gk="${i}">${v}</span><small>${u}</small></div></div>`).join('')}</div><div class="gmVerdict swMono" data-gv></div>`;
  h += `<div class="swSec">${i18n('The last minute')}</div><div class="swGrid">${GM_CARDS.map(c => `<div class="swCard"><div class="swCh"><div class="swCt">${i18n(c.t)}</div><div class="swCv swMono" style="color:${c.c}" data-gc="${c.id}"></div></div><div class="swCs" data-gs="${c.id}"></div><canvas class="gmG" data-gid="${c.id}" style="display:block;width:100%"></canvas></div>`).join('')}</div>`;
  h += `<div class="swSec">${i18n('Counts, time and this world')}</div><div class="swGrid"><div class="swCard"><div class="swCt">${i18n('Counts')}</div><div class="gmBox" data-gb="counts">${R.counts}</div></div><div class="swCard"><div class="swCt">${i18n('Time')}</div><div class="gmBox" data-gb="time">${R.time}</div></div><div class="swCard"><div class="swCt">${i18n('This world')}</div><div class="gmBox" data-gb="world">${R.world}</div></div></div>`;
  h += `<div class="swSec">${i18n('Diagnostics')}</div><button class="swBtn" data-gm-copy="1" type="button">${i18n('Copy diagnostics')}</button><span class="gmNote">${i18n('Copies the same summary as the Diagnostics card. Only real readings are shown here.')}</span>`;
  el.innerHTML = h; GM.built = true; GM.win = el; GM.none = none;
  el.querySelector('[data-gm-copy]').onclick = async e => { const b = e.currentTarget, old = b.textContent; let ok = false; try { await navigator.clipboard.writeText(typeof diagCopyText === 'function' ? diagCopyText() : ''); ok = true } catch (x) { } b.textContent = ok ? i18n('Copied') : i18n('Select the text and copy it'); setTimeout(() => { b.textContent = old }, 1400) };
  if (GM.saveKB == null) setTimeout(() => { try { if (SW.open && SW.tab === 'game') { GM.saveKB = Math.round(JSON.stringify(serializeWorld(world)).length / 1024); const s = el.querySelector('[data-gm="save"]'); if (s) s.textContent = GM.saveKB >= 1024 ? (GM.saveKB / 1024).toFixed(1) + ' MB' : GM.saveKB + ' KB' } } catch (x) { } }, 60);
}
function swGameTab(el, build) {
  const w = world; if (!w) return; const m = gmMemNow(); if (m != null) { GM.mem.push(m); if (GM.mem.length > 60) GM.mem.shift() }
  if (build || !GM.built || GM.win !== el || !el.querySelector('.gmG')) gmBuild(el, w);
  const R = gmRows(w), K = R.kpi, none = GM.none || i18n('not reported by this browser');
  [K.fps.toFixed(0), K.frame.toFixed(1), K.tick == null ? '–' : K.tick.toFixed(2), K.tps.toFixed(0), K.mem == null ? '–' : K.mem.toFixed(0), K.busy.toFixed(0)].forEach((t, i) => { const s = el.querySelector(`[data-gk="${i}"]`); if (s) s.textContent = t });
  const vd = el.querySelector('[data-gv]'); if (vd) vd.textContent = typeof perfVerdict === 'function' ? i18n('Right now') + ': ' + i18n(perfVerdict(typeof speed === 'number' ? speed : 0)) : '';
  for (const k of ['counts', 'time', 'world']) { const b = el.querySelector(`[data-gb="${k}"]`); if (b && k !== 'world') b.innerHTML = R[k] }
  GM.charts = [];
  for (const c of GM_CARDS) {
    const a = gmSeries(c), cv = el.querySelector(`canvas[data-gid="${c.id}"]`), cur = el.querySelector(`[data-gc="${c.id}"]`), sub = el.querySelector(`[data-gs="${c.id}"]`); if (!cv) continue;
    if (!a.length) { if (cur) cur.textContent = '–'; if (sub) sub.textContent = c.id === 'mem' ? none : ''; GM.charts.push([cv, [], c]); gmChart(cv, [], c); continue }
    const lo = Math.min(...a), hi = Math.max(...a); if (cur) cur.textContent = c.f(a[a.length - 1]) + (c.u ? ' ' + c.u : ''); if (sub) sub.textContent = i18n('lowest') + ' ' + c.f(lo) + ' · ' + i18n('highest') + ' ' + c.f(hi);
    GM.charts.push([cv, a, c]); gmChart(cv, a, c);
  }
}
function swGameDraw() { for (const [cv, a, c] of GM.charts) gmChart(cv, a, c) }
function gmReset() { GM.mem = []; GM.saveKB = null; GM.built = false; GM.charts = []; GM.hover = null }
if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', swHook); else swHook(); window.addEventListener('load', swHook) }
