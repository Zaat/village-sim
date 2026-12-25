/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* v0.58: what the tornado and the meteor look like, in the same square pixels and colours as the village.
   Positions come from the village clock, so everything stops on pause. Display only: nothing here writes to the world. */
const CALA = { cur: null, debris: [] };
const calPx = (g, c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)) };
const calBlob = (g, c, x, y, rx, ry) => { if (!(rx > 1 && ry > 1)) return; g.fillStyle = c; for (let j = -Math.round(ry / 2) * 2; j < ry; j += 2) { const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - ((j + 1) / ry) ** 2)) / 2) * 2; if (hw) g.fillRect(Math.round(x - hw), Math.round(y + j), hw * 2, 2) } };
const calRnd = s => { let a = s | 0; return () => { a = (Math.imul(a, 1664525) + 1013904223) | 0; return ((a >>> 8) & 0xffff) / 65536 } };
const calEase = q => q <= 0 ? 0 : q >= 1 ? 1 : q * q * (3 - 2 * q);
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
  for (const m of C.marks) {
    if (m.k === 'track') calTrack(g, w, m);
    else if (m.k === 'crater') calCrater(g, w, m);
  }
  const c = C.cur; if (!c || c.k !== 'meteor' || calPhase(w) == null || w.tick >= c.t2) return;
  const q = calEase((w.tick - (c.t2 - 300)) / 300); if (q <= 0) return;       // the glow and the shadow of what is coming
  calBlob(g, `rgba(255,150,60,${(0.2 * q).toFixed(3)})`, c.x * T, c.y * T, 30 + 46 * q, 17 + 25 * q);
  calBlob(g, `rgba(20,10,10,${(0.36 * q).toFixed(3)})`, c.x * T, c.y * T, 8 + 24 * q, 4 + 11 * q);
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
  const C = w.cal; if (!C) return;
  for (const m of C.marks) {
    if (m.k === 'torn') calTorn(g, w, m);
    else if (m.k === 'splash') calSplash(g, w, m, now);
    else if (m.k === 'crater') calAfterSmoke(g, w, m, now);
  }
  const c = C.cur; if (!c || w.tick < c.t0) return;
  if (c.k === 'tornado') calFunnel(g, w, c, now); else calMeteor(g, w, c, now);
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
function calFunnel(g, w, c, now) {
  const T = CFG.T, ph = calPhase(w), H = 150;
  let p = 0, grow = 1, thin = 1, alpha = 1, lift = 0;
  if (ph === 'warn') { grow = calEase((w.tick - (c.t1 - 130)) / 130) }
  else if (ph === 'strike') p = (w.tick - c.t1) / (c.t2 - c.t1);
  else { p = 1; const q = (w.tick - c.t2) / (c.t3 - c.t2); thin = 1 - 0.85 * calEase(q * 1.5); lift = H * 0.6 * calEase(q * 1.3); alpha = 1 - calEase((q - 0.45) / 0.5) }
  const at = tornadoAt(c, p), X = at.x * T, Y = at.y * T, big = 0.62 + c.r * 0.2;
  const cloud = ph === 'warn' ? calEase((w.tick - c.t0) / (c.t1 - c.t0)) : alpha;
  if (cloud <= 0.01) return;
  g.globalAlpha = cloud;       // the cloud it hangs from
  for (let k = 0; k < 9; k++) { const a = k * 0.7 + now / 1900, x = X + 22 + Math.cos(a) * 34 * big + (k - 4) * 9, y = Y - H - 4 + Math.sin(a * 1.3) * 5; calBlob(g, k % 2 ? 'rgba(74,80,92,.88)' : 'rgba(92,98,110,.88)', x, y, 26 * big, 12 * big) }
  g.globalAlpha = alpha;
  const sea = calWater(w.terr[(at.y | 0) * CFG.W + (at.x | 0)]);       // spray over water, dust over land
  if (grow > 0.97 && !lift) { calBlob(g, sea ? 'rgba(200,226,240,.55)' : 'rgba(120,100,78,.55)', X, Y, 46 * big * thin, 13 * big); calBlob(g, sea ? 'rgba(232,246,255,.5)' : 'rgba(160,138,108,.5)', X - 6 + Math.sin(now / 130) * 5, Y - 4, 34 * big * thin, 10 * big) }
  const low = Math.max(lift, H * (1 - grow)), spin = (now / 42) | 0;
  for (let h = Math.ceil(low / 3) * 3; h < H; h += 3) {
    const q = h / H, r = (7 + Math.pow(q, 1.5) * 46) * big * thin, cx = X + Math.sin(q * 5.2 - now / 260) * 9 * q + q * 22, s = ((h / 3) + (spin >> 2)) % 4;
    calPx(g, ['#5d636e', '#6b717c', '#7b818c', '#666c77'][s], cx - r, Y - h, r * 2, 3);
    calPx(g, 'rgba(205,212,222,.5)', cx - r * 0.85 + (((h * 7 / 3) + spin) % 17) / 17 * r * 1.1, Y - h, r * 0.5, 2);
    calPx(g, 'rgba(28,32,42,.45)', cx + r * 0.42, Y - h, r * 0.58, 3);
  }
  if (grow > 0.97) {       // what it has picked up goes round and round
    const col = ['#8a5a33', '#b04a36', '#5b6a74', '#3f7a35', '#c9b48a', '#4a3018'], q = calRnd(c.id * 131 + 5), n = ph === 'strike' ? 70 : Math.round(30 * thin);
    for (let k = 0; k < n; k++) {
      const u = q(), a = q() * 6.2832 + now / (170 + u * 230), r = (16 + u * 56) * big * thin, z = u * 120, front = Math.sin(a) > -0.35, sz = q(), sh = q();
      if (front || z > H * 0.55) calPx(g, col[k % 6], X + Math.sin(u * 5.2 - now / 260) * 9 * u + u * 18 + Math.cos(a) * r, Y - z - lift * 0.4 + Math.sin(a) * 9 * big, 2 + sz * 5, 2 + sh * 3);
    }
  }
  g.globalAlpha = 1;
}
function calMeteor(g, w, c, now) {
  const T = CFG.T, X = c.x * T, Y = c.y * T, ph = calPhase(w);
  if (ph !== 'after') {
    const late = calEase((w.tick - (c.t1 - 380)) / 380); if (late <= 0) return;       // a speck high up that swells, then falls
    const s = ph === 'strike' ? (w.tick - c.t1) / (c.t2 - c.t1) : 0, k = ph === 'strike' ? 1.42 * (1 - s * s) : 1.58 - 0.16 * late, size = ph === 'strike' ? 0.5 + 0.6 * s : 0.12 + 0.38 * late;
    const mx = X + 118 * k, my = Y - 84 * k - 6, q = calRnd(c.id * 17 + 4);
    for (let i = 34; i > 0; i--) {       // the burning tail
      const p = i / 34, len = 0.35 + 0.65 * size, jx = q(), jy = q(), r = (4 + (1 - p) * 13) * size;
      calBlob(g, `rgba(${(255 - p * 120) | 0},${(150 - p * 70) | 0},${(60 + p * 30) | 0},${(0.62 * (1 - p * 0.75)).toFixed(3)})`, mx + p * 118 * len + (jx - 0.5) * 7 + Math.sin(now / 90 + i) * 1.5, my - p * 84 * len + (jy - 0.5) * 7, r, r);
    }
    for (let i = 0; i < 30; i++) { const p = (q() + now / 700) % 1; calPx(g, i % 2 ? '#ffe070' : '#f08a1c', mx + p * 130 * size + (q() - 0.5) * 34 * size, my - p * 92 * size + (q() - 0.5) * 30 * size, 2, 2) }
    calBlob(g, 'rgba(255,190,90,.45)', mx, my, 24 * size, 22 * size); calBlob(g, '#d8541a', mx, my, 16 * size, 15 * size); calBlob(g, '#4a342c', mx + 1, my + 1, 12 * size, 11 * size);
    calPx(g, '#6b4c3e', mx - 6 * size, my - 6 * size, 6 * size, 4 * size); calPx(g, '#2c1f1a', mx + 2 * size, my + 2 * size, 6 * size, 4 * size); calPx(g, '#ffcf6a', mx - 13 * size, my + 4 * size, 4 * size, 6 * size); calPx(g, '#ffe9a8', mx - 9 * size, my + 9 * size, 8 * size, 3 * size);
    return;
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
