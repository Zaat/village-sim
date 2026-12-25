/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* v0.58: what the tornado and the meteor look like, in the same square pixels and colours as the village.
   Positions come from the village clock, so everything stops on pause. Display only: nothing here writes to the world. */
const CALA = { cur: null, debris: [] };
const calPx = (g, c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)) };
const calBlob = (g, c, x, y, rx, ry) => { if (!(rx > 1 && ry > 1)) return; g.fillStyle = c; for (let j = -Math.round(ry / 2) * 2; j < ry; j += 2) { const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - ((j + 1) / ry) ** 2)) / 2) * 2; if (hw) g.fillRect(Math.round(x - hw), Math.round(y + j), hw * 2, 2) } };
const calRnd = s => { let a = s | 0; return () => { a = (Math.imul(a, 1664525) + 1013904223) | 0; return ((a >>> 8) & 0xffff) / 65536 } };
const calEase = q => q <= 0 ? 0 : q >= 1 ? 1 : q * q * (3 - 2 * q);
/* a round patch drawn row by row to the pixel, so it can grow without jumping */
function calDisc(g, c, x, y, r, al) {
  if (r < 0.5) return; g.fillStyle = c; const a0 = g.globalAlpha; g.globalAlpha = Math.max(0, Math.min(1, al)) * (al >= 1 ? a0 : 1); const top = Math.round(y - r), bot = Math.round(y + r);
  for (let j = top; j < bot; j++) { const d = j + 0.5 - y, hw = Math.sqrt(Math.max(0, r * r - d * d)), l = Math.round(x - hw), e = Math.round(x + hw); if (e > l) g.fillRect(l, j, e - l, 1) }
  g.globalAlpha = a0;
}
/* the village clock moves in steps of a twentieth of a second; this glides between them so nothing judders */
function calT(w) {
  const n = R.animNow || 0; if (CALA.w !== w || Math.abs(w.tick - CALA.s) > 30 || !(CALA.s >= 0)) { CALA.w = w; CALA.s = w.tick; CALA.n = n } else if (n !== CALA.n) { CALA.s += (w.tick - CALA.s) * (1 - Math.exp(-Math.max(0, n - CALA.n) / 60)); CALA.n = n }
  return CALA.s;
}
/* a rising column of smoke: puffs climb, spread and thin out */
function calSmoke(g, x, y, now, n, h, r, alpha, tone = 70) {
  if (alpha <= 0.01) return;
  for (let k = n - 1; k >= 0; k--) {
    const p = ((now / 2600) + k / n) % 1, t = tone + p * 55;
    calBlob(g, `rgba(${t | 0},${t | 0},${(t + 6) | 0},${(alpha * (1 - p * p)).toFixed(3)})`, x + Math.sin(p * 4 + k * 2.1) * 5 + p * h * 0.35, y - p * h, r * (0.5 + p), r * (0.42 + p * 0.8));
  }
}

