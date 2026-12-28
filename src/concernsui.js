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
const alertPrefs = { mode: 'auto', toasts: true, smart: false, follow: 'auto', ach: true };
try { Object.assign(alertPrefs, JSON.parse(localStorage.getItem(ALERT_KEY) || '{}')) } catch (e) { }
const saveAlertPrefs = () => { try { localStorage.setItem(ALERT_KEY, JSON.stringify(alertPrefs)) } catch (e) { } };
const cnUI = { open: false, detOpen: new Set(), sig: '', toasts: new Map(), dismissed: new Set(), note: '' };
const cnYear = d => 'Y' + (Math.floor((d - 1) / (CFG.DPS * 4)) + 1);       // v0.53 (#346)
const costText = c => c ? Object.entries(c).filter(([, n]) => n > 0).map(([k, n]) => n + ' ' + k).join(', ') : '';


/* v0.47 (#237): small drawn icons for orders and concerns (16 px, strokes in the text colour, no image files) */
const IC = {
  ration: '<path d="M2 7h12a6 6 0 0 1-12 0z"/><path d="M6 3c0 1 1 1 1 2M10 3c0 1 1 1 1 2"/>',
  hands_food: '<path d="M8 15V5M8 7L5 5M8 7l3-2M8 10L5 8M8 10l3-2M8 5V1"/>',
  hands_fuel: '<path d="M3 13l8-8M9 3l4 4-2 2-4-4z"/>',
  hands_stone: '<path d="M2 14l7-7M3 5c3-3 8-3 11 0M10 6l3 3"/>',
  hands_build: '<path d="M2 8l6-5 6 5M4 7v7h8V7M7 14v-4h2v4"/>',
  allhands: '<circle cx="5" cy="5" r="2"/><circle cx="11" cy="5" r="2"/><path d="M1 14c0-3 2-4 4-4s4 1 4 4M7 14c0-3 2-4 4-4s4 1 4 4"/>',
  prospect: '<circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14"/>',
  feast: '<path d="M8 1c1 3 4 4 4 8a4 4 0 0 1-8 0c0-2 1-3 2-4 0 2 1 2 1 1 0-2 0-3 1-5z"/>',
  muster: '<path d="M2 6v4h3l6 3V3L5 6z"/><path d="M13 6c1 1 1 3 0 4"/>',
  fortify: '<path d="M4 14V5h8v9M3 5V2h2v2h2V2h2v2h2V2h2v3M7 14v-3h2v3"/>',
  buy_peace: '<circle cx="8" cy="8" r="6"/><path d="M5.5 8h5M8 5.5v5"/>',
  build_defences: '<path d="M1 4h14v9H1zM1 8.5h14M5 4v4.5M10 4v4.5M7.5 8.5V13"/>',
  nudge_family: '<path d="M8 14C3 10 2 7 2 5a3 3 0 0 1 6-1 3 3 0 0 1 6 1c0 2-1 5-6 9z"/>',
  nudge_work: '<path d="M3 13l6-6M7 3h4l2 2-2 2-1-1-3 1z"/>',
  nudge_ease: '<path d="M8 2v12M3 14h10M3 5h10M3 5l-2 5a2 2 0 0 0 4 0zM13 5l-2 5a2 2 0 0 0 4 0z"/>',
  nudge_reconcile: '<path d="M1 8l3-3 4 2 4-2 3 3-3 3-2-1-2 2-2-2-2 1z"/>',
  d_strong: '<path d="M2 13h12M3 13V6l5-4 5 4v7M3 9.5h10M6.5 13V9.5M9.5 9.5V6"/>', d_quick: '<path d="M2 8l6-5 6 5M4 7v7h8V7M9 7l-2 3h2.4l-2 3"/>',
  pin: '<path d="M8 14.5C5 11 3.5 9 3.5 6.5a4.5 4.5 0 0 1 9 0C12.5 9 11 11 8 14.5z"/><circle cx="8" cy="6.5" r="1.6"/>', mute: '<path d="M8 2.2a3.8 3.8 0 0 0-3.8 3.8v3l-1.2 2h10l-1.2-2V6A3.8 3.8 0 0 0 8 2.2zM6.6 13a1.4 1.4 0 0 0 2.8 0M2 14L14 2"/>',
  shield: '<path d="M8 1l6 2v5c0 3-3 6-6 7-3-1-6-4-6-7V3z"/>', drop: '<path d="M8 1c3 4 5 6 5 9a5 5 0 0 1-10 0c0-3 2-5 5-9z"/>',
  flag: '<path d="M3 15V2M3 3h9l-2 3 2 3H3"/>', bell: '<path d="M8 2a4 4 0 0 0-4 4v3l-1 2h10l-1-2V6a4 4 0 0 0-4-4zM6.5 13a1.5 1.5 0 0 0 3 0"/>',
  limit: '<circle cx="8" cy="8" r="6"/><path d="M4.8 8h6.4"/>',
  download: '<path d="M8 2v8M4.5 7L8 10.5 11.5 7M2.5 13.5h11"/>', overwrite: '<path d="M2.5 2.5h9l2 2v9h-11zM5 2.5v3.5h5V2.5M5 13.5v-4h6v4"/>', rename: '<path d="M3 13l.6-3L10.5 3.1a1.4 1.4 0 0 1 2 2L5.6 12.4z"/>', trash: '<path d="M3 4.5h10M6.5 4.5V2.8h3v1.7M4.3 4.5l.6 9h6.2l.6-9M6.8 7v4M9.2 7v4"/>',
  gear: '<circle cx="8" cy="8" r="2.5"/><path d="M8 1v2.5M8 12.5V15M1 8h2.5M12.5 8H15M3 3l1.8 1.8M11.2 11.2L13 13M13 3l-1.8 1.8M4.8 11.2L3 13"/>', check: '<path d="M3 8.5l3.2 3.2L13 4.5"/>'
};
const icon = (k, px) => `<svg class="ic" viewBox="0 0 16 16" width="${px || 16}" height="${px || 16}" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k] || IC.bell}</svg>`;
function concernIconKey(c) {
  const k = String(c.key || ''); return /^pop/.test(k) ? 'allhands' : /^food|farm|hunger/.test(k) ? 'hands_food' : /^fuel/.test(k) ? 'feast' : /^wood|timber/.test(k) ? 'hands_fuel' : /^(stone|metal|iron|coal)/.test(k) ? 'hands_stone' : /house|bed|home|shelter/.test(k) ? 'hands_build'
    : /^(defence|army|absorb)/.test(k) ? 'shield' : /faction|unity|strife|civil/.test(k) ? 'nudge_ease' : /plague|fever|sick/.test(k) ? 'drop' : /^outpost/.test(k) ? 'flag' : 'bell';
}

