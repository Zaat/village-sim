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

/* ---------------- on the ground, under buildings and people ---------------- */
function calGround(g, w) {
  const C = w.cal; if (!C) return; const T = CFG.T;
  for (const e of C.wrecks || []) calHeap(g, w, e);
  for (const m of C.marks) {
    if (m.k === 'track') calTrack(g, w, m);
    else if (m.k === 'crater') calCrater(g, w, m);
  }
  const c = C.cur; if (!c || c.k !== 'meteor' || calPhase(w) == null || w.tick >= c.t2) return;
  const q = Math.min(1, 0.16 / (Math.max(0, (c.t2 - calT(w)) / 450) + 0.16) * 1.12 - 0.12); if (q <= 0.02) return;       // the glow and the shadow of what is coming, growing as it nears
  calBlob(g, `rgba(255,150,60,${(0.2 * q).toFixed(3)})`, c.x * T, c.y * T, 30 + 46 * q, 17 + 25 * q);
  calBlob(g, `rgba(20,10,10,${(0.36 * q).toFixed(3)})`, c.x * T, c.y * T, 8 + 24 * q, 4 + 11 * q);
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
function calCrater(g, w, m) {
  const T = CFG.T, X = m.x * T, Y = m.y * T, s = m.r / 4.4, q = calRnd((m.t | 0) + 6), age = w.tick - m.t;
  if (!m.wet) {
    if (w.terr[(m.y | 0) * CFG.W + (m.x | 0)] !== TERR.ROCK) return;       // levelled since
    calBlob(g, 'rgba(52,38,28,.55)', X, Y, 84 * s, 68 * s); calBlob(g, '#6e5540', X, Y, 68 * s, 54 * s); calBlob(g, '#86694c', X - 2, Y - 3, 64 * s, 49 * s);
    calBlob(g, '#5d4634', X, Y, 56 * s, 42 * s); calBlob(g, '#4a382b', X, Y + 2, 46 * s, 33 * s); calBlob(g, '#3a2c24', X + 1, Y + 5, 33 * s, 22 * s);
  }
  for (let a = 0; a < 6.28; a += 0.14) {
    const r = 1 + q() * 0.25, c = q() < 0.5 ? '#a08360' : '#59432f', sz = q(), x = X + Math.cos(a) * 68 * s * r, y = Y + Math.sin(a) * 55 * s * r;
    if (!m.wet || w.terr[(y / T | 0) * CFG.W + (x / T | 0)] > TERR.SHALLOW) calPx(g, c, x, y, 3 + sz * 5, 2 + q() * 3);
  }
  for (let k = 0; k < 16; k++) { const a = k * 0.393, r = (74 + q() * 30) * s; if (!m.wet) for (let j = 0; j < 6; j++) calPx(g, 'rgba(60,44,32,.5)', X + Math.cos(a) * (r + j * 5), Y + Math.sin(a) * (r + j * 5) * 0.8, 4, 2) }
  if (m.wet) return;
  const metal = ['#9fb4c8', '#c9d6e2', '#6f8499'];
  for (const [dx, dy] of [[-14, 4], [-6, 11], [8, 2], [15, 12], [1, -4], [-20, 14], [22, 3]]) { calPx(g, metal[2], X + dx * s, Y + dy * s, 7, 4); calPx(g, metal[0], X + dx * s, Y + dy * s, 6, 3); calPx(g, metal[1], X + dx * s + 1, Y + dy * s, 2, 1) }
  if (age < CFG.TPD * 2) for (let k = 0; k < 12; k++) { const a = q(), b = q(); if ((k + (w.tick >> 3)) % 3) calPx(g, k % 2 ? '#ff9a3c' : '#d8541a', X + (a - 0.5) * 50 * s, Y + 4 + (b - 0.5) * 30 * s, 2, 2) }
}

/* ---------------- over everything on the map ---------------- */
function calOver(g, w, now) {
  calBuckets(g, w, now);
  const C = w.cal; if (!C) return;
  for (const m of C.marks) {
    if (m.k === 'torn') calTorn(g, w, m);
    else if (m.k === 'splash') calSplash(g, w, m, now);
    else if (m.k === 'crater') calAfterSmoke(g, w, m, now);
  }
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
  const b = w.buildings.get(m.b); if (!b || b.type === 'farm' || b.type === 'dock' || (b.maxHp && b.hp >= b.maxHp)) return;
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
  const at = tornadoAt(c, p), X = at.x * T, Y = at.y * T, big = 0.5 + c.r * 0.2, lean = c.x1 < c.x0 ? 1 : -1;
  const cloud = ph === 'warn' ? calEase((tk - c.t0) / (c.t1 - c.t0)) : alpha; if (cloud <= 0.01) return;
  const mx = q => (Math.sin(q * 3.3 - now / 620 + c.ph) * 13 * rope * (0.25 + q * 0.75) + Math.sin(q * 7.5 - now / 290) * 3.5 * q - Math.sin(c.ph - now / 620) * 3) + lean * q * q * 30;
  const rad = q => (9 + 15 * q + 48 * q * q * q) * big * thin * Math.min(1, Math.max(0, (q * H - low) / 34 + (low < 2 ? 1 : 0)));
  const sea = calWater(w.terr[(at.y | 0) * CFG.W + (at.x | 0)]), rnd = calRnd(c.id * 131 + 5), dust = sea ? CAL_AIR.spray : CAL_AIR.dust;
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
    const u = Math.pow((e[0] + now / (5200 + e[1] * 5200)) % 1, 1.25), spin = now / (150 + u * 330), edge = Math.min(1, u * 7, (1 - u) * 6), hue = u < 0.3 ? dust : k % 3 === 0 ? CAL_AIR.dark : CAL_AIR.pale;
    strand(u, e[2] * 6.2832 + spin, 0.9 + e[3] * 1.9, k % 5 ? 0.72 + e[4] * 0.36 : 1.12 + e[4] * 0.45, 5 + e[1] * 13, hue[k % hue.length], alpha * edge * (front ? 0.9 : 0.4) * (k % 5 ? 1 : 0.6), front, k % 4 ? 2 : 3);
  });
  if (foot > 0.01) calDust(g, X, Y, now, big * (0.5 + thin * 0.5), foot, sea, c, false);
  strands(false);
  for (let h = Math.ceil(low / 2) * 2; h < H; h += 2) {       // the veil: three breaths of colour, brown with earth below, slate above
    const q = h / H, r = rad(q), x = X + mx(q), m = Math.min(1, q * 2.2), top = Math.min(1, (1 - q) * 6), col = sea ? [200 - 76 * m, 224 - 90 * m, 234 - 86 * m] : [186 - 62 * m, 160 - 26 * m, 128 + 20 * m];
    g.fillStyle = `rgb(${col[0] | 0},${col[1] | 0},${col[2] | 0})`;
    const e1 = 1 + Math.sin(h * 0.29 + now / 95) * 0.1 + Math.sin(h * 0.12 - now / 150) * 0.12, e2 = 1 + Math.sin(h * 0.23 - now / 110) * 0.1 + Math.sin(h * 0.1 + now / 170) * 0.13;
    g.globalAlpha = alpha * top * 0.2; g.fillRect(Math.round(x - r * 1.12 * e1), Math.round(Y - h), Math.round(r * 1.12 * (e1 + e2)), 2);
    g.globalAlpha = alpha * top * 0.32; g.fillRect(Math.round(x - r * 0.86 * e2), Math.round(Y - h), Math.round(r * 0.86 * (e1 + e2)), 2);
    g.globalAlpha = alpha * top * 0.34; g.fillRect(Math.round(x - r * 0.42 * e1), Math.round(Y - h), Math.round(r * 0.98 * e2), 2);
    g.fillStyle = '#2f3644'; g.globalAlpha = alpha * top * 0.26; g.fillRect(Math.round(x + r * 0.3 * e2), Math.round(Y - h), Math.round(r * 0.52 * e1), 2);       // its shaded side
  }
  strands(true);
  /* what it has torn loose goes round and up, and some of it is thrown clear */
  if (foot > 0.3) {
    const col = ['#8a5a33', '#b04a36', '#5b6a74', '#3f7a35', '#c9b48a', '#4a3018', '#8b9096'], n = ph === 'strike' ? 64 : Math.round(34 * thin);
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
    calBlob(g, tone[k % tone.length], X + Math.cos(a) * r, Y + Math.sin(a) * r * 0.36 - p * (10 + z * 22) * big, sz, sz * 0.62);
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
    const u = (c.t2 - tk) / 450; if (u >= 1) return; const F = 0.085, near = F / (Math.max(0, u) + F), size = near * 1.25, k = 1.62 * (1 - near) * (1 + F), fade = Math.min(1, (1 - u) * 8);
    const mx = X + 118 * k, my = Y - 84 * k - 5, q = calRnd(c.id * 17 + 4), ux = 0.815, uy = -0.58, glow = 0.8 + 0.2 * Math.sin(now / 70);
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