/* ---------------- fires (every burning building, whatever lit it) ---------------- */
/* one lick of flame: rows of pixels from a broad base to a wavering tip, red outside, yellow inside; it stretches, shrinks and lets go of its tip */
function calTongue(g, x, y, h, wd, now, s, al) {
  const life = 0.72 + 0.28 * Math.sin(now / (150 + s * 90) + s * 40) + 0.12 * Math.sin(now / 61 + s * 17), H = h * life; if (H < 3) return;
  for (const [c, kh, kw] of [['#b3281a', 1, 1], ['#ea5a1a', 0.86, 0.8], ['#fb9a2a', 0.64, 0.6], ['#ffd85e', 0.42, 0.4], ['#fff4c4', 0.2, 0.22]]) {
    g.fillStyle = c; g.globalAlpha = al * (kh === 1 ? 0.75 : 0.94);
    for (let j = 0; j < H * kh; j += 2) { const q = j / (H * kh), w2 = wd * kw * Math.pow(1 - q, 0.75) * (0.8 + 0.5 * Math.sin(q * 3.1416)), sw = Math.sin(q * 3.4 - now / 105 + s * 9) * q * wd * 0.42 + calWind(now) * q * q * h * 0.22; if (w2 >= 1) g.fillRect(Math.round(x + sw - w2 / 2), Math.round(y - j - 2), Math.max(1, Math.round(w2)), 2) }
  }
  const p = (now / (520 + s * 260) + s * 3) % 1; if (p < 0.8) { g.globalAlpha = al * (0.9 - p); g.fillStyle = p < 0.35 ? '#fb9a2a' : '#c8401c'; const z = Math.max(1, Math.round((1 - p) * wd * 0.34)); g.fillRect(Math.round(x + calWind(now) * h * 0.25 + Math.sin(p * 6 + s * 8) * 3), Math.round(y - H - p * h * 0.7), z, z + 1) }
  g.globalAlpha = 1;
}
/* the wind all smoke and flame lean with; it turns slowly, and a tornado close by pulls harder */
const calWind = now => 0.55 + 0.35 * Math.sin(now / 9100) + 0.12 * Math.sin(now / 2300);
/* how far each fire has grown on screen: it swells in, follows the blaze up and dies down over a moment instead of vanishing */
function calFire(b, now) {
  const F = CALA.fires || (CALA.fires = new Map()); let f = F.get(b.id); if (!f) F.set(b.id, f = { v: b.fire ? 0.3 : 0, n: now, x: b.x, y: b.y, w: b.w, h: b.h, out: 0, b });
  const want = b.fire ? 0.45 + 0.55 * ((b.fire.lv || 1) - 1) / 2 : 0, d = Math.max(0, Math.min(200, now - f.n)); f.n = now; f.v += (want - f.v) * (1 - Math.exp(-d / (b.fire ? 1500 : 650))); if (b.fire) f.out = 0; else if (!f.out) f.out = now; return f;
}
/* each building burns in its own way: where the flames come out, how many, and how they grow are fixed by its number; stone burns from the windows, wood all over */
function blazeArt(g, w, b, now) {
  const f = calFire(b, now), v = f.v; if (v < 0.03) return; const T = CFG.T, X = b.x * T, Y = b.y * T, Wd = b.w * T, Ht = b.h * T, q = calRnd(b.id * 173 + 31), stone = (b.style || 0) >= 2, flick = 0.85 + 0.15 * Math.sin(now / 83 + b.id) * Math.sin(now / 137);
  calBlob(g, `rgba(255,120,36,${(0.13 * v * flick).toFixed(3)})`, X + Wd / 2, Y + Ht * 0.7, Wd * (0.8 + 0.5 * v), Ht * (0.6 + 0.35 * v)); calBlob(g, `rgba(255,190,90,${(0.13 * v * flick).toFixed(3)})`, X + Wd / 2, Y + Ht * 0.85, Wd * 0.62, Ht * 0.34);
  if (b.type === 'farm') { for (let k = 0; k < 7 + 8 * v; k++) calTongue(g, X + 3 + q() * (Wd - 6), Y + Ht * (0.25 + 0.7 * q()), 5 + 8 * v, 5, now, q(), 1); return }
  for (let k = 0; k < 10; k++) { const a = q(), c = q(); if (k / 10 < v) calPx(g, 'rgba(28,18,14,.5)', X + 2 + a * (Wd - 11), Y + Ht * (0.05 + c * 0.4), 5 + 5 * a, 3 + 3 * c) }       // the roof chars
  for (const wx of [0.24, 0.72]) { calPx(g, '#ffb03a', X + Wd * wx - 2, Y + Ht * 0.66, 5, 4); calPx(g, '#fff0b0', X + Wd * wx - 1, Y + Ht * 0.66 + 1, 3, 2) }
  const spots = []; for (let k = 0; k < 7; k++) { const u = (k + 0.3 + q() * 0.5) / 7; spots.push([u, 0.3 + q() * 0.22, 0.65 + q() * 0.6, q(), q()]) }
  spots.sort((m, n) => m[4] - n[4]); const n = Math.max(1, Math.round((stone ? 4 : 7) * (0.2 + 0.8 * v)));
  for (const [u, dy, big, s] of spots.slice(0, n).sort((m, o) => m[1] - o[1])) calTongue(g, X + 3 + u * (Wd - 6), Y + Ht * dy, (12 + 24 * v) * big * (stone ? 0.8 : 1), (7 + 6 * v) * (0.8 + big * 0.3), now, s, 1);
  for (const [wx, s] of [[0.24, q()], [0.72, q()]]) if (stone || v > 0.55) calTongue(g, X + Wd * wx, Y + Ht * 0.7, 9 + 12 * v, 5 + 2 * v, now, s, 1);       // out of the windows
}
/* at night a burning house lights the street around it, unsteadily; so does a meteor coming in (screen space) */
function calGlow(g, w, tlx, tly, z, dark, now) {
  if (dark < 0.05) return; const T = CFG.T, L = [];
  if (CALA.fires) for (const [id, f] of CALA.fires) { const b = w.buildings.get(id); if (!b || f.v < 0.05 || !b.fire) continue; const k = 0.86 + 0.09 * Math.sin(now / 77 + id) + 0.07 * Math.sin(now / 131 + id * 3), x = (f.x + f.w / 2) * T, y = (f.y + f.h * 0.45) * T; L.push([x, y, 70 + 90 * f.v, 0.5 * k * f.v], [x, y, 20 + 16 * f.v, 0.5 * k]) }
  if (CALA.met && CALA.met.n === now) L.push([CALA.met.x, CALA.met.y, 60 + 220 * CALA.met.s, 0.5]);
  if (!L.length) return; g.save(); g.globalCompositeOperation = 'lighter';
  for (const [x, y, r, a] of L) { const sx = (x - tlx) * z, sy = (y - tly) * z, rr = r * z; if (sx < -rr || sy < -rr || sx > R.vw + rr || sy > R.vh + rr) continue; const gr = g.createRadialGradient(sx, sy, 1, sx, sy, rr); gr.addColorStop(0, `rgba(255,150,60,${(a * dark).toFixed(3)})`); gr.addColorStop(0.45, `rgba(255,110,36,${(a * dark * 0.38).toFixed(3)})`); gr.addColorStop(1, 'rgba(255,90,20,0)'); g.fillStyle = gr; g.fillRect(sx - rr, sy - rr, rr * 2, rr * 2) }
  g.restore();
}
/* above everything: smoke that starts black and lit from below, bends with the wind and thins out; sparks; steam where water lands; and a wisp over what has just gone out */
function calFireAir(g, w, now) {
  const F = CALA.fires; if (!F) return; if (CALA.fw !== w) { F.clear(); CALA.fw = w; return } const T = CFG.T;
  for (const [id, f] of F) {
    const live = w.buildings.get(id), burn = live && live.fire, since = burn ? 0 : now - (f.out || now); if (!burn) { if (!f.out) f.out = now; const d = Math.max(0, Math.min(200, now - f.n)); if (!live) { f.n = now; f.v += (0 - f.v) * (1 - Math.exp(-d / 650)) } if (since > 26000) { F.delete(id); continue } }
    if (!burn && live && f.v > 0.03) blazeArt(g, w, live, now);
    const X = (f.x + f.w / 2) * T, Y = (f.y + f.h * 0.22) * T, wd = calWind(now), rnd = calRnd(id * 97 + 5), v = burn ? f.v : 0.32 * Math.min(1, since / 900) * Math.max(0, 1 - since / 26000), hot = burn ? f.v : 0; if (v < 0.02) continue;
    const n = Math.round(9 + 13 * v), high = 46 + 100 * v;
    for (let k = n - 1; k >= 0; k--) {
      const j = rnd(), p = (now / (3000 + 900 * j) + k / n + j * 0.1) % 1, t = 38 + p * 88 + (burn ? 0 : 60), sz = (6 + 6 * v) * (0.7 + 0.6 * j) + p * (12 + 15 * v), x = X + (j - 0.5) * f.w * T * 0.5 * (1 - p * 0.5) + wd * p * p * high * 0.85 + Math.sin(p * 5 + k * 2.3 + now / 1700) * 4 * p, y = Y - p * high;
      const al = Math.min(1, p * 9) * (1 - p) * (1 - p * 0.35) * (0.5 + 0.35 * v); if (al < 0.01) continue;
      calBlob(g, hot && p < 0.2 ? `rgba(${(150 - p * 380) | 0},${(70 - p * 120) | 0},${(46 - p * 20) | 0},${al.toFixed(3)})` : `rgba(${t | 0},${t | 0},${(t + 7) | 0},${al.toFixed(3)})`, x, y, sz, sz * 0.78);
      if (k % 2) calBlob(g, `rgba(${(t + 26) | 0},${(t + 26) | 0},${(t + 30) | 0},${(al * 0.5).toFixed(3)})`, x - sz * 0.25, y - sz * 0.28, sz * 0.6, sz * 0.42);
    }
    if (hot) for (let k = 0; k < 6 + 16 * hot; k++) { const j = rnd(), p = (now / (1100 + 900 * j) + rnd()) % 1, x = X + (rnd() - 0.5) * f.w * T * 0.8 + wd * p * 34 + Math.sin(p * 9 + k * 1.9) * 5; g.globalAlpha = (1 - p) * hot; calPx(g, p < 0.4 ? '#ffe28a' : p < 0.7 ? '#ff9a3c' : '#c8401c', x, Y + 8 - p * (40 + 46 * j), p < 0.5 ? 2 : 1, p < 0.5 ? 2 : 1) }
    g.globalAlpha = 1;
    if (burn && live.fire.wet > 0.4) for (let k = 0; k < 7; k++) { const p = (now / 1100 + k / 7) % 1, j = rnd(); calBlob(g, `rgba(236,242,246,${(0.42 * Math.min(1, live.fire.wet / 2) * (1 - p) * Math.min(1, p * 6)).toFixed(3)})`, X + (j - 0.5) * f.w * T * 0.9 + wd * p * 10, (f.y + f.h * 0.6) * T - p * 26, 3 + p * 8, 2 + p * 6) }
  }
}