function concernsInit() {
  $('hudConcern').onclick = () => toggleConcerns();
  $('cnClose').onclick = () => toggleConcerns(false);
  $('alertMode').value = alertPrefs.mode || 'auto'; $('alertToasts').checked = alertPrefs.toasts;
  $('alertSmart').checked = !!alertPrefs.smart; $('alertSmart').onchange = e => { alertPrefs.smart = e.target.checked; saveAlertPrefs(); clearToasts() };
  $('alertMode').onchange = e => { alertPrefs.mode = e.target.value; saveAlertPrefs() };
  $('followMode').value = alertPrefs.follow || 'auto'; $('followMode').onchange = e => { alertPrefs.follow = e.target.value; saveAlertPrefs() };
  $('alertAch').checked = alertPrefs.ach !== false; $('alertAch').onchange = e => { alertPrefs.ach = e.target.checked; saveAlertPrefs() };
  $('alertToasts').onchange = e => { alertPrefs.toasts = e.target.checked; saveAlertPrefs(); if (!alertPrefs.toasts) clearToasts() };
  $('cnBody').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.resp) { cnUI.note = respondText(world, b.dataset.resp, b.dataset.key); cnUI.sig = ''; renderConcerns(true) }
    else if (b.dataset.loc) { const [x, y] = b.dataset.loc.split(',').map(Number); { const cg = { ...R.cam }; R.cam.x = (x + 0.5) * CFG.T; R.cam.y = (y + 0.5) * CFG.T; clampCam(); camFrom(cg) } try { const t = b.dataset.locb ? world.buildings.get(+b.dataset.locb) : b.dataset.loco && world.out ? world.out.list.find(o => String(o.id) === b.dataset.loco) : null; if (t) { selected = t; follow = false; showTab('village'); updateUI() } } catch (e) { } if (typeof toggleConcerns === 'function' && window.innerWidth < 700) toggleConcerns(false) }
    else if (b.dataset.limgot) { if (world.concerns.limit) world.concerns.limit.got = true; cnUI.sig = ''; renderConcerns(true) }
    else if (b.dataset.mute) { muteConcern(world, b.dataset.mute, CFG.DPS * 4); cnUI.sig = ''; renderConcerns(true) }
  });
  $('toasts').addEventListener('click', e => {
    const t = e.target.closest('.toast'); if (!t) return; const id = +t.dataset.id;
    if (e.target.closest('.tx')) { cnUI.dismissed.add(id); removeToast(id) } else toggleConcerns(true);
  });
}
function toggleConcerns(on) {
  cnUI.open = on === undefined ? !cnUI.open : on; $('concernPanel').style.display = cnUI.open ? '' : 'none'; cnUI.sig = ''; cnUI.note = '';
  if (cnUI.open) { for (const id of [...cnUI.toasts.keys()]) { cnUI.dismissed.add(id); removeToast(id) } document.querySelectorAll('#toasts .toast.ach').forEach(e => e.remove()); renderConcerns(true) }       // v0.50: achievement notices give way too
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
  const bits = ['ration', 'hands_food', 'hands_fuel', 'hands_stone', 'hands_build', 'allhands', 'muster', 'fortify', 'prospect', 'save_colony', 'feast', 'd_strong', 'd_quick'].filter(id => orderLeft(w, id) > 0).map(id => `${escapeHtml(RESPONSES[id].label)} (${orderLeft(w, id)}d)`);
  return bits.length ? `<div class="cnorders">${icon('check', 12)} In force: ${bits.join(' · ')}</div>` : '';
}
/* v0.50 (#291): the limit card, muted and without fix buttons: what is holding the village back, then what could change it. "Got it" folds it to one line. */
const LIMIT_SHORT = { land: 'no room to build', wood: 'short of timber', order: 'held back by order', research: 'needs research', age: 'needs research' };       // v0.52: said in words, not one bare word
function limitHtml(w) {
  const L = w.concerns && w.concerns.limit; if (!L) return '';
  const title = i18n(`${L.size} is not expanding`);
  if (L.got) return `<details class="cnlim folded"><summary>${icon('limit', 15)}<b>${escapeHtml(title)}</b><small>${escapeHtml(i18n(LIMIT_SHORT[L.id] || ''))}</small></summary><div>${escapeHtml(L.text)}</div><div class="hint">${escapeHtml(L.todo)}</div></details>`;
  return `<div class="cnlim"><div class="cnh">${icon('limit', 16)}<b>${escapeHtml(title)}</b></div><div>${escapeHtml(L.text)}</div><div class="hint">${escapeHtml(L.todo)}</div><div class="cnr"><button data-limgot="1">${i18n('Got it')}</button></div></div>`;
}
/* v0.42 Orders panel (v0.47: closed by default, grouped, labelled as controls). Gentle also names the one order it suggests; harder levels do not. */
const ORDER_GROUPS = [['Work and food', ['ration', 'hands_food', 'hands_fuel', 'hands_stone', 'hands_build', 'allhands', 'prospect', 'feast']], ['Defence', ['muster', 'fortify', 'buy_peace', 'build_defences']], ['Ask the council', ['nudge_family', 'nudge_work', 'nudge_ease', 'nudge_reconcile']], ['The colony ship', ['build_launch', 'save_colony', 'ship_now']]];       // v0.51 (#306): the last group shows only once rocketry is known
function ordersPanel(w, nOpen) {
  { const D = ORDER_GROUPS[1][1], on = calToRebuild(w) > 0 || calOrder(w, 'd_strong') || calOrder(w, 'd_quick'), i = D.indexOf('d_strong'); if (on && i < 0) D.push('d_strong', 'd_quick'); else if (!on && i >= 0) D.splice(i, 2) }       // v0.59: listed only while something has to be rebuilt
  const gentle = hardOf(w).name === 'Gentle', adv = gentle ? orderAdvice(w) : null;
  const rows = ORDER_GROUPS.filter(([g]) => g !== 'The colony ship' || w.has('rocketry')).map(([g, ids]) => `<div class="cnogrp">${escapeHtml(g)}</div>` + ids.map(id => { const r = RESPONSES[id], left = orderLeft(w, id); return `<div class="cnord${adv && adv.id === id ? ' adv' : ''}">${respButton(w, id, '')}<small class="hint">${left ? '<b class="cnon">in force, ' + left + ' day' + (left === 1 ? '' : 's') + ' left</b> · ' : ''}${escapeHtml(r.blurb)}</small></div>` }).join('')).join('');
  return `<details id="cnOrders" class="cnorders2"${cnUI.ordersOpen ? ' open' : ''}><summary class="cnordsum">${icon('gear', 15)}<span>Give an order</span>${adv ? `<small>suggested: ${escapeHtml(RESPONSES[adv.id].label)}</small>` : ''}</summary>${adv ? `<div class="hint">${escapeHtml(adv.why)}</div>` : ''}${rows}</details>`;
}
function respButton(w, id, key, big) {
  const s = responseState(w, id), why = s.wait ? `ready in ${s.wait} day${s.wait === 1 ? '' : 's'}` : s.why, cost = costText(s.cost);
  const tip = escapeHtml(s.blurb + (cost ? ' Costs ' + cost + '.' : '') + (why ? ' (' + why + ')' : ''));
  return `<button class="oib${big ? ' big' : ''}" data-resp="${id}" data-key="${escapeHtml(key)}" ${s.ok ? '' : 'disabled'} title="${tip}">${icon(id, big ? 26 : 16)}<span class="oil">${escapeHtml(s.label)}${cost && s.ok ? `<small>${escapeHtml(cost)}</small>` : ''}${s.ok && RESPONSES[id].gist ? `<small>${escapeHtml(RESPONSES[id].gist)}</small>` : ''}${why ? `<small>${escapeHtml(why)}</small>` : ''}</span></button>`;
}
const STATE_NAME = { attention: 'Needs your attention', responding: 'Responding', easing: 'Easing', failed: "Didn't work" };
const cnBar = (f, cls) => `<div class="cnbar ${cls || ''}"><i style="width:${Math.round(clamp(f, 0, 1) * 100)}%"></i></div>`;
function actHtml(w, a) {
  const live = actLive(w, a);
  if (a.status === 'council') return `<div class="cnact"><span>${escapeHtml(a.label)}</span><small>council deciding…</small></div>`;
  if (a.status === 'declined') return `<div class="cnact off"><span>${escapeHtml(a.label)}</span><small>council declined, ${ydTag(a.at)}</small></div>`;
  if (a.status === 'lapsed') return `<div class="cnact off"><span>${escapeHtml(a.label)}</span><small>no answer</small></div>`;
  const left = Math.max(0, a.until - w.day), f = (w.day - a.start) / Math.max(1, a.until - a.start);
  return live ? `<div class="cnact"><span>${escapeHtml(a.label)}${a.status === 'heeded' ? ' <small>(council agreed)</small>' : ''}</span>${cnBar(f, 'act')}<small>${left} day${left === 1 ? '' : 's'} left</small></div>`
    : `<div class="cnact off"><span>${escapeHtml(a.label)}</span><small>ended, ${ydTag(a.until)}</small></div>`;
}
/* v0.51 (#308): the tries on one concern. A try still running shows its bar; the ones that ended fold into one line per order ("Ask: less leisure ×3 · last ended day 8205") so a long fight with one problem stays short. */
function actsHtml(w, acts, skip) {
  const run = a => actLive(w, a) || a.status === 'council', live = acts.filter(a => run(a) && !(skip || []).includes(a.id)), done = acts.filter(a => !run(a)), groups = new Map();       // a try already shown as an "in force" chip is not shown twice
  for (const a of done) { const g = groups.get(a.label) || { n: 0, a }; g.n++; g.a = a; groups.set(a.label, g) }
  const folded = [...groups.values()].map(({ n, a }) => `<div class="cnact off"><span>${escapeHtml(a.label)}${n > 1 ? ' ×' + n : ''}</span><small>${a.status === 'declined' ? 'council declined' : a.status === 'lapsed' ? 'no answer' : 'last ended'}, day ${a.status === 'declined' || a.status === 'lapsed' ? a.at : a.until}</small></div>`).join('');
  return folded + live.map(a => actHtml(w, a)).join('');
}
function concernHtml(w, c) {
  const st = concernState(w, c), acts = c.acts || [], arrow = st.trend > 0 ? '▲ worsening' : st.trend < 0 ? '▼ easing' : '';
  const gentle = hardOf(w).name === 'Gentle', fits = (c.fix || []).filter(id => RESPONSES[id]), inForce = fits.filter(id => orderLeft(w, id) > 0);
  const chips = inForce.map(id => `<span class="cnchip" title="${escapeHtml(RESPONSES[id].blurb)}">${icon('check', 12)} ${escapeHtml(RESPONSES[id].label)} · ${orderLeft(w, id)}d left</span>`).join('');
  const free = fits.filter(id => !inForce.includes(id)).sort((a, b) => responseState(w, b).ok - responseState(w, a).ok);       // v0.51 (#307): a button that cannot be pressed now stays on the card, greyed, with the reason (it used to vanish while a try on it was live)
  const pick = gentle ? (free.find(id => responseState(w, id).ok) || free[0]) : null, TWO = ['d_quick', 'd_strong'], shown = gentle ? (pick ? (TWO.includes(pick) ? free.filter(id => TWO.includes(id)) : [pick]) : []) : free.slice(0, 3);
  const side = `${c.at && !(typeof viewCol !== 'undefined' && viewCol) ? `<button data-loc="${c.at.x},${c.at.y}"${c.at.b ? ` data-locb="${c.at.b}"` : ''}${c.at.o ? ` data-loco="${c.at.o}"` : ''} class="cni" title="Locate" aria-label="Locate">${icon('pin', 16)}</button>` : ''}<button data-mute="${escapeHtml(c.key)}" class="cni" title="Mute for a year" aria-label="Mute for a year">${icon('mute', 16)}</button>`;
  const btns = shown.map(id => respButton(w, id, c.key, gentle)).join('');
  const last = acts[acts.length - 1], note = st.state === 'failed' && last ? `<div class="cnfail">${escapeHtml(last.label)} ${last.status === 'declined' ? 'was declined' : last.status === 'lapsed' ? 'got no answer' : 'has ended'}, and the trouble remains. Try something else.</div>` : '';
  return `<div class="cn ${c.sev >= 2 ? 'crit' : 'watch'} st-${st.state}"><div class="cnh"><span class="cnic">${icon(concernIconKey(c), 18)}</span><b>${escapeHtml(c.title)}</b>${st.state === 'attention' && !c.urgent ? '' : `<span class="spill">${st.state === 'attention' ? 'Urgent' : (c.urgent ? 'Urgent · ' : '') + STATE_NAME[st.state]}</span>`}<span class="cnside">${side}</span></div>
    <div class="cnm">${cnBar(st.frac, st.trend < 0 ? 'ease' : st.trend > 0 ? 'worse' : '')}${arrow ? `<small>${arrow}</small>` : ''}</div>
    <div>${escapeHtml(c.text)}</div>${note}
    <details class="cndet"${cnUI.detOpen && cnUI.detOpen.has(c.key) ? ' open' : ''} data-dk="${escapeHtml(c.key)}"><summary class="hint">since ${ydTag(c.since)}</summary><div class="hint">${escapeHtml(c.why || '')}</div>${c.adv ? `<div class="hint">Research that could help: <b>${escapeHtml(c.adv.name)}</b> (about ${c.adv.cost} points).</div>` : ''}</details>
    ${actsHtml(w, acts, inForce)}
    ${chips ? `<div class="cnchips">${chips}</div>` : ''}${btns ? `<div class="cnr">${btns}</div>` : ''}</div>`;
}
/* v0.40 council record: title, rating, counts and the stories behind them */
const CN_OUT = { answered: 'answered', eased: 'eased on its own', bad: 'ended badly' };
function recordHtml(w) {
  const r = councilRecord(w); if (!r.total) return '';
  const pct = r.rating === null ? 0 : Math.round(100 * r.rating), col = r.rating === null ? '#5a6672' : r.rating >= 0.68 ? '#8fd18b' : r.rating >= 0.5 ? '#e0c25c' : '#e07a5a';
  const line = e => e ? `${escapeHtml(e.t.toLowerCase())} (${cnYear(e.d)})` : '';
  return `<details class="cnrec cnsec"><summary class="cnsecsum">${icon('shield', 15)}<span>Council record</span><small>${escapeHtml(r.title)}${r.rating === null ? '' : ' · ' + pct + '%'}</small></summary>
    <div class="cnbar" style="margin:6px 0"><i style="width:${pct}%;background:${col}"></i></div>
    <div class="hint">${r.n.answered} answered · ${r.n.eased} eased on their own · ${r.n.bad} ended badly · ${r.open} open. ${r.got} of ${r.poss} points.</div>
    ${r.best ? `<div class="hint">Best: ${line(r.best)}.</div>` : ''}${r.worst ? `<div class="hint">Worst: ${line(r.worst)}.</div>` : ''}${r.longest && r.longest.days >= 24 ? `<div class="hint">Longest: ${line(r.longest)}, ${r.longest.days} days.</div>` : ''}</details>`;
}
function colFlag(w) {
  const c = shownColony(), list = c ? colConcerns(c) : [], hb = $('hudConcern'); if (!c) return;
  hb.style.display = ''; hb.textContent = '⚑ ' + list.length; hb.classList.toggle('crit', c.state === 'lost'); hb.classList.remove('urgent', 'need'); clearToasts();
  if (!cnUI.open) return;
  const sig = 'col|' + c.id + '|' + list.map(x => x.join()).join(); if (sig === cnUI.sig) return; cnUI.sig = sig;
  $('cnBody').innerHTML = list.length ? list.map(([t, x]) => `<div class="colfind"><i style="background:#e0a458"></i><span><b>${escapeHtml(t)}</b><br><span class="hint">${escapeHtml(x)}</span></span></div>`).join('') : `<div class="hint" style="padding:6px 0">${i18n('Nothing worries the colony right now.')}</div>`;
}
function renderConcerns(force) {
  const w = world, C = w && w.concerns; if (!C) return;
  { const A = w.absorb; if (A && A.slowReq && A.slowReq !== A.slowSeen) { A.slowSeen = A.slowReq; if (speed > 1 && !(typeof tt !== 'undefined' && tt)) setSpeed(1) } }       // v0.47 (#146): the last stage of an absorption countdown slows the game to 1x once; nothing is locked
  if (typeof viewCol !== 'undefined' && viewCol) { colFlag(w); return }       // v0.56 (#384): at a colony the flag and its panel are the colony's
  const list = openConcerns(w), crit = list.filter(c => c.sev >= 2).length, hb = $('hudConcern');
  hb.style.display = ''; hb.textContent = '⚑ ' + list.length; hb.classList.toggle('crit', crit > 0); hb.classList.toggle('urgent', list.some(c => c.urgent)); const need = list.filter(c => { const k = concernState(w, c).state; return k === 'attention' || k === 'failed' }).length; hb.classList.toggle('calm', list.length > 0 && !need); hb.title = list.length ? `${list.length} concern${list.length === 1 ? '' : 's'}${crit ? ', ' + crit + ' critical' : ''}${need ? ', ' + need + ' need attention' : ', all being handled'}` : 'No concerns. Click for orders';
  while (C.pending.length) {
    const p = C.pending.shift(); cnUI.dismissed.delete(p.id); if (!list.some(c => c.id === p.id)) continue; addToast(p);
    if (typeof tt !== 'undefined' && tt) continue;                                   // a fast-forward test is running
    const m = urgentMode(); if (m === 'pause' && speed > 0) setSpeed(0); else if (m === 'slow' && speed > 1) setSpeed(1);
  }
  for (const id of [...cnUI.toasts.keys()]) if (id > 0 && !list.some(c => c.id === id && c.sev >= 2)) removeToast(id);
  while (C.done && C.done.length) { const d = C.done.shift(); if (!cnUI.open && alertPrefs.toasts && !(typeof tt !== 'undefined' && tt)) settledToast(d) }
  if (alertPrefs.toasts && smartOn()) { clearSingles(); groupToast() } else removeToast(-1);
  if (!cnUI.open) return;
  const pnl = $('concernPanel'), held = !!(pnl && pnl.matches && pnl.matches(':hover'));       // while the pointer is over the list, only a real change redraws it (the day count would otherwise rebuild it every moment at fast speeds and swallow clicks)
  if (!held || cnUI.dk == null) cnUI.dk = Math.floor(w.day / 4);
  const sig = cnUI.dk + '|' + ((w.concerns.limit && w.concerns.limit.id + (w.concerns.limit.got ? 'g' : '')) || '') + '|' + list.map(c => c.id + ':' + c.sev + ':' + (held ? '' : c.text.length) + ':' + (c.acts || []).map(a => a.status).join('')).join(',') + '|' + C.hist.length + '|' + cnUI.note;
  if (!force && sig === cnUI.sig) return; cnUI.sig = sig;
  /* v0.47: the settled concerns as one tidy list: a mark, the title, how it ended, and when, in aligned rows inside the same kind of section as the Council record */
  const row = h => `<div class="cnrow ${h.out === 'bad' ? 'bad' : 'good'}">${icon(h.out === 'bad' ? 'flag' : 'check', 13)}<span class="cnrt"><b>${escapeHtml(h.title)}</b><small>${escapeHtml(settleWhy(h).replace(/^./, m => m.toUpperCase()))}</small></span><span class="cnrm">${cnYear(h.end)}, day ${h.end}${h.days ? '<br>' + h.days + ' day' + (h.days === 1 ? '' : 's') : ''}${h.pts ? ' · ' + h.pts + ' pt' + (h.pts === 1 ? '' : 's') : ''}</span></div>`;
  const nFresh = C.hist.filter(h => w.day - h.end <= 16).length, fresh = '', hist = C.hist.slice(0, 8).map(row).join('');
  const keep = pnl ? pnl.scrollTop : 0;
  $('cnBody').innerHTML = (cnUI.note ? `<div class="cnnote">${escapeHtml(cnUI.note)}</div>` : '') + ordersLine(w) + limitHtml(w)
    + (list.length ? list.sort((a, b) => b.sev - a.sev || a.since - b.since || a.id - b.id).map(c => concernHtml(w, c)).join('') : '<div class="hint" style="padding:6px 0">Nothing worries the village right now. It watches its population, food, firewood, stone and metal, and the unity of its people and outposts.</div>')
    + ordersPanel(w, list.length) + (hist ? `<details id="cnHist" class="cnsec"${cnUI.histOpen ? ' open' : ''}><summary class="cnsecsum">${icon('check', 15)}<span>Settled recently</span><small>${C.hist.length > 8 ? '8 of ' + C.hist.length : C.hist.length}${nFresh ? ' · ' + nFresh + ' new' : ''}</small></summary>${hist}</details>` : '') + recordHtml(w);
  const hd = $('cnHist'); if (hd) hd.ontoggle = () => { cnUI.histOpen = hd.open };
  document.querySelectorAll('#cnBody details.cndet').forEach(d => { d.ontoggle = () => { if (d.open) cnUI.detOpen.add(d.dataset.dk); else cnUI.detOpen.delete(d.dataset.dk) } });
  for (const d of document.querySelectorAll('#cnBody .cnmore')) d.ontoggle = () => { cnUI.more = cnUI.more || new Set(); d.open ? cnUI.more.add(d.dataset.key) : cnUI.more.delete(d.dataset.key) };
  const od = $('cnOrders'); if (od) od.ontoggle = () => { cnUI.ordersOpen = od.open };
  if (pnl) pnl.scrollTop = keep;       // a refresh keeps the reader's place
}
