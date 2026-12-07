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
function overInit() {
  $('over_cont').onclick = () => { if (world && world.over) world.over.ack = true; overHide() };
  $('over_again').onclick = () => { const w = world; overHide(); const size = Object.keys(MAP_SIZES).find(k => MAP_SIZES[k].dims[0] === CFG.W && MAP_SIZES[k].dims[1] === CFG.H) || 'standard', s = w.settings || {}; newWorld(w.seed, { type: w.arch, size, hardship: s.hardship, phil: s.philosophy, open: s.openKnowledge }) };
  $('over_new').onclick = () => { overHide(); if (world && world.over) world.over.ack = true; nwOpen() };
  $('over_copy').onclick = () => { try { navigator.clipboard.writeText(worldLine(world)); $('over_copy').textContent = 'Copied' } catch (e) { } };
}
function overHide() { overUp = false; cancelAnimationFrame(overAnim); $('over').style.display = 'none' }
function overCheck() {
  if (!world || !world.over || world.over.ack || overUp) return;
  overUp = true; setSpeed(0); const w = world, o = w.over, s = statsSummary(w), ex = o.kind === 'extinct', win = o.kind === 'victory';
  $('over').classList.toggle('win', win); $('over_kicker').textContent = win ? i18n('Mission accomplished') : '';
  $('over_cont').title = win ? i18n('Keep watching: the village and its colony carry on') : 'Keep watching what is left'; $('over_title').textContent = win ? i18n('A new world') : ex ? 'The village is empty' : 'The village could not go on';
  $('over_text').textContent = win ? i18n('{name} has {pop} people and feeds itself, on another world. The colony was founded in year {f} and this is year {y}: the village has made a second home among the stars. You may keep watching both.', { name: o.colony, pop: o.pop, f: o.founded, y: o.year }) : ex ? (o.last ? `${o.last} was the last. ` : '') + `No one is left. It lasted ${s.years} years, and ${s.born} children were born in that time.` : `Only ${o.left.length === 1 ? o.left[0] : o.left.join(', ')} remained for a whole month, too few to farm, build or raise children. The village ends in year ${o.year}.`;
  const cl = win && w.space ? w.space.colonies.filter(c => c.state !== 'lost') : [], rows = win ? [[i18n('People on the new world'), o.pop, 1], [i18n('Years to stand alone'), o.year - o.founded, 1], [i18n('Ships sent'), (w.space && w.space.launched) || 1], [i18n('Village age'), `${s.years} years`], [i18n('Largest village'), `${s.peakPop}`], [i18n('Technologies'), s.techs]] : [['Lasted', `${s.years} years`], ['Largest', `${s.peakPop} people`], ['Born / died', `${s.born} / ${s.died}`], ['Era', AGES[techEra(w)]], ['Technologies', s.techs], ['Great works', s.projects || 0]];
  $('over_facts').innerHTML = rows.map(([k, v, gold]) => win ? `<div${gold ? ' class="gold"' : ''}><b>${escapeHtml(String(v))}</b><span class="hint">${k}</span></div>` : `<div><span class="hint">${k}</span><b>${escapeHtml(String(v))}</b></div>`).join('');
  if (win) overHeroRun();
  const c = $('over_chart'), g = c.getContext('2d'), S = ST(w), a = S.s.pop || []; g.clearRect(0, 0, c.width, c.height);
  if (a.length > 1) { const mx = Math.max(10, ...a); g.strokeStyle = '#8fd18b'; g.lineWidth = 2; g.beginPath(); a.forEach((p, i) => { const X = 2 + i / (a.length - 1) * (c.width - 4), Y = c.height - 4 - p / mx * (c.height - 10); i ? g.lineTo(X, Y) : g.moveTo(X, Y) }); g.stroke(); g.fillStyle = '#c4ccd3'; g.font = '10px sans-serif'; g.fillText('population, peak ' + mx, 4, 11) }
  { const tl = topTales(w, 6), el = $('over_tales'); if (el) el.innerHTML = tl.length ? (win ? '<div class="sech2">' + i18n('Tales from the village') + '</div>' : '<div class="hint" style="margin:8px 0 3px">Tales from the village</div>') + tl.map(t => `<div class="tale"><span class="hint">Year ${t.year}</span> ${escapeHtml(t.text)}</div>`).join('') : '' }
  { const cr = typeof councilRecord === 'function' && w.concerns ? councilRecord(w) : null, el = $('over_rec'); if (el) el.textContent = cr && cr.total ? 'Council record: ' + cr.title + (cr.rating === null ? '' : ' (' + Math.round(100 * cr.rating) + '%)') + '. ' + cr.n.answered + ' concerns answered, ' + cr.n.eased + ' eased on their own, ' + cr.n.bad + ' ended badly.' : '' }
  { const el = $('over_why'); if (el && win) { const S = w.space, cs = S ? S.colonies.filter(c => c.state !== 'lost').map(c => `${escapeHtml(c.name)}: ${Math.round(c.pop)} people`) : []; const md = [i18n('Founded in year {a}; {b} years to stand alone.', { a: o.founded, b: o.year - o.founded })]; if (S && S.launched > 1) md.push(i18n('{a} ships sent in all; colonies lost: {b}.', { a: S.launched, b: S.failed })); if (cs.length > 1) md.push(i18n('Now: {list}.', { list: cs.join(', ') })); if (S && S.rival) md.push(i18n('{name} had a colony of its own from year {n}.', { name: escapeHtml(S.rival.name), n: S.rival.year }));
    el.innerHTML = `<div class="sech2">${i18n('The way here')}</div><div class="medals">${md.map(m => `<span class="medal">${m}</span>`).join('')}</div>` } else if (el) {       // v0.43: an honest ending: what the last years looked like, in the village's own record
      const yr = w.year, d = {}; for (const y of [yr - 1, yr]) for (const k in (w.dyr[y] || {})) if (DEATH_KINDS[k]) d[k] = (d[k] || 0) + w.dyr[y][k];
      const top = Object.keys(d).sort((a, b) => d[b] - d[a]).filter(k => d[k] > 0).slice(0, 3).map(k => `${d[k]} ${DEATH_KINDS[k].label.toLowerCase()}`);
      const cn = w.concerns && w.concerns.list ? w.concerns.list.slice().sort((a, b) => b.sev - a.sev).slice(0, 2).map(c => c.title) : [];
      momentsUpdate(w); const mo = momentsList(w).slice(0, 2);
      el.innerHTML = '<div class="hint" style="margin:8px 0 3px">How it ended</div>' + (top.length ? `<div class="tale">Deaths in the last two years: ${escapeHtml(top.join(', '))}.</div>` : '') + (cn.length ? `<div class="tale">Still unsettled: ${cn.map(escapeHtml).join('; ')}.</div>` : '') + mo.map(m => `<div class="tale"><span class="hint">${ydTag(m.d)}</span> ${escapeHtml(m.s)}</div>`).join('') } }
  $('over_line').textContent = worldLine(w); $('over_copy').textContent = 'Copy world line'; $('over').style.display = 'flex';
}
