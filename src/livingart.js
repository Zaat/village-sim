/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   livingart.js — v0.59, display only: the look of shops, farmsteads, offices and the nature reserve, goods on the move
   (carts, trucks, vans, ships being unloaded) and the bus line. No random numbers, nothing saved.
   ========================================================================== */
const LA_AWN = [['#c8483a', '#f3ead6'], ['#2f7f8f', '#f3ead6'], ['#d99a2e', '#fff3d8'], ['#5a8f4a', '#f3ead6'], ['#7a5a9a', '#f0e6f4']];
function laAwning(g, x, y, w2, k, deep = 4) { for (let i = 0; i < w2; i += 2) rc(g, LA_AWN[k % 5][(i >> 1) % 2], x + i, y, 2, deep); rc(g, 'rgba(0,0,0,.25)', x, y + deep, w2, 1) }
function shopsArt(g, w, b, now, dark) {
  const T = CFG.T, X = b.x * T, Y = b.y * T, W2 = b.w * T, H2 = b.h * T, e = b.era || 0, lit = dark > 0.25 || w.tod > 0.55, open = w.tod > 0.05 && w.tod < 0.74, snow = w.season === 3, h = hash2(b.x * 5 + 3, b.y * 9 + 1), gl = lit && open ? '#ffe2a0' : '#9fc6da';
  rc(g, 'rgba(0,0,0,.22)', X + 2, Y + H2 - 2, W2 - 2, 4);
  if (e < 4) {       // stalls under one long roof
    rc(g, '#9a7448', X + 3, Y + 12, W2 - 6, H2 - 14); rc(g, '#7d5c38', X + 3, Y + H2 - 6, W2 - 6, 4);
    for (let r = 0; r < 9; r++) { const l = Math.round((8 - r) * 0.6); rc(g, r % 2 ? '#8a5a34' : '#a06a3e', X + l, Y + 3 + r, W2 - 2 * l, 1) } if (snow) rc(g, '#f4f6fa', X + 4, Y + 3, W2 - 8, 2);
    for (let k = 0; k < 3; k++) { const x = X + 5 + k * 14; laAwning(g, x, Y + 13, 12, h + k); rc(g, '#4e3a22', x, Y + 18, 1, 9); rc(g, '#4e3a22', x + 11, Y + 18, 1, 9); rc(g, '#6f5232', x, Y + 23, 12, 3); if (open) for (let i = 0; i < 4; i++) rc(g, ['#d9512f', '#e6b13c', '#7fa83f', '#c98ab0', '#e8dcc0'][(h + k * 3 + i) % 5], x + 1 + i * 3, Y + 21, 2, 2) }
    return;
  }
  if (e < 7) {       // a row of three shops, each with its own front
    const wl = ['#a65a3e', '#d8c8a0', '#8fa08a', '#b98a6a', '#c9b9a8'], rf = ['#4c5a69', '#8a3c30', '#5a5148'];
    for (let k = 0; k < 3; k++) { const x = X + 1 + k * 15 + (k ? 1 : 0), up = [8, 4, 6][(h + k) % 3], c = wl[(h + k * 2) % 5]; rc(g, c, x, Y + up, 14, H2 - up - 2); rc(g, 'rgba(0,0,0,.14)', x + 12, Y + up, 2, H2 - up - 2); rc(g, rf[(h + k) % 3], x - 1, Y + up - 2, 16, 4); if (snow) rc(g, '#f4f6fa', x - 1, Y + up - 2, 16, 1);
      for (const wx of [2, 8]) { rc(g, '#efe6d0', x + wx, Y + up + 4, 4, 5); rc(g, lit ? '#ffd98a' : '#8fb6ca', x + wx + 1, Y + up + 5, 2, 3) }
      laAwning(g, x, Y + 18, 14, h + k, 3); rc(g, gl, x + 1, Y + 22, 7, 6); rc(g, '#4a2f1c', x + 9, Y + 22, 4, 8) }
    return;
  }
  if (e < 9) {       // a department store: stone, tall windows, a corner clock, flags
    rc(g, '#d6cbb0', X + 2, Y - 8, W2 - 4, H2 + 6); rc(g, '#bfb397', X + W2 - 6, Y - 8, 4, H2 + 6); rc(g, '#8f8670', X + 1, Y - 11, W2 - 2, 3); if (snow) rc(g, '#f4f6fa', X + 1, Y - 11, W2 - 2, 1);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) { rc(g, '#a89c80', X + 5 + c * 7, Y - 5 + r * 11, 5, 9); rc(g, lit && (c + r * 3 + h) % 4 ? '#ffe2a0' : '#8fb6ca', X + 6 + c * 7, Y - 4 + r * 11, 3, 7) }
    laAwning(g, X + 3, Y + 17, W2 - 6, h, 4); for (let c = 0; c < 4; c++) { rc(g, '#5a5148', X + 4 + c * 11, Y + 22, 9, 7); rc(g, gl, X + 5 + c * 11, Y + 23, 7, 6) } rc(g, '#3a2a1c', X + W2 / 2 - 3, Y + 22, 7, 8); rc(g, '#d8b56a', X + W2 / 2, Y + 25, 1, 3);
    rc(g, '#efe8d6', X + W2 / 2 - 3, Y - 15, 7, 7); rc(g, '#333', X + W2 / 2, Y - 13, 1, 3); rc(g, '#333', X + W2 / 2, Y - 11, 2, 1); for (const fx of [6, W2 - 8]) { rc(g, '#777', X + fx, Y - 18, 1, 8); rc(g, LA_AWN[h % 5][0], X + fx + 1, Y - 18 + (((now / 400) | 0) % 2 ? 0 : 1), 5, 3) }
    return;
  }
  /* a shopping centre: a glass hall with a curved roof, a bright sign and tables outside */
  rc(g, '#e6e3da', X + 1, Y + 6, W2 - 2, H2 - 8); rc(g, '#c9c5ba', X + W2 - 5, Y + 6, 4, H2 - 8);
  for (let r = 0; r < 7; r++) { const l = Math.round(12 - Math.sqrt(Math.max(0, 49 - (6 - r) * (6 - r))) * 1.7); rc(g, r % 2 ? '#8fb9c9' : '#a9d0de', X + l, Y - 1 + r, W2 - 2 * l, 1) } if (snow) rc(g, '#f4f6fa', X + 8, Y - 1, W2 - 16, 2);
  for (let c = 0; c < 8; c++) { rc(g, lit && open ? ((c + h) % 3 ? '#ffe9b8' : '#ffd08a') : '#86b2c6', X + 4 + c * 5, Y + 15, 4, 13); rc(g, '#d8d4c8', X + 4 + c * 5, Y + 21, 4, 1) }
  const sc = LA_AWN[h % 5][0]; rc(g, sc, X + W2 / 2 - 11, Y + 8, 22, 5); rc(g, lit ? '#fff6d8' : '#f0ece0', X + W2 / 2 - 9, Y + 10, 18, 1);
  for (const u of [5, 39]) { rc(g, '#ddd6c4', X + u + 2, Y + H2 - 6, 1, 6); rc(g, LA_AWN[(h + 1) % 5][0], X + u - 1, Y + H2 - 8, 7, 2); rc(g, LA_AWN[(h + 1) % 5][0], X + u + 1, Y + H2 - 9, 3, 1) }
}
function farmsteadArt(g, w, b, now, dark) {
  const T = CFG.T, X = b.x * T, Y = b.y * T, W2 = b.w * T, H2 = b.h * T, e = b.era || 0, snow = w.season === 3, lit = dark > 0.25;
  rc(g, snow ? '#e2e8ea' : '#a88a5c', X, Y + 14, W2, H2 - 14); rc(g, 'rgba(0,0,0,.2)', X + 2, Y + H2 - 4, 34, 3);
  const wall = e >= 8 ? '#8d3a30' : '#96603a', roof = e >= 8 ? '#8f979c' : '#6a4a30'; rc(g, wall, X + 2, Y + 11, 28, 18); for (let k = 0; k < 7; k++) rc(g, 'rgba(0,0,0,.14)', X + 4 + k * 4, Y + 11, 1, 18);
  for (let r = 0; r < 11; r++) { const l = r < 5 ? 9 - r : Math.round((10 - r) * 0.8); rc(g, r % 3 === 2 ? 'rgba(0,0,0,.2)' : roof, X + l, Y + 1 + r, 32 - 2 * l, 1); if (r % 3 === 2) rc(g, roof, X + l, Y + 1 + r, 32 - 2 * l, 1) } if (snow) rc(g, '#f4f6fa', X + 8, Y + 1, 16, 3);
  rc(g, '#e9dfc8', X + 11, Y + 17, 11, 12); rc(g, '#5a3524', X + 12, Y + 18, 9, 11); rc(g, '#e9dfc8', X + 16, Y + 18, 1, 11); rc(g, lit ? '#ffd98a' : '#3a2a20', X + 14, Y + 12, 5, 3);
  rc(g, e >= 7 ? '#c9d0d4' : '#b59a6a', X + 33, Y - 4, 9, 32); rc(g, 'rgba(0,0,0,.16)', X + 39, Y - 4, 3, 32); rc(g, e >= 7 ? '#8f9aa0' : '#7a5a3a', X + 33, Y - 6, 9, 3); for (let k = 0; k < 4; k++) rc(g, 'rgba(0,0,0,.16)', X + 33, Y + 3 + k * 7, 9, 1);
  if (e >= 8) { rc(g, '#3f8a46', X + 40, Y + 22, 7, 4); rc(g, '#2f6a36', X + 43, Y + 19, 4, 3); rc(g, '#222', X + 40, Y + 25, 3, 3); rc(g, '#222', X + 44, Y + 24, 4, 4) } else { rc(g, '#d8b65a', X + 42, Y + 22, 5, 5); rc(g, '#c9a548', X + 42, Y + 24, 5, 1) }
}
/* a tower that has become offices: a band with the name of the house, a mast, and windows lit in working hours and a little after */
function officeOverlay(g, w, b, dark) {
  const T = CFG.T, X = b.x * T, Y = b.y * T, st = b.style || 0, H = st === 8 ? 58 : st === 7 ? 50 : st === 6 ? 40 : 30, top = Y + 30 - H, h = hash2(b.x, b.y), c = LA_AWN[h % 5][0], late = dark > 0.25 && w.tod < 0.82;
  if (st >= 6) { rc(g, h % 2 ? '#40627e' : '#53606c', X + 5, top + 2, 22, H - 3); rc(g, 'rgba(255,255,255,.14)', X + 5, top + 2, 2, H - 3); for (let r = 0; r < ((H - 10) / 4 | 0); r++) { rc(g, late && (r * 7 + h) % 5 < 3 ? '#ffe6a6' : '#9cc6de', X + 7, top + 7 + r * 4, 18, 2); rc(g, 'rgba(0,0,0,.18)', X + 12 + (r % 2) * 5, top + 7 + r * 4, 1, 2) } }
  rc(g, c, X + 6, top + 1, 20, 4); rc(g, '#fff6e0', X + 9, top + 3, 14, 1); rc(g, '#33393f', X + 11, Y + 24, 10, 6); rc(g, '#bfe0ee', X + 12, Y + 25, 8, 5);
}
function reserveArt(g, w, c, z) {
  const Q = reserveOf(w); if (!Q || z < 0.5) return; const T = CFG.T, X = (Q.x + 0.5) * T, Y = (Q.y + 0.5) * T; if (Math.abs(X - c.x) > R.vw / z + Q.r * T || Math.abs(Y - c.y) > R.vh / z + Q.r * T) return;
  g.save(); g.setLineDash([3, 5]); g.strokeStyle = 'rgba(150,215,140,.55)'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(X, Y, Q.r * T, Q.r * T, 0, 0, 6.2832); g.stroke(); g.restore();
  g.save(); g.font = 'bold 9px system-ui, sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(10,14,20,.7)'; g.fillStyle = '#c8f0b0'; const t = i18n(Q.name) + ' · ' + i18n('nature reserve'); g.strokeText(t, X, Y - Q.r * T - 4); g.fillText(t, X, Y - Q.r * T - 4); g.restore();
}
/* ---- goods on the move ----
   Loads run from where things are grown, cut, dug or landed to the nearest store, and from the stores to the shops. How many run follows what the town's hands really work at today (crowd.js workers). */
