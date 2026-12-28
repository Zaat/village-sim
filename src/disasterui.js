/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* disasterui.js — v0.58 (#359): starting a disaster by hand (one button in the bar, in Watch and in Play since v0.58.1; pick one and a size, then click the map), and the short card when a disaster is over. */
const DZ = { kind: null, size: 'medium', busy: false };
const DZ_KINDS = [['fire', '🔥', 'Fire'], ['tornado', '🌪️', 'Tornado'], ['quake', '🏚️', 'Earthquake'], ['flood', '🌊', 'Flood'], ['meteor', '☄️', 'Meteor']], DZ_SIZES = [['small', 'Small'], ['medium', 'Medium'], ['large', 'Large']];
const DZ_R = { fire: () => 1.6, tornado: s => 1.3 + 2.7 * s, quake: s => 9 + 14 * s, flood: s => 13 + 15 * s, meteor: s => 2.5 + 2.7 * s };       // how far it reaches, for the ring under the pointer
const dzOn = () => !!world && !viewCol && !(world && world.over);
function dzSync() { const on = dzOn(), b = $('dzBtn'); if (!b) return; document.body.classList.toggle('dzon', on); b.classList.toggle('on', on && PU.tool === 'disaster'); if (!on) { dzClose(); if (PU.tool === 'disaster') PU.tool = 'select' } }
const dzClose = () => { $('dzMenu').style.display = 'none'; document.body.classList.remove('dzopen') };
function dzOpen() {
  const m = $('dzMenu'); if (m.style.display !== 'none') { dzClose(); return } const cur = PU.tool === 'disaster' ? DZ.kind : null;
  m.innerHTML = DZ_KINDS.map(([k, i, n]) => `<button role="menuitem" data-dz="${k}" class="${k === cur ? 'on' : ''}"><span>${i}</span>${i18n(n)}</button>`).join('') + `<div class="seg" role="group" aria-label="${i18n('Size')}">${DZ_SIZES.map(([k, n]) => `<button data-dzs="${k}" class="${k === DZ.size ? 'on' : ''}">${i18n(n)}</button>`).join('')}</div>`;
  m.style.display = 'flex'; document.body.classList.add('dzopen'); const b = $('dzBtn'), box = m.offsetParent; m.style.left = Math.max(0, Math.min(b.offsetLeft, box.offsetWidth - m.offsetWidth)) + 'px';
}
function dzPick(k) { DZ.kind = k; dzClose(); $('dzBtn').blur(); puTool('disaster'); PU.panel = null; puRefresh(); const n = DZ_KINDS.find(e => e[0] === k)[2]; puNote(i18n(n) + ': ' + i18n(PU.touch ? 'tap the map where it should strike.' : 'click the map where it should strike. Esc cancels.')) }
/* a point to go back to is kept first, so it can always be undone */
async function dzLaunch(x, y) {
  if (DZ.busy || !dzOn() || !DZ.kind) return; const w = world, k = DZ.kind; if (x < 1 || y < 1 || x > CFG.W - 1 || y > CFG.H - 1) return;
  const was = speed, keep = rwKeep(w, 'launch', { speed: speed || 10 }).then(() => true, e => { dbgNote('rewind', e); return false }), r = launchCalamity(w, k, x, y, DZ.size); if (!r.ok) { puNote(i18n(r.why)); return }
  puTool('select'); { const n = $('pnote'); if (n) n.style.opacity = 0 } if (speed === 0 && k !== 'fire') setSpeed(1); DZ.busy = true; const ok = await keep; DZ.busy = false; if (ok) dzUndo(w, k, was); else puNote(i18n('It has begun. This browser could not keep a point to go back to.'));
}
/* one short line with the way back, for eight seconds; after that the point is still in the menu under Time travel */
function dzUndo(w, k, was) {
  const el = $('pundo'), K = DZ_KINDS.find(e => e[0] === k), off = () => { el.style.display = 'none' }; clearTimeout(PU._ut); el.innerHTML = `<span>${K[1]} ${i18n(K[2])}</span><button id="dzUndo">${i18n('Undo')}</button>`; el.style.display = 'flex'; PU._ut = setTimeout(off, 8000);
  $('dzUndo').onclick = async () => { clearTimeout(PU._ut); off(); if (w !== world) return; await rwBack(rwId(w.uid, 'launch')); if (w !== world) { $('dzCard').style.display = 'none'; setSpeed(was) } };
}
function dzAim(g, h, now) {
  const T = CFG.T, x = (h.x + 0.5) * T, y = (h.y + 0.5) * T, r = DZ_R[DZ.kind](CAL_SIZES[DZ.size]) * T; g.save(); g.lineWidth = 1.5; g.setLineDash([5, 4]); g.lineDashOffset = -now / 60; g.strokeStyle = 'rgba(255,120,80,.9)'; g.fillStyle = 'rgba(255,90,50,.10)'; g.beginPath(); g.ellipse(x, y, r, r * 0.88, 0, 0, 7); if (r < 90) g.fill(); g.stroke(); g.setLineDash([]); g.beginPath(); g.moveTo(x - 5, y); g.lineTo(x + 5, y); g.moveTo(x, y - 5); g.lineTo(x, y + 5); g.stroke(); g.restore();
}
/* v0.59 (#435): one card, the same at the start and at the end. At the start: what, where and how big, and what people do. It stays until the player closes it or the end card takes its place. */
const DZ_TITLE = { fire: 'Fire!', tornado: 'A tornado has formed', quake: 'An earthquake has struck', flood: 'The water is rising', meteor: 'A meteor is coming' };
const DZ_DO = { fire: 'Neighbours are bringing water', tornado: 'People are running for shelter', quake: 'People are running into the open', flood: 'People are moving to high ground', meteor: 'People are fleeing from where it will fall' };
function dzPlace(w, x, y) {
  const dx = x - w.cx, dy = y - w.cy, d = Math.hypot(dx, dy), r = Math.max(8, Math.min(40, Math.sqrt(w.buildings.size) * 2.2)); if (d < r * 0.45) return i18n('In the middle of town');
  const s = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'][((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8]; return i18n(d < r || w.of('house').some(h => rectDist(h, x, y) < 6) ? 'In the {side} of town' : 'Outside town, to the {side}', { side: i18n(s) });
}
const dzShow = h => { const el = $('dzCard'); if (!el) return; if (typeof tipHide === 'function') tipHide(); clearTimeout(dzCard.t); el.innerHTML = `<button id="dzX" title="${i18n('Close')}" aria-label="${i18n('Close')}">✕</button>` + h; el.style.display = 'block'; $('dzX').onclick = () => { el.style.display = 'none' } };
function dzAlert(p, mode) {
  const w = world, c = w.cal && w.cal.cur, K = DZ_KINDS.find(k => k[0] === p.what), s = p.what === 'fire' || !c ? null : c.s < 0.33 ? 'Small' : c.s > 0.7 ? 'Large' : 'Medium', pre = c && c.pre && w.tick < c.t0;
  const facts = [dzPlace(w, p.x, p.y) + (s ? ' · ' + i18n(s) : ''), i18n(DZ_DO[p.what])];
  dzShow(`<h4>${K[1]} ${i18n(pre && p.what === 'tornado' ? 'A tornado is coming' : DZ_TITLE[p.what])}</h4><div class="dzf">${facts.map(f => `<span>${f}</span>`).join('')}</div>${mode === 'pause' ? `<button id="dzGo" class="dzb">${i18n('Continue')}</button>` : ''}`); $('dzCard').dataset.at = 'start';
  if (mode === 'pause') $('dzGo').onclick = () => { $('dzCard').style.display = 'none'; if (speed === 0) setSpeed(1) };
}
/* the end: what it cost. If something has to be rebuilt it stays, with the one order there is, until it is closed; otherwise it goes away by itself */
function dzCard(d) {
  const w = world, K = DZ_KINDS.find(k => k[0] === d.of), num = (n, one, many) => `<div><b>${n}</b><span>${i18n(n === 1 ? one : many)}</span></div>`, can = () => w === world && calToRebuild(w) > 0 && !calOrder(w, 'd_strong');
  dzShow(`<h4>${K[1]} ${i18n('The {name} is over', { name: i18n(K[2].toLowerCase()) })}</h4><div class="dzn">${num(d.dead, 'dead', 'dead')}${d.saved ? num(d.saved, 'dug out alive', 'dug out alive') : ''}${num(d.homes, 'home lost', 'homes lost')}${num(d.stores + d.other, 'other building lost', 'other buildings lost')}</div>${can() ? `<button id="dzStrong" class="dzb" title="${escapeHtml(i18n(RESPONSES.d_strong.blurb))}">${i18n('Rebuild stronger')}</button><small class="dzs">${i18n('More stone and time, but it holds better next time. Close this to rebuild as before.')}</small>` : ''}`);
  const el = $('dzCard'); el.dataset.at = 'end'; if (!can()) { dzCard.t = setTimeout(() => { el.style.display = 'none' }, 16000); return }
  $('dzStrong').onclick = () => { if (can()) respond(w, 'd_strong', 'disaster'); el.style.display = 'none'; updateUI() };
}
if (typeof document !== 'undefined' && document.getElementById('dzBtn')) {
  const b = document.getElementById('dzBtn'), m = document.getElementById('dzMenu');       // before ui.js has loaded
  b.onclick = () => { if (PU.tool === 'disaster') { puTool('select'); dzClose() } else dzOpen() };
  m.addEventListener('click', e => { const s = e.target.closest('[data-dzs]'), b = e.target.closest('[data-dz]'); if (s) { DZ.size = s.dataset.dzs; m.querySelectorAll('[data-dzs]').forEach(q => q.classList.toggle('on', q === s)) } else if (b) dzPick(b.dataset.dz) });
  addEventListener('pointerdown', e => { if (!e.target.closest('#dzMenu, #dzBtn, #menu')) dzClose() }, true); addEventListener('keydown', e => { if (e.key === 'Escape') dzClose() });
}