/* ---------------- on the ground, under buildings and people ---------------- */
function calGround(g, w) {
  const C = w.cal; if (!C) return; const T = CFG.T;
  for (const e of C.wrecks || []) { calHeap(g, w, e); calTent(g, w, e.tent) }
  for (const e of C.redo || []) calTent(g, w, e.tent);
  for (const m of C.marks) {
    if (m.k === 'track') calTrack(g, w, m);
    else if (m.k === 'crater') calCrater(g, w, m);
  }
  const c = C.cur; if (!c || c.k !== 'meteor' || calPhase(w) == null || w.tick >= c.t2) return;
  const q = Math.min(1, 0.16 / (Math.max(0, (c.t2 - calT(w)) / 450) + 0.16) * 1.12 - 0.12); if (q <= 0.02) return;       // the glow and the shadow of what is coming, growing as it nears
  calBlob(g, `rgba(255,150,60,${(0.2 * q).toFixed(3)})`, c.x * T, c.y * T, 30 + 46 * q, 17 + 25 * q);
  calBlob(g, `rgba(20,10,10,${(0.36 * q).toFixed(3)})`, c.x * T, c.y * T, 8 + 24 * q, 4 + 11 * q);
}
/* the moment a building goes: boards and tiles fly, and a cloud of dust rolls out and hides the change */
function calBurst(g, w, e) {
  const T = CFG.T, q = Math.max(0, Math.min(1, (calT(w) - e.tk) / 42)), X = (e.x + e.w / 2) * T, Y = (e.y + e.h * 0.6) * T, rnd = calRnd(e.x * 331 + e.y * 57), col = ['#8a5a33', '#6b4526', '#b04a36', '#7d848b', '#c9b48a']; if (q >= 1) return;
  for (let k = 0; k < 16; k++) { const a = rnd() * 6.2832, j = rnd(), r = (0.45 + 0.55 * calEase(Math.min(1, q * 1.6))) * e.w * T * (0.15 + 0.7 * j); g.globalAlpha = 0.62 * (1 - q); calBlob(g, k % 3 ? '#b8a07c' : '#8f7a5e', X + Math.cos(a) * r, Y + Math.sin(a) * r * 0.55 - q * 12 * j, 7 + j * 7 + q * 9, 5 + j * 5 + q * 6) }
  for (let k = 0; k < 26; k++) { const a = rnd() * 6.2832, v = 0.4 + rnd(), up = 26 + rnd() * 44, sz = rnd(); g.globalAlpha = 1 - q * q; calPx(g, col[k % 5], X + Math.cos(a) * v * q * 56, Y + Math.sin(a) * v * q * 30 - Math.sin(q * 3.1416) * up * v, 2 + sz * 6 * Math.abs(Math.cos(q * 14 + k)), 2 + sz * 3) }
  g.globalAlpha = 1;
}
/* a tent for a family whose home is gone */
function calTent(g, w, i) {
  if (!(i >= 0) || w.bmap[i] || w.road[i] || calWater(w.terr[i])) return; const T = CFG.T, x = (i % CFG.W) * T, y = ((i / CFG.W) | 0) * T, c = [['#d8c9a4', '#b8a67c'], ['#c98a5a', '#a56b40'], ['#8fa8b0', '#6d858e']][i % 3];
  calPx(g, 'rgba(0,0,0,.2)', x - 1, y + 13, 19, 2); for (let j = 0; j < 12; j++) { const hw = 1 + j * 0.68; calPx(g, c[0], x + 8 - hw, y + 1 + j, hw, 1); calPx(g, c[1], x + 8, y + 1 + j, hw, 1) }
  calPx(g, '#3a2c24', x + 7, y + 7, 2, 6); calPx(g, '#3a2c24', x + 6, y + 10, 4, 3); calPx(g, '#6b4526', x + 7, y - 1, 1, 3);
}
/* what is left of a building: a broken floor, stumps of wall, fallen beams and roof tiles; it shrinks as people carry it off */
function calHeap(g, w, e) {
  const T = CFG.T, X = e.x * T, Y = e.y * T, Wd = e.w * T, Ht = e.h * T, left = e.left / e.n, q = calRnd(e.x * 7919 + e.y * 131), burnt = e.by === 'meteor';
  calPx(g, 'rgba(84,68,50,.5)', X + 1, Y + Ht * 0.3, Wd - 2, Ht * 0.66); calPx(g, 'rgba(84,68,50,.4)', X - 3, Y + Ht * 0.42, Wd + 6, Ht * 0.44);
  calPx(g, burnt ? '#4a4038' : '#8d8478', X + 4, Y + Ht * 0.36, Wd - 8, Ht * 0.52); for (let k = 0; k < 7; k++) calPx(g, burnt ? '#3a302a' : '#776e63', X + 4 + q() * (Wd - 14), Y + Ht * (0.38 + q() * 0.46), 6, 2);       // the bare floor
  if (e.t !== 'dock' && left > 0.4) for (const [x, y, h] of [[0.04, 0.4, 13], [0.17, 0.38, 7], [0.3, 0.38, 4], [0.84, 0.4, 9], [0.7, 0.38, 5], [0.04, 0.84, 6], [0.84, 0.86, 10], [0.7, 0.88, 4]]) { calPx(g, '#6f747a', X + Wd * x, Y + Ht * y - h, 7, h + 3); calPx(g, '#9aa0a6', X + Wd * x, Y + Ht * y - h, 7, 2); calPx(g, 'rgba(0,0,0,.25)', X + Wd * x + 4, Y + Ht * y - h + 2, 2, h + 1) }
  const pal = burnt ? ['#3a2c24', '#5a4030', '#6f747a', '#2c1f1a', '#8a5a33'] : ['#8a5a33', '#6b4526', '#b04a36', '#7d848b', '#c9b48a', '#5b6a74'], n = Math.round((10 + e.w * e.h * 3.2) * (0.2 + 0.8 * left));
  for (let k = 0; k < n; k++) { const ax = q(), ay = q(), sz = q(), x = X - 4 + ax * (Wd + 4), y = Y + Ht * (0.26 + ay * 0.72), up = k % 5 === 0; calPx(g, 'rgba(0,0,0,.2)', x + 1, y + 2, up ? 2 : 4 + sz * 7, 1); calPx(g, pal[(q() * pal.length) | 0], x, y, up ? 2 : 3 + sz * 7, up ? 4 + sz * 5 : 2) }
  for (let k = 0; k < 4 * left; k++) { const x = X + q() * Wd * 0.7, y = Y + Ht * (0.35 + q() * 0.4), d = q() < 0.5 ? 1 : -1; for (let i = 0; i < 9; i++) calPx(g, i % 3 ? '#7a4f2c' : '#94643a', x + i * 2, y + d * i, 3, 2) }       // fallen beams
}
/* the torn-up strip behind the funnel: bare earth and splinters that grow over in time */
function calTrack(g, w, m) {
  const T = CFG.T, p = Math.max(0, Math.min(1, (w.tick - m.t) / (m.t2 - m.t))), fade = Math.max(0, 1 - Math.max(0, w.day - m.day - 8) / 32);
  if (!fade || !p) return;
  const q = calRnd(m.seed * 977 + 11), col = ['#8a5a33', '#6b4526', '#b04a36', '#5b6a74', '#c9b48a'];
  g.globalAlpha = fade;
  for (let s = 0; s < 1; s += 0.018) {
    const a = q(), b = q(), d = q(), e = q(); if (s > p) break;
    const at = tornadoAt(m, s), x = at.x * T, y = at.y * T;
    if (calWater(w.terr[(at.y | 0) * CFG.W + (at.x | 0)])) continue;       // the sea keeps no track
    calBlob(g, 'rgba(96,70,44,.17)', x + (a - 0.5) * 8, y + (b - 0.5) * 8, m.r * T * 0.72 + d * 6, m.r * T * 0.42);
    calPx(g, col[(e * 5) | 0], x + (d - 0.5) * m.r * T * 1.9, y + (a - 0.5) * m.r * T * 1.3, 2 + b * 6, 1 + e * 2);
    calPx(g, col[(a * 5) | 0], x + (e - 0.5) * m.r * T * 1.6, y + (d - 0.5) * m.r * T * 1.1, 2 + e * 4, 2);
  }
  for (const i of m.logs || []) {       // trees lie where they were thrown
    const x = (i % CFG.W) * T + 8, y = ((i / CFG.W) | 0) * T + 10, h = calHash(i, 7), d = h < 0.5 ? 1 : -1, s = calHash(i, 9) < 0.5 ? 0 : 1; if (w.bmap[i] || w.road[i]) continue;
    calPx(g, 'rgba(0,0,0,.2)', x - 8, y + 3, 17, 2); for (let k = 0; k < 8; k++) calPx(g, k % 3 ? '#6b4526' : '#7f5533', x - 8 + k * 2, y + (s ? d * (k - 4) * 0.5 : 0), 3, 3);
    calBlob(g, '#2f5f34', x + d * 9, y + 1, 6, 4); calBlob(g, '#3f7a35', x + d * 8, y - 1, 4, 3); calPx(g, '#4a3018', x - d * 10, y - 1, 3, 5);
  }
  g.globalAlpha = 1;
}
/* The crater is painted once, pixel by pixel, and kept: a bowl with one lit and one shaded wall, layers of earth showing in its sides, a raised uneven rim,
   and rays of earth flung outwards that break up into clods. The colours step through a short ramp with a checker between steps, the way pixel art shades a curve.
   Over the following year the thrown earth sinks in and grass creeps back; the bowl itself stays. */
