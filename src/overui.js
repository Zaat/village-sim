/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* overui.js — the end screen (v0.35): what the village was, how it ended, and a choice to carry on or begin again */
let overUp = false, overAnim = 0;
/* v0.44: the banner of the victory screen: the old world, a ship's arc, the new world, a field of stars */
function overHeroDraw(c, t) {
  const g = c.getContext('2d'), W = c.width, H = c.height; g.clearRect(0, 0, W, H);
  const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#050a18'); sky.addColorStop(1, '#1a2a48'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) { const x = (i * 97.3 % 1) * W + (i * 53 % W) % W, X = x % W, Y = (i * 37.7 % H), a = 0.35 + 0.65 * Math.abs(Math.sin(t / 700 + i)); g.fillStyle = `rgba(255,244,214,${a * 0.8})`; g.fillRect(X, Y, i % 9 === 0 ? 2 : 1, i % 9 === 0 ? 2 : 1) }
  const planet = (x, y, r, a, b, rim) => { const q = g.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = rim; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke() };
  planet(W * 0.14, H * 1.02, 74, '#6fb86a', '#1d4a3a', 'rgba(150,220,255,.55)');          // home, seen from orbit
  planet(W * 0.84, H * 0.5, 40, '#e9a25a', '#6b2f2a', 'rgba(255,214,150,.6)');            // the new world
  g.fillStyle = 'rgba(255,120,80,.35)'; g.beginPath(); g.arc(W * 0.84 - 10, H * 0.5 - 6, 9, 0, 7); g.fill();
  g.strokeStyle = 'rgba(255,232,170,.35)'; g.setLineDash([3, 5]); g.lineWidth = 1.5; g.beginPath(); g.moveTo(W * 0.2, H * 0.68); g.quadraticCurveTo(W * 0.5, H * 0.02, W * 0.78, H * 0.42); g.stroke(); g.setLineDash([]);
  const u = (t / 3200) % 1, px = (1 - u) * (1 - u) * W * 0.2 + 2 * u * (1 - u) * W * 0.5 + u * u * W * 0.78, py = (1 - u) * (1 - u) * H * 0.68 + 2 * u * (1 - u) * H * 0.02 + u * u * H * 0.42;
  g.fillStyle = '#fff6d6'; g.shadowColor = '#ffd36b'; g.shadowBlur = 12; g.beginPath(); g.arc(px, py, 3, 0, 7); g.fill(); g.shadowBlur = 0;
  const fade = g.createLinearGradient(0, H * 0.6, 0, H); fade.addColorStop(0, 'rgba(18,26,36,0)'); fade.addColorStop(1, 'rgba(18,26,36,.92)'); g.fillStyle = fade; g.fillRect(0, H * 0.6, W, H * 0.4);
}
function overHeroRun() { cancelAnimationFrame(overAnim); const c = $('over_hero'); const f = t => { if (!overUp || !c || !$('over').classList.contains('win')) return; overHeroDraw(c, t); overAnim = requestAnimationFrame(f) }; overAnim = requestAnimationFrame(f) }
/* v0.51 (#310): one small muted line, "Seed 123"; clicking it copies the whole world line (version, seed, map and settings) for a bug report or the Seed box */
function overSeed(w) { const el = $('over_line'); el.textContent = i18n('Seed {n}', { n: w.seed }); el.title = i18n('Click to copy the full world line: version, seed, map and settings') }
/* v0.52 (#325): after a win, "Same world again" restarts the game, so it asks twice: the first press changes the label, the second (within a few seconds) does it */
const overWin = () => $('over').classList.contains('win');
function overArm(btn, ask) {
  if (btn._armed) { btn._armed = 0; clearTimeout(btn._t); btn.textContent = btn._label; return true }
  btn._armed = 1; btn._label = btn.textContent; btn.textContent = i18n(ask); btn._t = setTimeout(() => { btn._armed = 0; btn.textContent = btn._label }, 4500); return false;
}
function overInit() {
  $('over_cont').onclick = () => { if (world && world.over) world.over.ack = true; overHide() };
  $('over_visit').onclick = () => { if (world && world.over) world.over.ack = true; overHide(); try { showWorld(true) } catch (e) { dbgNote('colony', e) } };       // v0.52 (#325): the colony is the main attraction after a win
  $('over_again').onclick = () => { if (overWin() && !overArm($('over_again'), 'Really start over? The village is kept as the Backup')) return; const w = world; overHide(); const size = Object.keys(MAP_SIZES).find(k => MAP_SIZES[k].dims[0] === CFG.W && MAP_SIZES[k].dims[1] === CFG.H) || 'standard', s = w.settings || {}; newWorld(w.seed, { type: w.arch, size, hardship: s.hardship, phil: s.philosophy, open: s.openKnowledge }) };
  $('over_new').onclick = () => { overHide(); if (world && world.over) world.over.ack = true; nwOpen() };
  const cp = () => { const el = $('over_line'); try { navigator.clipboard.writeText(worldLine(world)); el.textContent = i18n('Copied'); setTimeout(() => overSeed(world), 1400) } catch (e) { } };       // v0.51 (#310): the seed line copies the full world line when clicked
  $('over_line').onclick = cp; $('over_line').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cp() } };
}
function overHide() { overUp = false; cancelAnimationFrame(overAnim); $('over').style.display = 'none' }
/* v0.55 (#325): the tales of a winning run, from the Moments: the most telling ones, spread over the whole run (no two within a twelfth of it), the closing one included, told in order. Falls back to the old tale list. Display only. */
function winTales(w, n) {
  try {
    momentsUpdate(w); const all = momentsList(w).filter(m => m && m.c); if (all.length < 3) return null;
    const gap = Math.max(8, Math.floor((all[0].d - all[all.length - 1].d) / 12)), pick = [all[0]];
    for (const m of all.slice().sort((a, b) => (b.sig || 0) - (a.sig || 0))) { if (pick.length >= n) break; if (pick.every(q => Math.abs(q.d - m.d) >= gap)) pick.push(m) }
    return pick.sort((a, b) => a.d - b.d).map(m => ({ d: m.d, year: Math.floor(m.d / (CFG.DPS * 4)) + 1, title: m.c, why: m.y || '' }));
  } catch (e) { return null }
}
function overCheck() {
  { const mb = $('menuBtn'); if (mb) mb.classList.toggle('ended', !!(world && world.over && world.over.ack)) }       // v0.49 (#251): after 'Keep watching' the menu stays marked, so a new world is one click away
  if (!world || !world.over || world.over.ack || overUp) return;
  overUp = true; setSpeed(0); const w = world, o = w.over, s = statsSummary(w), ex = o.kind === 'extinct', win = o.kind === 'victory';
  if (!win) { $('over_visit').style.display = 'none'; $('over_again').classList.add('on'); $('over').classList.remove('win'); try { overLossShow(w, o, s); overSeed(w); $('over').style.display = 'flex'; return } catch (e) { console.error(e); $('over').classList.remove('lost') } }       // v0.47: the ending report; the older plain text below is the fallback if it ever fails
  $('over').classList.remove('lost');
  $('over').classList.toggle('win', win); { const hasCol = win && typeof shownColony === 'function' && !!shownColony(); $('over_visit').style.display = hasCol ? '' : 'none'; $('over_again').classList.toggle('on', !hasCol); $('over_cont').classList.toggle('quietbtn', hasCol) } $('over_kicker').textContent = win ? (o.second === undefined ? i18n('Mission accomplished') : o.second ? i18n('Second to the stars') : i18n('First to the stars')) : '';
  $('over_cont').title = win ? i18n('Keep watching: the village and its colony carry on') : 'Keep watching what is left'; $('over_title').textContent = win ? i18n('A new world') : ex ? 'The village is empty' : 'The village could not go on';
  $('over_text').textContent = win ? i18n('{name} has {pop} people and feeds itself, on another world. The colony was founded in year {f} and this is year {y}: the village has made a second home among the stars. You may keep watching both.', { name: o.colony, pop: o.pop, f: o.founded, y: o.year }) + (o.second ? ' ' + i18n('{name} reached the stars first; the village came second.', { name: o.rival }) : '') : ex ? (o.last ? `${o.last} was the last. ` : '') + `No one is left. It lasted ${s.years} years, and ${s.born} children were born in that time.` : `Only ${o.left.length === 1 ? o.left[0] : o.left.join(', ')} remained for a whole month, too few to farm, build or raise children. The village ends in year ${o.year}.`;
  const cl = win && w.space ? w.space.colonies.filter(c => c.state !== 'lost') : [], rows = win ? [[i18n('People on the new world'), o.pop, 1], [i18n('Years to stand alone'), o.year - o.founded, 1], [i18n('Ships sent'), (w.space && w.space.launched) || 1], [i18n('Village age'), `${s.years} years`], [i18n('Largest village'), `${s.peakPop}`], [i18n('Technologies'), s.techs]] : [['Lasted', `${s.years} years`], ['Largest', `${s.peakPop} people`], ['Born / died', `${s.born} / ${s.died}`], ['Era', AGES[techEra(w)]], ['Technologies', s.techs], ['Great works', s.projects || 0]];
  $('over_facts').innerHTML = rows.map(([k, v, gold]) => win ? `<div${gold ? ' class="gold"' : ''}><b>${escapeHtml(String(v))}</b><span class="hint">${k}</span></div>` : `<div><span class="hint">${k}</span><b>${escapeHtml(String(v))}</b></div>`).join('');
  if (win) overHeroRun();
  const c = $('over_chart'), g = c.getContext('2d'), S = ST(w), a = S.s.pop || []; g.clearRect(0, 0, c.width, c.height);
  if (a.length > 1) { const mx = Math.max(10, ...a); g.strokeStyle = '#8fd18b'; g.lineWidth = 2; g.beginPath(); a.forEach((p, i) => { const X = 2 + i / (a.length - 1) * (c.width - 4), Y = c.height - 4 - p / mx * (c.height - 10); i ? g.lineTo(X, Y) : g.moveTo(X, Y) }); g.stroke(); g.fillStyle = '#c4ccd3'; g.font = '10px sans-serif'; g.fillText('population, peak ' + mx, 4, 11) }
  { const wt = win ? winTales(w, 6) : null; if (wt) { const el = $('over_tales'); if (el) el.innerHTML = '<div class="sech2">' + i18n('Tales from the village') + '</div>' + wt.map(t => `<div class="tale"><span class="hint">Y${t.year}</span> <b>${escapeHtml(i18n(t.title))}</b>${t.why ? ' <span class="hint">' + escapeHtml(t.why) + '</span>' : ''}</div>`).join('') } }
  if (!(win && winTales(w, 6))) { const tl = topTales(w, 6), el = $('over_tales'); if (el) el.innerHTML = tl.length ? (win ? '<div class="sech2">' + i18n('Tales from the village') + '</div>' : '<div class="hint" style="margin:8px 0 3px">Tales from the village</div>') + tl.map(t => `<div class="tale"><span class="hint">Y${t.year}</span> ${escapeHtml(t.text)}</div>`).join('') : '' }
  { const cr = typeof councilRecord === 'function' && w.concerns ? councilRecord(w) : null, el = $('over_rec'); if (el) el.textContent = cr && cr.total ? 'Council record: ' + cr.title + (cr.rating === null ? '' : ' (' + Math.round(100 * cr.rating) + '%)') + '. ' + cr.n.answered + ' concerns answered, ' + cr.n.eased + ' eased on their own, ' + cr.n.bad + ' ended badly.' : '' }
  { const el = $('over_why'); if (el && win) { const S = w.space, cs = S ? S.colonies.filter(c => c.state !== 'lost').map(c => `${escapeHtml(c.name)} ${Math.round(c.pop)}`) : [], Yt = n => i18n('Y{y}', { y: n }); /* v0.53 (#325 part 1): short rows, a label and a value, no full stops */
      const md = [[i18n('Founded'), Yt(o.founded)], [i18n('Stood alone after'), i18n('{n} years', { n: o.year - o.founded })]];
      if (o.second !== undefined) md.push([i18n('Reached the stars'), o.second ? i18n('second, after {name}', { name: escapeHtml(o.rival) }) : i18n('first')]);
      for (const g of (typeof achGot === 'function' ? achGot(w) : [])) { const a = ACH_BY[g.id]; if (a && a.tier && !/stars/.test(g.id)) md.push([escapeHtml(i18n(a.name)), Yt(g.year)]) }
      if (S && (S.launched > 1 || S.failed)) md.push([i18n('Ships sent'), i18n('{a}, lost {b}', { a: S.launched, b: S.failed })]);
      if (S && S.rival) md.push([escapeHtml(S.rival.name), i18n('own colony from {y}', { y: Yt(S.rival.year) })]);
      if (cs.length > 1) md.push([i18n('Now'), cs.join(' · ')]);
      el.innerHTML = `<div class="sech2">${i18n('The way here')}</div><div class="wayrows">${md.map(([k, v]) => `<div><span class="hint">${k}</span><b>${v}</b></div>`).join('')}</div>` } else if (el) {       // v0.43: an honest ending: what the last years looked like, in the village's own record
      const yr = w.year, d = {}; for (const y of [yr - 1, yr]) for (const k in (w.dyr[y] || {})) if (DEATH_KINDS[k]) d[k] = (d[k] || 0) + w.dyr[y][k];
      const top = Object.keys(d).sort((a, b) => d[b] - d[a]).filter(k => d[k] > 0).slice(0, 3).map(k => `${d[k]} ${DEATH_KINDS[k].label.toLowerCase()}`);
      const cn = w.concerns && w.concerns.list ? w.concerns.list.slice().sort((a, b) => b.sev - a.sev).slice(0, 2).map(c => c.title) : [];
      momentsUpdate(w); const mo = momentsList(w).slice(0, 2);
      el.innerHTML = '<div class="hint" style="margin:8px 0 3px">How it ended</div>' + (top.length ? `<div class="tale">Deaths in the last two years: ${escapeHtml(top.join(', '))}.</div>` : '') + (cn.length ? `<div class="tale">Still unsettled: ${cn.map(escapeHtml).join('; ')}.</div>` : '') + mo.map(m => `<div class="tale"><span class="hint">${ydTag(m.d)}</span> ${escapeHtml(m.c)}: ${escapeHtml(m.y || m.s)}</div>`).join('') } }
  overSeed(w); $('over').style.display = 'flex';
}

