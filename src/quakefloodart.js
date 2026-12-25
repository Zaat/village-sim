/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* quakefloodart.js — display only (#359): cracks and dust of an earthquake, and flood water that climbs over the streets, stands and drains away. Same pixel sizes and colours as the rest of the map. */
const calView = () => { const T = CFG.T, c = R.cam, hw = R.vw / (2 * c.z), hh = R.vh / (2 * c.z); return [Math.floor((c.x - hw) / T) - 1, Math.floor((c.y - hh) / T) - 1, Math.ceil((c.x + hw) / T) + 1, Math.ceil((c.y + hh) / T) + 1] };
/* ----- cracks: they open while it shakes, stay a season and close ----- */
function qkLines(w, m) {       // three or four ragged lines with short branches, as points; kept
  const P = CALA.cracks || (CALA.cracks = new Map()), key = w.seed + ':' + m.t + ':' + m.seed; let L = P.get(key); if (L) return L; if (P.size > 8) P.clear();
  const q = calRnd(m.seed * 613 + 17), T = CFG.T; L = []; const n = 2 + Math.round(m.r / 9);
  for (let k = 0; k < n; k++) {
    let x = (m.x + (q() - 0.5) * m.r * 0.9) * T, y = (m.y + (q() - 0.5) * m.r * 0.9) * T; const dir = q() < 0.5 ? 1 : -1, len = 10 + Math.round(q() * m.r * 1.1), pts = [];
    for (let i = 0; i < len; i++) { const nx = x + dir * (3 + q() * 4), ny = y + (q() - 0.45) * 8; pts.push([x, y, nx, ny, Math.sin((i + 0.7) / (len + 0.4) * 3.1416), i / len]); if (i % 5 === 2) { let a = nx, b = ny; const s = q() < 0.5 ? 1 : -1; for (let j = 0; j < 4; j++) { pts.push([a, b, a + dir * 3, b + s * 3, 0.3 - j * 0.07, (i + j) / len]); a += dir * 3; b += s * 3 } } x = nx; y = ny }
    L.push(pts);
  }
  P.set(key, L); return L;
}
function qkCracks(g, w, m, grown, fade) {
  const T = CFG.T, dry = (x, y) => { const i = (y / T | 0) * CFG.W + (x / T | 0); return !calWater(w.terr[i]) }; g.globalAlpha = fade;
  for (const pts of qkLines(w, m)) for (const [x, y, nx, ny, k, at] of pts) {
    if (at > grown) continue; const st = Math.max(1, Math.ceil(Math.max(Math.abs(nx - x), Math.abs(ny - y)) / 2)), wd = k > 0.62 ? 4 : 2;
    for (let i = 0; i < st; i++) { const X = Math.round((x + (nx - x) * i / st) / 2) * 2, Y = Math.round((y + (ny - y) * i / st) / 2) * 2; if (!dry(X, Y)) continue; calPx(g, '#3a2f28', X, Y, 2, wd); if (wd > 2) calPx(g, '#241d19', X, Y, 2, 2); calPx(g, 'rgba(235,225,205,.38)', X, Y + wd, 2, 1) }
  }
  g.globalAlpha = 1;
}
function qkGround(g, w) {
  const C = w.cal, c = C.cur; for (const m of C.marks) if (m.k === 'crack') qkCracks(g, w, m, 1, Math.max(0, 1 - Math.max(0, w.day - m.day - 16) / 24));
  if (c && c.k === 'quake' && w.tick >= c.t1 && w.tick < c.t2) qkCracks(g, w, { x: c.x, y: c.y, r: c.r, t: c.t1, seed: c.id }, (calT(w) - c.t1) / (c.t2 - c.t1), 1);
  if (c && c.k === 'flood') fldGround(g, w, c);
}
/* dust shaken out of walls and roofs */
function qkDust(g, w, c, now) {
  const t = calT(w), q = (t - c.t1) / (c.t2 - c.t1); if (q < 0 || q > 1.5) return; const [x0, y0, x1, y1] = calView(), T = CFG.T, a = 0.42 * Math.min(1, q * 6) * (q > 1 ? 1 - (q - 1) * 2 : 1); let n = 0;
  for (const b of w.buildings.values()) { if (b.type === 'farm' || b.x > x1 || b.y > y1 || b.x + b.w < x0 || b.y + b.h < y0 || calHash(b.id, c.id) > 0.6 || rectDist(b, c.x, c.y) > c.r * Math.min(1, q * 1.25) || ++n > 40) continue; for (let k = 0; k < 3; k++) { const p = ((t / 46 + calHash(b.id, k)) % 1); calDisc(g, '#c4b8a4', (b.x + (0.1 + 0.8 * calHash(b.id, k + 9)) * b.w) * T, (b.y + b.h * 0.86) * T - p * 13, 3 + p * 5, a * (1 - p)) } }
}
/* ----- the flood ----- */
const FLDC = { water: [84, 122, 142], mud: [112, 116, 104] };
function fldGround(g, w, c) {
  const lv = fldLevel(w, c, calT(w)) * (c.D + 0.6); if (lv <= 0.02) return; const T = CFG.T, W = CFG.W, low = fldLow(c), [x0, y0, x1, y1] = calView(), now = R.animNow || 0, al = i => { const d = low.get(i); return d == null ? (calWater(w.terr[i]) ? 1 : 0) : Math.max(0, Math.min(1, (lv - d + 0.6) * 1.4)) };
  for (let y = Math.max(1, y0); y <= Math.min(CFG.H - 2, y1); y++) for (let x = Math.max(1, x0); x <= Math.min(W - 2, x1); x++) {
    const i = y * W + x, d = low.get(i); if (d == null) continue; const a = al(i); if (a <= 0) continue; const X = x * T, Y = y * T, k = Math.min(1, (d - 1) / 3), m = FLDC.water.map((v, j) => Math.round(v + (FLDC.mud[j] - v) * k * 0.55));
    g.fillStyle = `rgba(${m},${(0.86 * a).toFixed(3)})`; g.fillRect(X, Y, T, T); if (a < 0.55) continue;
    for (const [dx, dy, ex, ey, ew, eh] of [[0, -1, 0, 0, T, 2], [0, 1, 0, T - 2, T, 2], [-1, 0, 0, 0, 2, T], [1, 0, T - 2, 0, 2, T]]) if (al(i + dy * W + dx) < 0.3) { g.fillStyle = `rgba(206,228,236,${(0.8 * a).toFixed(3)})`; g.fillRect(X + ex, Y + ey, ew, eh) }       // foam where the water ends, like the shore
    const sea = PAL[w.season].shallow; for (const [dx, dy, ex, ey, ew, eh] of [[0, -1, 0, -2, T, 2], [0, 1, 0, T, T, 2], [-1, 0, -2, 0, 2, T], [1, 0, T, 0, 2, T]]) if (calWater(w.terr[i + dy * W + dx])) { g.fillStyle = sea; g.globalAlpha = a; g.fillRect(X + ex, Y + ey, ew, eh); g.globalAlpha = 1 }       // no shore line where there is no shore now
    const h = calHash(x, y); if (h < 0.26) { const s = (now / 1400 + h * 40) % 1; g.fillStyle = `rgba(255,255,255,${(0.4 * a * Math.sin(s * 3.1416)).toFixed(3)})`; g.fillRect(X + 2 + Math.round(h * 28 + s * 3), Y + 5 + (h * 97 % 7 | 0), 7, 1) }
    if (h > 0.93) { const s = Math.sin(now / 1700 + h * 90); calPx(g, 'rgba(0,0,0,.18)', X + 4 + s * 3, Y + 9, 7, 1); calPx(g, ['#8a5a33', '#6b4526', '#c9a55a'][(h * 1000 | 0) % 3], X + 4 + s * 3, Y + 7, 7, 2) }       // planks and thatch afloat
  }
}
/* the foot of a wall that stands in it */
function fldOver(g, w, c) {
  const lv = fldLevel(w, c, calT(w)) * (c.D + 0.6); if (lv <= 0.02) return; const T = CFG.T, low = fldLow(c), [x0, y0, x1, y1] = calView(), now = R.animNow || 0;
  for (const b of w.buildings.values()) {
    if (b.type === 'farm' || b.type === 'dock' || b.type === 'plaza' || b.stilt || b.x > x1 || b.y > y1 || b.x + b.w < x0 || b.y + b.h < y0) continue; const d = low.get((b.y + b.h - 1) * CFG.W + b.x + (b.w >> 1)); if (d == null) continue; const h = Math.round(Math.max(0, Math.min(9, (lv - d) * 3 + 2))); if (h < 2) continue;
    const X = b.x * T, Y = (b.y + b.h) * T, s = Math.sin(now / 900 + b.id) * 2; calPx(g, 'rgba(84,122,142,.88)', X, Y - h, b.w * T, h); calPx(g, 'rgba(225,240,246,.7)', X - 1, Y - h - 1, b.w * T + 2, 1); calPx(g, 'rgba(255,255,255,.4)', X + 5 + s, Y - Math.max(2, h - 4), 9, 1);
  }
}
/* heavy cloud and slanting rain, seen from the warning until the water stands */
function fldSky(g, w, c) {
  const t = calT(w), a = calEase((t - c.t0) / 200) * (1 - calEase((t - c.t2) / 500)); if (a <= 0.01) return; g.fillStyle = `rgba(26,38,56,${(0.24 * a).toFixed(3)})`; g.fillRect(0, 0, R.vw, R.vh); const n = Math.min(150, Math.round(R.vw * R.vh / 7000)); g.fillStyle = `rgba(190,212,228,${(0.34 * a).toFixed(3)})`;
  for (let k = 0; k < n; k++) { const u = calHash(k, 5), v = calHash(k, 6), p = (t * (0.028 + 0.012 * u) + v) % 1, y = p * (R.vh + 40) - 20, x = (u * (R.vw + 160) - p * 90 + 80) % (R.vw + 40); for (let j = 0; j < 5; j++) g.fillRect(Math.round(x - j * 1.2), Math.round(y + j * 3), 1, 3) }
}
/* the ground moves while the quake runs, and a little for the aftershock */
function qkShake(w) {
  const C = w.cal, c = C && C.cur, t = calT(w); let a = 0; if (c && c.k === 'quake') { const q = (t - c.t1) / (c.t2 - c.t1); a = q < 0 || q > 1.1 ? 0 : (1.4 + 3 * c.s) * Math.min(1, q * 10) * (q > 0.7 ? Math.max(0, 1 - (q - 0.7) / 0.4) : 1) } const s = C && C.shook; if (s && t - s.t >= 0 && t - s.t < 45) a = Math.max(a, 1.8 * (1 - (t - s.t) / 45));
  return a ? [Math.sin(t * 2.3) * a, Math.cos(t * 3.1) * a * 0.6] : null;
}
