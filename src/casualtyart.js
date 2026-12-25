/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* casualtyart.js — display only (#426): graves, the dead waiting to be fetched, the hurt, those under the wreckage, and the litter they are carried on. No blood anywhere. */
const casCloth = '#e9e4d8', casClothDark = '#c9c2b2';
/* somebody lying down, head to the right; cov: covered with a cloth */
function casBody(g, x, y, p, cov) {
  calPx(g, 'rgba(0,0,0,.2)', x - 7, y - 1, 14, 2);
  if (cov) { calPx(g, casCloth, x - 6, y - 5, 12, 4); calPx(g, '#f7f3ea', x - 6, y - 5, 12, 1); calPx(g, casClothDark, x - 6, y - 2, 12, 1); calPx(g, casClothDark, x + 2, y - 5, 1, 4); return }
  const shirt = (p.sex === 'f' ? SHIRTS_F : SHIRTS_M)[p.look % 5], skin = SKIN[(p.look >> 3) % 5], hair = p.el ? '#b9bdc2' : HAIR[(p.look >> 5) % 6];
  calPx(g, '#3b3f4a', x - 7, y - 4, 4, 3); calPx(g, shirt, x - 3, y - 5, 6, 4); calPx(g, 'rgba(0,0,0,.15)', x - 3, y - 2, 6, 1); calPx(g, skin, x + 3, y - 5, 4, 4); calPx(g, hair, x + 6, y - 5, 2, 4);
}
const casLook = v => ({ sex: v.sex, look: v.look, el: v.isElder() ? 1 : 0 });
/* drawVillager hands over here for anybody trapped or badly hurt */
function casLying(g, v, w, now, sel) {
  const x = Math.round(v.x * CFG.T), y = Math.round(v.y * CFG.T);
  if (sel === v) { g.strokeStyle = '#fff'; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y - 2, 10, 5, 0, 0, 7); g.stroke() }
  if (v.hurt) { if (v.hurt.bed || v.hurt.by) return; casBody(g, x, y, casLook(v)); calPx(g, '#f4f1e8', x + 3, y - 4, 4, 1); if ((now / 900 + v.id) % 3 < 1.4) casCall(g, x + 4, y - 9); return }
  const a = Math.sin(now / 260 + v.id), skin = SKIN[(v.look >> 3) % 5], shirt = (v.sex === 'f' ? SHIRTS_F : SHIRTS_M)[v.look % 5];       // an arm out of the rubble, waving
  calPx(g, '#4a4038', x - 4, y - 2, 9, 3); calPx(g, shirt, x, y - 6, 2, 5); calPx(g, skin, x + Math.round(a), y - 10, 2, 4); calPx(g, skin, x - 1 + Math.round(a * 1.6), y - 11, 4, 2); if ((now / 900 + v.id) % 3 < 1.4) casCall(g, x + 2, y - 15);
}
/* a small call for help */
function casCall(g, x, y) { calPx(g, 'rgba(255,255,255,.92)', x - 3, y - 7, 7, 8); calPx(g, 'rgba(255,255,255,.92)', x - 1, y + 1, 3, 1); calPx(g, '#d2452e', x, y - 6, 1, 4); calPx(g, '#d2452e', x, y - 1, 1, 1) }
/* two poles and a cloth, pulled along behind the bearer */
function casLitter(g, v, w, x, y) {
  if (!v.cur || !v.cur.litter) return; const d = v.dir >= 0 ? 1 : -1, cx = x - d * 14, o = v.cur.litter === 'hurt' ? w.vills.find(p => p.id === v.bear) : w.cas && w.cas.bodies.find(b => b.id === v.bear); if (!o) return;
  calPx(g, 'rgba(0,0,0,.18)', cx - 9, y - 1, 18, 2); for (let i = 0; i < 22; i++) { const px = x - d * (3 + i); calPx(g, '#7a5a3a', px, y - 6 + Math.round(i * 0.2), 1, 1) } calPx(g, '#a48a63', cx - 8, y - 3, 16, 2);
  if (v.cur.litter === 'hurt') { casBody(g, cx, y - 1, casLook(o)); calPx(g, casCloth, cx - 6, y - 6, 8, 4); calPx(g, casClothDark, cx - 6, y - 3, 8, 1) } else casBody(g, cx, y - 1, o, true);
}
/* ----- the graveyard ----- */
function casStone(g, x, y, gr, fresh, season) {
  const k = gr.id % 4, c = k === 2 ? ['#8f7a5c', '#6f5c42', '#a8926f'] : ['#9aa0a4', '#70767b', '#b9bfc2'];
  if (fresh) { calPx(g, '#7f5c39', x - 3, y + 1, 7, 4); calPx(g, '#a07f55', x - 3, y + 1, 7, 1) } else calPx(g, season === 3 ? '#cfd8dd' : 'rgba(40,60,20,.16)', x - 3, y + 1, 7, 3);
  calPx(g, 'rgba(0,0,0,.2)', x - 2, y, 6, 1); if (k === 0) { calPx(g, c[0], x - 2, y - 5, 5, 6); calPx(g, c[0], x - 1, y - 6, 3, 1) } else if (k === 1) calPx(g, c[0], x - 2, y - 4, 5, 5); else calPx(g, c[0], x - 1, y - 6, 3, 7);
  const l = k > 1 ? x - 1 : x - 2, wd = k > 1 ? 3 : 5, top = k === 0 ? 6 : k === 1 ? 4 : 6; calPx(g, c[2], l, y - (k === 0 ? 5 : top), 1, k === 0 ? 5 : top); calPx(g, c[1], l + wd - 1, y - (k === 0 ? 4 : top - 1), 1, k === 0 ? 5 : top); if (season === 3) calPx(g, '#eef3f5', l, y - top, wd, 1);
  if (gr.fl) { calPx(g, ['#e8c14a', '#d9667a', '#ffffff'][gr.id % 3], x - 2, y + 2, 2, 2); calPx(g, '#d9667a', x + 1, y + 2, 2, 1) }
}
function casYardArt(g, w, y) {
  const T = CFG.T, X = y.x * T, Y = y.y * T, W = y.w * T, H = y.h * T; calPx(g, w.season === 3 ? 'rgba(120,140,150,.12)' : 'rgba(30,70,30,.14)', X + 1, Y + 1, W - 2, H - 2);
  const post = (a, b) => { calPx(g, 'rgba(0,0,0,.18)', a + 1, b + 1, 2, 1); calPx(g, '#6b4f36', a, b - 5, 2, 6); calPx(g, '#8a6a4a', a, b - 5, 1, 6) };       // a low fence with a gap for the gate
  const rail = (a, b, n) => { calPx(g, '#7a5a3a', a, b - 4, n, 1); calPx(g, '#6b4f36', a, b - 2, n, 1) }, gate = 14, mid = X + W / 2;
  rail(X, Y + 3, W); for (let i = 0; i <= y.w; i++) post(X + i * (W - 2) / y.w, Y + 3); for (let j = 1; j <= y.h; j++) { post(X, Y + 3 + j * (H - 4) / (y.h + 1)); post(X + W - 2, Y + 3 + j * (H - 4) / (y.h + 1)) }
  calPx(g, '#7a5a3a', X, Y, 1, H - 2); calPx(g, '#7a5a3a', X + W - 1, Y, 1, H - 2); rail(X, Y + H - 1, W / 2 - gate / 2); rail(mid + gate / 2, Y + H - 1, W / 2 - gate / 2); for (const a of [X, X + W * 0.2, mid - gate / 2 - 2, mid + gate / 2, X + W * 0.8, X + W - 2]) post(a, Y + H - 1);
}
function casGround(g, w, now) {
  const C = w.cas; if (!C) return; const T = CFG.T; for (const y of C.yards) casYardArt(g, w, y);
  const by = new Map(); for (const v of w.vills) if (v.grave) by.set(Math.round(v.grave.x * 2) + ':' + (v.grave.y | 0), 1);
  for (const gr of C.graves.slice().sort((a, b) => a.s - b.s)) { const p = casSpot(w, gr); if (!p) continue; gr.id = gr.id || 1; const mourned = by.has(Math.round(p.x * 2) + ':' + (p.y | 0)); casStone(g, Math.round(p.x * T), Math.round(p.y * T), mourned ? { id: gr.id, fl: 1 } : gr, w.day - gr.day < 6, w.season) }
  for (const b of C.bodies) { if (b.e != null) continue; const c = b.by && w.vills.find(v => v.id === b.by); if (c && c.cur && c.cur.litter) continue; casBody(g, Math.round(b.x * T), Math.round(b.y * T), b, b.cov) }
}
