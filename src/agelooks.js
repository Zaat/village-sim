/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   agelooks.js — v0.55 (#341, #232): the same buildings look different in each age. Display only: no random numbers, nothing stored in the world (variety comes from a hash of the place).
   The look follows the age a building was raised in (eraBuilt): before the stone age the drawing in render.js stays as it was; from the stone age a stone look; from the age of steel and glass a modern one.
   Market (stone arcade with a tile roof, steel and glass canopy), great hall (stone with a clock tower and slate roof, glass and concrete), warehouse quay (stone warehouse with a wooden crane, container
   gantry crane and stacks), small polish for the school, hospital and theatre, and coastal lights on headlands near the town and its quays (fire basket, stone harbour light, white mast with red bands).
   Every drawing stays inside the footprint the building has always had (the hall's clock tower, the crane and the lights may rise above it, as the old flags and chimneys did).
   ========================================================================== */
const lookTier = (w, b, modernFrom) => { const e = eraBuilt(w, b); return e < 3 ? 0 : e < modernFrom ? 1 : 2 };
const OUTL = '#2b3140';
function marketLook(g, w, b, now, tier) {
  const X = b.x * CFG.T, Y = b.y * CFG.T, sn = w.season, snow = sn === 3;
  if (tier === 1) {
    rc(g, snow ? '#d8d4c8' : '#bdb7a6', X, Y + 24, 48, 8); for (let i = 0; i < 8; i++) rc(g, '#aaa493', X + 3 + (i * 7) % 42, Y + 26 + (i % 3) * 2, 4, 1);
    rc(g, '#8f8a7e', X + 3, Y + 13, 42, 14);
    for (let i = 0; i < 4; i++) { rc(g, '#d8d2c2', X + 3 + i * 13, Y + 12, 3, 16); rc(g, '#bfb9a8', X + 5 + i * 13, Y + 12, 1, 16) }
    [['#c8443c', 0], ['#3c6fb4', 1], ['#4a9a4a', 2]].forEach(([c, i]) => { rc(g, c, X + 7 + i * 13, Y + 16, 8, 3); rc(g, '#f0e6d0', X + 7 + i * 13, Y + 19, 8, 1); rc(g, '#8a6a42', X + 7 + i * 13, Y + 21, 8, 4) });
    for (let r = 0; r < 9; r++) { const l = 9 - r; rc(g, r % 2 ? '#9a463a' : '#8a3c30', X + l, Y + 4 + r, 48 - 2 * l, 1) }
    rc(g, '#6e2c22', X, Y + 12, 48, 1); rc(g, '#d8d2c2', X + 22, Y, 4, 5); rc(g, '#c9a22a', X + 23, Y + 1, 2, 2);
    if (snow) for (let r = 0; r < 4; r++) rc(g, '#f4f6fa', X + 9 - r + 4, Y + 4 + r, 48 - 2 * (9 - r) - 8, 1);
  } else {
    rc(g, '#9aa0a6', X, Y + 24, 48, 8); rc(g, '#b4b9be', X, Y + 24, 48, 1);
    rc(g, '#e8ecef', X + 1, Y + 6, 46, 5); rc(g, '#9fd0e8', X + 3, Y + 7, 42, 2); rc(g, '#c9d0d8', X + 1, Y + 11, 46, 1);
    for (let i = 0; i < 4; i++) rc(g, '#6a7480', X + 3 + i * 13, Y + 11, 2, 15);
    [['#e0524a', 0], ['#3c8fd4', 1], ['#5ab04a', 2]].forEach(([c, i]) => { for (let k = 0; k < 9; k++) rc(g, k % 2 ? c : '#f4f4f0', X + 6 + i * 13 + k, Y + 13, 1, 3); rc(g, '#7a838c', X + 6 + i * 13, Y + 19, 9, 5); rc(g, c, X + 7 + i * 13, Y + 18, 3, 2); rc(g, '#f0c040', X + 11 + i * 13, Y + 18, 3, 2) });
    rc(g, '#2b5da0', X + 14, Y + 1, 20, 4); for (let k = 0; k < 4; k++) rc(g, '#fff', X + 16 + k * 4, Y + 2, 2, 2);
    if (snow) rc(g, '#f4f6fa', X + 1, Y + 5, 46, 1);
  }
}
function marketWagonOnly() { }
function hallLook(g, w, b, now, dark) {
  const tier = lookTier(w, b, 6); if (!tier) return false;
  const T = CFG.T, X = b.x * T + 3, Y = b.y * T, snow = w.season === 3, lit = dark > 0.3;
  rc(g, 'rgba(0,0,0,.22)', X - 2, Y + 45, 58, 4);
  if (tier === 1) {
    rc(g, '#8f8a80', X + 2, Y + 40, 54, 7); rc(g, '#a8a498', X + 4, Y + 38, 50, 3);
    rc(g, '#d8d4c8', X + 5, Y + 19, 48, 20); for (let k = 0; k < 7; k++) rc(g, '#c4bfb0', X + 5 + k * 8, Y + 19, 1, 20);
    for (let r = 0; r < 10; r++) { const l = r * 1.2 | 0; rc(g, r % 2 ? '#5a6a7a' : '#4e5e6e', X + 2 + l, Y + 9 + r, 54 - 2 * l, 1) } rc(g, '#3e4c5a', X + 2, Y + 19, 54, 1);
    if (snow) for (let r = 0; r < 3; r++) rc(g, '#f4f6fa', X + 3 + r * 1.2, Y + 9 + r, 52 - 2.4 * r, 1);
    rc(g, '#c4bfb0', X + 22, Y + 6, 14, 33); rc(g, '#d8d4c8', X + 23, Y + 7, 12, 32);
    for (let r = 0; r < 6; r++) rc(g, r % 2 ? '#5a6a7a' : '#4e5e6e', X + 22 + r, Y + 2 + r, 14 - 2 * r, 1); rc(g, '#3e4c5a', X + 28, Y - 4, 2, 8); rc(g, '#c9a22a', X + 27, Y - 5, 4, 2);
    rc(g, '#f4f0e4', X + 26, Y + 9, 6, 6); rc(g, OUTL, X + 28, Y + 10, 1, 3); rc(g, OUTL, X + 28, Y + 12, 2, 1);
    rc(g, '#3e2a18', X + 25, Y + 28, 8, 11); rc(g, '#5a3d22', X + 26, Y + 29, 6, 10);
    for (const wx of [X + 9, X + 16, X + 38, X + 45]) { rc(g, '#3e2a18', wx, Y + 25, 5, 9); rc(g, lit ? '#ffd98a' : '#9fc4d8', wx + 1, Y + 26, 3, 7) }
    rc(g, '#5a3d22', X + 49, Y + 2, 1, 10); rc(g, '#c8443c', X + 50, Y + 2, 6, 4);
  } else {
    rc(g, '#9ea3a8', X + 2, Y + 42, 54, 5); rc(g, '#b4b9be', X + 2, Y + 42, 54, 1);
    rc(g, '#cfd4d8', X + 4, Y + 16, 50, 26); rc(g, '#b4bac0', X + 4, Y + 16, 50, 2);
    for (let r = 0; r < 4; r++) { rc(g, lit ? '#ffe6a0' : '#7fc4e8', X + 7, Y + 20 + r * 5, 44, 3); rc(g, lit ? '#fff4cf' : '#d8f0ff', X + 7, Y + 20 + r * 5, 44, 1) }
    for (let k = 0; k < 7; k++) rc(g, '#cfd4d8', X + 7 + k * 7, Y + 19, 1, 18);
    rc(g, '#e8ecef', X + 2, Y + 12, 54, 5); rc(g, '#b4bac0', X + 2, Y + 16, 54, 1);
    if (snow) rc(g, '#f4f6fa', X + 2, Y + 11, 54, 1);
    for (let k = 0; k < 6; k++) { rc(g, '#e8ecef', X + 8 + k * 8, Y + 17, 3, 25); rc(g, '#b4bac0', X + 10 + k * 8, Y + 17, 1, 25) }
    rc(g, '#2b3140', X + 24, Y + 32, 10, 10); rc(g, lit ? '#ffe6a0' : '#7fc4e8', X + 25, Y + 33, 8, 9);
    rc(g, '#6a7480', X + 8, Y + 0, 1, 13); rc(g, '#c8443c', X + 9, Y + 0, 6, 4); rc(g, '#6a7480', X + 49, Y + 0, 1, 13); rc(g, '#3c6fb4', X + 43, Y + 0, 6, 4);
  }
  return true;
}
function quayLook(g, w, b, now, dark, e) {
  const X = b.x * CFG.T, Y = b.y * CFG.T, Wd = b.w * CFG.T, snow = w.season === 3, modern = e >= 7, top = Y + Wd * 0 + 0;
  let wet = 0; for (let k = 0; k < b.w; k++) { const tt = w.terr[(b.y + b.h) * CFG.W + b.x + k]; if (tt === TERR.SHALLOW || tt === TERR.DEEP) wet++ }
  if (wet) for (let k = 0; k <= b.w; k++) { rc(g, '#4a3622', X + 2 + k * (Wd - 6) / b.w, Y + 27, 2, 8 + (k % 2)); rc(g, 'rgba(255,255,255,.25)', X + 2 + k * (Wd - 6) / b.w - 1, Y + 34, 4, 1) }
  rc(g, 'rgba(0,0,0,.22)', X + 1, Y + 30, Wd, 3);
  if (!modern) {
    rc(g, '#8c8478', X + 14, Y + 26, 34, 7); rc(g, '#a29a8c', X + 14, Y + 26, 34, 1); for (let i = 0; i < 5; i++) rc(g, '#767066', X + 17 + i * 7, Y + 28, 1, 4);
    rc(g, '#a8885a', X + 22, Y + 10, 22, 16); rc(g, '#8a3c30', X + 20, Y + 6, 26, 6); rc(g, '#6e2c22', X + 20, Y + 11, 26, 1); rc(g, '#5a3d22', X + 30, Y + 16, 8, 10); rc(g, '#c9a070', X + 24, Y + 13, 3, 3);
    if (snow) rc(g, '#f4f6fa', X + 20, Y + 6, 26, 1);
    const sw = Math.round(Math.sin(now / 900 + b.id)); rc(g, '#6a4a2a', X + 16, Y + 8, 2, 18); rc(g, '#6a4a2a', X + 10, Y + 8, 10, 2); rc(g, '#8a6a42', X + 10, Y + 10, 2, 6 + (sw > 0 ? 1 : 0)); rc(g, '#c9a070', X + 9, Y + 16 + (sw > 0 ? 1 : 0), 4, 3);       // wooden crane with a hanging bale
    rc(g, '#4a3220', X + 14, Y + 24, 2, 3);
  } else {
    const sx = X - 2;
    rc(g, '#9ea3a8', sx + 12, Y + 26, 36, 7); rc(g, '#b4b9be', sx + 12, Y + 26, 36, 1);
    [['#d4443c', 0, 0], ['#3c7fd0', 7, 0], ['#e0a030', 14, 0], ['#4a9a5a', 3, -5], ['#d4443c', 10, -5]].forEach(([c, dx, dy]) => { rc(g, '#2b3140', sx + 28 + dx, Y + 19 + dy, 7, 6); rc(g, c, sx + 29 + dx, Y + 20 + dy, 5, 4); rc(g, 'rgba(255,255,255,.35)', sx + 29 + dx, Y + 20 + dy, 5, 1) });
    rc(g, '#e8a020', sx + 9, Y + 4, 2, 24); rc(g, '#e8a020', sx + 24, Y + 4, 2, 24); rc(g, '#e8a020', sx + 9, Y + 4, 17, 2); rc(g, '#e8a020', sx + 4, Y + 8, 38, 2); rc(g, '#c07a10', sx + 4, Y + 10, 38, 1);       // gantry crane
    const bob = Math.round(Math.sin(now / 700 + b.id)); rc(g, '#6a7480', sx + 17, Y + 10, 1, 9 + bob); rc(g, '#3c7fd0', sx + 14, Y + 18 + bob, 7, 4); rc(g, '#c07a10', sx + 9, Y + 26, 2, 3); rc(g, '#c07a10', sx + 24, Y + 26, 2, 3);
  }
}
/* small polish for the school, hospital and theatre: a stone cornice and pilasters in the stone age, glass bands and a steel door from the age of steel and glass (flat roofs already come from render.js) */
function publicPolish(g, w, b, X, Y, Wd, top, e, t, lit, dx) {
  if (t !== 'school' && t !== 'hospital' && t !== 'theatre') return;
  if (e >= 6) {
    for (let k = X + 5; k < X + Wd - 8; k += 12) if (Math.abs(k + 4 - (dx + 4)) > 7) { rc(g, '#4a5560', k - 1, top + 14, 10, 8); rc(g, lit ? '#ffe6a0' : '#7fc4e8', k, top + 15, 8, 6); rc(g, lit ? '#fff4cf' : '#d8f0ff', k, top + 15, 8, 1) }
    rc(g, '#4a5560', dx - 1, top + 15, 10, 13); rc(g, lit ? '#ffe6a0' : '#7fc4e8', dx, top + 16, 8, 12); rc(g, '#4a5560', dx + 3, top + 16, 1, 12);
    if (t === 'theatre') { rc(g, '#2b3140', X + Wd / 2 - 10, top + 3, 20, 5); for (let k = 0; k < 5; k++) rc(g, ((k + ((now0() / 350) | 0)) % 2) && lit ? '#ffe27a' : '#e0b030', X + Wd / 2 - 8 + k * 4, top + 5, 2, 1) }
  } else if (e >= 3) {
    rc(g, '#efe8d6', X + 2, top + 12, Wd - 4, 1); rc(g, '#e2dccb', X + 2, top + 13, 2, 15); rc(g, '#e2dccb', X + Wd - 4, top + 13, 2, 15); rc(g, '#efe8d6', dx - 1, top + 14, 10, 1);
    if (t === 'theatre') { rc(g, '#c0394a', X + Wd / 2 - 8, top + 8, 16, 3); rc(g, '#e0b030', X + Wd / 2 - 8, top + 11, 16, 1) }
  }
}
const now0 = () => (typeof R !== 'undefined' && R.animNow) || 0;       // v0.56 (#368): the village's drawing clock
/* coastal lights: on headlands (land with water on most sides) near the town or a quay, not on every shore; same places every visit */
function coastSpots(w) {
  const T = CFG.T, W = CFG.W, H = CFG.H, docks = [...w.of('dock'), ...w.of('quay')], cx = w.cx, cy = w.cy, out = [];
  if (!docks.length) return out;
  const isW = i => w.terr[i] <= TERR.SHALLOW;
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
    const i = y * W + x, t = w.terr[i]; if (t !== TERR.SAND && t !== TERR.GRASS && t !== TERR.ROCK) continue;
    let wn = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && isW(i + dy * W + dx)) wn++;
    if (wn < 5) continue;
    let dd = Math.hypot(x - cx, y - cy) * 0.6; for (const d of docks) dd = Math.min(dd, Math.hypot(x - d.x, y - d.y)); if (dd > 26 || dd < 5) continue;
    out.push({ x, y, s: dd + hash2(x * 3 + 1, y * 5 + 2) % 1000 / 1000 * 14 });
  }
  out.sort((a, b) => a.s - b.s); const pick = [], occ = new Set();
  for (const b of w.buildings.values()) for (let yy = b.y; yy < b.y + b.h; yy++) for (let xx = b.x; xx < b.x + b.w; xx++) occ.add(yy * W + xx);
  const free = c => { for (let yy = c.y - 2; yy <= c.y + 5; yy++) for (let xx = c.x - 2; xx <= c.x + 2; xx++) if (occ.has(yy * W + xx)) return false; return true };          // nothing may stand on it or hide it (a tower in front covers a light behind it)
  for (const c of out) { if (!free(c)) continue; if (pick.every(p => Math.hypot(p.x - c.x, p.y - c.y) >= 18)) pick.push(c); if (pick.length >= 4) break }
  return pick;
}
/* v0.56 (#389): the shore light on this tile, if one is drawn there: its name and what it is */
function coastAt(w, x, y) {
  const c = R.coastL; if (!c || c.w !== w || !c.list || !w.has('boats')) return null; const nd = w.of('dock').length + w.of('quay').length; if (!nd) return null;
  const n = Math.min(c.list.length, 1 + (nd >= 3) + (nd >= 6) + (w.of('quay').length > 0)); if (!c.list.slice(0, n).some(s => s.x === x && (y === s.y || y === s.y - 1))) return null;
  const age = techEra(w); return age < 3 ? ['Beacon fire', 'A fire kept on the headland so boats can find their way home.'] : age < 7 ? ['Harbour light', 'A stone light on the headland that guides boats to the quays.'] : ['Shore beacon', 'An automatic light on the headland, watching over the shipping.'];
}
function coastLightsArt(g, w, rows, x0, x1, y0, y1, now, dark) {
  if (!w.has('boats')) return;
  const nd = w.of('dock').length + w.of('quay').length; if (!nd) return;
  const key = w.terr, c = R.coastL || (R.coastL = { key: null, list: null });
  if (c.key !== key || c.w !== w) { c.key = key; c.w = w; c.list = coastSpots(w) }
  const n = Math.min(c.list.length, 1 + (nd >= 3) + (nd >= 6) + (w.of('quay').length > 0)), T = CFG.T, age = techEra(w), tier = age < 3 ? 0 : age < 7 ? 1 : 2;
  for (let k = 0; k < n; k++) {
    const s = c.list[k]; if (s.x < x0 - 2 || s.x > x1 + 2 || s.y < y0 - 2 || s.y > y1 + 2) continue;
    const row = rows[Math.min(y1 + 3, Math.max(y0, s.y))]; if (!row) continue;
    row.push({ y: (s.y + 1) * T, fn: () => coastLight(g, s.x * T, s.y * T - 10, tier, now, dark, k) });
  }
}
function coastLight(g, X, Y, tier, now, dark, k) {
  rc(g, '#6e6a64', X, Y + 20, 16, 6); rc(g, '#8a867e', X + 1, Y + 18, 13, 4); rc(g, '#a29e96', X + 2, Y + 18, 10, 1);
  const night = dark > 0.3, fl = ((now / 120 + k * 7) | 0) % 5;
  if (tier === 0) { rc(g, '#6a4a2a', X + 7, Y + 12, 2, 14); rc(g, '#4a4a52', X + 4, Y + 10, 8, 3); rc(g, '#f7b733', X + 6, Y + 6, 4, 4); rc(g, '#fff1a8', X + 7, Y + 7, 2, 2); rc(g, '#e8672a', X + 5, Y + 9, 6, 1); if (fl < 2) rc(g, '#ff9a3c', X + 7, Y + 4, 2, 2);
    if (night) { g.fillStyle = 'rgba(255,200,110,.22)'; g.fillRect(X - 3, Y - 2, 22, 16); g.fillStyle = 'rgba(255,214,140,.2)'; g.fillRect(X + 1, Y + 2, 14, 9) } }
  else if (tier === 1) { rc(g, '#dcd8cc', X + 4, Y + 12, 8, 14); rc(g, '#bdb9ac', X + 9, Y + 12, 3, 14); rc(g, '#c4282c', X + 4, Y + 18, 8, 2); rc(g, '#3a3a40', X + 3, Y + 10, 10, 2); rc(g, night ? '#ffffcc' : '#fff2a8', X + 5, Y + 7, 6, 3); rc(g, '#8a2a24', X + 4, Y + 5, 8, 2); rc(g, '#3e2c1c', X + 7, Y + 23, 3, 3); if (night) beam(g, X + 8, Y + 8, now, k) }
  else { rc(g, '#f2f4f6', X + 6, Y + 4, 4, 22); rc(g, '#c9d0d8', X + 9, Y + 4, 1, 22); rc(g, '#c4282c', X + 6, Y + 11, 4, 3); rc(g, '#c4282c', X + 6, Y + 19, 4, 3); rc(g, '#3a3a40', X + 5, Y + 2, 6, 2); rc(g, night ? '#ffffd0' : '#fff6b0', X + 6, Y - 1, 4, 3); rc(g, '#e8ecef', X + 5, Y + 23, 6, 4); if (night) beam(g, X + 8, Y, now, k) }
}
function beam(g, cx, cy, now, k) {                        // a lamp's sweep at night: a bright strip that swings from one side to the other
  const ph = (now / 2600 + k * 0.37) % 1, side = ph < 0.5 ? -1 : 1, a = Math.sin(ph * Math.PI * 2) ** 2, len = 10 + Math.round(a * 22);
  g.fillStyle = `rgba(255,246,176,${0.1 + 0.3 * a})`; g.fillRect(side > 0 ? cx + 2 : cx - 2 - len, cy - 1, len, 3);
  g.fillStyle = `rgba(255,255,220,${0.05 + 0.18 * a})`; g.fillRect(side > 0 ? cx + 2 : cx - 2 - len, cy - 3, len, 7);
}