const CAL_EARTH = [[30, 22, 19], [42, 31, 25], [56, 41, 32], [73, 53, 39], [92, 68, 48], [112, 85, 60], [134, 104, 74], [158, 127, 92], [183, 153, 113]], CAL_BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function calCraterPic(w, m, bucket) {
  const T = CFG.T, R0 = m.r * 15.6, reach = Math.ceil(R0 * 2.7), S = reach * 2, cv = document.createElement('canvas'); cv.width = cv.height = S; const q = calRnd((m.t | 0) + 6), im = new ImageData(S, S), D = im.data;
  const ph = [q() * 6.28, q() * 6.28, q() * 6.28, q() * 6.28], edge = a => 1 + 0.035 * Math.sin(a * 3 + ph[0]) + 0.028 * Math.sin(a * 5 + ph[1]) + 0.018 * Math.sin(a * 9 + ph[2]) + 0.012 * Math.sin(a * 17 + ph[3]);
  const lat = new Float32Array(4096); for (let k = 0; k < 4096; k++) lat[k] = q(); const L = (x, y) => lat[((y & 63) << 6) | (x & 63)], noise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = calEase(x - xi), fy = calEase(y - yi); return (L(xi, yi) * (1 - fx) + L(xi + 1, yi) * fx) * (1 - fy) + (L(xi, yi + 1) * (1 - fx) + L(xi + 1, yi + 1) * fx) * fy };
  const rays = []; let a0 = q() * 6.28; while (rays.length < 13) { a0 += 0.28 + q() * 0.44; rays.push([a0 % 6.2832, 1.6 + q() * 1.05, 0.05 + q() * 0.075]) }
  const old = Math.min(1, bucket / 6), wet = m.wet;
  for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
    const dx = px + 0.5 - reach, dy = (py + 0.5 - reach) / 0.82, d0 = Math.hypot(dx, dy) / R0; if (d0 > 2.7) continue;
    const a = Math.atan2(dy, dx), rr = d0 / edge(a), wx = m.x * T + px - reach, wy = m.y * T + py - reach, tx = Math.floor(wx / T), ty = Math.floor(wy / T);
    if (tx < 0 || ty < 0 || tx >= CFG.W || ty >= CFG.H || calWater(w.terr[ty * CFG.W + tx]) || (wet && rr < 0.93)) continue;
    const by = CAL_BAYER[((py & 3) << 2) | (px & 3)] / 16, n1 = noise(px / 7, py / 7), n2 = noise(px / 2.6 + 20, py / 2.6 + 9), lit = (Math.cos(a) * 0.62 + Math.sin(a) * 0.78); let v, al = 255;       // light falls from the upper left
    if (rr < 1.0) {
      const wall = calEase((rr - 0.36) / 0.5), band = Math.sin(rr * 26 + n1 * 2.4) * 0.35 * wall;       // floor, then the wall with its layers of earth
      v = 1.5 + n1 * 0.9 + 1.0 * calEase((0.2 - rr) / 0.2) + wall * (1.7 + lit * 2.1) + band + (n2 - 0.5) * 0.9; if (rr > 0.93) v += 0.8;
    } else if (rr < 1.13) v = 5.2 - lit * 1.5 + (n2 - 0.5) * 1.3 - (rr - 1.0) * 5;       // the raised lip catches the light on the other side
    else {
      let cover = Math.max(0, 1.18 - (rr - 1.13) * 2.9) + (n1 - 0.5) * 0.7;
      for (const [ra, len, wd] of rays) { let da = Math.abs(a - ra); if (a < 0) da = Math.min(da, Math.abs(a + 6.2832 - ra)); if (da > 3.1416) da = 6.2832 - da; const f = (rr - 1) / (len - 1); if (f > 1) continue; const wide = wd * (1.9 - f * 1.35), k = Math.exp(-((da / wide) ** 2)); cover = Math.max(cover, k * (1.45 - f * 1.05) + (n2 - 0.5) * 0.8 * k * (0.4 + f) + (n1 - 0.55) * 0.7 * k * (0.4 + f)) }
      cover *= 1 - 0.85 * old; if (cover < 0.16 + by * 0.5) continue; v = 4.1 - lit * 0.5 + (n1 - 0.5) * 2 + (n2 - 0.5) * 1.4 - (rr < 1.35 ? (1.35 - rr) * 3 * (1 - old) : 0); al = Math.min(255, 120 + cover * 170);
    }
    const c = CAL_EARTH[Math.max(0, Math.min(8, Math.floor(v + by)))], o = (py * S + px) * 4, moss = old > 0.15 && rr > 0.34 && n1 * 0.7 + n2 * 0.3 > 1.02 - old * 0.42 - (rr > 0.9 ? 0.1 : 0);
    if (moss) { const gc = [[96, 146, 66], [96, 146, 66], [168, 152, 66], [206, 214, 220]][w.season], h = n2 > 0.5 ? 1 : 0.84; D[o] = gc[0] * h; D[o + 1] = gc[1] * h; D[o + 2] = gc[2] * h } else { D[o] = c[0]; D[o + 1] = c[1]; D[o + 2] = c[2] } D[o + 3] = al;
  }
  const g = cv.getContext('2d'); g.putImageData(im, 0, 0);
  const land = (x, y) => { const i = Math.floor((m.y * T + y - reach) / T) * CFG.W + Math.floor((m.x * T + x - reach) / T); return !calWater(w.terr[i]) };
  for (let k = 0; k < 34; k++) {       // boulders on the lip and clods at the ends of the rays: a lit face, a dark side, a shadow
    const ray = rays[k % 13], far = k > 15, a = far ? ray[0] + (q() - 0.5) * 0.12 : q() * 6.28, r = R0 * (far ? 1.15 + (ray[1] - 1.1) * q() : 0.98 + q() * 0.2), sz = far ? 2 + (q() * 3 | 0) : 4 + (q() * 5 | 0), x = Math.round(reach + Math.cos(a) * r), y = Math.round(reach + Math.sin(a) * r * 0.82), h = Math.max(2, Math.round(sz * 0.75)); if (!land(x, y) || (far && old > q() + 0.2)) continue;
    calPx(g, 'rgba(0,0,0,.28)', x + 1, y + h - 1, sz + 1, 2); calPx(g, '#6a4f39', x, y, sz, h); calPx(g, '#93734f', x, y, sz - 1, h - 1); if (sz > 3) { calPx(g, '#b89a72', x + 1, y, sz - 3, 1); calPx(g, '#6a4f39', x - 1, y + 1, 1, h - 2) }
  }
  return { cv, reach };
}
function calCrater(g, w, m) {
  const T = CFG.T, X = m.x * T, Y = m.y * T, s = m.r / 4.4, age = w.tick - m.t;
  if (!m.wet && w.terr[(m.y | 0) * CFG.W + (m.x | 0)] !== TERR.ROCK) return;       // levelled since
  const P = CALA.pics || (CALA.pics = new Map()), bucket = Math.min(6, Math.floor(Math.max(0, w.day - m.day) / 6)), key = `${w.seed}:${m.t}:${m.x}`, ver = bucket + ':' + w.season + ':' + (w.terrVer || 0); let p = P.get(key);
  if (!p || p.ver !== ver) { if (P.size > 14) P.clear(); p = calCraterPic(w, m, bucket); p.ver = ver; P.set(key, p) }
  g.drawImage(p.cv, Math.round(X) - p.reach, Math.round(Y) - p.reach); if (m.wet) return;
  const q = calRnd((m.t | 0) + 60), hot = Math.max(0, 1 - age / (CFG.TPD * 2)), now = R.animNow || 0;
  if (hot > 0) {       // the floor still glows through its cracks
    calBlob(g, `rgba(255,96,24,${(0.2 * hot * (0.85 + 0.15 * Math.sin(now / 240))).toFixed(3)})`, X, Y + 4 * s, 34 * s, 20 * s);
    for (let k = 0; k < 7; k++) { let a = k * 0.9 + q() * 0.5, x = X + Math.cos(a) * 3 * s, y = Y + 4 * s + Math.sin(a) * 2 * s; for (let i = 0; i < 9 * s; i++) { a += (q() - 0.5) * 0.9; x += Math.cos(a) * 2.4; y += Math.sin(a) * 1.8; g.globalAlpha = hot * (0.6 + 0.4 * Math.sin(now / 190 + k * 2 + i * 0.5)) * (1 - i / (11 * s)); calPx(g, i < 3 ? '#ffd070' : i < 6 ? '#ff8a30' : '#c8401c', x, y, 2, 2) } } g.globalAlpha = 1;
  }
  const metal = ['#8ea2b6', '#c9d6e2', '#5f7388'];
  for (const [dx, dy, z] of [[-13, 3, 7], [-5, 10, 6], [7, 1, 8], [14, 11, 6], [0, -5, 5], [-19, 12, 5], [21, 3, 6]]) { const x = X + dx * s, y = Y + dy * s; calPx(g, 'rgba(0,0,0,.35)', x + 1, y + 3, z, 3); calPx(g, metal[2], x, y, z, 5); calPx(g, metal[0], x, y - 1, z - 1, 4); calPx(g, metal[1], x + 1, y - 1, z - 4, 1) }
}

