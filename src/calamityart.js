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
/* paving does not burn, but benches, trees and debris on a square do: a few small fires, never on the well */
function squareFire(g, b, now) {
  const v = calFire(b, now).v, T = CFG.T; if (v < 0.03) return; const at = [[.16, .24], [.84, .26], [.2, .86], [.8, .88]].slice(0, 2 + ((b.fire && b.fire.lv) || 1));
  at.forEach(([u, y], i) => { const X = (b.x + u * b.w) * T, Y = (b.y + y * b.h) * T; calPx(g, 'rgba(28,18,14,.55)', X - 5, Y - 1, 10, 3); calBlob(g, `rgba(255,120,36,${(0.16 * v).toFixed(3)})`, X, Y, 13, 8); calTongue(g, X - 2, Y, 8 + 9 * v, 6, now, (i * .37 + b.id * .13) % 1, 1); calTongue(g, X + 3, Y, 5 + 7 * v, 5, now, (i * .53 + .2) % 1, 1) });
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
  qkGround(g, w);
  for (const m of C.marks) {
    if (m.k === 'track') calTrack(g, w, m);
    else if (m.k === 'crater') calCrater(g, w, m);
  }
  for (const e of C.wrecks || []) { calHeap(g, w, e); calTent(g, w, e.tent) }
  for (const e of C.redo || []) calTent(g, w, e.tent);
  const c = C.cur; if (!c || c.k !== 'meteor' || calPhase(w) == null || w.tick >= c.t2) return;
  const q = Math.min(1, 0.16 / (Math.max(0, (c.t2 - calT(w)) / 450) + 0.16) * 1.12 - 0.12); if (q <= 0.02) return;       // the glow and the shadow of what is coming, growing as it nears
  calBlob(g, `rgba(255,150,60,${(0.2 * q).toFixed(3)})`, c.x * T, c.y * T, 30 + 46 * q, 17 + 25 * q);
  calBlob(g, `rgba(20,10,10,${(0.36 * q).toFixed(3)})`, c.x * T, c.y * T, 8 + 24 * q, 4 + 11 * q);
}
/* the pieces of a building are in the colours of that building: two of its roof, two of its walls, one of its beams */
function calBits(type, st, id) {
  if (type !== 'house') return type === 'store' || type === 'market' || type === 'dock' || type === 'logcamp' || type === 'lodge' ? ['#6b4a2c', '#7f5936', '#8a6a44', '#9c7346', '#4a3420'] : ['#5e6872', '#6f5236', '#8b9096', '#a08a68', '#5a3a22'];
  if (!st) return [id % 3 === 0 ? '#8c3a2c' : id % 3 === 1 ? '#7b4a2a' : '#4f6b7a', id % 3 === 0 ? '#75301f' : id % 3 === 1 ? '#623a20' : '#3d5461', '#b88a58', '#9c7346', '#7a5632'];
  return st === 1 ? ['#a04d36', '#8f3f29', '#d3c5a8', '#bfb196', '#5a3a22'] : st === 3 ? ['#b5653e', '#8f4d2e', '#a65a3e', '#7d4230', '#5a3a22'] : ['#566472', '#43505c', '#9ea4aa', '#7b8186', '#5a3a22'];
}
/* the moment a building goes: boards and tiles fly, and a cloud of dust rolls out and hides the change */
function calBurst(g, w, e) {
  const T = CFG.T, q = Math.max(0, Math.min(1, (calT(w) - e.tk) / 42)), X = (e.x + e.w / 2) * T, Y = (e.y + e.h * 0.6) * T, rnd = calRnd(e.x * 331 + e.y * 57), col = calBits(e.t, e.st, e.bid); if (q >= 1) return;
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
  const pal = burnt ? ['#3a2c24', '#5a4030', '#6f747a', '#2c1f1a', '#8a5a33'] : calBits(e.t, e.st, e.bid), n = Math.round((7 + e.w * e.h * 2.1) * (0.2 + 0.8 * left));
  for (let k = 0; k < n; k++) { const ax = q(), ay = q(), sz = q(), x = X + 1 + ax * (Wd - 6), y = Y + Ht * (0.34 + ay * 0.58), up = k % 5 === 0; calPx(g, 'rgba(0,0,0,.2)', x + 1, y + 2, up ? 2 : 4 + sz * 7, 1); calPx(g, pal[(q() * pal.length) | 0], x, y, up ? 2 : 3 + sz * 7, up ? 4 + sz * 5 : 2) }
  for (let k = 0; k < 2 * left; k++) { const x = X + q() * Wd * 0.6, y = Y + Ht * (0.35 + q() * 0.4), d = q() < 0.5 ? 1 : -1; for (let i = 0; i < 9; i++) calPx(g, i % 3 ? '#7a4f2c' : '#94643a', x + i * 2, y + d * i, 3, 2) }       // fallen beams
}
/* the torn-up strip behind the funnel: bare earth and splinters that grow over in time */
function calTrack(g, w, m) {
  const T = CFG.T, p = Math.max(0, Math.min(1, (w.tick - m.t) / (m.t2 - m.t))), fade = Math.max(0, 1 - Math.max(0, w.day - m.day - 8) / 32);
  if (!fade || !p) return;
  const q = calRnd(m.seed * 977 + 11), col = ['#8a5a33', '#6b4526', '#7a5a40', '#5b6a74', '#c9b48a'];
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
   Over the following year the thrown earth washes away; the bowl itself stays until the village levels it. */
const CRATER_DEEP = true, CRATER_EARTH = true;       // both off: the plain flat version (C3 on the sheet Albert saw)
const CAL_CR = { rim: '#a07f55', up: '#7f5c39', mid: '#6b4a2c', low: '#573a21', dark: '#432c1a', hi: '#c9ab78', loose: '#ad8c5e' };
/* flat 2-pixel shapes in the game's own earth colours. This map is seen slightly from the front, so the lower rings sit lower on the screen: a tall far wall and a thin near one. */
function calCraterPic(w, m, bucket) {
  const T = CFG.T, R0 = m.r * T, half = T * Math.ceil(m.r * 2 + 1), S = half * 2, ox = Math.floor(m.x) * T - half, oy = Math.floor(m.y) * T - half, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'), st = 2, C = CAL_CR, old = bucket / 6, q = calRnd((m.t | 0) + 6), ph = [q() * 6, q() * 6, q() * 6], put = (c, x, y, a, b) => { g.fillStyle = c; g.fillRect(x, y, a, b) };
  const land = (x, y) => { const tx = Math.floor(x / T), ty = Math.floor(y / T); return tx >= 0 && ty >= 0 && tx < CFG.W && ty < CFG.H && !calWater(w.terr[ty * CFG.W + tx]) };
  const shape = a => 1 + 0.045 * Math.sin(a * 3 + ph[0]) + 0.03 * Math.sin(a * 5 + ph[1]) + 0.015 * Math.sin(a * 8 + ph[2]);
  const dist = (px, py, sh) => { const dx = ox + px - m.x * T, dy = (oy + py - m.y * T - sh * R0) * 1.14; return Math.hypot(dx, dy) / R0 / shape(Math.atan2(dy, dx)) };
  const sh = CRATER_DEEP ? [0, 0.12, 0.2] : [0, 0, 0], lev = (px, py) => { const d = dist(px, py, 0); if (d < 0.92) return dist(px, py, sh[2]) < 0.47 ? 4 : dist(px, py, sh[1]) < 0.71 ? 3 : 2; return d < 1.04 ? 1 : 0 };
  const patches = []; for (let i = 0; i < 11; i++) { const a = i * 0.571 + q() * 0.5, d = R0 * (0.99 + q() * 0.06); for (let u = 0; u < 3; u++) { const z = R0 * (0.07 + q() * 0.09) * (1 - old); if (CRATER_EARTH && old < 1) patches.push([Math.cos(a + u * 0.11) * d, Math.sin(a + u * 0.11) * d / 1.14, z]) } }       // a little loose earth thrown over the lip; within a year it has washed away and the clean crater is left
  const n = S / st, G = new Int8Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * st + 1, y = j * st + 1; let l = land(ox + x, oy + y) ? lev(x, y) : -1; if (l === 0) for (const [a, b, z] of patches) { const dx = ox + x - m.x * T - a, dy = (oy + y - m.y * T - b) * 1.5; if (dx * dx + dy * dy < z * z * 1.6) { l = 5; break } } G[j * n + i] = l }
  const L = (i, j) => i < 0 || j < 0 || i >= n || j >= n ? 0 : G[j * n + i], col = [null, C.rim, C.up, C.mid, C.low, C.loose];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let l = L(i, j); if (l <= 0) continue; if (m.wet && l < 5) l = 1; const x = i * st, y = j * st; put(col[l], x, y, st, st) }
  if (!m.wet) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const l = L(i, j); if (l < 2 || l > 4) continue; const out = (a, b) => { const z = L(i + a, j + b); return z === 1 || z === 0 || z === 5 };
    if (l === 2 && (out(0, -1) || out(-1, 0))) put(C.dark, i * st, j * st, st, st); else if (l === 2 && (out(0, 1) || out(1, 0))) put(C.hi, i * st, j * st, st, st);
    else if (CRATER_DEEP) for (let z = 1; z <= Math.round(R0 * 0.07); z++) if (out(-Math.round(z * 0.5), -z)) { put('rgba(40,24,12,.34)', i * st, j * st, st, st); break }       // one flat shadow under the far lip
  }
  for (let ty = 0; ty < S / T; ty++) for (let tx = 0; tx < S / T; tx++) for (let z = 0; z < 2; z++) { const h = calHash(tx * 3 + z, ty + 31), X = tx * T + (h * 97 % 12 | 0), Y = ty * T + (h * 811 % 14 | 0), l = L(X / st | 0, Y / st | 0); if (l < 1 || L((X + 3) / st | 0, Y / st | 0) !== l) continue; put(z ? 'rgba(255,255,255,.13)' : 'rgba(0,0,0,.18)', X, Y, z ? 2 : 3, 1) }       // the same specks as the ground around it
  const cx = half + (m.x % 1) * T, cy = half + (m.y % 1) * T; for (let i = 0; i < Math.round(m.r * 6 * (1 - old)); i++) { const a = q() * 6.28, d = R0 * (1.1 + q() * q() * 0.8), X = Math.round(cx + Math.cos(a) * d), Y = Math.round(cy + Math.sin(a) * d * 0.87), z = 2 + (q() * 4 | 0); if (X < 4 || Y < 4 || X > S - 8 || Y > S - 8 || !land(ox + X, oy + Y)) continue; put('rgba(0,0,0,.18)', X, Y + z - 1, z + 1, 1); put(C.up, X, Y, z, z - 1); put(C.hi, X, Y, z - 1, 1) }
  if (!m.wet) for (const [dx, dy, z] of [[-15, 1, 7], [4, 7, 8], [12, -8, 6], [-3, -9, 5]]) { const f = m.r / 4.1, X = cx + dx * f | 0, Y = cy + dy * f + R0 * sh[2] | 0; put('rgba(0,0,0,.2)', X + 1, Y + z - 2, z + 1, 1); put('#5f656b', X, Y + z - 3, z, 1); put('#8a9097', X, Y, z, z - 3); put('#b5bbc2', X, Y, z - 1, 1); put('#aab0b6', X, Y, 1, z - 3) }
  return { cv, ox, oy };
}
function calCrater(g, w, m) {
  const T = CFG.T, X = m.x * T, Y = m.y * T, age = w.tick - m.t;
  if (!m.wet && w.terr[(m.y | 0) * CFG.W + (m.x | 0)] !== TERR.ROCK) return;       // levelled since
  const P = CALA.pics || (CALA.pics = new Map()), bucket = Math.min(6, Math.floor(Math.max(0, w.day - m.day) / 6)), key = `${w.seed}:${m.t}:${m.x}`, ver = bucket + ':' + w.season + ':' + (w.terrVer || 0); let p = P.get(key);
  if (!p || p.ver !== ver) { if (P.size > 14) P.clear(); p = calCraterPic(w, m, bucket); p.ver = ver; P.set(key, p) }
  g.drawImage(p.cv, p.ox, p.oy); const hot = Math.max(0, 1 - age / (CFG.TPD * 2)), now = R.animNow || 0; if (m.wet || !hot) return;
  const q = calRnd((m.t | 0) + 60), R0 = m.r * T; for (let k = 0; k < Math.round(m.r * 5); k++) { const a = q() * 6.28, d = Math.sqrt(q()) * R0 * 0.4, f = 0.5 + 0.5 * Math.sin(now / 260 + k * 1.7); g.globalAlpha = hot * (0.45 + 0.55 * f); calPx(g, f > 0.6 ? '#ffb14a' : '#e0622a', X + Math.cos(a) * d, Y + R0 * 0.16 + Math.sin(a) * d * 0.8, 2, 2) }       // embers on the floor for two days
  g.globalAlpha = 1;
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
  if (c.k === 'tornado') calFunnel(g, w, c, now); else if (c.k === 'meteor') calMeteor(g, w, c, now); else if (c.k === 'flood') fldOver(g, w, c); else qkDust(g, w, c, now);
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
  if (m.by === 'flood') { if (w.cal.cur && w.cal.cur.k === 'flood') return; calPx(g, 'rgba(92,70,46,.62)', X + 3, Y + H - 9, W - 6, 6); calPx(g, 'rgba(122,96,64,.7)', X + 3, Y + H - 10, W - 6, 1); for (let k = 0; k < 6; k++) calPx(g, k % 2 ? '#7a6040' : '#5c462e', X + q() * W, Y + H - 3 + q() * 4, 4 + q() * 5, 2); return }       // the line the water left on the walls, and mud at the door
  const x = X + W * (0.22 + q() * 0.3), y = Y + H * (0.2 + q() * 0.15), hw = Math.min(14, W * 0.34);
  calPx(g, '#241c18', x, y, hw, 6); calPx(g, '#241c18', x + 2, y - 2, hw - 6, 2); calPx(g, '#241c18', x + 3, y + 6, hw - 5, 2);
  calPx(g, '#a87a48', x - 1, y + 2, hw + 3, 1); calPx(g, '#6b4a2a', x + hw * 0.5, y - 3, 1, 10);
  const c = calBits(b.type, b.style, b.id);       // a little heap of its own slates and splinters below the hole, thinning out to the sides
  for (let k = 0; k < 13; k++) { const u = (q() + q() + q()) / 3, d = Math.abs(u - 0.5) * 2, px = x + hw / 2 + (u - 0.5) * W * 1.3, py = Y + H - 2 + q() * 4 - (1 - d) * 2, sz = 2 + ((q() * 2.4) | 0); calPx(g, 'rgba(0,0,0,.22)', px, py + 2, sz, 1); calPx(g, c[k % 5], px, py, sz, 2) }
}
/* The tornado is drawn as moving air, not as a solid thing: a pale cone with ragged edges (calCone), dozens of short strands of wind that spiral up it,
   dust boiling at its foot, a torn cloud above, and long gusts sweeping the village around it. */
