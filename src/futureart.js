/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   futureart.js — v0.48: the late ages look and feel different (display only: no random numbers, nothing stored in the world).
   Street lamps along the roads once the town has electricity (posts by day, a warm glow at night), solar panels on the roofs once the village knows solar power, newer towers with teal glass,
   light strips and a spinning rooftop turbine, delivery drones that carry parcels between buildings once drones or automation are known, and a blinking beacon on every tall tower.
   All of it is drawn from the world as it is; a loaded save shows it at once. render.js calls these functions inside try/catch.
   ========================================================================== */
const futureEra = w => typeof techEra === 'function' ? techEra(w) : 0;
/* lamp posts on the road tiles (a fixed one in about eleven, chosen by the tile's own hash), from the Industrial Age on */
function lampAt(w, x, y) { return hash2(x * 7 + 3, y * 13 + 1) % 11 === 0 && w.road[y * CFG.W + x] > 0 }
function lampPosts(g, w, x0, x1, y0, y1) {
  if (futureEra(w) < 8) return; const T = CFG.T, W = CFG.W;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (w.road[y * W + x] > 0 && lampAt(w, x, y)) { const X = x * T + 13, Y = y * T + 3; rc(g, 'rgba(0,0,0,.18)', X, Y + 8, 3, 1); rc(g, '#3a4048', X + 1, Y + 1, 1, 8); rc(g, '#cfd6dc', X, Y, 3, 1) }
}
function lampGlow(g, w, tlx, tly, z, dark, x0, x1, y0, y1) {
  if (futureEra(w) < 8 || dark < 0.08) return; const T = CFG.T, W = CFG.W, k = Math.min(1, dark * 1.2); g.save(); g.globalCompositeOperation = 'lighter';
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (w.road[y * W + x] > 0 && lampAt(w, x, y)) {
    const sx = (x * T + 14.5 - tlx) * z, sy = (y * T + 3 - tly) * z; if (!(Number.isFinite(sx) && Number.isFinite(sy))) continue;
    const rr = 17 * z, gr = g.createRadialGradient(sx, sy, 0, sx, sy, rr); gr.addColorStop(0, `rgba(255,236,176,${0.42 * k})`); gr.addColorStop(0.35, `rgba(255,226,150,${0.16 * k})`); gr.addColorStop(1, 'rgba(255,220,140,0)'); g.fillStyle = gr; g.fillRect(sx - rr, sy - rr, rr * 2, rr * 2);
    g.fillStyle = `rgba(255,250,225,${0.8 * k})`; g.fillRect(Math.round(sx - z), Math.round(sy - 0.5 * z), Math.round(2 * z), Math.max(1, Math.round(z)));
  }
  g.restore();
}
/* solar panels on the roofs of houses, once the village knows solar and wind power (about two homes in three) */
function solarRoof(g, w, b, X, Y, st) {
  const sp = w.has('rocketry');                          // v0.55: in the space age every house carries panels
  if (!(w.has('renewables') || sp) || (!sp && (b.id * 7) % 3 === 0)) return;
  const pan = (x, y, wd, ht) => { rc(g, '#27427a', X + x, Y + y, wd, ht); rc(g, '#4a6fb0', X + x, Y + y, wd, 1); for (let c = 3; c < wd; c += 3) rc(g, '#3a5a96', X + x + c, Y + y, 1, ht); rc(g, 'rgba(255,255,255,.35)', X + x + 1, Y + y + 1, 2, 1) };
  if (st === 3) pan(10, 5, 11, 4); else if (st === 4) { pan(5, 4, 6, 4); pan(21, 4, 6, 4) } else if (st === 5) { pan(14, 1, 7, 3); pan(7, 6, 0, 0) }
}
/* v0.55 (#243): the space-age look for houses, once the village has rocketry: a dark slate door, bright cyan windows by day, a small tilted dish on about one roof in three (solar panels come from solarRoof) */
function spaceTown(g, w, b, X, Y, st, night) {
  if (!w.has('rocketry') || st < 3 || st > 5) return;
  const lit = b.occ.length > 0, glow = lit && night;
  const win = (x, y, wd, ht) => { if (!glow) rc(g, '#9fe8ff', X + x, Y + y, wd, ht), rc(g, '#e8fbff', X + x, Y + y, 1, 1) };
  if (st === 3) { rc(g, '#3b4452', X + 13, Y + 21, 6, 9); rc(g, '#9fe8ff', X + 17, Y + 25, 1, 1); win(5, 19, 5, 5); win(22, 19, 5, 5) }
  else if (st === 4) { rc(g, '#3b4452', X + 13, Y + 21, 6, 9); rc(g, '#9fe8ff', X + 17, Y + 25, 1, 1); for (const wx of [6, 21]) for (const wy of [13, 22]) win(wx, wy, 5, 5) }
  else { rc(g, '#3b4452', X + 12, Y + 23, 8, 7); rc(g, '#9fe8ff', X + 18, Y + 26, 1, 1); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) if (!(r === 2 && (c === 1 || c === 2))) win(5 + c * 6, 9 + r * 7, 3, 3) }
  if (b.id % 3 === 0) {                                   // a small tilted dish at the roof's top
    const dx = st === 3 ? 6 : st === 4 ? 24 : 24, dy = st === 5 ? -3 : 0;
    rc(g, '#9aa4af', X + dx + 2, Y + dy + 3, 1, 4); rc(g, '#c9d0d8', X + dx + 1, Y + dy + 1, 4, 1); rc(g, '#eef1f4', X + dx, Y + dy + 2, 5, 1); rc(g, '#aab4be', X + dx + 1, Y + dy + 3, 3, 1); rc(g, '#dfe4e9', X + dx + 3, Y + dy, 2, 1); rc(g, '#d4332f', X + dx + 2, Y + dy + 1, 1, 1);
  }
}
/* a tall tower: a beacon that blinks at night, and for towers raised in the Information Age teal glass, light strips and a spinning turbine on the roof */
function towerFuture(g, w, b, X, Y, st, now, night) {
  const H = st === 8 ? 58 : st === 7 ? 50 : 40, top = Y + 30 - H, newer = typeof eraBuilt === 'function' && eraBuilt(w, b) >= 10;
  if (newer) {
    g.fillStyle = 'rgba(60,200,210,.34)'; g.fillRect(X + 5, top + 2, 22, H - 2);
    for (let r = 0; r < ((H - 6) / 10 | 0); r++) rc(g, 'rgba(220,255,255,.55)', X + 5, top + 8 + r * 10, 22, 1);
    rc(g, '#4f9a5a', X + 5, top + 6, 2, H - 12); rc(g, '#243a63', X + 9, top - 3, 15, 2); for (let c = 12; c < 24; c += 3) rc(g, '#4a6fb0', X + c, top - 3, 1, 2);
    const a = now / 400 + b.id; rc(g, '#d8dde2', X + 16, top - 12, 1, 9); g.strokeStyle = '#f2f5f8'; g.lineWidth = 1; g.beginPath();
    for (let k = 0; k < 3; k++) { const r = a + k * 2.094; g.moveTo(X + 16.5, top - 12.5); g.lineTo(X + 16.5 + Math.cos(r) * 5, top - 12.5 + Math.sin(r) * 5) } g.stroke();
  }
  const on = ((now / 700 + b.id) | 0) % 2 === 0; if (night || w.tod > 0.55) { rc(g, on ? '#ff5040' : '#7a2a24', X + 14, top - 7, 2, 2); if (on) { g.fillStyle = 'rgba(255,80,60,.22)'; g.fillRect(X + 12, top - 9, 6, 6) } }
}
/* delivery drones: a handful over the screen, each carrying a parcel between two buildings, in a fixed pattern of the clock */
function droneArt(g, w, now, x0, x1, y0, y1) {
  if (!(w.has('drones') || w.has('automation'))) return;
  const gx = x0 >> 3, gy = y0 >> 3, key = (w._bv | 0) + ':' + gx + ':' + gy; if (R.drnKey !== key) {
    R.drnKey = key; R.drn = []; for (const b of w.buildings.values()) if ((b.type === 'house' || b.type === 'store' || b.type === 'market') && b.x >= x0 - 14 && b.x <= x1 + 14 && b.y >= y0 - 14 && b.y <= y1 + 14) R.drn.push(b);
  }
  const L = R.drn; if (!L || L.length < 4) return; const T = CFG.T, n = Math.min(10, L.length >> 1), dark = w.tod > 0.6;
  for (let i = 0; i < n; i++) {
    const ph = (now + i * 1213) / 14000, leg = Math.floor(ph), t0 = ph - leg, t = t0 * t0 * (3 - 2 * t0), A = L[(i * 37 + leg * 11) % L.length], B = L[(i * 53 + leg * 17 + 5) % L.length]; if (A === B) continue;
    const ax = (A.x + A.w / 2) * T, ay = (A.y + A.h / 2) * T, bx = (B.x + B.w / 2) * T, by = (B.y + B.h / 2) * T, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, h = 16 + 7 * Math.sin(Math.PI * t) + Math.sin(now / 230 + i);
    g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(Math.round(x - 3), Math.round(y + 2), 6, 2);
    rc(g, '#2b3138', Math.round(x - 2), Math.round(y - h), 4, 2); const sp = ((now / 55) | 0) % 2; rc(g, sp ? '#d6e6f0' : '#7f94a4', Math.round(x - 4), Math.round(y - h - 1), 3, 1); rc(g, sp ? '#7f94a4' : '#d6e6f0', Math.round(x + 1), Math.round(y - h - 1), 3, 1);
    if (t0 < 0.92) rc(g, '#c9a46a', Math.round(x - 1), Math.round(y - h + 2), 2, 2); if (dark) rc(g, ((now / 300 + i) | 0) % 2 ? '#7fe6ff' : '#2a5a6a', Math.round(x), Math.round(y - h + 1), 1, 1);
  }
}
