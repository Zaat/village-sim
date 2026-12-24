/* v0.57 (#402): the parts the game over and victory screens share: the pixel-lettered ribbon, the score card with its medal and the score window, and the two screens' own pieces.
   Display only: everything is read from the world, nothing is stored and no dice are thrown. */
/* our own 5x7 lettering, drawn in code (no font file); accents and the tilde sit in the row above */
const PF = { A: '01110100011000111111100011000110001', B: '11110100011000111110100011000111110', C: '01110100011000010000100001000101110', D: '11110100011000110001100011000111110', E: '11111100001000011110100001000011111', F: '11111100001000011110100001000010000', G: '01110100011000010111100011000101111', H: '10001100011000111111100011000110001', I: '11111001000010000100001000010011111', J: '00111000100001000010100101001001100', K: '10001100101010011000101001001010001', L: '10000100001000010000100001000011111', M: '10001110111010110101100011000110001', N: '10001110011010110011100011000110001', O: '01110100011000110001100011000101110', P: '11110100011000111110100001000010000', Q: '01110100011000110001101011001001101', R: '11110100011000111110101001001010001', S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100', U: '10001100011000110001100011000101110', V: '10001100011000110001100010101000100', W: '10001100011000110101101011101110001', X: '10001100010101000100010101000110001', Y: '10001100010101000100001000010000100', Z: '11111000010001000100010001000011111' };
function pixText(cv, text, s, top, bot, ol) {
  const chars = [...text.toUpperCase()], W = chars.reduce((a, c) => a + (c === ' ' ? 4 : 6), 0) + 1, H = 11; cv.width = W * s; cv.height = H * s; cv.style.width = W * s / 2 + 'px'; cv.style.height = H * s / 2 + 'px';
  const g = cv.getContext('2d'), P = []; let x = 1;
  for (const c of chars) {
    if (c === ' ') { x += 4; continue } const d = c.normalize('NFD'), m = PF[d[0]];
    if (m) for (let i = 0; i < 35; i++) if (m[i] === '1') P.push([x + i % 5, 2 + (i / 5 | 0)]);
    if (d[1] === '\u0301') P.push([x + 3, 0], [x + 2, 1]); else if (d[1] === '\u0303') P.push([x + 1, 0], [x + 2, 0], [x + 3, 1], [x + 4, 0]);
    x += 6;
  }
  g.fillStyle = ol; for (const [a, b] of P) g.fillRect(a * s, b * s, s * 1.55, s * 1.6);
  for (const [a, b] of P) { g.fillStyle = b < 5 ? top : bot; g.fillRect(a * s, b * s, s, s) }
}
function endRibbon(win) {
  const el = $('over_rib'); if (!el) return; const t = i18n(win ? 'You won' : 'Game over'); el.className = 'rib ' + (win ? 'wi' : 'lo');
  el.innerHTML = `<span><canvas role="img" aria-label="${escapeHtml(t)}"></canvas></span>`; const cv = el.querySelector('canvas');
  if (win) pixText(cv, t, 7, '#fff8d8', '#ffd774', '#6b4a10'); else pixText(cv, t, 7, '#fff1ea', '#f0b9a8', '#4a1414');
}
/* ---------- the score: how many of the village's problems were handled ---------- */
function endMedal(cv, pct) {
  const g = cv.getContext('2d'), S = cv.width / 100; g.setTransform(S, 0, 0, S, 0, 0); g.clearRect(0, 0, 100, 100);
  for (const side of [-1, 1]) for (let k = 0; k < 7; k++) { const a = Math.PI / 2 + side * (0.45 + k * 0.33); g.save(); g.translate(50 + Math.cos(a) * 42, 50 + Math.sin(a) * 42); g.rotate(a + side * 0.9 + Math.PI / 2); g.fillStyle = '#b98a35'; g.beginPath(); g.ellipse(0, 0, 3.4, 7, 0, 0, 7); g.fill(); g.restore() }
  g.lineWidth = 6; g.lineCap = 'round'; g.strokeStyle = '#4a3a1c'; g.beginPath(); g.arc(50, 50, 31, 0, 7); g.stroke(); g.strokeStyle = '#f0bd55'; g.beginPath(); g.arc(50, 50, 31, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.001, pct / 100)); g.stroke();
  g.fillStyle = '#ffe8b0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 23px Georgia, serif'; const n = String(pct), w = g.measureText(n).width; g.fillText(n, 46, 52); g.font = 'bold 12px Georgia, serif'; g.fillText('%', 46 + w / 2 + 5, 55);
}
const endRecord = w => { const r = typeof councilRecord === 'function' && w.concerns ? councilRecord(w) : null; return r && r.rating !== null && r.total >= 3 ? r : null };
function endScore(w) {
  const el = $('over_score'); if (!el) return; const r = endRecord(w); el.style.display = r ? '' : 'none'; if (!r) { el.innerHTML = ''; return }
  el.innerHTML = `<canvas width="192" height="192" aria-hidden="true"></canvas><span><b class="rkk">${escapeHtml(i18n(r.title))}</b><span>${escapeHtml(i18n('of problems handled'))}</span></span><i class="arw" aria-hidden="true">›</i>`;
  el.setAttribute('aria-label', `${Math.round(r.rating * 100)}% ${i18n('of problems handled')}: ${i18n(r.title)}`); endMedal(el.querySelector('canvas'), Math.round(r.rating * 100)); el.onclick = () => endScoreOpen(w);
}
const END_KINDS = [['Food', '🌾', /^(food|feast)/], ['Cold', '❄️', /^(fuel|wood)/], ['Homes', '🏠', /^(housing|stone)/], ['Danger', '🛡️', /^(defence|army|absorb)/], ['Sickness', '🤒', /^plague/], ['People', '🤝', /^(mood|unity|faction|pop_|ghost)/], ['Other', '📋', /./]];
function endScoreOpen(w) {
  const r = endRecord(w); if (!r) return; const pct = Math.round(r.rating * 100), bands = CN_BAND.slice().reverse(), at = bands.findIndex(b => b[1] === r.title), next = bands[at + 1];
  const tally = END_KINDS.map(k => ({ k, ok: 0, n: 0 })); for (const e of CN(w).log) { const t = tally.find(t => t.k[2].test(String(e.k))); t.n++; if (e.out !== 'bad') t.ok++ }
  const year = d => Math.floor((d - 1) / (CFG.DPS * 4)) + 1, mark = (e, label, cls) => e ? `<div class="bw ${cls}"><span>${escapeHtml(i18n(label))} · Y${year(e.d)}</span><b>${escapeHtml(i18n(e.t))}</b></div>` : '';
  const el = $('over_scorewin');
  el.innerHTML = `<div class="dlg" role="dialog" aria-label="${escapeHtml(i18n('Score'))}"><button class="colx" data-x aria-label="${escapeHtml(i18n('Close'))}">✕</button><div class="sbtn flat"><canvas width="192" height="192"></canvas><span><b class="rkk">${escapeHtml(i18n(r.title))}</b><span>${next ? escapeHtml(i18n('{n}% more for {rank}', { n: Math.max(1, Math.ceil(next[0] * 100 - r.rating * 100)), rank: i18n(next[1]) })) : escapeHtml(i18n('The highest rank'))}</span></span></div>` +
    `<div class="stairs">${bands.map((b, i) => `<div class="${i < at ? 'got' : i === at ? 'on' : ''}"><i style="height:${22 + i * 14}px">${b[0] ? Math.round(b[0] * 100) + '%' : ''}</i>${escapeHtml(i18n(b[1]))}</div>`).join('')}</div>` +
    `<div class="kinds"><div>${tally.filter(t => t.n).map(t => `<div class="kd"><span>${t.k[1]}</span><span>${escapeHtml(i18n(t.k[0]))}</span><span class="b"><i style="width:${Math.round(100 * t.ok / t.n)}%"></i></span><span>${escapeHtml(i18n('{n} of {m}', { n: t.ok, m: t.n }))}</span></div>`).join('')}</div><div>${mark(r.best, 'Best', 'good')}${mark(r.worst, 'Worst', 'bad')}</div></div></div>`;
  endMedal(el.querySelector('canvas'), pct); el.style.display = 'flex'; el.onclick = e => { if (e.target === el || e.target.closest('[data-x]')) el.style.display = 'none' };
}
/* ---------- the village that ended: its last days, and its deaths year by year ---------- */
function endLastDays(w) {
  const E = w.ev && w.ev.list || [], gone = E.filter(e => /\b(died|starved|froze to death|was killed|succumbed|passed away|drowned|perished|left the village|has left|is gone)\b/i.test(e.s)).slice(-3).map(e => ({ day: e.d, text: e.s })), list = gone.length ? gone : w.log.slice(0, 3).reverse();
  return list.length ? `<div class="lastdays"><div class="sech2">${i18n('The last days')}</div>${list.map(l => `<div><span class="hint">${ydTag(l.day)}</span><span>${escapeHtml(i18nText(l.text))}</span></div>`).join('')}</div>` : '';
}
/* deaths stacked by cause, one step a year (several years together in a long game), wolves as their own band; fills the same meta the other graphs do */
function endDeaths(w, meta, g, padT, padB) {
  const years = Object.keys(w.dyr || {}).map(Number).sort((a, b) => a - b), last = Math.max(w.over ? w.over.year : w.year, years[years.length - 1] || 1), step = Math.max(1, Math.ceil(last / 40)), n = Math.max(2, Math.ceil(last / step));
  const tot = {}; for (const y of years) for (const k in w.dyr[y]) tot[k] = (tot[k] || 0) + w.dyr[y][k];
  const own = Object.keys(DEATH_KINDS).filter(k => tot[k]).sort((a, b) => (b === 'wolf') - (a === 'wolf') || tot[b] - tot[a]).slice(0, 5), rest = Object.keys(tot).filter(k => !own.includes(k));
  const ser = own.map(k => ({ name: DEATH_KINDS[k].label, col: k === 'wolf' ? '#c9835a' : DEATH_KINDS[k].col, ks: [k] })); if (rest.length) ser.push({ name: 'Other', col: '#6b7682', ks: rest });
  for (const s of ser) { s.a = Array(n).fill(0); for (const y of years) { const i = Math.min(n - 1, Math.floor((y - 1) / step)); for (const k of s.ks) s.a[i] += w.dyr[y][k] || 0 } s.max = Math.max(...s.a) }
  const sum = Array(n).fill(0); ser.forEach(s => s.a.forEach((v, i) => sum[i] += v)); const mx = Math.max(1, ...sum), W = meta.W, H = meta.H, X = i => 6 + i / (n - 1) * (W - 12), Y = v => H - padB - v / mx * (H - padT - padB), acc = Array(n).fill(0);
  g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1; for (let k = 1; k < 4; k++) { const y = padT + (H - padT - padB) * k / 4; g.beginPath(); g.moveTo(6, y); g.lineTo(W - 6, y); g.stroke() }
  for (const s of ser) { const top = acc.map((v, i) => v + s.a[i]); g.fillStyle = s.col; g.globalAlpha = 0.9; g.beginPath(); g.moveTo(X(0), Y(top[0])); for (let i = 1; i < n; i++) { const m = (X(i - 1) + X(i)) / 2; g.bezierCurveTo(m, Y(top[i - 1]), m, Y(top[i]), X(i), Y(top[i])) } g.lineTo(X(n - 1), Y(acc[n - 1])); for (let i = n - 2; i >= 0; i--) { const m = (X(i + 1) + X(i)) / 2; g.bezierCurveTo(m, Y(acc[i + 1]), m, Y(acc[i]), X(i), Y(acc[i])) } g.closePath(); g.fill(); top.forEach((v, i) => acc[i] = v) }
  g.globalAlpha = 1; meta.n = n; meta.D = Array.from({ length: n }, (_, i) => i * step * CFG.DPS * 4 + 1); meta.x = X; meta.series = ser;
  meta.note = step > 1 ? i18n('Deaths, {n} years together', { n: step }) : i18n('Deaths per year');
}
/* ---------- victory: the road that led there, what comes next, and the sunrise over the colony ---------- */
function endRoadStops(w, col) {
  const S = w.space, out = [[0, 1, 'First hut']], R = w.ranks, hist = R && R.hist || [], know = id => w.tech.known[id];
  const yr = k => k && k.day ? Math.floor((k.day - 1) / (CFG.DPS * 4)) + 1 : k && k.year || null;
  const school = yr(know('schooling') || know('writing')); if (school) out.push([1, school, 'First school']);
  const city = hist.find(h => h.rank === 'city') || hist.find(h => h.rank === 'town'); if (city) out.push([2, city.year, city.rank === 'city' ? 'A city' : 'A town']);
  if (S && S.m.rocket) out.push([3, S.m.rocket.year || 1, 'First rocket']); if (col) out.push([4, col.year, col.name]);
  return out;
}
function endRoadPic(cv, r) {
  const g = cv.getContext('2d'), F = colFine.parts; F.use('mars'); g.imageSmoothingEnabled = false; g.setTransform(2, 0, 0, 2, 0, 0); const D = F.DR, out = '#2b3140', warm = '#ffe9a0';
  const sky = (a, b) => { D(g, a, 0, 0, 52, 36); D(g, b, 0, 12, 52, 12) }, grass = () => { D(g, '#5f9a4a', 0, 23, 52, 13); D(g, '#4d8a3c', 0, 30, 52, 6) }, tree = (x, y) => { D(g, '#5a3d22', x + 2, y + 5, 2, 4); D(g, '#2f6b35', x, y, 6, 6); D(g, '#4f9a4a', x + 1, y, 3, 3) };
  if (r === 0) { sky('#7fb4d8', '#a9d2e6'); grass(); tree(5, 16); tree(41, 14); D(g, out, 18, 17, 17, 12); D(g, '#a97a48', 19, 18, 15, 10); for (let k = 0; k < 7; k++) D(g, k % 2 ? '#d9b45c' : '#c39a45', 16 + Math.round(k * 1.5), 17 - k, 21 - k * 3, 1); D(g, out, 24, 21, 5, 8); D(g, warm, 25, 22, 3, 6) }
  else if (r === 1) { sky('#7fb4d8', '#a9d2e6'); grass(); tree(3, 15); tree(44, 16); D(g, out, 11, 15, 31, 15); D(g, '#d8b98c', 12, 16, 29, 13); D(g, '#b5533f', 9, 12, 35, 4); D(g, out, 22, 4, 9, 9); D(g, '#d8b98c', 23, 5, 7, 8); D(g, '#b5533f', 21, 3, 11, 2); D(g, '#f0c94a', 25, 7, 3, 4); for (const x of [14, 19, 31, 36]) D(g, '#8fd0ee', x, 19, 3, 4); D(g, '#7a4f33', 24, 21, 5, 8) }
  else if (r === 2) { sky('#4a5f94', '#e2a67c'); D(g, '#5a5f68', 0, 31, 52, 5); [[1, 16, 9], [10, 8, 8], [18, 13, 9], [27, 3, 9], [36, 11, 8], [44, 17, 8]].forEach(([x, y, w], i) => { D(g, out, x, y - 1, w, 32 - y); D(g, i % 2 ? '#8fa3b5' : '#b9c3cb', x + 1, y, w - 2, 31 - y); for (let j = y + 2; j < 29; j += 3) for (let k = 2; k < w - 2; k += 2) D(g, (j + k + i) % 3 ? warm : '#4f6f8a', x + k, j, 1, 2) }) }
  else if (r === 3) { sky('#1d2a52', '#4a4a86'); D(g, '#e58a5c', 0, 24, 52, 6); for (let i = 0; i < 18; i++) D(g, '#fff', (i * 23) % 52, (i * 11) % 20, 1, 1); D(g, '#38404a', 0, 30, 52, 6); g.save(); g.translate(26, 30); g.scale(0.5, 0.5); colFine.lander(g, 0, -3); g.restore() }
  else { D(g, '#e58a5c', 0, 0, 52, 13); D(g, '#ffc27a', 0, 9, 52, 4); D(g, '#a4503c', 0, 11, 52, 3); D(g, '#c86f43', 0, 13, 52, 23); g.save(); g.scale(0.5, 0.5); F.tube(g, 20, 50, 86, 50); F.dome(g, 22, 48, 16); F.dome(g, 54, 48, 22); F.water(g, 87, 46); g.restore(); D(g, out, 46, 2, 1, 14); D(g, '#3f78a8', 40, 3, 6, 4) }
}
function endWin(w, col) {
  const road = $('over_road'), next = $('over_next'); if (!road) return;
  const stops = endRoadStops(w, col); road.style.gridTemplateColumns = `repeat(${stops.length},1fr)`;
  road.innerHTML = stops.map(([r, y, label]) => `<div><canvas width="104" height="72" data-r="${r}" aria-hidden="true"></canvas><span>${i18n('Year')} ${y}</span>${escapeHtml(i18n(label))}</div>`).join(''); road.querySelectorAll('canvas').forEach(c => endRoadPic(c, +c.dataset.r));
  const more = w.has('offworld') && coloniesAlive(w).length < SPACE.max, body = more ? colonyTarget(w) : null;
  next.innerHTML = `${more ? planetSvg(body) : ''}<div><span>${i18n('What is next')}</span><b>${escapeHtml(more ? i18n('A colony on {where}', { where: i18n(body) }) : i18n('Grow the village and its colonies'))}</b></div>`;
}
const endWinStill = { key: null, cv: null };
function endWinHero(c, t) {
  const g = c.getContext('2d'), W = 640, H = 190, col = world && world.space && (world.space.colonies.find(q => q.id === STAGE.cid) || world.space.colonies[0]), key = colBodyKey(col && (col.body || world.space.body)), F = colFine.parts, D = F.DR;
  const pal = { mars: ['#a4503c', '#c86f43', '#d98a55'], moon: ['#5d5d68', '#8e8e98', '#b0b0b8'], ice: ['#6f93bb', '#b9d2e8', '#e4f0fa'] }[key];
  if (endWinStill.key !== key) {
    const s = document.createElement('canvas'); s.width = W; s.height = H; const q = s.getContext('2d'); q.imageSmoothingEnabled = false; F.use(key);
    const S = [[58, 48, 110], [176, 84, 120], [255, 158, 92], [255, 222, 140]]; for (let y = 0; y < 118; y += 3) { const u = y / 118 * 3, i = Math.min(2, u | 0); D(q, `rgb(${S[i].map((v, j) => Math.round(v + (S[i + 1][j] - v) * (u - i)))})`, 0, y, W, 3) }
    for (let d = -40; d <= 0; d++) { const half = Math.round(Math.sqrt(1600 - d * d)); D(q, d % 7 === 0 ? '#ffe58f' : '#fff0b0', 320 - half, 116 + d, half * 2, 1) }
    for (let x = 0; x < W; x += 2) D(q, pal[0], x, 104 + Math.round(Math.sin(x / 43) * 7 + Math.sin(x / 17) * 3), 2, 60); D(q, pal[1], 0, 124, W, 66); D(q, pal[2], 0, 124, W, 2); for (let i = 0; i < 170; i++) D(q, pal[i % 2 ? 0 : 2], (i * 97) % W, 128 + (i * 61) % 60, 1 + i % 3, 1);
    F.tube(q, 130, 136, 512, 136); F.dome(q, 120, 134, 26); F.dome(q, 520, 134, 26); F.dome(q, 428, 136, 18); F.green(q, 220, 137); F.dome(q, 170, 137, 14); F.dome(q, 300, 137, 15); F.water(q, 366, 134); colFine.lander(q, 592, 150);
    endWinStill.key = key; endWinStill.cv = s;
  }
  g.imageSmoothingEnabled = false; g.drawImage(endWinStill.cv, 0, 0); F.use(key);
  g.fillStyle = 'rgba(255,240,180,.11)'; for (let k = 0; k < 16; k++) { const a = Math.PI + ((k + t / 9000) % 16) * Math.PI / 15; if (a > Math.PI * 2) continue; g.beginPath(); g.moveTo(320, 108); g.lineTo(320 + 500 * Math.cos(a), 108 + 500 * Math.sin(a)); g.lineTo(320 + 500 * Math.cos(a + 0.07), 108 + 500 * Math.sin(a + 0.07)); g.fill() }
  [[90, 34, 24, '#ff7a5a'], [205, 24, 18, '#7fe8c4'], [440, 30, 22, '#ffd24a'], [590, 60, 15, '#e28bff'], [150, 68, 13, '#ffd24a']].forEach(([x, y, r, c2], j) => { const u = (t / 2200 + j * 0.23) % 1, rr = r * Math.min(1, u * 1.8); g.globalAlpha = u < 0.6 ? 1 : (1 - u) / 0.4; for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8; for (const f of [0.55, 1]) D(g, f === 1 ? '#fff6cf' : c2, x + Math.cos(a) * rr * f, y + Math.sin(a) * rr * f + u * u * 8, 2, 2) } g.globalAlpha = 1 });
  const P = [['#a78bd8', '#a8714a', '#1f1a18'], ['#8fd18b', '#f0cfa8', '#c98a4a'], ['#e8873a', '#e0b48a', '#3d2b1f'], ['#e06c75', '#7a4f33', '#1f1a18'], ['#5fb0e8', '#c8935f', '#3d2b1f'], ['#e5c07b', '#f0cfa8', '#b9bdc2']];
  for (let i = 0; i < 13; i++) { const s = P[i % 6], up = ((t / 190 + i * 3) % 5) < 2 ? 3 : 0, x = 196 + i * 22 + (i % 3) * 2, y = 166 + (i * 7) % 7 - up; colFine.colonist(g, x, y, { band: s[0], skin: s[1], hair: s[2], dir: i % 2 ? 1 : -1 }) }
  for (let i = 0; i < 90; i++) D(g, ['#ffd24a', '#ff7a5a', '#7fe8c4', '#8fd0ee', '#e28bff'][i % 5], (i * 151 + 37) % W, (i * 83 + t / 28) % 170, 2, i % 2 ? 2 : 1);
}