/* ---------------- over everything on the map ---------------- */
function calOver(g, w, now) {
  calFireAir(g, w, now); calBuckets(g, w, now);
  const C = w.cal; if (!C) return;
  for (const e of C.wrecks || []) if (e.tk && w.tick - e.tk < 50) calBurst(g, w, e);
  for (const m of C.marks) {
    if (m.k === 'torn') calTorn(g, w, m);
    else if (m.k === 'splash') calSplash(g, w, m, now);
    else if (m.k === 'crater') calAfterSmoke(g, w, m, now);
  }
  for (const e of C.wrecks || []) if (e.by === 'meteor' && w.tick - e.tk < CFG.TPD * 1.5) calSmoke(g, (e.x + e.w / 2) * CFG.T, (e.y + e.h * 0.5) * CFG.T, now + e.x * 700, 7, 44, 6, 0.4 * (1 - (w.tick - e.tk) / (CFG.TPD * 1.5)), 74);
  const c = C.cur; if (!c || w.tick < c.t0) return;
  if (c.k === 'tornado') calFunnel(g, w, c, now); else calMeteor(g, w, c, now);
}
/* water thrown from a bucket at a burning building */
function calBuckets(g, w, now) {
  const T = CFG.T; for (const v of w.vills) {
    const s = v.cur && v.cur.splash; if (!s || !v.alive) continue; const x0 = v.x * T, y0 = v.y * T - 8, dx = s.x * T - x0, dy = s.y * T - y0, p = (now / 520 + v.id * 0.37) % 1;
    for (let k = 0; k < 9; k++) { const q = p - k * 0.035; if (q < 0 || q > 0.8) continue; const f = q / 0.8; calPx(g, k % 3 ? '#8fd0ff' : '#e8f6ff', x0 + dx * f + Math.sin(k * 2.3) * 2, y0 + dy * f - Math.sin(f * 3.1416) * 13 + Math.cos(k * 1.7) * 2, 2, 2) }
  }
}
/* a roof with a hole in it and boards lying about */
function calTorn(g, w, m) {
  const b = w.buildings.get(m.b); if (!b || b.fire || b.type === 'farm' || b.type === 'dock' || (b.maxHp && b.hp >= b.maxHp)) return;
  const T = CFG.T, X = b.x * T, Y = b.y * T, W = b.w * T, H = b.h * T, q = calRnd(b.id * 61 + 7);
  const x = X + W * (0.22 + q() * 0.3), y = Y + H * (0.2 + q() * 0.15), hw = Math.min(14, W * 0.34);
  calPx(g, '#241c18', x, y, hw, 6); calPx(g, '#241c18', x + 2, y - 2, hw - 6, 2); calPx(g, '#241c18', x + 3, y + 6, hw - 5, 2);
  calPx(g, '#a87a48', x - 1, y + 2, hw + 3, 1); calPx(g, '#6b4a2a', x + hw * 0.5, y - 3, 1, 10);
  for (let k = 0; k < 7; k++) { const a = q(), c = q(); calPx(g, k % 3 ? '#8a5a33' : '#b04a36', X - 3 + a * (W + 4), Y + H - 4 + c * 6, 3 + q() * 5, 2) }
}
/* The tornado is drawn as moving air, not as a solid thing: a see-through veil with ragged edges, dozens of short strands of wind that spiral up it,
   dust boiling at its foot, a torn cloud above, and long gusts sweeping the village around it. */
