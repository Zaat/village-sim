/* v0.57: the survey probe. The standard is docs/FILMS.md. Display only: no dice from the world, nothing saved.
   One camera: two of the watchers bring the probe to the rocket, it rides up in the nose, leaves the home world behind for the chosen one, scans it, and the picture flies home to the board by the pad. */
const PRB_LIFT = 3900, PRB_APEX = 6800, PRB_SCAN = 9900, PRB_SEND = 11600, PRB_HOME = 14600;
const prbAlt = T => { const q = csClamp((T - PRB_LIFT) / (PRB_APEX - PRB_LIFT), 0, 1); return FILM_TOP * (q < 0.5 ? 2 * q * q : 1 - 2 * (1 - q) * (1 - q)) };
/* the probe, (x, y) the middle of its body. open: 0..1 the panels */
function filmProbe(p, x, y, open, t) {
  for (const s of [-1, 1]) { const arm = Math.round(7 * open), w = 2 + Math.round(12 * open), px = s < 0 ? x - 7 - arm - w : x + 8 + arm;
    p.r('#8d939c', s < 0 ? x - 7 - arm : x + 7, y, arm + 1, 2); p.r(CS_OUT, px - 1, y - 7, w + 2, 15); p.r('#2d4a7a', px, y - 6, w, 13); p.r('#3b5f96', px, y - 6, w, 2); if (w > 6) { for (let k = 1; k < 3; k++) p.r('#223a62', px, y - 6 + k * 4 + 1, w, 1); p.r('#223a62', px + (w >> 1), y - 6, 1, 13) } }
  p.r('#8d939c', x, y - 10, 1, 5); p.r(CS_OUT, x - 7, y - 13, 15, 4); p.r('#f2f4f6', x - 6, y - 12, 13, 2); p.r((t / 260 | 0) % 2 ? '#ff6a5a' : '#7a2a24', x, y - 14, 1, 2);
  p.r(CS_OUT, x - 7, y - 6, 15, 13); p.r('#e8c86a', x - 6, y - 5, 13, 11); p.r('#f6e09a', x - 6, y - 5, 13, 2); p.r('#b8923a', x + 3, y - 5, 4, 11);
  p.r(CS_OUT, x, y - 1, 6, 6); p.r('#39424f', x + 1, y, 4, 4); p.r('#7fe8c4', x + 3, y + 1, 1, 2);
}
/* one half of the nose shell; side -1 left, 1 right; (x, y) is the middle of its lower edge */
function filmProbeShell(p, x, y, side) {
  const w = i => i < 11 ? 1 + Math.round(i * 1.05) : 12, at = (i, grow) => side < 0 ? x - w(i) - grow : x;
  for (let i = 0; i < 26; i++) p.r(CS_SOFT, at(i, 1), y - 27 + i, w(i) + 2, 3);
  for (let i = 0; i < 26; i++) p.r(i === 8 || i === 9 ? '#d4332f' : side < 0 ? '#f2f4f6' : '#c9d0d8', at(i, 0), y - 26 + i, w(i) + 1, 1);
}
/* the home world as a ball: (tx, ty) its top point, R its radius. At R = 450 it is exactly the horizon filmSky draws. */
const PRB_LANDS = [[-0.1867, -0.9733, 0.0711, 0.0133], [-0.1556, -0.9578, 0.0889, 0.0178], [0.0667, -0.9778, 0.0978, 0.0133], [0.1111, -0.9622, 0.0622, 0.02], [-0.7, -0.55, 0.34, 0.24], [-0.46, -0.36, 0.28, 0.36], [0.2, -0.62, 0.4, 0.22], [0.36, -0.42, 0.3, 0.4], [-0.2, 0.05, 0.36, 0.3], [0.04, 0.32, 0.22, 0.32], [-0.75, 0.15, 0.24, 0.2]];
function filmHomeWorld(p, tx, ty, R) {
  const cy = ty + R;
  for (let x = 0; x < 240; x++) { const dx = x - tx; if (Math.abs(dx) >= R) continue; const h = Math.sqrt(R * R - dx * dx), y0 = cy - h, y1 = Math.min(135, cy + h); if (y0 >= 135) continue;
    p.r('#2f6bb0', x, y0, 1, y1 - y0 + 0.5); p.r('#8fd0ff', x, y0, 1, R > 40 ? 2 : 1); const u = dx / R;
    for (const [a, b, w, hh] of PRB_LANDS) if (u >= a && u < a + w) { const s = Math.max(y0 + 2, cy + b * R), e = Math.min(y1, cy + (b + hh) * R); if (e - s >= 0.5) p.r('#3f8a4a', x, s, 1, e - s) } }
}
/* the chosen world: (cx, cy, R), in the colours of its body; scan 0..1 marks what has been read; clip is the last row drawn */
function filmOtherWorld(p, pal, cx, cy, R, scan, clip) {
  const mars = pal.key === 'mars', moon = pal.key === 'moon', base = mars ? '#bd6a40' : pal.g1, dark = mars ? '#8e4a2c' : pal.g2, light = mars ? '#d8895a' : pal.rk1, sh = mars ? ['#80462f', '#5e3222', '#94603f'] : moon ? ['#62626e', '#50505c', '#74747f'] : ['#6c8498', '#566e84', '#8298ac'];
  if (mars && R > 8) { p.g.globalAlpha = 0.45; const hr = Math.round(R) + 2, c = `rgb(${pal.bot.join(',')})`; for (let y = -hr; y <= hr; y++) { if (clip !== undefined && cy + y >= clip) break; const w = Math.round(Math.sqrt(hr * hr - y * y)); p.r(c, cx - w, cy + y, w * 2 + 1, 1) } p.g.globalAlpha = 1 }
  const r = Math.round(R);
  for (let y = -r; y <= r; y++) { const Y = Math.round(cy) + y; if (Y < 0 || Y >= (clip === undefined ? 135 : clip)) continue; const w = Math.round(Math.sqrt(R * R - y * y)), v = y / R; let run = null, from = -w;
    for (let x = -w; x <= w + 1; x++) { let c = null;
      if (x <= w) { const u = x / R; let k = 0;
        if (moon) { for (const [a, b, q] of [[-0.45, -0.3, 0.26], [0.1, 0.35, 0.3], [-0.25, 0.55, 0.14], [0.25, -0.45, 0.17], [-0.65, 0.2, 0.12], [0.6, 0.1, 0.13]]) { const d = Math.hypot(u - a, v - b); if (d < q) k = d > q * 0.72 && u - a + v - b > 0 ? 2 : 1 } }
        else if (mars) { const n = Math.sin(u * 3 + Math.sin(v * 7) * 1.4) + Math.sin(v * 9 + Math.sin(u * 4) * 1.7) * 0.8 + Math.sin((u + v * 2) * 2) * 0.5; k = n > 1.15 ? 2 : n < -1.05 ? 1 : 0 }
        else { const n = Math.sin(u * 9 + Math.sin(v * 5) * 2.2), m = Math.sin(v * 7 + u * 4 + Math.sin(u * 8)); k = Math.abs(n) < 0.12 || Math.abs(m) < 0.09 ? 1 : n > 0.85 ? 2 : 0 }
        c = u > 0.4 * Math.sqrt(1 - v * v) ? sh[k] : [base, dark, light][k];
        if (mars && v < -0.86 + Math.sin(u * 14) * 0.02) c = u > 0.25 ? '#b9aca4' : '#f4ece4' }
      if (c !== run) { if (run) p.r(run, cx + from, Y, x - from, 1); run = c; from = x } } }
  if (scan > 0) { const line = -r + 2 * r * scan; for (let y = -r + 3; y <= line; y += 6) { const w = Math.sqrt(Math.max(0, R * R - y * y)); for (let x = -w + 3; x < w - 1; x += 6) p.r('#7fe8c4', cx + x, cy + y, 1, 1) } if (scan < 1) { const w = Math.sqrt(Math.max(0, R * R - line * line)); p.r('#c8ffe8', cx - w, cy + line, w * 2, 1) } }
}
/* the far giant behind a moon of the outer planets */
function filmGiant(p, cx, cy, R) { for (let y = -Math.round(R); y <= R; y++) { const w = Math.round(Math.sqrt(Math.max(0, R * R - y * y))), b = Math.floor((y / R + 1) * 4.5) % 3; p.r(['#b08a68', '#c9a57e', '#96705a'][b], cx - w, cy + y, w * 2 + 1, 1) } }
/* the picture on its way home: a small framed print of the chosen world */
function filmPrint(p, pal, x, y, s) { const w = Math.round(22 * s), h = Math.round(17 * s); if (w < 3) return; p.r(CS_OUT, x - w / 2 - 2, y - h / 2 - 2, w + 4, h + 4); p.r('#f4ecd8', x - w / 2 - 1, y - h / 2 - 1, w + 2, h + 2); p.r('#0a1022', x - w / 2, y - h / 2, w, h); filmOtherWorld(p, pal, Math.round(x), Math.round(y), Math.max(1, Math.round(6 * s))) }
function filmProbeDraw(g, p, T) {
  const t = T, body = CS.info && CS.info.body, pal = csBody(body), giant = pal.key === 'ice';
  const A = T < 13000 ? prbAlt(T) : FILM_TOP * (1 - filmSm((T - 13000) / (PRB_HOME - 13000))), cam = filmCam(A), feet = 108 - (A - cam);
  const away = filmSm((T - 7900) / 1900), back = filmSm((T - PRB_SEND - 400) / 1100), far = away * (1 - back), space = T >= PRB_APEX && T < 13000;
  if (!space) { filmSky(p, cam, t); filmGround(p, cam) }
  else {          // the same sky as at the top of the climb, now moving past
    csSky(p, [6, 10, 26], [20, 40, 84], 135); const drift = 90 * filmSm((T - 7900) / 3000) + Math.max(0, T - 9000) / 400 - 150 * back;
    for (const s of csStars(p, 80, 90, csLcg(9))) p.r(s.b > 0.85 ? '#fff' : '#9fb4d8', ((s.x - drift) % 240 + 240) % 240, (s.y + filmCam(FILM_TOP) * 0.02) % 90, s.b > 0.94 ? 2 : 1, s.b > 0.94 ? 2 : 1);
    filmHomeWorld(p, 120 - 92 * far, 108 - 12 * far, 450 * Math.pow(17 / 450, far));
  }
  /* the chosen world: a point of light that grows as they near it, and drops behind when the camera turns for home */
  const near = filmSm((T - 8300) / 1900), leave = filmSm((T - PRB_SEND - 300) / 1200), ox = 204 - 34 * near + 150 * leave, oy = 40 + 41 * near - 18 * leave, oR = 1 + 47 * near * near * (1 - 0.6 * leave), scan = csClamp((T - PRB_SCAN) / (PRB_SEND - PRB_SCAN - 200), 0, 1);
  if (T > 8300 && T < 13000 && ox - oR < 242) { if (giant) filmGiant(p, ox + 46 * near, oy - 56 * near, 1 + 20 * near); filmOtherWorld(p, pal, Math.round(ox), Math.round(oy), oR, T < PRB_SEND + 300 ? scan : 1) }
  /* the board by the pad, its little dish on top: empty until the picture comes */
  if (cam <= 45) { const y = cam; p.r(CS_OUT, 164, 86 + y, 3, 24); p.r(CS_OUT, 201, 86 + y, 3, 24); p.r(CS_OUT, 159, 55 + y, 50, 34); p.r('#8a6a3c', 160, 56 + y, 48, 32); p.r('#101a30', 162, 58 + y, 44, 28);
    p.r(CS_OUT, 183, 50 + y, 2, 5); p.r(CS_OUT, 176, 46 + y, 16, 5); p.r('#f2f4f6', 177, 47 + y, 14, 2); p.r('#c9d0d8', 180, 49 + y, 8, 1);
    const show = filmSm((T - PRB_HOME - 100) / 1000); if (show > 0) { const last = Math.round(58 + 28 * show); for (const [sx, sy] of [[166, 61], [172, 79], [199, 64], [202, 80], [169, 70]]) if (sy < last) p.r('#9fb4d8', sx, sy + y, 1, 1);
      if (giant && last > 61) filmGiant(p, 198, 66 + y, 4); filmOtherWorld(p, pal, 184, Math.round(72 + y), 10, 0, Math.round(last + y)); if (show < 1) p.r('#c8ffe8', 162, last + y, 44, 1) } }
  /* the lift and the cart */
  const hoist = filmSm((T - 1900) / 800) * (1 - filmSm((T - 3400) / 500)), liftY = 110 - 33 * hoist + cam;
  if (cam <= 40) { p.r(CS_OUT, 89, liftY, 23, 3); p.r('#8d99a5', 90, liftY + 1, 21, 1) }
  const roll = filmSm(T / 1900), cartX = 36 + 64 * roll;
  if (T < 3200 && cam <= 40) { const y = T < 1900 ? 108 : liftY - 2; p.r(CS_OUT, cartX - 10, y - 1, 21, 3); p.r('#8a6a3c', cartX - 9, y, 19, 1); for (const wx of [-8, 5]) { p.r(CS_OUT, cartX + wx, y + 1, 4, 4); p.r('#c9d0d8', cartX + wx + 1 + ((T / 120 | 0) % 2 && T < 1900 ? 1 : 0), y + 2, 1, 1) } }
  /* the launch smoke and trail */
  if (T > PRB_LIFT && T < PRB_APEX + 500) for (let j = 0; j < 60; j++) { const at = T - j * 42; if (at < PRB_LIFT || at > PRB_APEX - 600) continue; const a = prbAlt(at), y = 108 - (a - cam) + 4; if (y > 135) continue; const h = Math.max(6, a - prbAlt(at - 42) + 1); g.globalAlpha = Math.max(0, 0.45 - j / 135); p.r('#f4f4f0', 120 - j / 9 + Math.sin(j * 2.3) * j / 14, y, 8 + j / 5, h) } g.globalAlpha = 1;
  /* the rocket */
  const flame = T >= PRB_LIFT - 250 && T < PRB_APEX - 500 ? 1 : T >= PRB_APEX - 500 && T < PRB_APEX ? (PRB_APEX - T) / 500 : 0, top = Math.round(feet - 26), gone = Math.max(0, T - PRB_APEX) / 1000, high = 108 - (FILM_TOP - filmCam(FILM_TOP)) - 26;
  if (T < PRB_APEX) filmBooster(p, 124, top, flame, t);
  else if (gone < 2.6 && space) { const bx = 124 + gone * gone * 10 + gone * 6, by = high + gone * 10 + gone * gone * 24; g.save(); g.translate(bx * 2, (by + 13) * 2); g.rotate(gone * gone * 0.45); g.translate(-bx * 2, -(by + 13) * 2); filmBooster(p, bx, by, 0, t); g.restore() }
  if (T >= PRB_LIFT - 250 && T < PRB_LIFT + 900) { const d = csClamp((T - PRB_LIFT + 250) / 700, 0, 1); for (let j = 0; j < 14; j++) { const sx = j % 2 ? 1 : -1; g.globalAlpha = (0.8 - (j >> 1) * 0.08) * (1 - csClamp((T - PRB_LIFT - 400) / 500, 0, 1)); p.r('#eceae2', 120 + sx * d * (6 + (j >> 1) * 8), 104 - (j % 3) * 3 + cam, 10, 7) } g.globalAlpha = 1 }
  /* the probe: on its cart, up the lift, into the open nose, out again at the top, on its way */
  const slide = filmSm((T - 2750) / 450), cruise = filmSm((T - PRB_APEX - 200) / 1500), unfold = filmSm((T - 7500) / 800);
  let px = T < 1900 ? cartX : 100 + 24 * slide, py = T < 1900 ? 101 : liftY - 9 - 1 * slide;
  if (T >= 3200) { px = 124; py = top - 10 }
  if (T >= PRB_APEX) { px = 124 - 52 * cruise + Math.sin(T / 900) * 2 * cruise + 210 * leave; py = (high - 10) * (1 - cruise) + (54 + Math.sin(T / 600) * 2) * cruise - 14 * leave }
  px = Math.round(px); py = Math.round(py);
  const spread = T < 3200 ? 1 : 1 - filmSm((T - 3200) / 450), open = Math.max(0, T - PRB_APEX - 100) / 1000;
  if (T < 13000 && px < 270) {
    if (T > 8000 && T < PRB_SCAN) { const w = Math.round(Math.sin(T / 45)), f = Math.min(1, (T - 8000) / 300) * Math.min(1, (PRB_SCAN - T) / 400), edge = px - 8 - 7 * unfold - 14; p.r('#8d939c', px - 9, py + 4, 3, 3); g.globalAlpha = f; p.r('#8fd0ff', edge + 6, py + 4, 13 + w, 3); p.r('#d8f4ff', px - 13, py + 5, 4, 1); g.globalAlpha = 1 }
    filmProbe(p, px, py, unfold, t)
  }
  if (T < PRB_APEX) { if (T < 3650) { filmProbeShell(p, 124 - 13 * spread, top + Math.round(1 * spread), -1); filmProbeShell(p, 124 + 13 * spread, top + Math.round(1 * spread), 1) } else { filmProbeShell(p, 124, top, -1); filmProbeShell(p, 124, top, 1) } }
  else if (open < 1.8 && space) for (const s of [-1, 1]) { const hx = 124 + s * (open * 30 + open * open * 6), hy = high + open * open * 30 + open * 6; g.save(); g.translate(hx * 2, (hy - 12) * 2); g.rotate(s * Math.min(2.2, open * 1.4)); g.translate(-hx * 2, -(hy - 12) * 2); filmProbeShell(p, hx, hy, s); g.restore() }
  /* the scan: a fan of light from the probe's eye, sweeping the world */
  const beam = filmSm((T - PRB_SCAN + 200) / 300) * (1 - filmSm((T - PRB_SEND + 100) / 300));
  if (beam > 0) { const ly = oy - oR + 2 * oR * scan, w = Math.sqrt(Math.max(0, oR * oR - (ly - oy) * (ly - oy))), ex = ox - w; g.globalAlpha = 0.25 * beam; g.fillStyle = '#7fe8c4'; g.beginPath(); g.moveTo((px + 6) * 2, (py + 2) * 2); g.lineTo(ex * 2, (ly - 7) * 2); g.lineTo(ex * 2, (ly + 7) * 2); g.closePath(); g.fill(); g.globalAlpha = 0.8 * beam; g.strokeStyle = '#7fe8c4'; g.lineWidth = 2; g.beginPath(); g.moveTo((px + 6) * 2, (py + 2) * 2); g.lineTo(ex * 2, ly * 2); g.stroke(); g.globalAlpha = 1 }
  /* the picture: out of the probe's dish, across the dark, down to the dish on the board */
  if (T >= PRB_SEND && T < PRB_HOME + 250) {
    const born = filmSm((T - PRB_SEND) / 450), mid = filmSm((T - PRB_SEND - 350) / 1000), down = filmSm((T - 13000) / (PRB_HOME - 13000)), into = filmSm((T - PRB_HOME) / 250);
    const sx = 72 + Math.sin(PRB_SEND / 900) * 2, sy = 40, x = (sx + (112 - sx) * mid) * (1 - down) + 184 * down, y = (sy + (52 - sy) * mid + Math.sin(T / 300) * 1.5) * (1 - down) + 46 * down, s = born * (1 - into);
    const hx = 120 - 92 * far, hy = 108 - 12 * far;          // rings run ahead of it, toward home
    if (T < PRB_HOME - 200) for (let k = 0; k < 3; k++) { const f = ((T / 500 + k / 3) % 1), tx = down > 0 ? 184 : hx, ty = down > 0 ? 46 : hy, a = Math.atan2(ty - y, tx - x); g.globalAlpha = 0.7 * (1 - f) * born; g.strokeStyle = '#7fe8c4'; g.lineWidth = 2; g.beginPath(); g.arc(x * 2, y * 2, (14 + f * 14) * 2, a - 0.5, a + 0.5); g.stroke(); g.globalAlpha = 1 }
    filmPrint(p, pal, x, y, s);
    if (into > 0) { g.globalAlpha = 0.9 * (1 - into); for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4; p.r('#c8ffe8', 184 + Math.cos(a) * (4 + into * 12), 48 + cam + Math.sin(a) * (4 + into * 12), 2, 2) } g.globalAlpha = 1 }
  }
  /* the watchers: the same seven; the first two push the cart out and walk back */
  if (cam <= 40) { const cheer = (T > PRB_LIFT - 150 && T < PRB_APEX - 500) || T > PRB_HOME + 500, home = filmSm((T - 1900) / 1300);
    filmCrowd(p, t, FILM_FOLK.slice(2).map(([x, y, c]) => [x, y + cam, c]), cheer);
    FILM_FOLK.slice(0, 2).forEach(([x, y, c], j) => { const bx = cartX - 26 + j * 9, step = T < 1900 || (home > 0 && home < 1) ? ((T / 130 + j) | 0) % 2 : 0; csPerson(p, Math.round(bx + (x - bx) * home), Math.round(111 + (y - 111) * home + cam - step - (cheer && ((t / 170 + j * 3) % 4) < 2 ? 2 : 0)), c, cheer && ((t / 170 + j * 3) % 4) < 2) }) }
  const label = T > PRB_LIFT + 500 && T < PRB_APEX + 600 ? 'ALT ' + Math.round(A / 3) + ' km' : T > PRB_SCAN && T < PRB_SEND + 300 ? 'SCAN ' + Math.round(100 * scan) + '%' : '';
  const hud = T < PRB_SCAN ? Math.min(csClamp((T - PRB_LIFT - 500) / 500, 0, 1), csClamp((PRB_APEX + 600 - T) / 500, 0, 1)) : Math.min(csClamp((T - PRB_SCAN) / 300, 0, 1), csClamp((PRB_SEND + 300 - T) / 300, 0, 1));
  if (hud > 0 && label) { g.globalAlpha = 0.45 * hud; p.r('#05101c', 8, 8, 60, 14); g.globalAlpha = hud; g.fillStyle = '#7fe8c4'; g.font = 'bold 12px monospace'; g.fillText(label, 24, 35); g.globalAlpha = 1 }
}
function sndCart(d) {                                          // a small cart rolling over the grass
  if (!sndFxOk()) return; const t = SND.ctx.currentTime + 0.03, g = sndOut(-0.3, 0); sndEnv(g, t, [[0, 0], [0.2, 0.08], [d - 0.3, 0.06], [d, 0]]); sndNz(t, d, g, 'bandpass', 320, 240, 1.1);
  for (let i = 0; i < d * 6; i++) { const at = t + i / 6, k = sndOut(-0.3 + i / (d * 14), 0); sndEnv(k, at, [[0, 0], [0.004, 0.06], [0.05, 0]]); sndNz(at, 0.06, k, 'bandpass', 700 + (i % 3) * 160, 600, 3) }
}
function sndServo(d, f0, f1) {                                 // a small motor: the lift, the panels
  if (!sndFxOk()) return; const t = SND.ctx.currentTime + 0.03, g = sndOut(0, 0); sndEnv(g, t, [[0, 0], [0.05, 0.035], [d - 0.08, 0.03], [d, 0]]); const o = sndOsc('triangle', f0, t, d + 0.05, g); o.frequency.linearRampToValueAtTime(f1, t + d);
}
function sndBlips(notes, gap, v) {                             // the scan and the picture: clear little tones
  if (!sndFxOk()) return; const t = SND.ctx.currentTime + 0.03;
  notes.forEach((m, i) => { const at = t + i * gap, g = sndOut(-0.2 + 0.4 * i / notes.length, 0); sndEnv(g, at, [[0, 0], [0.01, v], [0.09, v * 0.6], [0.24, 0]]); sndOsc('sine', mtof(m), at, 0.26, g) })
}
FILMS.probe = { name: 'Survey probe', sub: 'A first close look at another world', len: 17500, draw: filmProbeDraw,
  cues: [[100, () => sndCart(1.8)], [1900, () => sndServo(0.8, 180, 300)], [PRB_LIFT - 940, () => FILM_SND('sndLaunch', 'medium', 6000)], [3200, () => FILM_SND('sndHatch', true)], [PRB_LIFT + 150, () => FILM_SND('sndCheer', 2, 1.8)], [PRB_APEX + 100, () => FILM_SND('sndChute')],
    [7500, () => sndServo(0.8, 260, 420)], [8000, () => FILM_SND('sndEntry', 1.8)], [PRB_SCAN, () => sndBlips([72, 74, 76, 79, 81, 84, 86, 88], 0.18, 0.06)], [PRB_SEND, () => sndBlips([76, 83, 88], 0.11, 0.09)], [13000, () => sndBlips([88, 83, 81, 76], 0.36, 0.05)], [PRB_HOME, () => sndBlips([72, 76, 79, 84], 0.09, 0.11)], [PRB_HOME + 600, () => FILM_SND('sndCheer', 3, 2.4)]] };
/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
