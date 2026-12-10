/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   concernsui.js (v0.24.1, states in 0.24.2a): the Concerns badge, panel and toasts.
   The badge sits in the date bar and counts what worries the village. Clicking
   it (or a toast) opens a panel with each concern, its cause, and the
   responses the player may try. Critical concerns also raise a toast that stays
   until it is dismissed or the trouble passes, and may pause the game or slow
   it to 1× (a setting, off by default). Reads world.concerns only.
   ========================================================================== */
const ALERT_KEY = 'villagesim.alerts';
const alertPrefs = { mode: 'off', toasts: true, smart: false, follow: 'auto' };
try { Object.assign(alertPrefs, JSON.parse(localStorage.getItem(ALERT_KEY) || '{}')) } catch (e) { }
const saveAlertPrefs = () => { try { localStorage.setItem(ALERT_KEY, JSON.stringify(alertPrefs)) } catch (e) { } };
const cnUI = { open: false, sig: '', toasts: new Map(), dismissed: new Set(), note: '' };
const cnYear = d => 'Year ' + (Math.floor((d - 1) / (CFG.DPS * 4)) + 1);
const costText = c => c ? Object.entries(c).filter(([, n]) => n > 0).map(([k, n]) => n + ' ' + k).join(', ') : '';

function concernsInit() {
  $('hudConcern').onclick = () => toggleConcerns();
  $('cnClose').onclick = () => toggleConcerns(false);
  $('alertMode').value = alertPrefs.mode; $('alertToasts').checked = alertPrefs.toasts;
  $('alertSmart').checked = !!alertPrefs.smart; $('alertSmart').onchange = e => { alertPrefs.smart = e.target.checked; saveAlertPrefs(); clearToasts() };
  $('alertMode').onchange = e => { alertPrefs.mode = e.target.value; saveAlertPrefs() };
  $('followMode').value = alertPrefs.follow || 'auto'; $('followMode').onchange = e => { alertPrefs.follow = e.target.value; saveAlertPrefs() };
  $('alertToasts').onchange = e => { alertPrefs.toasts = e.target.checked; saveAlertPrefs(); if (!alertPrefs.toasts) clearToasts() };
  $('cnBody').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.resp) { cnUI.note = respondText(world, b.dataset.resp, b.dataset.key); cnUI.sig = ''; renderConcerns(true) }
    else if (b.dataset.loc) { const [x, y] = b.dataset.loc.split(',').map(Number); R.cam.x = (x + 0.5) * CFG.T; R.cam.y = (y + 0.5) * CFG.T; clampCam(); if (typeof toggleConcerns === 'function' && window.innerWidth < 700) toggleConcerns(false) }
    else if (b.dataset.mute) { muteConcern(world, b.dataset.mute, CFG.DPS * 4); cnUI.sig = ''; renderConcerns(true) }
  });
  $('toasts').addEventListener('click', e => {
    const t = e.target.closest('.toast'); if (!t) return; const id = +t.dataset.id;
    if (e.target.closest('.tx')) { cnUI.dismissed.add(id); removeToast(id) } else toggleConcerns(true);
  });
}
function toggleConcerns(on) {
  cnUI.open = on === undefined ? !cnUI.open : on; $('concernPanel').style.display = cnUI.open ? '' : 'none'; cnUI.sig = ''; cnUI.note = '';
  if (cnUI.open) { for (const id of [...cnUI.toasts.keys()]) { cnUI.dismissed.add(id); removeToast(id) } renderConcerns(true) }
}
function removeToast(id) { const el = cnUI.toasts.get(id); if (el) { el.remove(); cnUI.toasts.delete(id) } }
function clearSingles() { for (const id of [...cnUI.toasts.keys()]) if (id !== -1) removeToast(id) }
function clearToasts() { for (const id of [...cnUI.toasts.keys()]) removeToast(id) }
function smartOn() { return alertPrefs.smart && world && ((typeof speed === 'number' && speed >= 30) || world.pop >= 1000) }
/* v0.43 (#199): one grouped notice that is rewritten as concerns come and go (the worst one named first) */
function groupToast() {
  const C = world.concerns, list = C ? C.list.filter(c => c.sev >= 2 && !(C.muted[c.key] > world.day)).sort((a, b) => b.sev - a.sev) : []; const id = -1;
  if (cnUI.open || cnUI.dismissed.has(id) || !list.length) { removeToast(id); return }
  let el = cnUI.toasts.get(id); if (!el) { el = document.createElement('div'); el.className = 'toast crit'; el.dataset.id = id; $('toasts').appendChild(el); cnUI.toasts.set(id, el) }
  el.innerHTML = `<button class="tx" title="Dismiss">✕</button><b>${list.length === 1 ? escapeHtml(list[0].title) : list.length + ' critical concerns'}</b><div>${list.length === 1 ? escapeHtml(list[0].text) : escapeHtml(list.slice(0, 3).map(c => c.title).join(' · ')) + (list.length > 3 ? ' · and ' + (list.length - 3) + ' more' : '')}</div><div class="hint">Click to see what can be done</div>`;
}
/* v0.43 (#218): a finished concern says so, and why, for a few seconds; the Settled list keeps it afterwards */
let settleN = 0;
function settledToast(d) {
  const id = -1000 - (settleN++), el = document.createElement('div'); el.className = 'toast ok'; el.dataset.id = id;
  el.innerHTML = `<button class="tx" title="Dismiss">✕</button><b>✓ ${escapeHtml(d.title)}</b><div>${escapeHtml(settleWhy(d).replace(/^./, m => m.toUpperCase()))}${d.days ? ' · ' + d.days + ' day' + (d.days === 1 ? '' : 's') : ''}</div>`;
  while ([...cnUI.toasts.keys()].filter(k => k <= -1000).length >= 2) removeToast([...cnUI.toasts.keys()].find(k => k <= -1000));
  $('toasts').appendChild(el); cnUI.toasts.set(id, el); setTimeout(() => removeToast(id), 12000);
}
function addToast(c) {
  if (!alertPrefs.toasts || cnUI.open || cnUI.dismissed.has(c.id)) return; if (smartOn()) { clearSingles(); groupToast(); return } removeToast(-1); removeToast(c.id);
  while (cnUI.toasts.size >= 3) removeToast(cnUI.toasts.keys().next().value);
  const el = document.createElement('div'); el.className = 'toast crit'; el.dataset.id = c.id;
  el.innerHTML = `<button class="tx" title="Dismiss">✕</button><b>${escapeHtml(c.title)}</b><div>${escapeHtml(c.text)}</div><div class="hint">Click to see what can be done</div>`;
  $('toasts').appendChild(el); cnUI.toasts.set(c.id, el);
}
/* called when a world is adopted: show what is already critical, announce nothing new */
function concernsReset() {
  clearToasts(); cnUI.dismissed.clear(); cnUI.sig = ''; cnUI.note = '';
  const C = world.concerns; if (!C) return; C.pending.length = 0; if (C.done) C.done.length = 0;
  for (const c of C.list) if (c.sev >= 2 && !(C.muted[c.key] > world.day)) addToast(c);
}
function ordersLine(w) {
  const O = w.concerns ? w.concerns.orders : {}, bits = [['ration', 'Rationing'], ['food', 'More hands on food'], ['fuel', 'More hands on firewood'], ['stone', 'More hands on stone'], ['allhands', 'All hands']].filter(([k]) => (O[k] || 0) > w.day).map(([k, n]) => `${n} until day ${O[k]}`);
  return bits.length ? `<div class="cnorders">Orders in force: ${bits.join(' · ')}</div>` : '';
}
/* v0.42 Orders panel: every order the council can be given, always at hand; open by default only when little else is going on */
function ordersPanel(w, nOpen) {
  const adv = orderAdvice(w), rows = ORDER_IDS.map(id => { const r = RESPONSES[id], st = responseState(w, id); return `<div class="cnord${adv && adv.id === id ? ' adv' : ''}">${respButton(w, id, '')}<small class="hint">${escapeHtml(r.blurb)}</small></div>` }).join('');
  return `<details id="cnOrders" class="cnorders2" style="margin-top:8px"${cnUI.ordersOpen == null ? (nOpen < 3 ? ' open' : '') : (cnUI.ordersOpen ? ' open' : '')}><summary class="hint">Orders${adv ? ' · suggested: <b style="color:var(--ink)">' + escapeHtml(RESPONSES[adv.id].label) + '</b>' : ''}</summary>${adv ? `<div class="hint">${escapeHtml(adv.why)}</div>` : ''}${rows}</details>`;
}
function respButton(w, id, key) {
  const s = responseState(w, id), why = s.wait ? `ready in ${s.wait} day${s.wait === 1 ? '' : 's'}` : s.why, cost = costText(s.cost);
  return `<button data-resp="${id}" data-key="${escapeHtml(key)}" ${s.ok ? '' : 'disabled'} title="${escapeHtml(s.blurb + (cost ? ' Costs ' + cost + '.' : ''))}">${escapeHtml(s.label)}${cost && s.ok ? `<small> · ${escapeHtml(cost)}</small>` : ''}${why ? `<small> · ${escapeHtml(why)}</small>` : ''}</button>`;
}
const STATE_NAME = { attention: 'Needs your attention', responding: 'Responding', easing: 'Easing', failed: "Didn't work" };
const cnBar = (f, cls) => `<div class="cnbar ${cls || ''}"><i style="width:${Math.round(clamp(f, 0, 1) * 100)}%"></i></div>`;
function actHtml(w, a) {
  const live = actLive(w, a);
  if (a.status === 'council') return `<div class="cnact"><span>${escapeHtml(a.label)}</span><small>council deciding…</small></div>`;
  if (a.status === 'declined') return `<div class="cnact off"><span>${escapeHtml(a.label)}</span><small>council declined, day ${a.at}</small></div>`;
  if (a.status === 'lapsed') return `<div class="cnact off"><span>${escapeHtml(a.label)}</span><small>no answer</small></div>`;
  const left = Math.max(0, a.until - w.day), f = (w.day - a.start) / Math.max(1, a.until - a.start);
  return live ? `<div class="cnact"><span>${escapeHtml(a.label)}${a.status === 'heeded' ? ' <small>(council agreed)</small>' : ''}</span>${cnBar(f, 'act')}<small>${left} day${left === 1 ? '' : 's'} left</small></div>`
    : `<div class="cnact off"><span>${escapeHtml(a.label)}</span><small>ended, day ${a.until}</small></div>`;
}
function concernHtml(w, c) {
  const st = concernState(w, c), acts = (c.acts || []).slice(-4), arrow = st.trend > 0 ? '▲ worsening' : st.trend < 0 ? '▼ easing' : '● steady';
  const free = (c.fix || []).filter(id => !st.live.some(a => a.id === id)), btns = free.map(id => respButton(w, id, c.key)).join('') + `${c.at ? `<button data-loc="${c.at.x},${c.at.y}" title="Centre the map on this">Locate</button>` : ''}<button data-mute="${escapeHtml(c.key)}" title="Hide this concern for a year">Mute</button>`;
  const last = acts[acts.length - 1], note = st.state === 'failed' ? `<div class="cnfail">${escapeHtml(last.label)} ${last.status === 'declined' ? 'was declined' : last.status === 'lapsed' ? 'got no answer' : 'has ended'}, and the trouble remains. Try something else.</div>` : '';
  return `<div class="cn ${c.sev >= 2 ? 'crit' : 'watch'} st-${st.state}"><div class="cnh"><b>${escapeHtml(c.title)}</b>${c.urgent ? '<span class="pill urgent">Urgent</span>' : ''}<span class="pill">${c.sev >= 2 ? 'Critical' : 'Watch'}</span><span class="spill">${STATE_NAME[st.state]}</span></div>
    <div class="cnm">${cnBar(st.frac, st.trend < 0 ? 'ease' : st.trend > 0 ? 'worse' : '')}<small>${arrow}</small></div>
    <div>${escapeHtml(c.text)}</div><div class="hint">${escapeHtml(c.why || '')} · since ${cnYear(c.since)}, day ${c.since}</div>${c.adv ? `<div class="hint">Research that could help: <b>${escapeHtml(c.adv.name)}</b> (about ${c.adv.cost} points).</div>` : ''}${note}
    ${acts.map(a => actHtml(w, a)).join('')}
    ${st.state === 'responding' && free.length > 2 ? `<details class="cnmore" data-key="${escapeHtml(c.key)}"${cnUI.more && cnUI.more.has(c.key) ? ' open' : ''}><summary class="hint">More responses</summary><div class="cnr">${btns}</div></details>` : `<div class="cnr">${btns}</div>`}</div>`;
}
/* v0.40 council record: title, rating, counts and the stories behind them */
const CN_OUT = { answered: 'answered', eased: 'eased on its own', bad: 'ended badly' };
function recordHtml(w) {
  const r = councilRecord(w); if (!r.total) return '';
  const pct = r.rating === null ? 0 : Math.round(100 * r.rating), col = r.rating === null ? '#5a6672' : r.rating >= 0.68 ? '#8fd18b' : r.rating >= 0.5 ? '#e0c25c' : '#e07a5a';
  const line = e => e ? `${escapeHtml(e.t.toLowerCase())} (${cnYear(e.d)})` : '';
  return `<details class="cnrec" style="margin-top:8px"><summary class="hint">Council record: <b style="color:var(--ink)">${escapeHtml(r.title)}</b>${r.rating === null ? '' : ' · ' + pct + '%'}</summary>
    <div class="cnbar" style="margin:6px 0"><i style="width:${pct}%;background:${col}"></i></div>
    <div class="hint">${r.n.answered} answered · ${r.n.eased} eased on their own · ${r.n.bad} ended badly · ${r.open} open. ${r.got} of ${r.poss} points.</div>
    ${r.best ? `<div class="hint">Best: ${line(r.best)}.</div>` : ''}${r.worst ? `<div class="hint">Worst: ${line(r.worst)}.</div>` : ''}${r.longest && r.longest.days >= 24 ? `<div class="hint">Longest: ${line(r.longest)}, ${r.longest.days} days.</div>` : ''}</details>`;
}
function renderConcerns(force) {
  const w = world, C = w && w.concerns; if (!C) return;
  const list = openConcerns(w), crit = list.filter(c => c.sev >= 2).length, hb = $('hudConcern');
  hb.style.display = ''; hb.textContent = '⚑ ' + list.length; hb.classList.toggle('crit', crit > 0); hb.classList.toggle('urgent', list.some(c => c.urgent)); const need = list.filter(c => { const k = concernState(w, c).state; return k === 'attention' || k === 'failed' }).length; hb.classList.toggle('calm', list.length > 0 && !need); hb.title = list.length ? `${list.length} concern${list.length === 1 ? '' : 's'}${crit ? ', ' + crit + ' critical' : ''}${need ? ', ' + need + ' need attention' : ', all being handled'}` : 'No concerns. Click for orders';
  while (C.pending.length) {
    const p = C.pending.shift(); cnUI.dismissed.delete(p.id); if (!list.some(c => c.id === p.id)) continue; addToast(p);
    if (typeof tt !== 'undefined' && tt) continue;                                   // a fast-forward test is running
    if (alertPrefs.mode === 'pause' && speed > 0) setSpeed(0); else if (alertPrefs.mode === 'slow' && speed > 1) setSpeed(1);
  }
  for (const id of [...cnUI.toasts.keys()]) if (id > 0 && !list.some(c => c.id === id && c.sev >= 2)) removeToast(id);
  while (C.done && C.done.length) { const d = C.done.shift(); if (!cnUI.open && alertPrefs.toasts && !(typeof tt !== 'undefined' && tt)) settledToast(d) }
  if (alertPrefs.toasts && smartOn()) { clearSingles(); groupToast() } else removeToast(-1);
  if (!cnUI.open) return;
  const pnl = $('concernPanel'), held = !!(pnl && pnl.matches && pnl.matches(':hover'));       // while the pointer is over the list, only a real change redraws it (the day count would otherwise rebuild it every moment at fast speeds and swallow clicks)
  if (!held || cnUI.dk == null) cnUI.dk = Math.floor(w.day / 4);
  const sig = cnUI.dk + '|' + list.map(c => c.id + ':' + c.sev + ':' + (held ? '' : c.text.length) + ':' + (c.acts || []).map(a => a.status).join('')).join(',') + '|' + C.hist.length + '|' + cnUI.note;
  if (!force && sig === cnUI.sig) return; cnUI.sig = sig;
  const fresh = C.hist.filter(h => w.day - h.end <= 16).map(h => `<div class="cn done"><b>${h.out === 'bad' ? '✗' : '✓'} ${escapeHtml(h.title)}</b> <span class="hint">${escapeHtml(settleWhy(h))} · day ${h.end}${h.days ? ' · lasted ' + h.days + 'd' : ''}${h.pts ? ' · ' + h.pts + ' pt' + (h.pts === 1 ? '' : 's') : ''}</span></div>`).join(''), hist = C.hist.slice(0, 8).map(h => `<div class="hint">${cnYear(h.end)}: ${escapeHtml(h.title.toLowerCase())} — ${escapeHtml(settleWhy(h))} (day ${h.since} to ${h.end})</div>`).join('');
  const keep = pnl ? pnl.scrollTop : 0;
  $('cnBody').innerHTML = (cnUI.note ? `<div class="cnnote">${escapeHtml(cnUI.note)}</div>` : '') + ordersLine(w)
    + (list.length ? list.sort((a, b) => b.sev - a.sev || a.since - b.since || a.id - b.id).map(c => concernHtml(w, c)).join('') : '<div class="hint" style="padding:6px 0">Nothing worries the village right now. It watches its population, food, firewood, stone and metal, and the unity of its people and outposts.</div>')
    + ordersPanel(w, list.length) + fresh + recordHtml(w) + (hist ? `<details id="cnHist" style="margin-top:8px"${cnUI.histOpen ? ' open' : ''}><summary class="hint">Settled recently</summary>${hist}</details>` : '');
  const hd = $('cnHist'); if (hd) hd.ontoggle = () => { cnUI.histOpen = hd.open };
  for (const d of document.querySelectorAll('#cnBody .cnmore')) d.ontoggle = () => { cnUI.more = cnUI.more || new Set(); d.open ? cnUI.more.add(d.dataset.key) : cnUI.more.delete(d.dataset.key) };
  const od = $('cnOrders'); if (od) od.ontoggle = () => { cnUI.ordersOpen = od.open };
  if (pnl) pnl.scrollTop = keep;       // a refresh keeps the reader's place
}