const CAL_AIR = { dust: ['#d9c3a0', '#b89a74', '#8f7354'], pale: ['#eef2f4', '#d3dbe2', '#b4bfca'], dark: ['#4a5262', '#5c6576', '#3a4152'], spray: ['#f2fbff', '#cfe8f4', '#9cc8de'] };
/* the funnel itself: rows of five tones from the lit left side to the shaded right side, bands of cloud wound round it that climb and turn, brown with earth where it touches the ground (white with spray at sea).
   While it forms (tip 0) the lowest part is only a faint mist that fills in once it has touched the ground. */
const CAL_CONE = [[198, 206, 216], [229, 233, 237], [210, 217, 224], [173, 184, 196], [134, 146, 162]];
function calCone(g, X, Y, H, low, mx, rad, alpha, sm, now, tip) {
  const x2 = v => Math.round(v / 2) * 2, to = [184 + 32 * sm, 154 + 84 * sm, 116 + 132 * sm];
  for (let h = Math.ceil(low / 2) * 2; h < H; h += 2) {
    const q = h / H, r = rad(q); if (r < 0.8) continue; const y = Math.round(Y - h), e1 = 1 + Math.sin(h * 0.23 + now / 120) * 0.05 + Math.sin(h * 0.09 - now / 190) * 0.05, e2 = 1 + Math.sin(h * 0.19 - now / 130) * 0.05 + Math.sin(h * 0.08 + now / 210) * 0.05;
    const L = X + mx(q) - r * e1, W = r * (e1 + e2), k0 = Math.max(0, 1 - q / 0.2) * (0.55 - 0.2 * sm), sw = Math.sin(h * 0.11 - now / 160) * 0.05, mist = tip + (1 - tip) * Math.min(1, 0.12 + (h - low) / 78 + 0.1 * Math.sin(h * 0.2 - now / 90)), al = alpha * 0.8 * Math.min(1, (1 - q) * 5) * mist, cut = [0, 0.16 + sw, 0.42 + sw, 0.64 + sw * 0.7, 0.84 + sw * 0.4, 1];
    for (let k = 0; k < 5; k++) { const a = x2(L + W * cut[k]), b = x2(L + W * cut[k + 1]); if (b <= a) continue; g.fillStyle = `rgb(${CAL_CONE[k].map((v, i) => Math.round(v + (to[i] - v) * k0)).join(',')})`; g.globalAlpha = al; g.fillRect(a, y, b - a, 2) }
    for (let xx = 2; xx < W - 2; xx += 4) {
      const f = xx / W, arc = Math.sqrt(Math.max(0, 1 - (2 * f - 1) * (2 * f - 1))), z = (h * 0.9 + arc * r * 0.42 + f * 16 - now / 34) / 27, u = z - Math.floor(z), m = Math.floor(z); if (u > 0.16 + 0.1 * Math.sin(m * 2.7 + f * 5)) continue;
      const lit = ((m % 3) + 3) % 3 === 0; g.fillStyle = lit ? '#ffffff' : '#6f7b8c'; g.globalAlpha = al * (lit ? 0.5 : 0.3) * (0.35 + 0.65 * Math.min(1, f * 5, (1 - f) * 5)); g.fillRect(x2(L + xx), y, 4, 2);
    }
  }
}
/* how far down it has come while it forms, 0 to 1: the cloud base bulges, a funnel reaches down, hesitates, pulls back a little, reaches further and then drops to the ground. A smooth curve through these points */
const CAL_FORM = [[0, 0], [0.22, 0.14], [0.4, 0.37], [0.54, 0.3], [0.7, 0.54], [0.8, 0.58], [1, 1]];
function calForm(d) {
  d = Math.max(0, Math.min(1, d)); let k = 0; while (k < CAL_FORM.length - 2 && d > CAL_FORM[k + 1][0]) k++; const P = CAL_FORM, at = i => P[Math.max(0, Math.min(P.length - 1, i))], [x0, y0] = P[k], [x1, y1] = P[k + 1], f = (d - x0) / (x1 - x0), sl = i => (at(i + 1)[1] - at(i - 1)[1]) / Math.max(1e-6, at(i + 1)[0] - at(i - 1)[0]) * (x1 - x0), m0 = sl(k), m1 = sl(k + 1), f2 = f * f, f3 = f2 * f;
  return (2 * f3 - 3 * f2 + 1) * y0 + (f3 - 2 * f2 + f) * m0 + (3 * f2 - 2 * f3) * y1 + (f3 - f2) * m1;
}
function calFunnel(g, w, c, now) {
  const T = CFG.T, ph = calPhase(w), H = 176, tk = calT(w);
  let p = 0, low = 0, thin = 1, alpha = 1, rope = 1, foot = 0, tip = 1; const run = c.t2 - c.t1;       // every value below is the same on both sides of a change of phase, so nothing jumps when it touches down; tip: how far the foot has opened out from a point
  if (ph === 'warn') { const f = (tk - (c.t1 - 190)) / 190; low = H * (1 - calForm(f)); foot = calEase((tk - (c.t1 - 110)) / 110) * 0.7; thin = 0.5 + 0.12 * calEase(f * 1.4); tip = 0; const d = Math.max(0, Math.min(1, (c.t1 - tk) / 70)); p = -(70 / run) * (d - d * d / 2) }       // it is already moving when it comes down
  else if (ph === 'strike') { p = Math.min(1, (tk - c.t1) / run); tip = calEase((tk - c.t1) / 50); foot = 0.7 + 0.3 * calEase((tk - c.t1) / 40); thin = 0.62 + 0.38 * calEase((tk - c.t1) / 80) }
  else { p = 1; const q = (tk - c.t2) / (c.t3 - c.t2); thin = 1 - 0.8 * calEase(q * 1.5); rope = 1 + 2.2 * calEase(q * 1.4); low = H * 0.75 * calEase((q - 0.15) * 1.3); alpha = 1 - calEase((q - 0.4) / 0.55); tip = 1 - calEase(low / 24); foot = 1 - calEase(q * 2) }
  const at = tornadoAt(c, p), X = at.x * T, Y = at.y * T, big = (0.42 + c.r * 0.23) * (0.68 + 0.32 * (c.wk || 1)), lean = c.x1 < c.x0 ? 1 : -1;
  const cloud = ph === 'warn' ? calEase((tk - c.t0) / (c.t1 - c.t0) * 2.2) : alpha;       /* the turning cloud is there first */ if (cloud <= 0.01) return;
  const mx = q => (Math.sin(q * 4.4 - now / 620 + c.ph) * 15 * rope * (0.25 + q * 0.75) + Math.sin(q * 7.5 - now / 290) * 3.5 * q - Math.sin(c.ph - now / 620) * 3) + lean * q * q * 30 + (1 - tip) * (1 - q) * (Math.sin(now / 210 + q * 5) * 5 + Math.sin(now / 90 + q * 9) * 1.6);
  const rad = q => (6 + 24 * q + 42 * Math.pow(q, 2.6)) * big * thin * Math.min(1, Math.max(0, (q * H - low) / 40 + tip));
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
  const strands = front => S.forEach((e, k) => { if (k > 70 && k % 5) return;
    const u = Math.pow((e[0] + now / (5200 + e[1] * 5200)) % 1, 1.25), spin = now / (150 + u * 330), edge = Math.min(1, u * 7, (1 - u) * 6), hue = u < 0.3 + 0.35 * sm ? dust : k % 3 === 0 ? CAL_AIR.dark : CAL_AIR.pale;
    strand(u, e[2] * 6.2832 + spin, 0.9 + e[3] * 1.9, k % 5 ? 0.72 + e[4] * 0.36 : 1.12 + e[4] * 0.45, 5 + e[1] * 13, hue[k % hue.length], alpha * edge * (front ? 0.5 : 0.4) * (k % 5 ? 1 : 0.6), front, k % 4 ? 2 : 3);
  });
  if (foot > 0.01) calDust(g, X, Y, now, big * (0.5 + thin * 0.5) * 0.72, foot, sea, c, false);
  strands(false); calCone(g, X, Y, H, low, mx, rad, alpha, sm, now, tip);
  strands(true);
  if (sm > 0.05) {       // the bright column of water it draws up, and rings of waves running out from its foot
    for (let h = low; h < H * 0.72; h += 3) { const q = h / H, r = rad(q) * 0.3 + 2; g.globalAlpha = alpha * sm * 0.5 * (1 - q / 0.72); calPx(g, ((h / 3 | 0) + (now / 70 | 0)) % 4 ? '#e9f7ff' : '#bfe2f2', X + mx(q) - r + Math.sin(h * 0.2 - now / 120) * 2, Y - h, r * 2, 3) }
    for (let ring = 0; ring < 4; ring++) { const k = (now / 1500 + ring / 4) % 1, r = (16 + k * 70) * big; for (let a = 0; a < 6.28; a += 0.11) { const x = X + Math.cos(a) * r, y = Y + Math.sin(a) * r * 0.42; if (!calWater(w.terr[(y / T | 0) * CFG.W + (x / T | 0)]) || Math.sin(a * 5 + ring * 2 + now / 300) < -0.35) continue; g.globalAlpha = alpha * sm * 0.75 * (1 - k); calPx(g, '#dff3fd', x, y, 5, 2) } }
  }
  /* what it has torn loose goes round and up, and some of it is thrown clear */
  if (foot > 0.3) {
    const col = sea ? ['#e8f6ff', '#9cc8de', '#bfe2f2', '#c8d4dc', '#e8f6ff', '#8a5a33', '#9fb4c8'] : ['#8a5a33', '#b04a36', '#5b6a74', '#3f7a35', '#c9b48a', '#4a3018', '#8b9096'], n = ph === 'warn' ? 26 : 64, more = ph === 'strike' ? calEase((tk - c.t1) / 70) : 1;
    for (let k = 0; k < n; k++) {
      const u = (rnd() + now / 3600) % 1, a = rnd() * 6.2832 + now / (190 + u * 260), out = 1.15 + rnd() * 0.9 + u * u * 1.2, r = (rad(Math.min(1, u * 0.8)) + 9) * out, sz = rnd(), turn = Math.sin(now / 90 + k * 2.1);
      g.globalAlpha = alpha * Math.min(1, u * 8, (1 - u) * 4) * (Math.sin(a) > 0 ? 1 : 0.55) * (k < 26 ? 1 : more * thin);
      const x = X + mx(u * 0.8) + Math.cos(a) * r, y = Y - u * 0.8 * H + Math.sin(a) * r * 0.22;
      calPx(g, col[k % 7], x, y, 2 + sz * 6 * Math.abs(turn), 2 + sz * 4 * (1 - Math.abs(turn)));
    }
  }
  if (foot > 0.01) calDust(g, X, Y, now, big * (0.5 + thin * 0.5) * 0.72, foot, sea, c, true);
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
  const ph = calPhase(w); if (c.k === 'quake') return; if (c.k === 'flood') return fldSky(g, w, c);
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
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches, k = still ? null : qkShake(w); if (k) return k;
  const c = w.cal && w.cal.cur; if (!c || c.k !== 'meteor') return [0, 0];
  const t = w.tick - c.t2; if (t < 0 || t > 40 || still) return [0, 0];
  const a = 5 * (1 - t / 40); return [Math.sin(t * 2.7) * a, Math.cos(t * 3.9) * a * 0.6];
}
