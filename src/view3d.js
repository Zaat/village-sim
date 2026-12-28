/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   view3d.js — v0.60 (#429): the switch between the pixel view and the 3D view (beta). Display only.
   Nothing of the 3D view is loaded until its button is pressed for the first time: then the library (lib/three.js) and the
   v3*.js files come in one after the other. The village runs on as before; the 3D view only reads it.
   Where 3D has nothing to show yet (colonies, films, building tools, map overlays, a disaster while it is dangerous) the
   pixel view comes back by itself, and 3D returns afterwards. Any fault leads back to the pixel view with one message.
   ========================================================================== */
const V3D = {}, V3 = { on: false, shown: false, view: null, cv: null, over: null, state: '', fault: false, moved: 0, down: null };
const V3_FILES = ['lib/three.js', 'src/v3core.js', 'src/v3leaf.js', 'src/v3streets.js', 'src/v3cars.js', 'src/v3land.js', 'src/v3towers.js', 'src/v3places.js', 'src/v3build.js', 'src/v3plants.js', 'src/v3life.js', 'src/v3links.js', 'src/v3view.js'];
/* why the pixel view has to be shown just now, or '' */
function v3Blocked() {
  if (viewCol || tt || R.photo) return 'view'; if (typeof CS !== 'undefined' && CS.on) return 'film'; if (PU.tool !== 'select') return 'tool';
  if (R.lvShow || R.distShow || R.beautyShow) return 'overlay'; if (calShelterNow(world)) return 'danger'; return '';
}
function v3Load() {
  return V3.loading || (V3.loading = V3_FILES.reduce((p, f) => p.then(() => new Promise((ok, no) => { const s = document.createElement('script'); s.src = f; s.onload = ok; s.onerror = () => no(new Error(f)); document.head.appendChild(s) })), Promise.resolve()));
}
function v3Toast(text) { const el = document.createElement('div'); el.className = 'toast'; el.textContent = i18n(text); $('toasts').appendChild(el); setTimeout(() => el.remove(), 9000) }
function v3Tag() {
  const el = $('v3Tag'); if (!el) return; const wait = V3.on && !V3.shown && !v3Blocked(), t = V3.shown ? '3D · Beta' : wait ? i18n('Building the 3D view…') : ''; if (el.textContent !== t) el.textContent = t; el.style.display = t ? '' : 'none';
  const b = $('v3Btn'); b.classList.toggle('on', V3.on); b.setAttribute('aria-pressed', V3.on);
}
function v3Fail(e) { dbgNote('3d', e); V3.fault = true; V3.on = false; v3Show(false); try { if (V3.view) V3.view.close() } catch (_) { } v3Toast('The 3D view could not run on this device, so the pixel view is back.'); v3Tag() }
/* the 3D canvas lies over the pixel canvas; only one of them is seen and takes the pointer */
function v3Show(on) { if (V3.shown === on) return; V3.shown = on; if (V3.cv) V3.cv.style.visibility = V3.over.style.visibility = on ? 'visible' : 'hidden'; R.v3 = on; if (!on) { if (R.cam) clampCam() } v3Tag() }
function v3Toggle(force) {
  const on = force === undefined ? !V3.on : force; if (on === V3.on) return; V3.on = on; if (!on) { v3Show(false); v3Tag(); return } v3Tag(); if (V3.view) { V3.view.resume(); return }
  v3Load().then(() => { if (V3.view) return; const c = document.createElement('canvas'); c.id = 'cv3'; c.style.visibility = 'hidden'; const o = document.createElement('canvas'); o.id = 'cv3o'; o.style.visibility = 'hidden'; $('cv').after(c); c.after(o); V3.cv = c; V3.over = o; v3Pointer(c); c.addEventListener('webglcontextlost', e => { e.preventDefault(); v3Fail(new Error('graphics context lost')) }); V3.view = V3D.createView(c, { cam: () => R.cam }); R.v3p = V3.view.project; V3.view.detail(v3Detail()) }).catch(v3Fail);
}
function v3Pointer(c) {
  const at = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] };
  c.addEventListener('pointerdown', e => { if (!e.isPrimary) { V3.down = null; return } V3.down = { x: e.clientX, y: e.clientY, b: e.button, far: false } });
  c.addEventListener('pointermove', e => { const d = V3.down; if (d && !d.far && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5) { d.far = true; if (d.b === 0) follow = false } });
  c.addEventListener('pointerup', e => { const d = V3.down; V3.down = null; if (!d || d.far || d.b !== 0) return; try { const bv = bubbleAt(...at(e)); if (bv) { pickDone(bv); return } const q = V3.view.pick(...at(e)); if (!q) return; if (q.who) pickDone(q.who); else pickAt({ x: q.x * CFG.T, y: q.y * CFG.T }, q.id) } catch (err) { dbgNote('3d pick', err) } });
  c.addEventListener('pointercancel', () => { V3.down = null });
}
/* the detail level: Auto finds the best balance for the device by itself (#440) */
function v3Detail() { const v = lsGet('villagesim.3ddetail', 'auto'); return ['low', 'medium', 'high', 'ultra'].includes(v) ? v : 'auto' }
/* names, thoughts and the rings of news, drawn flat over the 3D picture */
function v3Over(w, sel, now) {
  const c = V3.over, d = Math.min(2, window.devicePixelRatio || 1), W = Math.round(R.vw * d), H = Math.round(R.vh * d); if (c.width !== W || c.height !== H) { c.width = W; c.height = H } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, R.vw, R.vh);
  const P = V3.view.project, far = V3.view.dist(), label = (x, y, h, t, col, px) => { const p = P(x, y, h); if (p[0] < -60 || p[1] < 0 || p[0] > R.vw + 60 || p[1] > R.vh) return; g.font = `600 ${px}px system-ui,sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = 'rgba(10,14,20,.75)'; g.strokeText(t, p[0], p[1]); g.fillStyle = col; g.fillText(t, p[0], p[1]) };
  if (far < 170) { for (const n of w.neigh || []) if (n.found) label(n.x + .5, n.y + .5, 3, n.name, '#ffe9b0', 13); if (w.out) for (const o of w.out.list) if (o.state === 'active') label(o.x + .5, o.y + .5, 2.2, o.name + ' · ' + o.pop, '#c8f0b0', 13) }
  if (far > 22 && far < 120 && w.city && w.city.hamlets) for (const h of w.city.hamlets) if (!(w.out && h.out != null && w.out.list.some(o => o.id === h.out && o.state === 'active'))) label(h.x + .5, h.y - 2, 2, h.name, 'rgba(235,240,245,.8)', 12);
  if (w.disc) for (const s of w.disc.sites) if (s.known && !s.done) { const p = P(s.x + .5, s.y + .5, 0), q = P(s.x + .5, s.y + .5, 1.1); if (p[0] < 0 || p[0] > R.vw) continue; const k = Math.max(9, Math.min(34, p[1] - q[1])); g.strokeStyle = '#3a2a1a'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0], p[1] - k); g.stroke(); g.fillStyle = '#ffd24a'; g.beginPath(); g.moveTo(p[0], p[1] - k); g.lineTo(p[0] + k * .6, p[1] - k * .8); g.lineTo(p[0], p[1] - k * .58); g.fill() }
  if (R.names && far < 45) { let n = 0; for (const v of w.vills) { if (v.sleeping || (v.cur && v.cur.shelter)) continue; const p = P(v.x, v.y, .62, v); if (p[0] < 0 || p[1] < 0 || p[0] > R.vw || p[1] > R.vh) continue; if (++n > 60) break; g.font = '600 12px system-ui,sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.7)'; const t = v.name.split(' ')[0]; g.strokeText(t, p[0], p[1]); g.fillStyle = '#fff'; g.fillText(t, p[0], p[1]) } }
  try { drawPins(g, now, 0, 0, 1) } catch (e) { R.pins = [] } if (far < 60) { try { drawBubbles(g, w, sel, now, 0, 0, 1) } catch (e) { R.vo = null } } else if (R.vo) R.vo.rects = [];
}
/* one picture; true when the 3D view has drawn, false when the pixel view has to */
function v3Frame(w, sel, now, dt) {
  if (!V3.on || !V3.view) return false; const why = v3Blocked(); if (why) { if (V3.shown) v3Show(false); V3.away = true; v3Tag(); return false }
  if (V3.away) { V3.away = false; V3.view.resume() }
  try { const spin = (keys['q'] ? 1 : 0) - (keys['e'] ? 1 : 0); if (spin && V3.shown) V3.view.turn(spin * Math.min(0.1, dt / 1000) * 1.6); const turn = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].some(k => keys[k]), ok = V3.view.frame(w, sel, now, dt, { cam: R.cam, turn, speed, frac: Math.max(0, Math.min(1, acc)), vw: R.vw, vh: R.vh }); if (ok !== V3.shown) v3Show(ok); if (ok) v3Over(w, sel, now); return ok } catch (e) { v3Fail(e); return false }
}
if (typeof document !== 'undefined' && document.getElementById('v3Btn')) document.getElementById('v3Btn').onclick = () => { v3Toggle(); document.getElementById('v3Btn').blur() };
if (typeof document !== 'undefined' && document.getElementById('set_v3d')) { const el = document.getElementById('set_v3d'); addEventListener('load', () => { el.value = v3Detail() }); el.onchange = () => { lsSet('villagesim.3ddetail', el.value); if (V3.view) V3.view.detail(el.value) } }