const CAL_AIR = { dust: ['#d9c3a0', '#b89a74', '#8f7354'], pale: ['#eef2f4', '#d3dbe2', '#b4bfca'], dark: ['#4a5262', '#5c6576', '#3a4152'], spray: ['#f2fbff', '#cfe8f4', '#9cc8de'] };
function calFunnel(g, w, c, now) {
  const T = CFG.T, ph = calPhase(w), H = 176, tk = calT(w);
  let p = 0, low = 0, thin = 1, alpha = 1, rope = 1, foot = 0;
  if (ph === 'warn') { low = H * (1 - calEase((tk - (c.t1 - 150)) / 150)); foot = calEase((tk - (c.t1 - 60)) / 60) * 0.7 }
  else if (ph === 'strike') { p = Math.min(1, (tk - c.t1) / (c.t2 - c.t1)); foot = 0.7 + 0.3 * calEase((tk - c.t1) / 40); thin = 0.75 + 0.25 * calEase((tk - c.t1) / 60) }
  else { p = 1; const q = (tk - c.t2) / (c.t3 - c.t2); thin = 1 - 0.8 * calEase(q * 1.5); rope = 1 + 2.2 * calEase(q * 1.4); low = H * 0.75 * calEase((q - 0.15) * 1.3); alpha = 1 - calEase((q - 0.4) / 0.55); foot = 1 - calEase(q * 2) }
  const at = tornadoAt(c, p), X = at.x * T, Y = at.y * T, big = (0.42 + c.r * 0.23) * (0.68 + 0.32 * (c.wk || 1)), lean = c.x1 < c.x0 ? 1 : -1;
  const cloud = ph === 'warn' ? calEase((tk - c.t0) / (c.t1 - c.t0)) : alpha; if (cloud <= 0.01) return;
  const mx = q => (Math.sin(q * 3.3 - now / 620 + c.ph) * 13 * rope * (0.25 + q * 0.75) + Math.sin(q * 7.5 - now / 290) * 3.5 * q - Math.sin(c.ph - now / 620) * 3) + lean * q * q * 30;
  const rad = q => (9 + 15 * q + 48 * q * q * q) * big * thin * Math.min(1, Math.max(0, (q * H - low) / 34 + (low < 2 ? 1 : 0)));
  /* over water it turns into a waterspout: the colour changes over a second, not at the shoreline */
  if (CALA.sid !== c.id) { CALA.sid = c.id; CALA.sea = 0; CALA.sn = now } const wetNow = calWater(w.terr[(at.y | 0) * CFG.W + (at.x | 0)]); CALA.sea += ((wetNow ? 1 : 0) - CALA.sea) * (1 - Math.exp(-Math.max(0, Math.min(200, now - CALA.sn)) / 420)); CALA.sn = now;
  const sm = CALA.sea, sea = sm > 0.5, rnd = calRnd(c.id * 131 + 5), dust = sea ? CAL_AIR.spray : CAL_AIR.dust, mixc = (a, b) => a + (b - a) * sm;
  calGusts(g, X, Y, now, cloud * (ph === 'strike' ? 1 : 0.6), c);
  /* a strand of wind: a short arc round the funnel, thin at both ends */
  const strand = (u, a0, len, off, tilt, col, al, front, th) => {
    const n = Math.max(5, Math.round(len * (4 + u * 6))); g.fillStyle = col;
    for (let i = 0; i <= n; i++) {
      const f = i / n, a = a0 + f * len, s = Math.sin(a); if ((s > 0) !== front) continue;
      const h = u * H - f * tilt, q = h / H; if (h < low || q < 0) continue;
      const r = rad(Math.min(1, q)) * off, wd = Math.max(2, Math.abs(s) * r * len / n + 1); g.globalAlpha = al * Math.sin(f * 3.1416);
      g.fillRect(Math.round((X + mx(q) + Math.cos(a) * r - wd / 2) / 2) * 2, Math.round((Y - h + s * r * 0.2) / 2) * 2, Math.round(wd), th);
    }
  };
  const S = []; for (let k = 0; k < 120; k++) S.push([rnd(), rnd(), rnd(), rnd(), rnd()]);
  const strands = front => S.forEach((e, k) => {
    const u = Math.pow((e[0] + now / (5200 + e[1] * 5200)) % 1, 1.25), spin = now / (150 + u * 330), edge = Math.min(1, u * 7, (1 - u) * 6), hue = u < 0.3 + 0.35 * sm ? dust : k % 3 === 0 ? CAL_AIR.dark : CAL_AIR.pale;
    strand(u, e[2] * 6.2832 + spin, 0.9 + e[3] * 1.9, k % 5 ? 0.72 + e[4] * 0.36 : 1.12 + e[4] * 0.45, 5 + e[1] * 13, hue[k % hue.length], alpha * edge * (front ? 0.9 : 0.4) * (k % 5 ? 1 : 0.6), front, k % 4 ? 2 : 3);
  });
  if (foot > 0.01) calDust(g, X, Y, now, big * (0.5 + thin * 0.5), foot, sea, c, false);
  strands(false);
  for (let h = Math.ceil(low / 2) * 2; h < H; h += 2) {       // the veil: three breaths of colour, brown with earth below, slate above
    const q = h / H, r = rad(q), x = X + mx(q), m = Math.min(1, q * 2.2), top = Math.min(1, (1 - q) * 6), col = [mixc(186 - 62 * m, 206 - 58 * m), mixc(160 - 26 * m, 230 - 66 * m), mixc(128 + 20 * m, 240 - 54 * m)];
    g.fillStyle = `rgb(${col[0] | 0},${col[1] | 0},${col[2] | 0})`;
    const e1 = 1 + Math.sin(h * 0.29 + now / 95) * 0.1 + Math.sin(h * 0.12 - now / 150) * 0.12, e2 = 1 + Math.sin(h * 0.23 - now / 110) * 0.1 + Math.sin(h * 0.1 + now / 170) * 0.13;
    g.globalAlpha = alpha * top * 0.2; g.fillRect(Math.round(x - r * 1.12 * e1), Math.round(Y - h), Math.round(r * 1.12 * (e1 + e2)), 2);
    g.globalAlpha = alpha * top * 0.32; g.fillRect(Math.round(x - r * 0.86 * e2), Math.round(Y - h), Math.round(r * 0.86 * (e1 + e2)), 2);
    g.globalAlpha = alpha * top * 0.34; g.fillRect(Math.round(x - r * 0.42 * e1), Math.round(Y - h), Math.round(r * 0.98 * e2), 2);
    g.fillStyle = '#2f3644'; g.globalAlpha = alpha * top * 0.26; g.fillRect(Math.round(x + r * 0.3 * e2), Math.round(Y - h), Math.round(r * 0.52 * e1), 2);       // its shaded side
  }
  strands(true);
  if (sm > 0.05) {       // the bright column of water it draws up, and rings of waves running out from its foot
    for (let h = low; h < H * 0.72; h += 3) { const q = h / H, r = rad(q) * 0.3 + 2; g.globalAlpha = alpha * sm * 0.5 * (1 - q / 0.72); calPx(g, ((h / 3 | 0) + (now / 70 | 0)) % 4 ? '#e9f7ff' : '#bfe2f2', X + mx(q) - r + Math.sin(h * 0.2 - now / 120) * 2, Y - h, r * 2, 3) }
    for (let ring = 0; ring < 4; ring++) { const k = (now / 1500 + ring / 4) % 1, r = (16 + k * 70) * big; for (let a = 0; a < 6.28; a += 0.11) { const x = X + Math.cos(a) * r, y = Y + Math.sin(a) * r * 0.42; if (!calWater(w.terr[(y / T | 0) * CFG.W + (x / T | 0)]) || Math.sin(a * 5 + ring * 2 + now / 300) < -0.35) continue; g.globalAlpha = alpha * sm * 0.75 * (1 - k); calPx(g, '#dff3fd', x, y, 5, 2) } }
  }
  /* what it has torn loose goes round and up, and some of it is thrown clear */
  if (foot > 0.3) {
    const col = sea ? ['#e8f6ff', '#9cc8de', '#bfe2f2', '#c8d4dc', '#e8f6ff', '#8a5a33', '#9fb4c8'] : ['#8a5a33', '#b04a36', '#5b6a74', '#3f7a35', '#c9b48a', '#4a3018', '#8b9096'], n = ph === 'strike' ? 64 : Math.round(34 * thin);
    for (let k = 0; k < n; k++) {
      const u = (rnd() + now / 3600) % 1, a = rnd() * 6.2832 + now / (190 + u * 260), out = 1.15 + rnd() * 0.9 + u * u * 1.2, r = (rad(Math.min(1, u * 0.8)) + 9) * out, sz = rnd(), turn = Math.sin(now / 90 + k * 2.1);
      g.globalAlpha = alpha * Math.min(1, u * 8, (1 - u) * 4) * (Math.sin(a) > 0 ? 1 : 0.55);
      const x = X + mx(u * 0.8) + Math.cos(a) * r, y = Y - u * 0.8 * H + Math.sin(a) * r * 0.22;
      calPx(g, col[k % 7], x, y, 2 + sz * 6 * Math.abs(turn), 2 + sz * 4 * (1 - Math.abs(turn)));
    }
  }
  if (foot > 0.01) calDust(g, X, Y, now, big * (0.5 + thin * 0.5), foot, sea, c, true);
  calStormCloud(g, X + mx(1), Y - H, now, big, cloud, c);
  g.globalAlpha = 1;
}
/* dust (or spray) boiling out from the foot; the far half is drawn behind the funnel, the near half in front */
function calDust(g, X, Y, now, big, foot, sea, c, front) {
  const rnd = calRnd(c.id * 53 + 2), tone = sea ? ['#e6f5fb', '#c2dfec', '#9fcbe0'] : ['#c8ae88', '#a98a64', '#8a6e4e', '#d8c4a2'];
  for (let k = 0; k < 44; k++) {
    const s = rnd(), z = rnd(), a = rnd() * 6.2832 + now / (330 + s * 260), p = (now / (900 + z * 900) + s) % 1; if ((Math.sin(a) > 0) !== front) continue;
    const r = (8 + p * (30 + z * 34)) * big, sz = (4 + p * 13 + z * 4) * big; g.globalAlpha = foot * 0.34 * Math.sin(Math.min(1, p * 1.15) * 3.1416);
    const dx = X + Math.cos(a) * r, dy = Y + Math.sin(a) * r * 0.36 - p * (10 + z * 22) * big, ga = g.globalAlpha;       // three uneven puffs make one ragged one
    for (let m = 0; m < 3; m++) { const o = m * 2.1 + k * 1.3 + a * 0.6, sc = 0.62 - m * 0.12; g.globalAlpha = ga * (0.62 - m * 0.08); calBlob(g, tone[(k + m) % tone.length], dx + Math.cos(o) * sz * 0.5, dy + Math.sin(o) * sz * 0.26, sz * sc, sz * sc * 0.6) }
  }
  g.fillStyle = tone[0];       // thin rings of wind skimming the ground
  for (let k = 0; k < 9; k++) {
    const r = (24 + rnd() * 52) * big, a0 = rnd() * 6.2832 + now / (260 + k * 26), len = 0.7 + rnd() * 1.1;
    for (let i = 0; i < 14; i++) { const f = i / 13, a = a0 + f * len; if ((Math.sin(a) > 0) !== front) continue; g.globalAlpha = foot * 0.6 * Math.sin(f * 3.1416); g.fillRect(Math.round((X + Math.cos(a) * r) / 2) * 2, Math.round((Y + Math.sin(a) * r * 0.36) / 2) * 2, Math.max(2, Math.round(Math.abs(Math.sin(a)) * r * len / 13 + 1)), 2) }
  }
  g.globalAlpha = 1;
}
/* the torn, turning cloud it hangs from */
function calStormCloud(g, X, Y, now, big, al, c) {
  const rnd = calRnd(c.id * 29 + 8), tone = ['#4c5464', '#5c6575', '#6d7787', '#838d9b', '#59616f'];
  for (let k = 0; k < 46; k++) {
    const s = Math.sqrt(rnd()), z = rnd(), a = rnd() * 6.2832 + now / (1500 + s * 1700), r = s * 104 * big; g.globalAlpha = al * (0.42 - s * 0.24);
    calBlob(g, tone[(k + (z > 0.7 ? 2 : 0)) % 5], X + Math.cos(a) * r, Y - 5 + Math.sin(a) * r * 0.24 - z * 7, (12 + z * 20) * big, (6 + z * 8) * big);
  }
  for (let k = 0; k < 20; k++) {
    const r = (26 + rnd() * 92) * big, a0 = rnd() * 6.2832 + now / (520 + r * 9), len = 0.5 + rnd() * 1.1; g.fillStyle = k % 3 ? '#c3ccd6' : '#3d4454';
    for (let i = 0; i < 16; i++) { const f = i / 15, a = a0 + f * len, q = r * (1 - f * 0.12); g.globalAlpha = al * 0.5 * Math.sin(f * 3.1416); g.fillRect(Math.round((X + Math.cos(a) * q) / 2) * 2, Math.round((Y - 4 + Math.sin(a) * q * 0.24) / 2) * 2, Math.max(2, Math.round(Math.abs(Math.sin(a)) * q * len / 15 + 1)), 2) }
  }
  g.globalAlpha = 1;
}
/* long gusts and torn leaves blowing round the storm */
function calGusts(g, X, Y, now, al, c) {
  const rnd = calRnd(c.id * 7 + 77);
  for (let k = 0; k < 15; k++) {
    const life = 1500 + rnd() * 1500, t = now / life + rnd(), p = t % 1, seed = calRnd(((t | 0) * 97 + k * 13) | 0); seed();
    const R0 = 95 + seed() * 230, a0 = seed() * 6.2832 + p * 1.7, len = 0.35 + seed() * 0.5, curl = seed(); g.fillStyle = k % 4 ? '#e9eef0' : '#cdbb9c';
    for (let i = 0; i < 40; i++) {
      const f = i / 39, a = a0 + f * len, r = R0 * (1 - f * 0.16) + Math.sin(f * 7 + k) * 4 * curl; g.globalAlpha = al * 0.42 * Math.sin(f * 3.1416) * Math.sin(p * 3.1416);
      g.fillRect(Math.round((X + Math.cos(a) * r) / 2) * 2, Math.round((Y - 40 + Math.sin(a) * r * 0.62) / 2) * 2, Math.max(2, Math.round(R0 * len / 39)), f > 0.3 && f < 0.75 ? 2 : 1);
    }
  }
  for (let k = 0; k < 34; k++) { const p = (now / (1700 + k * 23) + rnd()) % 1, a = rnd() * 6.2832 + p * 3.2, r = (240 - p * 170) * (0.6 + rnd() * 0.6); g.globalAlpha = al * 0.9 * Math.sin(p * 3.1416); calPx(g, k % 3 ? '#5f9a45' : '#c98a3a', X + Math.cos(a) * r, Y - 20 + Math.sin(a) * r * 0.6, 2 + (k & 1), 2) }
  g.globalAlpha = 1;
}
/* The meteor comes straight at the village at a steady speed. How big it looks and where it is in the sky both follow from one thing, how far away it still is,
   so it hangs small for a long time, then rushes in: that is what the eye expects. */
