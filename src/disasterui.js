/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* disasterui.js — v0.58 (#359): starting a disaster by hand (Play only: one button in the bar, or the menu on a phone; pick one and a size, then click the map), and the short card when a disaster is over. */
const DZ = { kind: null, size: 'medium', busy: false };
const DZ_KINDS = [['fire', '🔥', 'Fire'], ['tornado', '🌪️', 'Tornado'], ['quake', '🏚️', 'Earthquake'], ['flood', '🌊', 'Flood'], ['meteor', '☄️', 'Meteor']], DZ_SIZES = [['small', 'Small'], ['medium', 'Medium'], ['large', 'Large']];
const DZ_R = { fire: () => 1.6, tornado: s => 1.3 + 2.7 * s, quake: s => 9 + 14 * s, flood: s => 13 + 15 * s, meteor: s => 2.5 + 2.7 * s };       // how far it reaches, for the ring under the pointer
const dzOn = () => puOn() && !viewCol && !(world && world.over);
function dzSync() { const on = dzOn(), b = $('dzBtn'); if (!b) return; document.body.classList.toggle('dzon', on); b.classList.toggle('on', on && PU.tool === 'disaster'); if (!on) dzClose() }
const dzClose = () => { $('dzMenu').style.display = 'none'; document.body.classList.remove('dzopen') };
function dzOpen() {
  const m = $('dzMenu'); if (m.style.display !== 'none') { dzClose(); return } const cur = PU.tool === 'disaster' ? DZ.kind : null;
  m.innerHTML = DZ_KINDS.map(([k, i, n]) => `<button role="menuitem" data-dz="${k}" class="${k === cur ? 'on' : ''}"><span>${i}</span>${i18n(n)}</button>`).join('') + `<div class="seg" role="group" aria-label="${i18n('Size')}">${DZ_SIZES.map(([k, n]) => `<button data-dzs="${k}" class="${k === DZ.size ? 'on' : ''}">${i18n(n)}</button>`).join('')}</div>`;
  m.style.display = 'flex'; document.body.classList.add('dzopen'); const b = $('dzBtn'), box = m.offsetParent, phone = !b.offsetWidth; m.style.left = phone ? 'auto' : Math.max(0, Math.min(b.offsetLeft, box.offsetWidth - m.offsetWidth)) + 'px'; m.style.right = phone ? '0' : 'auto';
}
function dzPick(k) { DZ.kind = k; dzClose(); puTool('disaster'); PU.panel = null; puRefresh(); const n = DZ_KINDS.find(e => e[0] === k)[2]; puNote(i18n(n) + ': ' + i18n(PU.touch ? 'tap the map where it should strike.' : 'click the map where it should strike. Esc cancels.')) }
/* a point to go back to is kept first, so it can always be undone */
async function dzLaunch(x, y) {
  if (DZ.busy || !dzOn() || !DZ.kind) return; const w = world, k = DZ.kind; if (x < 1 || y < 1 || x > CFG.W - 1 || y > CFG.H - 1) return;
  const keep = rwKeep(w, 'launch', { speed: speed || 10 }).then(() => true, e => { dbgNote('rewind', e); return false }), r = launchCalamity(w, k, x, y, DZ.size); if (!r.ok) { puNote(i18n(r.why)); return }
  puTool('select'); if (speed === 0 && k !== 'fire') setSpeed(1); DZ.busy = true; const ok = await keep; DZ.busy = false; puNote(i18n(ok ? 'You can undo this: menu, Time travel, Before the disaster you started.' : 'It has begun. This browser could not keep a point to go back to.'));
}
function dzAim(g, h, now) {
  const T = CFG.T, x = (h.x + 0.5) * T, y = (h.y + 0.5) * T, r = DZ_R[DZ.kind](CAL_SIZES[DZ.size]) * T; g.save(); g.lineWidth = 1.5; g.setLineDash([5, 4]); g.lineDashOffset = -now / 60; g.strokeStyle = 'rgba(255,120,80,.9)'; g.fillStyle = 'rgba(255,90,50,.10)'; g.beginPath(); g.ellipse(x, y, r, r * 0.88, 0, 0, 7); if (r < 90) g.fill(); g.stroke(); g.setLineDash([]); g.beginPath(); g.moveTo(x - 5, y); g.lineTo(x + 5, y); g.moveTo(x, y - 5); g.lineTo(x, y + 5); g.stroke(); g.restore();
}
/* the end: what it cost, on one card that goes away by itself */
function dzCard(d) {
  const el = $('dzCard'); if (!el) return; if (typeof tipHide === 'function') tipHide(); const K = DZ_KINDS.find(k => k[0] === d.of), num = (n, one, many) => `<div><b>${n}</b><span>${i18n(n === 1 ? one : many)}</span></div>`;
  el.innerHTML = `<button id="dzX" title="${i18n('Close')}">✕</button><h4>${K[1]} ${i18n('The {name} is over', { name: i18n(K[2].toLowerCase()) })}</h4><div class="dzn">${num(d.dead, 'dead', 'dead')}${d.saved ? num(d.saved, 'dug out alive', 'dug out alive') : ''}${num(d.homes, 'home lost', 'homes lost')}${num(d.stores + d.other, 'other building lost', 'other buildings lost')}</div>`;
  el.style.display = 'block'; clearTimeout(dzCard.t); dzCard.t = setTimeout(() => { el.style.display = 'none' }, 16000); $('dzX').onclick = () => { el.style.display = 'none' };
}
if (typeof document !== 'undefined' && document.getElementById('dzBtn')) {
  const b = document.getElementById('dzBtn'), m = document.getElementById('dzMenu');       // before ui.js has loaded
  b.onclick = () => { if (PU.tool === 'disaster') { puTool('select'); dzClose() } else dzOpen() };
  m.addEventListener('click', e => { const s = e.target.closest('[data-dzs]'), b = e.target.closest('[data-dz]'); if (s) { DZ.size = s.dataset.dzs; m.querySelectorAll('[data-dzs]').forEach(q => q.classList.toggle('on', q === s)) } else if (b) dzPick(b.dataset.dz) });
  addEventListener('pointerdown', e => { if (!e.target.closest('#dzMenu, #dzBtn, #menu')) dzClose() }, true); addEventListener('keydown', e => { if (e.key === 'Escape') dzClose() });
}
