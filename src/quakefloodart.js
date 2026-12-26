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
  const e = calT(w) - c.t1; if (e >= 0 && e < 26) {       // the blow: a ring of dust runs out over the ground from the middle
    const k = e / 26, R0 = (1.2 + c.r * 0.62 * Math.pow(k, 0.7)) * CFG.T, X = c.x * CFG.T, Y = c.y * CFG.T; for (let i = 0; i < 80; i++) { const an = i / 80 * 6.2832 + calHash(i, c.id) * 0.09, r = R0 * (0.62 + 0.5 * calHash(i, c.id + 1)), x = X + Math.cos(an) * r, y = Y + Math.sin(an) * r * 0.72; if (!calWater(w.terr[(y / CFG.T | 0) * CFG.W + (x / CFG.T | 0)])) calDisc(g, i % 3 ? '#c4b8a4' : '#a89a84', x, y - 3 * k, 2 + 4.5 * k + 3 * calHash(i, 7), 0.42 * (1 - k)) }
  }
  const t = calT(w), q = (t - c.t1) / (c.t2 - c.t1); if (q < 0 || q > 1.5) return; const [x0, y0, x1, y1] = calView(), T = CFG.T, a = 0.42 * Math.min(1, 0.6 + q * 6) * (q > 1 ? 1 - (q - 1) * 2 : 1); let n = 0;
  for (const b of w.buildings.values()) { if (b.type === 'farm' || b.x > x1 || b.y > y1 || b.x + b.w < x0 || b.y + b.h < y0 || calHash(b.id, c.id) > 0.6 || rectDist(b, c.x, c.y) > c.r * Math.min(1, 0.3 + q * 1.1) || ++n > 40) continue; for (let k = 0; k < 3; k++) { const p = ((t / 46 + calHash(b.id, k)) % 1); calDisc(g, '#c4b8a4', (b.x + (0.1 + 0.8 * calHash(b.id, k + 9)) * b.w) * T, (b.y + b.h * 0.86) * T - p * 13, 3 + p * 5, a * (1 - p)) } }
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
  fldWave(g, w, c, calT(w));
  for (const b of w.buildings.values()) {
    if (b.type === 'farm' || b.type === 'dock' || b.type === 'plaza' || b.stilt || b.x > x1 || b.y > y1 || b.x + b.w < x0 || b.y + b.h < y0) continue; const d = low.get((b.y + b.h - 1) * CFG.W + b.x + (b.w >> 1)); if (d == null) continue; const h = Math.round(Math.max(0, Math.min(9, (lv - d) * 3 + 2))); if (h < 2) continue;
    const X = b.x * T, Y = (b.y + b.h) * T, s = Math.sin(now / 900 + b.id) * 2; calPx(g, 'rgba(84,122,142,.88)', X, Y - h, b.w * T, h); calPx(g, 'rgba(225,240,246,.7)', X - 1, Y - h - 1, b.w * T + 2, 1); calPx(g, 'rgba(255,255,255,.4)', X + 5 + s, Y - Math.max(2, h - 4), 9, 1);
  }
}
/* a black sky, sheets of rain in gusts, splashes on the ground, and lightning. The flash is a soft one, never quicker than twice a second, and left out for people who ask for less motion or play fast */
function fldSky(g, w, c) {
  const t = calT(w), a = calEase((t - c.t0) / 160) * (1 - calEase((t - c.t2 - 120) / 420)); if (a <= 0.01) return; g.fillStyle = `rgba(20,30,48,${(0.36 * a).toFixed(3)})`; g.fillRect(0, 0, R.vw, R.vh);
  const gust = 0.5 + 0.5 * Math.sin(t / 55) * Math.sin(t / 31 + 2), heavy = 0.45 + 0.55 * calEase((t - c.t1 + 60) / 80), n = Math.min(900, Math.round(R.vw * R.vh / 780 * heavy)), lean = 1.1 + 1.5 * gust;
  for (let lay = 0; lay < 2; lay++) {
    g.fillStyle = lay ? `rgba(214,230,242,${(0.5 * a).toFixed(3)})` : `rgba(160,186,206,${(0.26 * a).toFixed(3)})`; const len = lay ? 7 : 4, v0 = lay ? 0.052 : 0.034;
    for (let k = lay; k < n; k += 2) { const u = calHash(k, 5), v = calHash(k, 6), p = (t * v0 * (0.85 + 0.3 * u) + v) % 1, y = p * (R.vh + 60) - 30, x = ((u * (R.vw + 200) - p * R.vh * 0.36 * lean + 4000) % (R.vw + 60)) - 20; for (let j = 0; j < len; j++) g.fillRect(Math.round(x - j * lean * 0.8), Math.round(y + j * 3), 1, 3) }
  }
  const T = CFG.T, z = R.cam.z, X0 = R.cam.x - R.vw / (2 * z), Y0 = R.cam.y - R.vh / (2 * z), m = Math.min(130, Math.round(n / 5)); g.fillStyle = `rgba(226,240,248,${(0.5 * a).toFixed(3)})`;
  for (let k = 0; k < m; k++) { const p = (t / 9 + calHash(k, 71)) % 1, e = Math.floor(t / 9 + calHash(k, 71)), wx = (calHash(k, e & 1023) * R.vw / z + X0) | 0, wy = (calHash(k + 500, e & 1023) * R.vh / z + Y0) | 0, sx = (wx - X0) * z, sy = (wy - Y0) * z, r = 1 + p * 2; g.fillRect(sx - r * z, sy, z, Math.max(1, z * 0.6)); g.fillRect(sx + r * z, sy, z, Math.max(1, z * 0.6)); if (p < 0.4) g.fillRect(sx, sy - z * 2, z, z) }
  fldLightning(g, w, c, t, a, X0, Y0, z, T);
}
function boltPath(c, b) {       // straight down from the cloud in ragged steps, with two or three side branches; 2-pixel blocks
  const q = calRnd(c.id * 977 + b.id * 31 + 5), H = b.big ? 260 : 210, out = []; let x = (q() - 0.5) * 60, y = -H; const n = 17;
  for (let k = 0; k < n; k++) { const ny = -H + (k + 1) * H / n, nx = k === n - 1 ? 0 : x * (1 - 1.6 / (n - k + 0.6)) + (q() - 0.5) * 26; out.push([x, y, nx, ny, 1]); if (k > 3 && k < n - 3 && q() < (b.big ? 0.3 : 0.18)) { let bx = nx, by = ny; const s = q() < 0.5 ? -1 : 1; for (let j = 0; j < 4; j++) { const ex = bx + s * (4 + q() * 9), ey = by + 6 + q() * 9; out.push([bx, by, ex, ey, 0]); bx = ex; by = ey } } x = nx; y = ny }
  return out;
}
function fldLightning(g, w, c, t, a, X0, Y0, z, T) {
  const calm = (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) || (R.speed || 1) > 3;
  for (const b of fldBolts(c)) {
    const d = t - b.t, life = b.big ? 16 : 11; if (d < 0 || d > life + 10) continue; const fl = Math.max(0, 1 - d / (life + 10)), again = d > 5 && d < 8 ? 0.35 : 1;       // it dims for an instant and comes back, as they do
    if (!calm) { g.fillStyle = `rgba(206,222,255,${((b.big ? 0.42 : b.far ? 0.12 : 0.2) * fl * fl * again).toFixed(3)})`; g.fillRect(0, 0, R.vw, R.vh) }
    if (b.far || d > life || (d > 5 && d < 8)) continue; const bx = (b.x * T - X0) * z, by = (b.y * T - Y0) * z, P = b.path || (b.path = boltPath(c, b)), k = d < life * 0.5 ? 1 : 1 - (d - life * 0.5) / (life * 0.5);
    for (const [col, wd, al] of [['#7fa6ff', b.big ? 8 : 6, 0.28], ['#e9f1ff', b.big ? 4 : 2, 1]]) { g.globalAlpha = al * k; g.fillStyle = col; for (const [x, y, nx, ny, main] of P) { const st = Math.max(1, Math.ceil(Math.max(Math.abs(nx - x), Math.abs(ny - y)) / 2)), W = main ? wd : wd / 2; for (let i = 0; i < st; i++) g.fillRect(Math.round(bx + (Math.round((x + (nx - x) * i / st) / 2) * 2 - W / 2) * z), Math.round(by + Math.round((y + (ny - y) * i / st) / 2) * 2 * z), Math.ceil(W * z), Math.ceil(2 * z)) } }
    if (b.big) { g.globalAlpha = k * 0.8; g.fillStyle = '#ffffff'; for (let i = 0; i < 9; i++) { const e = i / 9 * 6.283, r = 5 + d * 2.2; g.fillRect(bx + Math.cos(e) * r * z, by + Math.sin(e) * r * 0.6 * z - Math.max(0, 6 - d) * z, 2 * z, 2 * z) } } g.globalAlpha = 1;
  }
}
/* the banks give way: rings of white water run out from the bolt, over the river and up the streets */
function fldWave(g, w, c, t) {
  const d = t - c.t1; if (d < 0 || d > 130) return; const T = CFG.T, W = CFG.W, low = fldLow(c), lv = fldLevel(w, c, t) * (c.D + 0.6), [x0, y0, x1, y1] = calView();
  for (let y = Math.max(1, y0); y <= Math.min(CFG.H - 2, y1); y++) for (let x = Math.max(1, x0); x <= Math.min(W - 2, x1); x++) {
    const i = y * W + x, l = low.get(i); if (l == null ? !calWater(w.terr[i]) : l > lv + 0.3) continue; const r = Math.hypot(x + 0.5 - c.x, y + 0.5 - c.y) + (calHash(x >> 1, y) - 0.5) * 1.2; let best = 0;
    for (let k = 0; k < 3; k++) { const f = (d - k * 22) * 0.24, q = f - r; if (f > 0 && q > -0.6 && q < 1.5) best = Math.max(best, (1 - Math.max(0, q) / 1.5) * (1 - k * 0.25)) } best *= 1 - d / 130; if (l != null && l > lv - 1.1 && d < 90) best = Math.max(best, 0.95 * (1 - d / 100)); if (best < 0.08) continue;       // the front of it is all white
    const X = x * T, Y = y * T, h = calHash(x, y * 3 + (d / 5 | 0)); calPx(g, `rgba(255,255,255,${(0.85 * best).toFixed(3)})`, X + (h * 4 | 0), Y + 2 + (h * 5 | 0), 13, 4); calPx(g, `rgba(214,234,242,${(0.7 * best).toFixed(3)})`, X, Y + 9, 15, 4); for (let j = 0; j < (l != null ? 3 : 1); j++) { const e = calHash(x * 5 + j, y + (d / 3 | 0)); if (e > 0.4) calPx(g, `rgba(255,255,255,${(0.9 * best).toFixed(3)})`, X + e * 14, Y - 1 - calHash(y, x + j + (d / 3 | 0)) * 9, 2, 2) }
  }
}
/* the ground moves while the quake runs, and a little for the aftershock */
function qkShake(w) {
  const C = w.cal, c = C && C.cur, t = calT(w); let a = 0, drop = 0; if (c && c.k === 'quake') { const q = (t - c.t1) / (c.t2 - c.t1), full = 1.4 + 3 * c.s, d = t - c.t1; a = q > 1.1 ? 0 : d < 0 ? full * 0.62 * Math.pow(calEase((t - c.t0) / (c.t1 - c.t0)), 1.3) : full * (1 + 0.45 * Math.exp(-d / 5)) * (q > 0.7 ? Math.max(0, 1 - (q - 0.7) / 0.4) : 1); if (d >= 0 && d < 16) drop = (2.2 + 2.6 * c.s) * Math.exp(-d / 4) * Math.cos(d * 0.75) }       // a rumble that swells for a second and a half; at the blow the ground drops once and shakes hardest
  if (c && c.k === 'flood' && t >= c.t1 && t < c.t1 + 16) a = Math.max(a, 2.4 * (1 - (t - c.t1) / 16)); const s = C && C.shook; if (s && t - s.t >= 0 && t - s.t < 45) a = Math.max(a, 1.8 * (1 - (t - s.t) / 45));
  return a ? [Math.sin(t * 2.3) * a, Math.cos(t * 3.1) * a * 0.6 + drop] : null;
}
