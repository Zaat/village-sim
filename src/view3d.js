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
  if (viewCol || tt || R.photo) return 'view'; if (typeof CS !== 'undefined' && CS.on) return 'film'; if (PU.tool !== 'select' && PU.tool !== 'disaster') return 'tool';
  if (R.lvShow || R.distShow || R.beautyShow) return 'overlay'; if (v3Danger(world)) return 'danger'; return '';
}
/* a disaster is shown in the pixel view from its first sign until nothing of it is left to see: the funnel gone, the dust settled, the water drained. A fire is shown in 3D */
function v3Danger(w) { if (calShelterNow(w)) return true; const c = w.cal && w.cal.cur; return !!c && w.tick >= c.t2 && w.tick < (c.k === 'meteor' ? c.t2 + 110 : c.k === 'quake' ? c.t2 + 40 : c.t3) }
function v3Load() {
  return V3.loading || (V3.loading = V3_FILES.reduce((p, f) => p.then(() => new Promise((ok, no) => { const s = document.createElement('script'); s.src = f; s.onload = () => { V3.files = (V3.files || 0) + 1; v3Tag(); ok() }; s.onerror = () => no(new Error(f)); document.head.appendChild(s) })), Promise.resolve()));
}
function v3Toast(text) { const el = document.createElement('div'); el.className = 'toast'; el.textContent = i18n(text); $('toasts').appendChild(el); setTimeout(() => el.remove(), 9000) }
function v3Tag() {
  const el = $('v3Tag'); if (!el) return; const wait = V3.on && !V3.shown && !v3Blocked(), t = V3.shown ? '3D · Beta' : ''; if (el.textContent !== t) el.textContent = t; el.style.display = t ? '' : 'none';
  const l = $('v3Load'); if (l) { if (wait) { const p = V3.view ? .2 + .8 * V3.view.progress() : (V3.files || 0) / V3_FILES.length * .2; V3.prog = Math.max(V3.prog || 0, Math.min(.99, p)); const n = Math.round(V3.prog * 100); if (l._n !== n) { l._n = n; l.querySelector('i').style.width = n + '%'; l.querySelector('span').textContent = i18n('Building the 3D view…') + ' ' + n + '%' } } else V3.prog = 0; l.style.display = wait ? '' : 'none' }
  const b = $('v3Btn'); b.classList.toggle('on', V3.on); b.setAttribute('aria-pressed', V3.on);
}
function v3Fail(e) { dbgNote('3d', e); V3.fault = true; V3.on = false; v3Show(false); try { if (V3.view) V3.view.close() } catch (_) { } v3Toast('The 3D view could not run on this device, so the pixel view is back.'); v3Tag() }
/* the 3D canvas lies over the pixel canvas; only one of them is seen and takes the pointer */
function v3Show(on) { if (V3.shown === on) return; V3.shown = on; if (V3.cv) V3.cv.style.visibility = V3.over.style.visibility = on ? 'visible' : 'hidden'; R.v3 = on; if (!on) { if (R.cam) clampCam() } v3Tag() }
function v3Toggle(force) {
  const on = force === undefined ? !V3.on : force; if (on === V3.on) return; V3.on = on; if (!on) { v3Show(false); v3Tag(); return } v3Tag(); if (V3.view) { V3.view.resume(); return }
  v3Load().then(() => { if (V3.view) return; const c = document.createElement('canvas'); c.id = 'cv3'; c.style.visibility = 'hidden'; const o = document.createElement('canvas'); o.id = 'cv3o'; o.style.visibility = 'hidden'; $('cv').after(c); c.after(o); V3.cv = c; V3.over = o; v3Pointer(c); c.addEventListener('webglcontextlost', e => { e.preventDefault(); v3Fail(new Error('graphics context lost')) }); V3.view = V3D.createView(c, { cam: () => R.cam }); R.v3p = V3.view.project; R.v3see = V3.view.inSight; V3.view.detail(v3Detail()) }).catch(v3Fail);
}
function v3Pointer(c) {
  const at = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] };
  c.addEventListener('pointerdown', e => { if (!e.isPrimary) { V3.down = null; return } V3.down = { x: e.clientX, y: e.clientY, b: e.button, far: false } });
  c.addEventListener('pointermove', e => { V3.ptr = at(e); V3.aim = null; const d = V3.down; if (d && !d.far && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5) { d.far = true; if (d.b === 0) follow = false } });
  c.addEventListener('pointerup', e => { const d = V3.down; V3.down = null; if (!d || d.far || d.b !== 0) return; try { if (PU.tool === 'disaster') { const q = V3.view.pick(...at(e)); if (q && q.x !== undefined) dzLaunch((q.x | 0) + .5, (q.y | 0) + .5); return }  const bv = bubbleAt(...at(e)); if (bv) { pickDone(bv); return } const q = V3.view.pick(...at(e)); if (!q) return; if (q.who) pickDone(q.who); else pickAt({ x: q.x * CFG.T, y: q.y * CFG.T }, q.id) } catch (err) { dbgNote('3d pick', err) } });
  c.addEventListener('pointercancel', () => { V3.down = null });
}
/* the detail level: Auto finds the best balance for the device by itself (#440) */
function v3Detail() { const v = lsGet('villagesim.3ddetail', 'auto'); return ['low', 'medium', 'high', 'ultra'].includes(v) ? v : 'auto' }
/* where the bars and buttons lie over the picture: names and thoughts keep clear of them */
function v3Zones(now) {
  if (V3.zAt && now - V3.zAt < 700) return; V3.zAt = now; const o = V3.cv.getBoundingClientRect(); R.v3zones = ['hud', 'ctl', 'v3Tag', 'mini', 'zoomCtl', 'hudConcern', 'ptool', 'hint'].map(id => { const e = $(id); if (!e || !e.offsetWidth) return null; const r = e.getBoundingClientRect(); return { x: r.left - o.left - 3, y: r.top - o.top - 3, w: r.width + 6, h: r.height + 6 } }).filter(Boolean);
}
/* names, thoughts and the rings of news, drawn flat over the 3D picture */
function v3Over(w, sel, now) {
  const c = V3.over, d = Math.min(2, window.devicePixelRatio || 1), W = Math.round(R.vw * d), H = Math.round(R.vh * d); if (c.width !== W || c.height !== H) { c.width = W; c.height = H } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, R.vw, R.vh);
  const P = V3.view.project, far = V3.view.dist(), labels = [], label = (x, y, h, t, col, px, rank) => { const p = P(x, y, h); if (p[0] < 0 || p[1] < 12 || p[0] > R.vw || p[1] > R.vh || p[2] > far * 3.2) return; labels.push({ p, t, col, px, d: p[2] + rank * far }) }; v3Zones(now); R.v3far = far * 1.35 + 4;
  if (far < 170) { for (const n of w.neigh || []) if (n.found) label(n.x + .5, n.y + .5, 3, n.name, '#ffe9b0', 13, 0); if (w.out) for (const o of w.out.list) if (o.state === 'active') label(o.x + .5, o.y + .5, 2.2, o.name + ' · ' + o.pop, '#c8f0b0', 13, .3) }
  if (far > 22 && far < 120 && w.pop < 1500 && w.city && w.city.hamlets) for (const h of w.city.hamlets) if (!(w.out && h.out != null && w.out.list.some(o => o.id === h.out && o.state === 'active'))) label(h.x + .5, h.y - 2, 2, h.name, 'rgba(235,240,245,.8)', 12, 1);
  /* the nearest name wins; one that would lie over another, or under a bar, is left out */
  const taken = [...R.v3zones]; labels.sort((a, b) => a.d - b.d); for (const l of labels) { g.font = `600 ${l.px}px system-ui,sans-serif`; const tw = g.measureText(l.t).width, r = { x: l.p[0] - tw / 2 - 5, y: l.p[1] - l.px - 3, w: tw + 10, h: l.px + 9 }; if (r.x < 0 || r.x + r.w > R.vw || taken.some(q => r.x < q.x + q.w && r.x + r.w > q.x && r.y < q.y + q.h && r.y + r.h > q.y)) continue; taken.push(r); g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = 'rgba(10,14,20,.75)'; g.strokeText(l.t, l.p[0], l.p[1]); g.fillStyle = l.col; g.fillText(l.t, l.p[0], l.p[1]) }
  if (w.disc) for (const s of w.disc.sites) if (s.known && !s.done) { const p = P(s.x + .5, s.y + .5, 0), q = P(s.x + .5, s.y + .5, 1.1); const al = Math.min(1, 2.1 - p[2] / Math.max(16, far)); if (p[0] < 0 || p[0] > R.vw || al < .08) continue; g.globalAlpha = al * .9; const k = Math.max(7, Math.min(17, (p[1] - q[1]) * .7)); g.strokeStyle = '#3a2a1a'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0], p[1] - k); g.stroke(); g.fillStyle = '#ffd24a'; g.beginPath(); g.moveTo(p[0], p[1] - k); g.lineTo(p[0] + k * .6, p[1] - k * .8); g.lineTo(p[0], p[1] - k * .58); g.fill(); g.globalAlpha = 1 }
  if (R.names && far < 45) { let n = 0; for (const v of w.vills) { if (v.sleeping || (v.cur && v.cur.shelter)) continue; const p = P(v.x, v.y, .62, v); if (p[0] < 0 || p[1] < 0 || p[0] > R.vw || p[1] > R.vh) continue; if (++n > 60) break; g.font = '600 12px system-ui,sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.7)'; const t = v.name.split(' ')[0]; g.strokeText(t, p[0], p[1]); g.fillStyle = '#fff'; g.fillText(t, p[0], p[1]) } }
  /* where a disaster is about to be sent: the same ring as in the pixel view, laid on the ground */
  if (PU.tool === 'disaster' && DZ.kind && V3.ptr && !PU.touch) { const q = V3.aim || (V3.aim = V3.view.pick(...V3.ptr) || {}); if (q.x !== undefined) { const r = DZ_R[DZ.kind](CAL_SIZES[DZ.size]); g.save(); g.lineWidth = 2; g.setLineDash([6, 5]); g.lineDashOffset = -now / 60; g.strokeStyle = 'rgba(255,120,80,.95)'; g.fillStyle = 'rgba(255,90,50,.14)'; g.beginPath(); for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2, p = P(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r, .1); g.lineTo(p[0], p[1]) } g.fill(); g.stroke(); g.restore() } }
  try { drawPins(g, now, 0, 0, 1) } catch (e) { R.pins = [] } if (far < 60) { try { drawBubbles(g, w, sel, now, 0, 0, 1) } catch (e) { R.vo = null } } else if (R.vo) R.vo.rects = [];
}
/* one picture; true when the 3D view has drawn, false when the pixel view has to */
function v3Frame(w, sel, now, dt) {
  if (!V3.on || !V3.view) return false; const why = v3Blocked(); if (why) { if (V3.shown) { v3Show(false); if (why === 'danger' && !(w.cal.cur && w.cal.cur.mine)) v3Toast('Disasters are shown in the pixel view for now. 3D comes back when it is over.') } V3.away = true; v3Tag(); return false }
  /* the pixel view paints the land of the minimap; while it rests, this keeps the map up to date: at once for a new season, now and then for new ground */
  if (V3.shown) { const k = w.seed + ':' + w.arch + ':' + w.season + ':' + CFG.W + ':' + CFG.H + ':'; if (R.terrKey !== k + (w.terrVer || 0) && (!R.terrKey.startsWith(k) || now - (V3.miniAt || 0) > 15000)) { V3.miniAt = now; buildTerrain(w); R.terrKey = k + (w.terrVer || 0) } }
  if (V3.away) { V3.away = false; V3.view.resume() }
  try { const spin = (keys['q'] ? 1 : 0) - (keys['e'] ? 1 : 0); if (spin && V3.shown) V3.view.turn(spin * Math.min(0.1, dt / 1000) * 1.6); const turn = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].some(k => keys[k]), ok = V3.view.frame(w, sel, now, dt, { cam: R.cam, turn, speed, frac: Math.max(0, Math.min(1, acc)), vw: R.vw, vh: R.vh }); if (ok !== V3.shown) v3Show(ok); if (!ok) v3Tag(); if (ok) v3Over(w, sel, now); return ok } catch (e) { v3Fail(e); return false }
}
if (typeof document !== 'undefined' && document.getElementById('v3Btn')) document.getElementById('v3Btn').onclick = () => { v3Toggle(); document.getElementById('v3Btn').blur() };
if (typeof document !== 'undefined' && document.getElementById('set_v3d')) {
  const el = document.getElementById('set_v3d'), names = { low: 'Low', medium: 'Medium', high: 'High', ultra: 'Ultra' };
  /* Auto says which level it uses just now */
  const say = () => { const o = el.options[0], t = i18n('Auto') + (V3.view && el.value === 'auto' ? ' · ' + i18n(names[V3.view.info().level]) : ''); if (o.textContent !== t) o.textContent = t };
  addEventListener('load', () => { el.value = v3Detail() }); el.onchange = () => { lsSet('villagesim.3ddetail', el.value); if (V3.view) V3.view.detail(el.value); say() }; setInterval(() => { if (el.offsetWidth && document.activeElement !== el) say() }, 1500);
}
