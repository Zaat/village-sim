/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   decisionsui.js (v0.45): the question card. A question that waits for the
   player (decisions.js) shows here, top left under the notices, with its
   options, the days left and a "Let the council decide" button. In Alerts
   mode "Pause" or "Slow to 1x" the game pauses or slows when one arrives;
   "Just notify" never asks (the council answers). Reads world.dec only.
   ========================================================================== */
const decUI = { sig: '', el: null, seen: 0 };
/* v0.58 (#424): the two Auto-pause settings. Automatic depends on whether the player is playing or watching */
const inPlay = () => !!(world && world.play && world.play.on);
function urgentMode() { const m = alertPrefs.mode || 'auto'; return m === 'auto' ? (inPlay() ? 'pause' : 'off') : m }
function decisionsSync() { if (world) world.askOn = urgentMode() !== 'off' }
function decisionsRender() {
  const w = world; if (!w) return; decisionsSync();
  const d = pendingDecision(w), box = $('toasts'); if (!box) return;
  if (!d) { if (decUI.el) { decUI.el.remove(); decUI.el = null; decUI.sig = '' } return }
  const left = Math.max(0, d.until - w.day), sig = d.id + ':' + left;
  if (decUI.sig === sig) return; decUI.sig = sig;
  if (d.id !== decUI.seen) { decUI.seen = d.id; const m = urgentMode(); if (m === 'pause' && speed > 0) setSpeed(0); else if (m === 'slow' && speed > 1) setSpeed(1) }
  if (!decUI.el) { decUI.el = document.createElement('div'); decUI.el.className = 'toast decide'; decUI.el.dataset.id = 'dec'; decUI.el.addEventListener('click', decisionsClick); box.prepend(decUI.el) }
  decUI.el.innerHTML = `<b>${i18n('A decision')}</b><div>${escapeHtml(d.req.topic)}</div>` + d.req.options.map(o => `<button class="decopt" data-opt="${escapeHtml(String(o.id))}">${escapeHtml(o.text)}</button>`).join('') + `<button class="decopt dim" data-council="1">${i18n('Let the council decide')}</button><div class="hint">${i18n('The council decides in')} ${left} ${i18n('days')}</div>`;
}
function decisionsClick(e) {
  e.stopPropagation(); const b = e.target.closest('button'); if (!b || !world) return; const d = pendingDecision(world); if (!d) return;
  if (b.dataset.council) answerDecision(world, d.id, d.req.default, false); else if (b.dataset.opt !== undefined) answerDecision(world, d.id, b.dataset.opt);
  decUI.sig = ''; decisionsRender();
}

/* ==========================================================================
   v0.46: follow the big event. A new fire moves the camera to it, rings the place and pauses (or slows) the game, as SimCity does; Settings >
   Auto-pause > "Disasters" changes it (Automatic = pause in Play, slow to 1x in Watch). A tip says why the game stopped and how to change it.
   More events (Moments) can join: put them through followEvent. The simulation is not touched: this only reads the event.
   ========================================================================== */
const folUI = { pending: null, prev: 0, active: 0 };
function followMode() { const m = alertPrefs.follow || 'auto'; return m === 'auto' ? (inPlay() ? 'pause' : 'slow') : m }
function followEvent(type, text, data) {
  if (!data) return; if (data.kind === 'disastersum' && typeof dzCard === 'function') dzCard(data); if (typeof tt !== 'undefined' && tt) return;       // not for what happens inside a skip ahead
  if (data.kind === 'fire' && data.start && data.at && !data.mine) folUI.pending = { x: data.at.x + (data.at.w >> 1), y: data.at.y + (data.at.h >> 1), what: 'fire' };
  else if (data.kind === 'fireout' && folUI.active && !burningOf(world).length && !calShelterNow(world)) folUI.pending = { end: true };
  else if (CAL_NAME[data.kind] && data.start && data.at && !(world.cal && world.cal.cur && world.cal.cur.mine)) folUI.pending = { x: data.at.x, y: data.at.y, what: data.kind };
  else if (data.kind === 'disasterend' && folUI.active) folUI.pending = { end: true };
}
function followChase() {       // v0.58: stay with a moving funnel until the player moves the view
  const c = world && world.cal && world.cal.cur, k = folUI.chase; if (!k) return;
  if (!c || c.id !== k.id || world.tick >= c.t2 || Math.abs(R.cam.x - k.x) > 1 || Math.abs(R.cam.y - k.y) > 1) { folUI.chase = null; return }
  if (world.tick < c.t1 - 130 || speed === 0) return;
  const at = tornadoAt(c, Math.max(0, (world.tick - c.t1) / (c.t2 - c.t1))), T = CFG.T;
  R.cam.x += (at.x * T - R.cam.x) * 0.05; R.cam.y += ((at.y - 3) * T - R.cam.y) * 0.05; clampCam(); k.x = R.cam.x; k.y = R.cam.y;
}
function followRender() {
  followChase();
  const p = folUI.pending; if (!p || !world) return; folUI.pending = null;
  if (p.end) { if (followMode() === 'slow' && folUI.prev > 1 && speed === 1) setSpeed(folUI.prev); folUI.active = 0; return }
  const mode = followMode(); if (mode === 'off') return;
  const T = CFG.T; follow = false; R.cam.x = (p.x + 0.5) * T; R.cam.y = (p.y + 0.5) * T; if (R.cam.z < 2.2) R.cam.z = 2.2; clampCam(); pinAdd(p.x, p.y, 2, true);
  folUI.active = 1; folUI.prev = speed; folUI.chase = p.what === 'tornado' && world.cal && world.cal.cur ? { id: world.cal.cur.id, x: R.cam.x, y: R.cam.y } : null;
  if (mode === 'pause' && speed > 0) setSpeed(0); else if (mode === 'slow' && speed > 1) setSpeed(1);
  const what = p.what === 'quake' ? 'An earthquake has struck, so the camera moved to it' : p.what === 'flood' ? 'The water is rising, so the camera moved to it' : p.what === 'tornado' ? 'A tornado is forming, so the camera moved to it' : p.what === 'meteor' ? 'A meteor is on its way, so the camera moved to where it will fall' : 'A fire has broken out, so the camera moved to it';
  tipShow('follow-' + p.what, i18n(what) + i18n(mode === 'pause' ? ' and the game paused. Press play to carry on.' : ' and the game slowed to 1×.') + i18n(' You can change this under Settings, Auto-pause, Disasters.'), false);
  updateUI();
}