/* ==========================================================================
   v0.47: the ending report for a village that ended (extinct, collapse, absorbed): a banner themed by the cause, the cause in words with what could have been done,
   facts, graphs in four tabs (People, Food and fuel, Deaths by cause, Society) with the turning point marked, and the tales and the council record folded away.
   The cause comes from endingCause(w) (gameover.js): a ranking over the village's own record. Nothing here changes the village.
   ========================================================================== */
const OV_BIG = n => !Number.isFinite(n) ? '–' : n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'k' : n >= 1000 ? (n / 1e3).toFixed(1) + 'k' : String(Math.round(n * 10) / 10);
const OV_TABS = {
  people: { label: 'People', lines: [['pop', 'Population', '#8fd18b'], ['births', 'Births', '#e5c07b'], ['deaths', 'Deaths', '#e06c75']] },
  food: { label: 'Food and fuel', lines: [['food', 'Food', '#e0a458'], ['fuel', 'Fuel', '#6aa7d0'], ['wood', 'Wood', '#b8896a']] },
  deaths: { label: 'Deaths by cause', stack: [['d_age', 'Old age', '#9aa5ae'], ['d_hunger', 'Hunger', '#e0a458'], ['d_cold', 'Cold', '#6a8fd0'], ['d_illness', 'Illness', '#c678dd'], ['d_other', 'Fighting, wolves, sea', '#e07a6a']] },
  society: { label: 'Society', lines: [['mood', 'Mood', '#e5c07b'], ['unity', 'Unity', '#61afef'], ['soldiers', 'Soldiers', '#e06c75'], ['sick', 'Plague', '#c678dd']] }
};
let ovTab = 'people';
/* the banner: one small scene per cause, drawn in code (the victory banner stays as it was) */
function overCauseDraw(c, t, id) {
  const g = c.getContext('2d'), W = c.width, H = c.height, pal = { famine: ['#2b1f14', '#c8873a', '#4a3a22'], cold: ['#0d1a2b', '#6f93b8', '#2a3b52'], disease: ['#1b1626', '#8a6bb0', '#33284a'], war: ['#241313', '#c9552f', '#3a2420'], fire: ['#241313', '#e0782a', '#3a2420'], wild: ['#0f2024', '#4fa3c7', '#1d3a40'], exodus: ['#1a1d26', '#9aa5ae', '#2e3340'], strife: ['#241818', '#c96a6a', '#3a2c2c'], fading: ['#14181e', '#6c7682', '#262d36'], absorbed: ['#1c1424', '#b8484e', '#34253f'] }, P = pal[id] || pal.fading;
  const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, P[0]); sky.addColorStop(1, P[2]); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  g.fillStyle = P[1]; g.globalAlpha = 0.5; g.beginPath(); g.arc(W * 0.78, H * 0.38, id === 'famine' ? 34 : 18, 0, 7); g.fill(); g.globalAlpha = 1;       // a low sun or moon
  g.fillStyle = '#10151a'; g.fillRect(0, H * 0.72, W, H * 0.28);
  for (let i = 0; i < 6; i++) { const x = W * (0.12 + i * 0.13), h = 14 + (i * 7) % 12, lit = id !== 'fading' && id !== 'exodus' && (i + Math.floor(t / 900)) % 5 === 0; g.fillStyle = '#0b0f13'; g.fillRect(x, H * 0.72 - h, 26, h); g.beginPath(); g.moveTo(x - 3, H * 0.72 - h); g.lineTo(x + 13, H * 0.72 - h - 11); g.lineTo(x + 29, H * 0.72 - h); g.fill(); if (lit) { g.fillStyle = P[1]; g.fillRect(x + 10, H * 0.72 - 9, 5, 5) } }
  if (id === 'cold') for (let i = 0; i < 46; i++) { g.fillStyle = 'rgba(235,245,255,.75)'; g.fillRect(((i * 53 + t / 22) % W), ((i * 31 + t / 14) % H), 2, 2) }
  else if (id === 'war' || id === 'fire' || id === 'strife') for (let i = 0; i < 3; i++) { const x = W * (0.2 + i * 0.27); for (let k = 0; k < 9; k++) { const u = ((t / 1400 + k / 9 + i * 0.3) % 1); g.fillStyle = `rgba(${id === 'fire' ? '230,120,40' : '110,100,96'},${0.5 * (1 - u)})`; g.beginPath(); g.arc(x + Math.sin(u * 5 + i) * 9, H * 0.7 - u * H * 0.6, 4 + u * 7, 0, 7); g.fill() } }
  else if (id === 'famine') { for (let k = 0; k < 14; k++) { g.fillStyle = '#3a2f1c'; g.fillRect(8 + k * (W / 14), H * 0.8, W / 14 - 6, 2) } }
  else if (id === 'disease') { for (let i = 0; i < 14; i++) { const u = (t / 2600 + i / 14) % 1; g.fillStyle = `rgba(150,110,190,${0.35 * (1 - u)})`; g.beginPath(); g.arc((i * 71) % W, H * 0.75 - u * H * 0.5, 7 + u * 9, 0, 7); g.fill() } }
  else if (id === 'absorbed') { g.fillStyle = '#5a3a2a'; g.fillRect(W * 0.5, H * 0.14, 2, H * 0.58); const wv = Math.sin(t / 300) * 3; g.fillStyle = P[1]; g.beginPath(); g.moveTo(W * 0.5 + 2, H * 0.16); g.lineTo(W * 0.5 + 46, H * 0.2 + wv); g.lineTo(W * 0.5 + 2, H * 0.32); g.fill() }
  else if (id === 'exodus') { for (let i = 0; i < 5; i++) { const x = (W * 0.3 + i * 22 + t / 40) % W; g.fillStyle = '#0b0f13'; g.fillRect(x, H * 0.72 - 9, 3, 9); g.fillRect(x - 1, H * 0.72 - 13, 5, 4) } }
  const fade = g.createLinearGradient(0, H * 0.6, 0, H); fade.addColorStop(0, 'rgba(18,24,30,0)'); fade.addColorStop(1, 'rgba(18,24,30,.95)'); g.fillStyle = fade; g.fillRect(0, H * 0.6, W, H * 0.4);
}
function overHeroRunCause(id) { cancelAnimationFrame(overAnim); const c = $('over_hero'); const f = t => { if (!overUp || !c || !$('over').classList.contains('lost')) return; overCauseDraw(c, t, id); overAnim = requestAnimationFrame(f) }; overAnim = requestAnimationFrame(f) }
/* the graph of one tab; returns what the tooltip needs */
function overGraph(w, tab, mark) {
  const c = $('over_chart'), g = c.getContext('2d'), S = ST(w), D = S.days || [], T = OV_TABS[tab], W = c.width, H = c.height, padL = 6, padR = 6, padT = 16, padB = 12, n = D.length; g.clearRect(0, 0, W, H);
  const meta = { n, D, series: [], x: i => padL + (n > 1 ? i / (n - 1) : 0) * (W - padL - padR), W, H }; if (n < 2) { g.fillStyle = '#9fb0c0'; g.font = '11px sans-serif'; g.fillText(i18n('Not enough history to draw.'), 8, 20); return meta }
  const arr = id => { const a = S.s[id] || []; return a.length >= n ? a.slice(0, n) : a.concat(Array(n - a.length).fill(0)) }, sm = (a, k) => a.map((_, i) => { let s = 0, m = 0; for (let j = Math.max(0, i - k + 1); j <= i; j++) { s += a[j]; m++ } return s / m });
  g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1; for (let k = 1; k < 4; k++) { const y = padT + (H - padT - padB) * k / 4; g.beginPath(); g.moveTo(padL, y); g.lineTo(W - padR, y); g.stroke() }
  if (T.stack) {
    const ser = T.stack.map(([id, name, col]) => ({ id, name, col, a: sm(arr(id), 6) })), tot = Array(n).fill(0); ser.forEach(s => s.a.forEach((v, i) => tot[i] += v)); const mx = Math.max(1, ...tot), y = v => H - padB - v / mx * (H - padT - padB), acc = Array(n).fill(0);
    ser.forEach(s => { g.fillStyle = s.col; g.globalAlpha = 0.85; g.beginPath(); for (let i = 0; i < n; i++) { const X = meta.x(i), Y = y(acc[i] + s.a[i]); i ? g.lineTo(X, Y) : g.moveTo(X, Y) } for (let i = n - 1; i >= 0; i--) g.lineTo(meta.x(i), y(acc[i])); g.closePath(); g.fill(); s.a.forEach((v, i) => acc[i] += v); meta.series.push({ name: s.name, col: s.col, a: s.a.slice(), max: Math.max(...s.a) }) }); g.globalAlpha = 1;
    meta.note = i18n('Deaths per 4 days, stacked (smoothed)')
  } else for (const [id, name, col] of T.lines) {
    const a = sm(arr(id), id === 'births' || id === 'deaths' ? 6 : 1), mx = Math.max(1e-9, ...a); g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); a.forEach((v, i) => { const X = meta.x(i), Y = H - padB - v / mx * (H - padT - padB); i ? g.lineTo(X, Y) : g.moveTo(X, Y) }); g.stroke(); meta.series.push({ name, col, a, max: Math.max(...a) })
  }
  g.font = '10px sans-serif'; let lx = 6; for (const s of meta.series) { g.fillStyle = s.col; g.fillRect(lx, 4, 8, 8); g.fillStyle = '#c4ccd3'; const t = `${i18n(s.name)} (${i18n('max')} ${OV_BIG(s.max)})`; g.fillText(t, lx + 11, 12); lx += 22 + g.measureText(t).width }
  if (mark && mark.day) { let bi = 0, bd = 1e9; D.forEach((d, i) => { const q = Math.abs(d - mark.day); if (q < bd) { bd = q; bi = i } }); const X = meta.x(bi); g.strokeStyle = 'rgba(255,214,120,.85)'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(X, padT); g.lineTo(X, H - padB); g.stroke(); g.setLineDash([]); g.fillStyle = '#ffd678'; g.fillText(i18n('turning point'), Math.min(W - 80, X + 4), padT + 10) }
  g.fillStyle = '#7f8c99'; g.fillText(i18n('Year') + ' 1', 6, H - 2); const ye = Math.floor((D[n - 1] - 1) / (CFG.DPS * 4)) + 1, tx = i18n('Year') + ' ' + ye; g.fillText(tx, W - 6 - g.measureText(tx).width, H - 2);
  return meta;
}
/* v0.50 (#284): the victory tiers the village reached, one line each with the year, for the ending report (the stars lines are left out where the victory screen already says them) */
const achTierUi = (w, noStars) => typeof achGot !== 'function' ? [] : achGot(w).filter(g => { const a = ACH_BY[g.id]; return a && (a.tier || g.id === 'second_stars') && !(noStars && /stars/.test(g.id)) }).map(g => i18n('{name}, year {n}.', { name: i18n(ACH_BY[g.id].name), n: g.year }));
function overLossShow(w, o, s) {
  const ex = o.kind === 'extinct', ab = o.kind === 'absorbed', ec = endingCause(w), tx = endingText(ec), el = $('over'); el.classList.remove('win'); el.classList.add('lost');
  $('over_kicker').textContent = i18n('Game over');
  $('over_title').textContent = ab ? i18n('Absorbed by a rival') : ex ? i18n('The village is empty') : i18n('The village could not go on');
  $('over_text').textContent = (ex && o.last ? lastVillagerLine(o) + ' ' : '') + (ab ? i18n('{name} took the village.', { name: o.by }) + ' ' : '') + i18n('It lasted {y} years, with at most {p} people.', { y: s.years, p: OV_BIG(s.peakPop) });
  $('over_cont').title = i18n('Keep watching what is left');
  const turning = ec.turning ? i18n('The village peaked at {p} people in year {y}; from then on it shrank.', { p: OV_BIG(ec.turning.pop), y: ec.turning.year }) : '';
  $('over_cause').innerHTML = `<div class="ovwhy"><div class="sech2">${i18n('Why it ended')}</div><div class="ovcause">${escapeHtml(tx.title)}</div><div>${escapeHtml(tx.what)}</div>${tx.also.length ? `<div class="hint" style="margin-top:4px">${i18n('Also')}: ${tx.also.map(escapeHtml).join(', ')}.</div>` : ''}${turning ? `<div class="hint" style="margin-top:4px">${escapeHtml(turning)}</div>` : ''}</div><div class="ovcould"><div class="sech2">${i18n('What could have been done')}</div><div>${escapeHtml(tx.could)}</div></div>`;
  const cr0 = typeof councilRecord === 'function' && w.concerns ? councilRecord(w) : null;
  const rows = [[i18n('Lived'), s.years + ' ' + i18n('years')], [i18n('Largest village'), OV_BIG(s.peakPop)], [i18n('Born'), OV_BIG(s.born)], [i18n('Died'), OV_BIG(s.died)], [i18n('Technologies'), s.techs]];
  if (cr0 && cr0.total) rows.push([i18n('Council'), cr0.title + (cr0.rating === null ? '' : ' · ' + Math.round(100 * cr0.rating) + '%'), i18n('{a} concerns answered, {b} eased on their own, {c} ended badly.', { a: cr0.n.answered, b: cr0.n.eased, c: cr0.n.bad })]);       // v0.51 (#310): the Council record is one more fact, its counts in the tooltip
  $('over_facts').innerHTML = rows.map(([k, v, tip]) => `<div${tip ? ` title="${escapeHtml(tip)}"` : ''}><b>${escapeHtml(String(v))}</b><span class="hint">${k}</span></div>`).join('');
  $('over_tabs').innerHTML = Object.keys(OV_TABS).map(k => `<button data-ovtab="${k}" class="${k === ovTab ? 'on' : ''}">${i18n(OV_TABS[k].label)}</button>`).join('');
  let meta = overGraph(w, ovTab, ec.turning); const draw = () => { meta = overGraph(w, ovTab, ec.turning); $('over_tip').textContent = meta.note || '' };
  $('over_tabs').onclick = e => { const b = e.target.closest('[data-ovtab]'); if (!b) return; ovTab = b.dataset.ovtab; for (const x of $('over_tabs').children) x.classList.toggle('on', x === b); draw() }; draw();
  const cv = $('over_chart'); cv.onmousemove = cv.ontouchmove = ev => { const r = cv.getBoundingClientRect(), pt = ev.touches ? ev.touches[0] : ev; if (!meta.n || meta.n < 2) return; const i = Math.max(0, Math.min(meta.n - 1, Math.round(((pt.clientX - r.left) / r.width * meta.W - 6) / (meta.W - 12) * (meta.n - 1)))), y = Math.floor((meta.D[i] - 1) / (CFG.DPS * 4)) + 1; $('over_tip').textContent = `${i18n('Year')} ${y}: ` + meta.series.map(q => `${i18n(q.name)} ${OV_BIG(q.a[i])}`).join(' · ') }; cv.onmouseleave = () => { $('over_tip').textContent = meta.note || '' };
  momentsUpdate(w); const tl = topTales(w, 6), mo = momentsList(w).slice(0, 3), cr = typeof councilRecord === 'function' && w.concerns ? councilRecord(w) : null;
  $('over_tales').innerHTML = (tl.length || mo.length) ? `<details class="cnsec"><summary class="cnsecsum">${i18n('Tales from the village')}</summary>${tl.map(t => `<div class="tale"><span class="hint">${i18n('Year')} ${t.year}</span> ${escapeHtml(t.text)}</div>`).join('')}${mo.map(m => `<div class="tale"><span class="hint">${ydTag(m.d)}</span> ${escapeHtml(m.c)}: ${escapeHtml(m.y || m.s)}</div>`).join('')}</details>` : '';
  $('over_rec').innerHTML = '';
  { const tl = achTierUi(w, false); if (tl.length) $('over_rec').innerHTML += `<div class="hint" style="margin-top:6px">${tl.map(escapeHtml).join(' ')}</div>` }
  $('over_why').innerHTML = ''; overHeroRunCause(ec.primary.id); overCauseDraw($('over_hero'), 0, ec.primary.id);
}
