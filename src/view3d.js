/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   view3d.js — v0.60 (#429): the switch between the pixel view and the 3D view (beta). Display only.
   Nothing of the 3D view is loaded until its button is pressed for the first time: then the library (lib/three.js) and the
   v3*.js files come in one after the other. The village runs on as before; the 3D view only reads it.
   Where 3D has nothing to show yet (colonies, films, building tools, map overlays, a disaster while it is dangerous) the
   pixel view comes back by itself, and 3D returns afterwards. Any fault leads back to the pixel view with one message.
   ========================================================================== */
const V3D = {}, V3 = { on: false, shown: false, view: null, cv: null, state: '', fault: false, moved: 0, down: null };
const V3_FILES = ['lib/three.js', 'src/v3core.js', 'src/v3leaf.js', 'src/v3streets.js', 'src/v3cars.js', 'src/v3land.js', 'src/v3towers.js', 'src/v3build.js', 'src/v3plants.js', 'src/v3life.js', 'src/v3view.js'];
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
function v3Show(on) { if (V3.shown === on) return; V3.shown = on; if (V3.cv) V3.cv.style.visibility = on ? 'visible' : 'hidden'; R.v3 = on; if (!on) { if (R.cam) clampCam() } v3Tag() }
function v3Toggle(force) {
  const on = force === undefined ? !V3.on : force; if (on === V3.on) return; V3.on = on; if (!on) { v3Show(false); v3Tag(); return } v3Tag(); if (V3.view) { V3.view.resume(); return }
  v3Load().then(() => { if (V3.view) return; const c = document.createElement('canvas'); c.id = 'cv3'; c.style.visibility = 'hidden'; $('cv').after(c); V3.cv = c; v3Pointer(c); c.addEventListener('webglcontextlost', e => { e.preventDefault(); v3Fail(new Error('graphics context lost')) }); V3.view = V3D.createView(c, { cam: () => R.cam }) }).catch(v3Fail);
}
function v3Pointer(c) {
  const at = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] };
  c.addEventListener('pointerdown', e => { if (!e.isPrimary) { V3.down = null; return } V3.down = { x: e.clientX, y: e.clientY, b: e.button, far: false } });
  c.addEventListener('pointermove', e => { const d = V3.down; if (d && !d.far && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5) { d.far = true; if (d.b === 0) follow = false } });
  c.addEventListener('pointerup', e => { const d = V3.down; V3.down = null; if (!d || d.far || d.b !== 0) return; try { const q = V3.view.pick(...at(e)); if (!q) return; if (q.who) pickDone(q.who); else pickAt({ x: q.x * CFG.T, y: q.y * CFG.T }, q.id) } catch (err) { dbgNote('3d pick', err) } });
  c.addEventListener('pointercancel', () => { V3.down = null });
}
/* one picture; true when the 3D view has drawn, false when the pixel view has to */
function v3Frame(w, sel, now, dt) {
  if (!V3.on || !V3.view) return false; const why = v3Blocked(); if (why) { if (V3.shown) v3Show(false); V3.away = true; v3Tag(); return false }
  if (V3.away) { V3.away = false; V3.view.resume() }
  try { const turn = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].some(k => keys[k]), ok = V3.view.frame(w, sel, now, dt, { cam: R.cam, turn, speed, vw: R.vw, vh: R.vh }); if (ok !== V3.shown) v3Show(ok); return ok } catch (e) { v3Fail(e); return false }
}
if (typeof document !== 'undefined' && document.getElementById('v3Btn')) document.getElementById('v3Btn').onclick = () => { v3Toggle(); document.getElementById('v3Btn').blur() };