function calMeteor(g, w, c, now) {
  const T = CFG.T, X = c.x * T, Y = c.y * T, ph = calPhase(w), tk = calT(w);
  if (ph !== 'after') {
    const u = (c.t2 - tk) / 450; if (u >= 1) return; const F = 0.085, near = F / (Math.max(0, u) + F), size = near * 1.25 * (0.45 + c.r * 0.145), k = 1.62 * (1 - near) * (1 + F), fade = Math.min(1, (1 - u) * 8);
    const mx = X + 118 * k, my = Y - 84 * k - 5, q = calRnd(c.id * 17 + 4), ux = 0.815, uy = -0.58, glow = 0.8 + 0.2 * Math.sin(now / 70);
    CALA.met = { x: mx, y: my, s: size, n: now };
    g.globalAlpha = fade;
    calDisc(g, '#ffb45a', mx, my, 7 + 34 * size * glow, 0.16 * fade); calDisc(g, '#ffd28a', mx, my, 4 + 23 * size, 0.24 * fade);
    const L = 16 + 190 * size, W0 = 15 * size + 1;
    for (let i = 92; i >= 0; i--) {       // the tail: broad and bright at the head, thinning to smoke, flickering along its length
      const p = i / 92, wob = Math.sin(now / 80 - p * 14) * (0.3 + p * 4) * size, r = W0 * (1 - p * 0.72) * (0.86 + 0.14 * Math.sin(now / 60 + p * 40)), col = p < 0.16 ? '#fff0b8' : p < 0.36 ? '#ffc04a' : p < 0.62 ? '#ee7424' : p < 0.82 ? '#a8462c' : '#6d5550';
      calDisc(g, col, mx + ux * p * L - uy * wob, my + uy * p * L + ux * wob, r, 0.17 * (1 - p * 0.75) * fade);
    }
    for (let i = 0; i < 26; i++) { const p = (q() + now / 620) % 1, o = (q() - 0.5) * 34 * size * (0.4 + p); g.globalAlpha = fade * (1 - p); calPx(g, i % 2 ? '#ffe070' : '#f08a1c', mx + ux * p * L * 1.1 - uy * o, my + uy * p * L * 1.1 + ux * o, 1 + 2 * size, 1 + 2 * size) }
    g.globalAlpha = fade;       // the rock, tumbling, its front edge white-hot
    calDisc(g, '#e8601e', mx, my, 15 * size + 1.2, 1); calDisc(g, '#ffd978', mx - 2.4 * size, my + 1.8 * size, 13.4 * size + 0.6, 1); calDisc(g, '#4a342c', mx + 1.2 * size, my - 0.8 * size, 11.6 * size, 1);
    if (size > 0.22) for (let i = 0; i < 5; i++) { const a = i * 1.257 + now / 420, z = Math.cos(a); if (z < -0.15) continue; const r = (i % 2 ? 6.5 : 4) * size; calDisc(g, i % 2 ? '#6b4c3e' : '#2c1f1a', mx + (1.2 + Math.sin(a) * 7) * size, my + (-0.8 + (i - 2) * 3.3) * size, r * 0.55 * (0.5 + z * 0.5), 1) }
    g.globalAlpha = 1; return;
  }
  const t = w.tick - c.t2;
  if (t < 90) {       // the ring of dust racing outwards, and what it throws up
    const q = t / 90, R0 = (c.r + 4) * T * calEase(q * 1.15);
    g.globalAlpha = 1 - q;
    const puff = calRnd(c.id * 13 + 9);
    for (let a = 0; a < 6.28; a += 0.19) { const j = puff(), rr = R0 * (0.86 + j * 0.28); calBlob(g, j < 0.5 ? 'rgba(206,186,154,.55)' : 'rgba(170,150,124,.5)', X + Math.cos(a) * rr, Y + Math.sin(a) * rr * 0.78, 5 + j * 8 + q * 7, 4 + j * 5 + q * 5) }
    const rnd = calRnd(c.id * 7 + 1), col = c.wet ? ['#bfe6fa', '#6fb7e0', '#e8f6ff'] : ['#8a5a33', '#4a3a2c', '#86694c', '#ff9a3c', '#5b6a74'];
    for (let i = 0; i < 90; i++) { const a = rnd() * 6.2832, v = 0.3 + rnd() * 0.9, up = 50 + rnd() * 120; calPx(g, col[i % col.length], X + Math.cos(a) * v * R0, Y + Math.sin(a) * v * R0 * 0.6 - Math.sin(Math.min(1, q * 1.1) * 3.1416) * up * v, 3 + rnd() * 4, 3 + rnd() * 3) }
    g.globalAlpha = 1;
  }
}
/* smoke that hangs over a fresh crater for a while */
function calAfterSmoke(g, w, m, now) {
  const age = w.tick - m.t, left = 1 - age / (CFG.TPD * 1.5); if (left <= 0 || m.wet) return;
  const T = CFG.T, a = Math.min(1, age / 40) * Math.min(1, left * 2);
  calSmoke(g, m.x * T, m.y * T, now, 11, 96, 14, 0.45 * a, 82); calSmoke(g, (m.x - 1.6) * T, (m.y + 0.4) * T, now + 900, 7, 54, 8, 0.36 * a, 96);
}
function calSplash(g, w, m, now) {
  const age = w.tick - m.t; if (age > 260) return;
  const T = CFG.T, X = m.x * T, Y = m.y * T, q = age / 260, rnd = calRnd(m.t + 3);
  for (let ring = 0; ring < 3; ring++) { const k = q * 2.2 - ring * 0.25; if (k <= 0 || k >= 1) continue; const r = k * (m.r + 6) * T; g.globalAlpha = 1 - k; for (let a = 0; a < 6.28; a += 0.09) calPx(g, '#e8f6ff', X + Math.cos(a) * r, Y + Math.sin(a) * r * 0.8, 5, 3) }
  if (age < 70) { const k = age / 70, h = Math.sin(k * 3.1416) * 90; g.globalAlpha = 1 - k * 0.6; for (let i = 0; i < 80; i++) { const u = rnd(); calPx(g, i % 3 ? '#bfe6fa' : '#6fb7e0', X + (rnd() - 0.5) * (30 + 40 * u), Y - u * h + rnd() * 6, 3, 4) } }
  g.globalAlpha = 1;
}