const LAG = { max: 16, bv: -1, near: new Map() };
const LA_LOAD = { food: '#d8b65a', wood: '#7a5230', stone: '#9a9a94', goods: '#b98a4a' };
function laStore(w, b, type) {
  if (LAG.bv !== (w._bv | 0)) { LAG.bv = w._bv | 0; LAG.near.clear() } const k = b.id + type; let r = LAG.near.get(k); if (r !== undefined) return r;
  r = null; let bd = 1e9; for (const s of w.of(type)) { const d = Math.abs(s.x - b.x) + Math.abs(s.y - b.y); if (d < bd && d > 1) { bd = d; r = s } } LAG.near.set(k, r); return r;
}
function goodsTraffic(g, w, inView, T, now, mv) {
  const L = transportLevel(w), C = w.crowd; if (!C || !C.workers || !w.of('store').length) return; const tod = w.tod, day = tod > 0.05 && tod < 0.72, wk = C.workers, n = Math.max(1, C.adults * 0.6), P = { x: 0, y: 0, dx: 0 }; let veh = 0;
  const near = b => inView(b.x - 16, b.y - 16, b.w + 32, b.h + 32), run = (a, b, load, per, s) => {
    if (veh >= LAG.max || !a || !b) return; const r = cwRoute(w, a, b); if (!r) return; const ph = ((mv / per) + s * 0.137) % 1, f = ph < 0.5 ? ph * 2 : 2 - ph * 2; cwAt(r, f, P); const gx = P.x | 0, gy = P.y | 0; if (!inView(gx, gy, 1, 1) || (w.under && w.under[gy * CFG.W + gx])) return;
    laVehicle(g, Math.round(P.x * T), Math.round(P.y * T), L >= 3 ? (load === 'goods' ? 'van' : 'truck') : 'cart', ph < 0.5 ? LA_LOAD[load] : null, (ph < 0.5 ? P.dx : -P.dx) >= 0 ? 1 : -1, s, now); veh++ };
  if (day) {
    const go = (list, share, load) => { if (share <= 0) return; const every = share > 0.25 ? 1 : share > 0.1 ? 2 : 3; for (const b of list) if ((b.id + w.day) % every === 0 && near(b)) run(b, laStore(w, b, 'store'), load, 13000, b.id) };
    go(w.of('farmstead'), (wk.food || 0) / n, 'food'); go(w.of('logcamp'), (wk.wood || 0) / n * 4, 'wood'); go(w.of('minecamp'), (wk.stone || 0) / n * 4, 'stone'); go(w.of('dock'), (wk.fish || 0) / n * 2, 'food');
    if (w.season === 2) { let k = 0; for (const f of w.of('farm')) if ((f.id + w.day) % 9 === 0 && k < 5 && near(f)) { run(f, laStore(w, f, 'store'), 'food', 12000, f.id); k++ } }       // the harvest comes in
    for (const s of w.of('shops')) if ((s.id + w.day) % 3 === 0 && near(s)) run(laStore(w, s, 'store'), s, 'goods', 15000, s.id);
  }
  /* a merchant ship at the quay: crates on the planks, and loads going up to the market */
  const d = (w.econ.caravan && w.econ.caravan.sea) || w.visit ? visitDock(w) : null;
  if (d && visitSail(w) < 0.05) { const X = d.x * T, Y = d.y * T; for (let k = 0; k < 4; k++) { const x = X - 5 + (k % 2) * 7, y = Y + 2 + (k >> 1) * 6 - (k % 2) * 2; rc(g, 'rgba(0,0,0,.2)', x, y + 5, 7, 2); rc(g, k % 2 ? '#a07a4a' : '#8a6a3a', x, y, 6, 6); rc(g, 'rgba(0,0,0,.2)', x, y + 2, 6, 1) } const m = laStore(w, d, 'market'); if (m && near(d)) for (let k = 0; k < 2; k++) run(d, m, 'goods', 12000, d.id + k * 3.6) }
  /* the bus line: two buses on a loop past the busiest places */
  const st = busStops(w); if (st.length >= 3 && tod > 0.03 && tod < 0.92) for (let k = 0; k < 2; k++) {
    const N = st.length, q = ((mv / (N * 9000)) + k / 2) % 1 * N, i = Math.floor(q), f = q - i, a = st[i], b = st[(i + 1) % N]; const r = cwRoute(w, a, b); if (!r) continue;
    const go = f < 0.16 ? 0 : f > 0.94 ? 1 : (f - 0.16) / 0.78, e = go * go * (3 - 2 * go); cwAt(r, e, P); if (!inView(P.x | 0, P.y | 0, 1, 1) || (w.under && w.under[(P.y | 0) * CFG.W + (P.x | 0)])) continue; laVehicle(g, Math.round(P.x * T), Math.round(P.y * T), 'bus', null, P.dx >= 0 ? 1 : -1, k, now) }
  for (const b of st) if (inView(b.x, b.y, b.w, b.h + 1)) { const x = Math.round((b.x + b.w) * T) - 3, y = Math.round((b.y + b.h) * T) - 2; rc(g, '#555c62', x, y - 9, 1, 11); rc(g, '#2f7fa8', x - 2, y - 11, 5, 4); rc(g, '#f3ead6', x - 1, y - 10, 3, 1) }
}
function laVehicle(g, ax, ay, kind, load, dir, s, now) {
  const r = (c, x, y, w2, h2) => rc(g, c, dir > 0 ? ax + x : ax - x - w2 + 1, ay + y, w2, h2);
  if (kind === 'bus') { r('rgba(0,0,0,.25)', -10, 0, 21, 2); r(s % 2 ? '#d99a2e' : '#2f7fa8', -10, -10, 20, 8); r('#dff0f6', -9, -9, 14, 3); r('#dff0f6', 7, -9, 2, 4); for (let k = 0; k < 4; k++) r(s % 2 ? '#d99a2e' : '#2f7fa8', -6 + k * 3, -9, 1, 3); r('#f3ead6', -10, -5, 20, 1); r('#25272c', -7, -2, 3, 3); r('#25272c', 4, -2, 3, 3); r('#ffe9a0', 9, -4, 1, 1); return }
  if (kind === 'cart') { r('rgba(0,0,0,.25)', -6, 0, 13, 2); r('#8a6a3a', -6, -5, 9, 3); if (load) { r(load, -5, -8, 7, 3); r('rgba(255,255,255,.2)', -5, -8, 7, 1) } r('#3a2a18', -5, -2, 3, 3); r('#3a2a18', 0, -2, 3, 3); r('#7a5a34', 4, -5, 5, 3); r('#4a3622', 8, -7, 2, 3); return }
  if (kind === 'van') { r('rgba(0,0,0,.25)', -7, 0, 14, 2); r(['#f0ece0', '#c8483a', '#3a6ea8', '#5a8f4a'][(s | 0) % 4], -7, -9, 10, 7); r('#dfe4e6', 3, -7, 4, 5); r('#8fbdd2', 4, -7, 2, 2); r('#25272c', -5, -2, 3, 3); r('#25272c', 3, -2, 3, 3); return }
  r('rgba(0,0,0,.25)', -9, 0, 18, 2); r('#5c6670', -9, -4, 12, 2); if (load) { r(load, -8, -9, 10, 5); r('rgba(255,255,255,.18)', -8, -9, 10, 1) } r(['#c8553a', '#3a6ea8', '#4f8a6a'][(s | 0) % 3], 3, -8, 5, 6); r('#9ad0e8', 5, -7, 3, 2); r('#25272c', -7, -2, 3, 3); r('#25272c', -2, -2, 3, 3); r('#25272c', 4, -2, 3, 3);
}
