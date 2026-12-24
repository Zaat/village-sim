/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* overui.js — the end screen (v0.35): what the village was, how it ended, and a choice to carry on or begin again */
let overUp = false, overAnim = 0;
/* v0.56 (#372): each winning screen has its own picture. 'home': the flight, the landing and a flag; 'alone': the base lit up system by system; 'big': a town under its own sky; 'tech': the stars joined up */
function heroStars(g, W, H, t) { for (let i = 0; i < 70; i++) { const X = (i * 149.3) % W, Y = (i * 37.7) % H, a = 0.35 + 0.65 * Math.abs(Math.sin(t / 700 + i)); g.fillStyle = `rgba(255,244,214,${a * 0.8})`; g.fillRect(X, Y, i % 9 === 0 ? 2 : 1, i % 9 === 0 ? 2 : 1) } }
function heroSparks(g, x, y, t, n, r) { for (let i = 0; i < n; i++) { const u = ((t / 1400) + i / n) % 1, an = i * 2.4; g.fillStyle = `rgba(255,${210 + (i % 3) * 20},${120 + (i % 4) * 30},${1 - u})`; g.fillRect(x + Math.cos(an) * r * u, y + Math.sin(an) * r * 0.7 * u + u * u * 8, 2, 2) } }
function heroFlag(g, x, y, t, k) { if (k <= 0) return; g.fillStyle = '#e6e9ee'; g.fillRect(x, y - 24 * k, 2, 24 * k); g.fillStyle = '#f2cf6b'; const w = 16 * k, dy = Math.sin(t / 260) * 1.5; g.beginPath(); g.moveTo(x + 2, y - 24 * k); g.lineTo(x + 2 + w, y - 21 * k + dy); g.lineTo(x + 2, y - 15 * k); g.fill() }
function heroFade(g, W, H) { const f = g.createLinearGradient(0, H * 0.72, 0, H); f.addColorStop(0, 'rgba(18,26,36,0)'); f.addColorStop(1, 'rgba(18,26,36,.92)'); g.fillStyle = f; g.fillRect(0, H * 0.72, W, H * 0.28) }
function heroGround(g, W, H, t) {
  const col = world && world.space && world.space.colonies.find(q => q.id === STAGE.cid), P = csBody(col && (col.body || world.space.body));
  const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, `rgb(${P.top})`); sky.addColorStop(1, `rgb(${P.bot})`); g.fillStyle = sky; g.fillRect(0, 0, W, H); heroStars(g, W, H * 0.45, t);
  const q = g.createRadialGradient(W * 0.86, H * 0.16, 1, W * 0.88, H * 0.2, 13); q.addColorStop(0, '#9fd8a0'); q.addColorStop(1, '#24557a'); g.fillStyle = q; g.beginPath(); g.arc(W * 0.88, H * 0.2, 12, 0, 7); g.fill();       // home, far away
  g.fillStyle = P.g2; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 40) g.lineTo(x, H * 0.56 + 9 * Math.sin(x / 57)); g.lineTo(W, H); g.fill();
  g.fillStyle = P.g1; g.fillRect(0, H * 0.66, W, H * 0.34);
}
function heroDome(g, x, y, r, lit, glass) { g.fillStyle = '#2b3140'; g.beginPath(); g.arc(x, y, r + 2, Math.PI, 0); g.fill(); g.fillStyle = lit ? glass : '#8a93a2'; g.beginPath(); g.arc(x, y, r, Math.PI, 0); g.fill(); g.fillStyle = lit ? '#ffe9a0' : '#4a5366'; for (let i = -r + 6; i < r - 4; i += 9) g.fillRect(x + i, y - 7, 4, 4) }
function overHeroDraw(c, t) {
  const g = c.getContext('2d'), W = c.width, H = c.height, kind = STAGE.kind; g.clearRect(0, 0, W, H);
  if (kind === 'alone' || kind === 'big') {
    heroGround(g, W, H, t); const y = H * 0.76, big = kind === 'big', on = big ? 9 : Math.floor(t / 450);
    if (big) for (let i = 0; i < 11; i++) { const x = 70 + i * 48, h = 20 + (i * 29) % 34; g.fillStyle = '#2b3140'; g.fillRect(x, y - h - 8, 18, h); for (let j = y - h - 3; j < y - 14; j += 8) { g.fillStyle = (i + Math.round(j)) % 3 ? '#ffe9a0' : '#6fb7e0'; g.fillRect(x + 4, j, 3, 3); g.fillRect(x + 11, j, 3, 3) } }
    heroDome(g, W * 0.3, y, 34, on > 0, '#bfe4f2'); heroDome(g, W * 0.46, y, 24, on > 1, '#8fd18b'); heroDome(g, W * 0.6, y, 30, on > 2, '#bfe4f2');
    for (let i = 0; i < 4; i++) { const x = W * 0.68 + i * 20; g.fillStyle = '#2b3140'; g.fillRect(x + 7, y - 8, 2, 8); g.fillStyle = on > 3 ? '#4d78c8' : '#5a6070'; g.fillRect(x, y - 18, 16, 10) }
    g.fillStyle = '#e6e9ee'; g.fillRect(W * 0.17, y - 30, 3, 30); g.fillStyle = on > 4 && Math.floor(t / 500) % 2 ? '#ff7a5a' : '#6a4a4a'; g.fillRect(W * 0.17 - 1, y - 34, 5, 5);
    if (big) { heroFlag(g, W * 0.1, y, t, 1.4); heroSparks(g, W * 0.2, H * 0.22, t, 28, 44); heroSparks(g, W * 0.74, H * 0.3, t + 500, 24, 38); heroSparks(g, W * 0.5, H * 0.14, t + 900, 20, 30) }
  } else {
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#050a18'); sky.addColorStop(1, '#1a2a48'); g.fillStyle = sky; g.fillRect(0, 0, W, H); heroStars(g, W, H, t);
    if (kind === 'tech') {
      const N = [[320, 120], [250, 92], [390, 92], [190, 66], [290, 56], [350, 56], [450, 66], [140, 34], [230, 28], [320, 20], [410, 28], [500, 34]], up = [-1, 0, 0, 1, 1, 2, 2, 3, 3, 4, 6, 6], shown = t / 220;
      N.forEach(([x, y], i) => { if (i > shown) return; if (up[i] >= 0) { g.strokeStyle = 'rgba(242,207,107,.45)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(...N[up[i]]); g.lineTo(x, y); g.stroke() } g.fillStyle = '#ffe9a0'; g.shadowColor = '#ffd36b'; g.shadowBlur = 8 + 4 * Math.sin(t / 300 + i); g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); g.shadowBlur = 0 });
    } else {
      const planet = (x, y, r, a, b, rim) => { const q = g.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = rim; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke() };
      planet(W * 0.14, H * 1.02, 74, '#6fb86a', '#1d4a3a', 'rgba(150,220,255,.55)'); planet(W * 0.84, H * 0.56, 40, '#e9a25a', '#6b2f2a', 'rgba(255,214,150,.6)');
      g.strokeStyle = 'rgba(255,232,170,.35)'; g.setLineDash([3, 5]); g.lineWidth = 1.5; g.beginPath(); g.moveTo(W * 0.2, H * 0.68); g.quadraticCurveTo(W * 0.5, H * 0.02, W * 0.82, H * 0.29); g.stroke(); g.setLineDash([]);
      const u = Math.min(1, t / 2600), a = 1 - u, px = a * a * W * 0.2 + 2 * u * a * W * 0.5 + u * u * W * 0.82, py = a * a * H * 0.68 + 2 * u * a * H * 0.02 + u * u * H * 0.29;
      g.fillStyle = '#fff6d6'; g.shadowColor = '#ffd36b'; g.shadowBlur = 12; g.beginPath(); g.arc(px, py, 3, 0, 7); g.fill(); g.shadowBlur = 0;
      if (u >= 1) { heroFlag(g, W * 0.85, H * 0.3, t, Math.min(1, (t - 2600) / 600)); heroSparks(g, W * 0.86, H * 0.2, t, 18, 46) }
    }
  }
  heroFade(g, W, H);
}
function overHeroRun() { cancelAnimationFrame(overAnim); const c = $('over_hero'); let t0 = null; const f = t => { if (!overUp || !c || !$('over').classList.contains('win')) return; if (t0 === null) t0 = t; overHeroDraw(c, t - t0); overAnim = requestAnimationFrame(f) }; overAnim = requestAnimationFrame(f) }
/* v0.51 (#310): one small muted line, "Seed 123"; clicking it copies the whole world line (version, seed, map and settings) for a bug report or the Seed box */
function overSeed(w) { const el = $('over_line'); el.textContent = i18n('Seed {n}', { n: w.seed }); el.title = i18n('Click to copy the full world line: version, seed, map and settings') }
/* v0.52 (#325): after a win, "Same world again" restarts the game, so it asks twice: the first press changes the label, the second (within a few seconds) does it */
const overWin = () => $('over').classList.contains('win');
function overArm(btn, ask) {
  if (btn._armed) { btn._armed = 0; clearTimeout(btn._t); btn.textContent = btn._label; return true }
  btn._armed = 1; btn._label = btn.textContent; btn.textContent = i18n(ask); btn._t = setTimeout(() => { btn._armed = 0; btn.textContent = btn._label }, 4500); return false;
}
function overInit() {
  const stage = () => $('over').classList.contains('win') && STAGE.kind !== 'big';
  $('over_cont').onclick = () => { const was = stage(); if (world && world.over) world.over.ack = true; overHide(); if (was) setSpeed(STAGE.speed) };       // a stage goes on at the speed it had; after the big victory the game stays paused
  $('over_visit').onclick = () => { const was = stage(), cid = STAGE.cid; if (world && world.over) world.over.ack = true; overHide(); try { openColony(cid); if (was) setSpeed(STAGE.speed) } catch (e) { dbgNote('colony', e) } };       // v0.52 (#325): the colony is the main attraction after a win
  $('over_share').onclick = () => { try { overShare() } catch (e) { dbgNote('share', e) } };
  $('over_again').onclick = () => { if (overWin() && !overArm($('over_again'), 'Really start over? The village is kept as the Backup')) return; const w = world; overHide(); const size = Object.keys(MAP_SIZES).find(k => MAP_SIZES[k].dims[0] === CFG.W && MAP_SIZES[k].dims[1] === CFG.H) || 'standard', s = w.settings || {}; newWorld(w.seed, { type: w.arch, size, hardship: s.hardship, phil: s.philosophy, open: s.openKnowledge, genV: genVOf(s) }) };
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
/* v0.56 (#372, #325): victory in stages. A screen pauses the game when a colony is founded (after its film), when it first stands on its own, when it becomes independent (the big victory) and when every
   technology is known. What is already true when a world is opened is not shown again: nothing is stored in the world, only a change seen while playing counts. */
const STAGE = { w: null, seen: {}, kind: null, cid: 0, speed: 1 };
function stageNow(w) {
  const S = w.space, cs = S ? S.colonies : [], a = cs.find(c => c.ssEver || c.state === 'self-sufficient');
  return { home: cs.length ? cs[0].id : 0, alone: a ? a.id : 0, tech: typeof achGot === 'function' && achGot(w).some(g => g.id === 'all_knowledge') ? 1 : 0 };
}
/* true while the launch film is playing or about to */
const filmPending = w => typeof CS !== 'undefined' && (CS.on || !!(w.space && w.space.l && w.space.l.some(L => L.k === 'colony' && !CS.seen.has(L.k + ':' + L.tick))));
function stageCheck() {
  const w = world; if (!w) return;
  if (STAGE.w !== w) { STAGE.w = w; STAGE.seen = stageNow(w); return }
  if (overUp || (typeof tt !== 'undefined' && tt) || filmPending(w)) return;
  const n = stageNow(w), kind = ['home', 'alone', 'tech'].find(k => n[k] && !STAGE.seen[k]); if (!kind) return;
  STAGE.seen[kind] = n[kind]; if (w.over && w.over.kind !== 'victory') return;
  overUp = true; STAGE.speed = speed > 0 ? speed : 1; setSpeed(0); try { winShow(w, kind, kind === 'tech' ? 0 : n[kind]) } catch (e) { dbgNote('stage', e); overHide() }
}
/* the parts only a winning screen has */
function winParts(on) { for (const id of ['over_time', 'over_tip2', 'over_prog', 'over_share']) { const el = $(id); if (el) el.style.display = on ? '' : 'none' } }
/* what a stage screen says about the colony: the three steps to victory, the bar for the next one, the five systems, and the rival */
function stageCard(w, c) {
  const done = c.ind >= 1 ? 3 : c.ind !== undefined || c.state === 'self-sufficient' ? 2 : 1, step = (l, i) => `<span class="${i < done ? 'done' : i === done ? 'next' : ''}">${i < done ? '✓ ' : ''}${i18n(l)}</span>`;
  const icon = { air: '💨', water: '💧', food: '🌾', power: '⚡', work: '🔧' }, sys = c.sys ? COLSYS.map(k => `<span class="${c.sys[k].brk || k === colWorst(c) ? 'down' : 'lit'}">${icon[k] || ''} ${i18n(COLSYS_NAME[k])}</span>`).join('') : '';
  const R = w.space.rival, rv = !R ? '' : i18n(R.state === 'won' ? '{name} is independent' : R.state === 'failed' ? 'The colony of {name} failed' : R.state === 'retry' ? '{name} is trying again' : '{name} has a colony too', { name: R.name });
  return `<div class="steps">${['Founded', 'Stands on its own', 'Independent'].map(step).join('<i></i>')}</div>${colProgressHtml(c)}<div class="sysrow">${sys}</div>${rv ? `<div class="hint">${escapeHtml(rv)}</div>` : ''}`;
}
/* one winning screen: 'home', 'alone', 'tech' are stages along the way, 'big' is the victory with its timeline and tales */
function winShow(w, kind, cid) {
  const big = kind === 'big', o = w.over, S = w.space, s = statsSummary(w), col = kind !== 'tech' && S && (S.colonies.find(c => c.id === cid) || (o && S.colonies.find(c => c.name === o.colony)) || S.colonies[0]), el = $('over');
  STAGE.kind = kind; STAGE.cid = col ? col.id : 0; el.classList.remove('lost'); el.classList.add('win');
  const where = col ? colBodyLabel(col) : '';
  const T = {
    home: ['A new colony', 'A second home', () => [i18n('{name} is founded on {where}', { name: col.name, where }), i18n('Goal: independence. First it must run air, water, food, power and a workshop by itself')]],
    alone: ['A milestone', 'Standing on its own', () => [i18n('{name} runs all five systems by itself', { name: col.name }), i18n('Keep all five running, with food stored, until the Independence bar is full. That wins the game')]],
    tech: ['A milestone', 'All knowledge', () => [i18n('Every craft and science is known')]],
    big: [o && o.second ? 'Second to the stars' : 'First to the stars', 'A new world', () => [i18n('{name} is independent after {n} years', { name: o.colony, n: o.year - o.founded }), i18n("You've won. {name} is only getting started", { name: o.colony })].concat(o.second ? [i18n('{name} got there first', { name: o.rival })] : [])]
  }[kind];
  $('over_kicker').textContent = i18n(T[0]); $('over_title').textContent = i18n(T[1]); $('over_cause').innerHTML = '';
  $('over_text').innerHTML = T[2]().map(escapeHtml).join('<br>');
  const people = big ? o.pop : col ? Math.round(col.pop) : w.pop, ships = [i18n('Ships'), (S && S.launched) || 1];
  const rows = kind === 'tech' ? [[i18n('People'), people, 1], [i18n('Age'), i18n('{n} years', { n: Math.floor(s.years) })], [i18n('Technologies'), s.techs]]
    : big ? [[i18n('Colonists'), people, 1], [i18n('Age'), i18n('{n} years', { n: Math.floor(s.years) })], [i18n('Peak people'), Math.round(s.peakPop)], ships]
      : [[i18n('Colonists'), people, 1], [i18n('Since first rocket'), i18n('{n} years', { n: Math.max(0, w.year - ((S.m.rocket && S.m.rocket.year) || w.year)) })], ships];
  $('over_facts').innerHTML = rows.map(([k, v, gold]) => `<div${gold ? ' class="gold"' : ''}><b>${escapeHtml(String(v))}</b><span class="hint">${k}</span></div>`).join('');
  $('over_facts').style.setProperty('--n', rows.length); winParts(true); $('over_prog').innerHTML = !big && col ? stageCard(w, col) : ''; if (big || !col) $('over_prog').style.display = 'none';
  $('over_time').style.display = big ? 'block' : 'none'; $('over_tip2').style.display = big ? '' : 'none'; if (big) winTimeline(w);
  const tales = big ? winTales(w, 6) : null; $('over_tales').classList.add('two'); $('over_tales').innerHTML = tales ? tales.map(t => `<div class="tale"><span class="hint">Y${t.year}</span> <b>${escapeHtml(i18n(t.title))}</b></div>`).join('') : '';
  $('over_why').innerHTML = ''; $('over_rec').textContent = '';
  if (big && col) {       // v0.56 (#388): how the colony got there
    const al = achGot(w).find(g => g.id === 'alone'), more = [[i18n('Years to stand alone'), al ? Math.max(0, al.year - col.year) : '–'], [i18n('Supply ships'), col.sent || 0], [i18n('People lost'), Math.round(col.lost || 0)], [i18n('Finds'), (col.disc || []).length], [i18n('Born in the village'), w.births]];
    $('over_why').innerHTML = `<div class="morerow">${more.map(([k, v]) => `<span><b>${v}</b> ${k}</span>`).join('')}</div>`;
  }
    $('over_visit').style.display = col ? '' : 'none'; $('over_again').style.display = 'none'; $('over_new').style.display = big ? '' : 'none';
  $('over_cont').textContent = i18n(big ? 'Keep watching' : 'Continue'); $('over_cont').classList.toggle('on', !col); $('over_visit').classList.toggle('on', !!col); $('over_cont').classList.remove('quietbtn'); $('over_cont').title = '';
  overSeed(w); el.style.display = 'flex'; overHeroRun();
}
/* the timeline of the whole run: the village's people below, the colonies above, and up to eight turning points */
function timelineData(w) {
  const S = w.space, Y = Math.max(2, w.year), D = ST(w).days || [], P = ST(w).s.pop || [], vill = D.map((d, i) => [1 + (d - 1) / 32, P[i] || 0]);
  const cols = S ? S.colonies.filter(c => c.state !== 'lost').slice(0, 3).map(c => ({ name: c.name, from: c.year, now: Math.round(c.pop), pts: [[c.year, SPACE.crew]].concat((c.yr && c.yr.length ? c.yr : (c.hist || []).map(h => [1 + (h.d - 1) / 32, h.p])).filter(p => p[0] > c.year && p[0] < Y), [[Y, c.pop]]) })) : [];
  const marks = [[1, i18n('The village is founded'), -1]], lane = name => cols.findIndex(q => q.name === name);
  if (S && S.m.rocket) marks.push([S.m.rocket.year, i18n('First rocket'), -1]); if (S && S.m.crew) marks.push([S.m.crew.year, i18n('First crew in orbit'), -1]);
  if (S) S.colonies.forEach(c => { if (lane(c.name) >= 0) marks.push([c.year, i18n('{name} is founded on {where}', { name: c.name, where: colBodyLabel(c) }), lane(c.name)]) });
  const al = typeof achGot === 'function' && achGot(w).find(g => g.id === 'alone'); if (al) marks.push([al.year, i18n('A colony stands on its own'), 0]);
  if (w.over && w.over.kind === 'victory') marks.push([w.over.year, i18n('{name} is independent', { name: w.over.colony }), Math.max(0, lane(w.over.colony))]);
  for (const t of winTales(w, 6) || []) { if (marks.length >= 9) break; if (marks.every(m => Math.abs(m[0] - t.year) >= Y / 14)) marks.push([t.year, i18n(t.title), -1]) }
  return { years: Y, vill, cols, marks };
}
/* one compact chart: the village's people as a green area, each colony as a gold line over it from its founding (its own scale, so the key gives the numbers), dots on the turning points */
const WIN_GOLD = ['#f2cf6b', '#6fb7e0', '#e58f6a'];
function winTimeline(w) {
  const c = $('over_time'), g = c.getContext('2d'), W = c.width, H = c.height, D = timelineData(w), pad = 10, top = 22, base = H - 16, X = y => pad + (y - 1) / Math.max(1, D.years - 1) * (W - 2 * pad);
  const vmx = Math.max(10, ...D.vill.map(p => p[1])), cmx = Math.max(60, ...D.cols.flatMap(q => q.pts.map(p => p[1]))) * 1.1;
  const yAt = (pts, mx, year) => { let i = pts.findIndex(p => p[0] >= year); if (i < 0) i = pts.length - 1; const a = pts[Math.max(0, i - 1)]; if (!a) return base; const b = pts[i] || a, k = b[0] > a[0] ? Math.max(0, Math.min(1, (year - a[0]) / (b[0] - a[0]))) : 0; return base - (a ? a[1] + (b[1] - a[1]) * k : 0) / mx * (base - top) };
  const path = (pts, mx) => { g.beginPath(); pts.forEach(([y, v], i) => { const x = X(y), q = base - v / mx * (base - top); i ? g.lineTo(x, q) : g.moveTo(x, q) }) };
  g.clearRect(0, 0, W, H); g.font = '11px sans-serif';
  if (D.vill.length > 1) { path(D.vill, vmx); g.strokeStyle = '#8fd18b'; g.lineWidth = 2; g.stroke(); g.lineTo(X(D.vill[D.vill.length - 1][0]), base); g.lineTo(X(D.vill[0][0]), base); g.closePath(); g.fillStyle = 'rgba(143,209,139,.14)'; g.fill() }
  D.cols.forEach((q, i) => { path(q.pts, cmx); g.strokeStyle = WIN_GOLD[i]; g.lineWidth = 2; g.stroke(); g.lineTo(X(q.pts[q.pts.length - 1][0]), base); g.lineTo(X(q.pts[0][0]), base); g.closePath(); g.fillStyle = WIN_GOLD[i] + '24'; g.fill() });
  g.strokeStyle = 'rgba(255,255,255,.15)'; g.lineWidth = 1; g.beginPath(); g.moveTo(pad, base + .5); g.lineTo(W - pad, base + .5); g.stroke();
  let x = pad; for (const [col, text] of [['#8fd18b', villageName(w) + ' ' + w.pop]].concat(D.cols.map((q, i) => [WIN_GOLD[i], q.name + ' ' + q.now]))) { g.fillStyle = col; g.fillRect(x, 7, 8, 8); g.fillStyle = '#c3ccd6'; g.fillText(text, x + 12, 15); x += 28 + g.measureText(text).width }
  const dots = D.marks.map(([y, text, l]) => ({ x: X(y), y: l >= 0 && D.cols[l] ? yAt(D.cols[l].pts, cmx, y) : yAt(D.vill, vmx, y), col: l >= 0 && D.cols[l] ? WIN_GOLD[l] : '#8fd18b', year: Math.floor(y), text }));
  for (const d of dots) { g.fillStyle = '#10151a'; g.strokeStyle = d.col; g.lineWidth = 2; g.beginPath(); g.arc(d.x, d.y, 3.5, 0, 7); g.fill(); g.stroke() }
  g.fillStyle = '#7f8c99'; g.fillText('Y1', pad, H - 3); const end = 'Y' + D.years; g.fillText(end, W - pad - g.measureText(end).width, H - 3);
  const tip = $('over_tip2'), rest = i18n('Point at a dot to see what happened'); tip.textContent = rest;
  c.onmousemove = c.onpointerdown = ev => { const r = c.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * W, y = (ev.clientY - r.top) / r.height * H; let best = null, bd = 16; for (const d of dots) { const q = Math.hypot(d.x - x, d.y - y); if (q < bd) { bd = q; best = d } } tip.textContent = best ? `Y${best.year} · ${best.text}` : rest }; c.onmouseleave = () => { tip.textContent = rest };
}
/* Share: the screen as one picture (title, numbers, timeline), handed to the device's share menu, or saved where there is none */
function sharePicture() {
  const W = 640, big = STAGE.kind === 'big', hero = $('over_hero'), time = $('over_time'), lines = $('over_text').innerText.split('\n'), rows = [...$('over_facts').children].map(d => [d.querySelector('b').textContent, d.querySelector('span').textContent]);
  const th = big ? time.height + 14 : 0, c = document.createElement('canvas'); c.width = W; c.height = 150 + 74 + lines.length * 20 + 78 + th + 30; const g = c.getContext('2d');
  g.fillStyle = '#121a24'; g.fillRect(0, 0, W, c.height); g.drawImage(hero, 0, 0, W, 150); g.textAlign = 'center';
  g.fillStyle = '#f2cf6b'; g.font = 'bold 32px sans-serif'; g.fillText($('over_title').textContent.toUpperCase(), W / 2, 190); g.fillStyle = '#d9dfe5'; g.font = '14px sans-serif'; lines.forEach((t, i) => g.fillText(t, W / 2, 218 + i * 20));
  let y = 214 + lines.length * 20; rows.forEach(([v, k], i) => { const x = W / rows.length * (i + 0.5); g.fillStyle = '#fff'; g.font = 'bold 22px sans-serif'; g.fillText(v, x, y + 30); g.fillStyle = '#9fb0c0'; g.font = '10px sans-serif'; g.fillText(k.toUpperCase(), x, y + 48) });
  y += 70; if (big) { g.drawImage(time, (W - time.width) / 2, y); y += th }
  g.fillStyle = '#7f8b97'; g.font = '11px sans-serif'; g.fillText('Village Sim · ' + i18n('Seed {n}', { n: world.seed }), W / 2, c.height - 10);
  return c;
}
function overShare() {
  const name = 'village-victory-y' + world.year + '.png';
  sharePicture().toBlob(async bl => {
    if (!bl) return;
    try { const file = new File([bl], name, { type: 'image/png' }); if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return } } catch (e) { if (e && e.name === 'AbortError') return }
    try { if (typeof DL !== 'undefined' && DL) { await DL.save({ filename: name, data: bl }); return } } catch (e) { dbgNote('share', e) }
    const a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  });
}
function overCheck() {
  { const mb = $('menuBtn'); if (mb) mb.classList.toggle('ended', !!(world && world.over && world.over.ack)) }       // v0.49 (#251): after 'Keep watching' the menu stays marked, so a new world is one click away
  if (!world || !world.over || world.over.ack || overUp) { stageCheck(); return }
  if (world.over.kind === 'victory' && filmPending(world)) return;
  overUp = true; setSpeed(0); const w = world, o = w.over, s = statsSummary(w), ex = o.kind === 'extinct', win = o.kind === 'victory';
  if (!win) { winParts(false); $('over_again').style.display = $('over_new').style.display = ''; $('over_visit').style.display = 'none'; $('over_again').classList.add('on'); $('over').classList.remove('win'); try { overLossShow(w, o, s); overSeed(w); $('over').style.display = 'flex'; return } catch (e) { console.error(e); $('over').classList.remove('lost') } }       // v0.47: the ending report; the older plain text below is the fallback if it ever fails
  if (win) { winShow(w, 'big', o.cid); return }
  overPlain(w, o, s, ex);
}
/* the older plain ending, used only if the ending report ever fails */
function overPlain(w, o, s, ex) {
  winParts(false); $('over').classList.remove('lost', 'win'); $('over_kicker').textContent = ''; $('over_title').textContent = ex ? 'The village is empty' : 'The village could not go on';
  $('over_text').textContent = ex ? (o.last ? `${o.last} was the last. ` : '') + `No one is left. It lasted ${s.years} years.` : `The village ends in year ${o.year}.`;
  $('over_facts').innerHTML = ''; $('over_tales').innerHTML = ''; $('over_why').innerHTML = ''; $('over_rec').textContent = ''; overSeed(w); $('over').style.display = 'flex';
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