/* ---------------- the colour of the sky (screen space) ---------------- */
function calSky(g, w) {
  const c = w.cal && w.cal.cur; if (!c || w.tick < c.t0) return;
  const ph = calPhase(w);
  if (c.k === 'tornado') {
    const a = ph === 'warn' ? calEase((w.tick - c.t0) / 200) : ph === 'strike' ? 1 : 1 - calEase((w.tick - c.t2) / (c.t3 - c.t2) * 1.2);
    if (a > 0.01) { g.fillStyle = `rgba(20,28,44,${(0.34 * a).toFixed(3)})`; g.fillRect(0, 0, R.vw, R.vh) }
    return;
  }
  const a = ph === 'after' ? 1 - calEase((w.tick - c.t2) / 260) : calEase((w.tick - (c.t1 - 260)) / 300);
  if (a > 0.01) { g.fillStyle = `rgba(70,24,10,${(0.22 * a).toFixed(3)})`; g.fillRect(0, 0, R.vw, R.vh) }
  if (ph === 'after' && w.tick - c.t2 < 26) { g.fillStyle = `rgba(255,244,214,${(0.9 * (1 - (w.tick - c.t2) / 26)).toFixed(3)})`; g.fillRect(0, 0, R.vw, R.vh) }       // the flash
}
/* the ground shakes for a moment after the strike */
function calShake(w) {
  const c = w.cal && w.cal.cur; if (!c || c.k !== 'meteor') return [0, 0];
  const t = w.tick - c.t2; if (t < 0 || t > 40 || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)) return [0, 0];
  const a = 5 * (1 - t / 40); return [Math.sin(t * 2.7) * a, Math.cos(t * 3.9) * a * 0.6];
}
