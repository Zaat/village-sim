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
function decisionsSync() { if (world) world.askOn = alertPrefs.mode !== 'off' }
function decisionsRender() {
  const w = world; if (!w) return; decisionsSync();
  const d = pendingDecision(w), box = $('toasts'); if (!box) return;
  if (!d) { if (decUI.el) { decUI.el.remove(); decUI.el = null; decUI.sig = '' } return }
  const left = Math.max(0, d.until - w.day), sig = d.id + ':' + left;
  if (decUI.sig === sig) return; decUI.sig = sig;
  if (d.id !== decUI.seen) { decUI.seen = d.id; if (alertPrefs.mode === 'pause' && speed > 0) setSpeed(0); else if (alertPrefs.mode === 'slow' && speed > 1) setSpeed(1) }
  if (!decUI.el) { decUI.el = document.createElement('div'); decUI.el.className = 'toast decide'; decUI.el.dataset.id = 'dec'; decUI.el.addEventListener('click', decisionsClick); box.prepend(decUI.el) }
  decUI.el.innerHTML = `<b>${i18n('A decision')}</b><div>${escapeHtml(d.req.topic)}</div>` + d.req.options.map(o => `<button class="decopt" data-opt="${escapeHtml(String(o.id))}">${escapeHtml(o.text)}</button>`).join('') + `<button class="decopt dim" data-council="1">${i18n('Let the council decide')}</button><div class="hint">${i18n('The council decides in')} ${left} ${i18n('days')}</div>`;
}
function decisionsClick(e) {
  e.stopPropagation(); const b = e.target.closest('button'); if (!b || !world) return; const d = pendingDecision(world); if (!d) return;
  if (b.dataset.council) answerDecision(world, d.id, d.req.default, false); else if (b.dataset.opt !== undefined) answerDecision(world, d.id, b.dataset.opt);
  decUI.sig = ''; decisionsRender();
}
