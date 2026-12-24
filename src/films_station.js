/* v0.57: the orbital station, to the standard of docs/FILMS.md: three rockets leave the launch field, their modules meet and join, and the village watches the station's light cross the evening. Display only.
   Uses the bigger rocket, the shell, the smoke, the evening and the sounds of films_satellite.js. */
const FSTN_LIFT = 1800, FSTN_APEX = 6200, FSTN_OPEN = 6400, FSTN_MOVE = 7300, FSTN_DOCK = 9100, FSTN_PANELS = 9400, FSTN_LIGHTS = 10800, FSTN_BACK = 11800, FSTN_HOME = 14400;
const FSTN_X = [72, 122, 172], FSTN_C = [122, 52], FSTN_NOSE = 26, FSTN_SMALL = 0.17;          // the three rockets, the middle of the station in orbit, the height of a nose shell, its size seen from the village
const filmStnAlt = T => { const q = csClamp((T - FSTN_LIFT) / (FSTN_APEX - FSTN_LIFT), 0, 1); return 900 * (q < 0.5 ? 2 * q * q : 1 - 2 * (1 - q) * (1 - q)) };
const filmStnCamUp = T => { const c = filmCam(filmStnAlt(T)); return c + 34 * csClamp(c / 100, 0, 1) };
/* a module: (cx, cy) its middle, ang how far it is still turned from lying flat, lit 0..1 its windows */
function filmModule(g, p, cx, cy, w, h, ang, band, lit) {
  g.save(); g.translate(cx * 2, cy * 2); g.rotate(ang); g.translate(-cx * 2, -cy * 2);
  const x = cx - (w >> 1), y = cy - (h >> 1);
  p.r(CS_OUT, x - 1, y - 1, w + 2, h + 2); p.r('#e6eaee', x, y, w, h); p.r('#ffffff', x, y, w, 2); p.r('#b8c0c9', x, y + h - 2, w, 2); if (band) p.r(band, x + (band === '#d4332f' ? 3 : w - 5), y, 2, h);
  for (const dx of (band ? [band === '#d4332f' ? 8 : 3, band === '#d4332f' ? 14 : 9] : [(w >> 1) - 1])) { p.r('#39424f', x + dx, cy - 2, 3, 3); if (lit > 0) { g.globalAlpha = lit; p.r('#ffe070', x + dx, cy - 2, 3, 3); g.globalAlpha = 0.25 * lit; p.r('#ffe9a0', x + dx - 1, cy - 3, 5, 5); g.globalAlpha = 1 } }
  g.restore();
}
/* the truss and its four gold panels, u 0..1: the truss reaches out from the hub, then the panels unroll up and down */
function filmPanels(p, cx, cy, u) {
  const reach = Math.round(54 * filmSm(u * 2)); if (reach < 1) return;
  p.r(CS_OUT, cx - reach, cy - 2, reach * 2, 3); p.r('#8d939c', cx - reach, cy - 1, reach * 2, 1);
  for (const dx of [-53, -40, 30, 43]) for (const s of [-1, 1]) {
    const h = Math.round(22 * filmSm((u - 0.45) / 0.55)); if (h < 1 || Math.abs(dx + (dx < 0 ? 0 : 10)) > reach) continue; const y = s < 0 ? cy - 3 - h : cy + 3;
    p.r(CS_OUT, cx + dx - 1, y - 1, 12, h + 2); p.r('#c9a85a', cx + dx, y, 10, h); for (let j = 1; j < h - 1; j += 5) { p.r('#a07a34', cx + dx + 1, y + j, 8, Math.min(4, h - 1 - j)); p.r('#e8cc84', cx + dx + 1, y + j, 8, 1) } p.r('#8a6a2a', cx + dx + 5, y, 1, h);
  }
}
/* the whole station round (cx, cy). s: m 0..1 the modules coming together, u the panels, lit the windows, from the start of each one [x, y] */
function filmStation(g, p, cx, cy, s, T) {
  const m = s.m, k = filmSm(m), turn = (1 - filmSm(m * 1.5)) * Math.PI / 2;
  filmPanels(p, cx, cy, s.u);
  [[0, -16, '#d4332f', -1], [2, 16, '#3f78a8', 1]].forEach(([i, dx, band, side], j) => { const [fx, fy] = s.from[i], x = Math.round(fx + (cx + dx - fx) * k), y = Math.round(fy + (cy - fy) * filmSm(m * 1.3));
    /* little jets hold it on course */
    if (m > 0.05 && m < 0.95 && (T / 90 | 0) % 2) { p.r('#bfe6ff', x + side * 13, y - 1, 3, 2); p.r('#8fd0ff', x + side * 16, y, 2, 1) }
    filmModule(g, p, x, y, 20, 10, side * turn, band, csClamp(s.lit * 3 - (j === 0 ? 0 : 2), 0, 1)) });
  const [hx, hy] = s.from[1], x = Math.round(hx + (cx - hx) * k), y = Math.round(hy + (cy - hy) * k);
  filmModule(g, p, x, y, 11, 16, 0, null, csClamp(s.lit * 3 - 1, 0, 1));
  if (s.u > 0.05) { const a = Math.round(8 * filmSm(s.u * 2)); p.r('#8d939c', x, y - 8 - a, 1, a); p.r((T / 260 | 0) % 2 ? '#ff6a5a' : '#7a2a24', x - 1, y - 10 - a, 3, 2) }
}
let FSTN_TMP = null;
function filmStnDraw(g, p, T) {
  const back = filmSm((T - FSTN_BACK) / (FSTN_HOME - FSTN_BACK)), cam = filmStnCamUp(T) * (1 - back);
  const feet = a => 108 - (a - cam), dusk = filmSm((T - FSTN_BACK) / 2400), night = filmSm((T - FSTN_HOME + 400) / 2600);
  filmSky(p, cam, T);
  filmDuskSky(g, p, 0.85 * dusk);
  if (night > 0 && cam < 60) { g.globalAlpha = 0.8 * night; csDrawStars(p, csStars(p, 45, 55, csLcg(31)), 0, 55); g.globalAlpha = 1 }
  filmGround(p, cam);
  if (cam <= 70) for (const x of [FSTN_X[0] - 10, FSTN_X[2] - 10]) { p.r('#9a968c', x - 6, 108 + cam, 24, 6); p.r('#6a7480', x, 58 + cam, 2, 50); p.r('#6a7480', x - 3, 106 + cam, 12, 3) }          // two more rails like the first
  filmDuskGround(g, p, dusk, cam); if (cam <= 60) filmWindows(g, p, cam, filmSm((T - FSTN_HOME + 600) / 2000));
  /* the three rockets: together off the ground, the middle one a moment ahead */
  const tops = [];
  FSTN_X.forEach((x0, i) => {
    const lag = i === 1 ? 0 : i === 0 ? 120 : 240, Tr = T < FSTN_APEX ? T - lag * (1 - csClamp((T - 3200) / 2600, 0, 1)) : T, alt = filmStnAlt(Tr), top = Math.round(T < FSTN_APEX ? feet(alt) - 30 : 62); tops.push(top);
    if (T < FSTN_APEX + 800) filmTrail(g, p, x0, T, FSTN_LIFT + lag, FSTN_APEX - 900, feet, filmStnAlt);
    filmPadSmoke(g, p, x0, T, FSTN_LIFT + lag, cam);
    if (T < FSTN_LIFT - 250) { const u = T / (FSTN_LIFT - 250), fx = x0 - 26 + u * 24; p.r('#6b4a2a', fx, 112, x0 - fx, 1); p.r((T / 60 | 0) % 2 ? '#fff0a0' : '#f6a21c', fx - 1, 111, 3, 3) }
    const free = Math.max(0, T - FSTN_OPEN - 700) / 1000, side = i - 1;
    if (T < FSTN_OPEN + 3600) { const rx = x0 + side * free * free * 7, ry = top + free * free * 20, flame = Tr >= FSTN_LIFT - 250 && Tr < FSTN_APEX - 900 ? 1 : Tr >= FSTN_LIFT ? csClamp((FSTN_APEX - 300 - Tr) / 600, 0, 1) : 0;
      if (ry < 160) { g.save(); g.translate(rx * 2, (ry + 15) * 2); g.rotate((side || -1) * Math.min(1.6, free * free * 0.35)); g.translate(-rx * 2, -(ry + 15) * 2); filmBigRocket(p, Math.round(rx), ry, flame, T + i * 70); g.restore() } }
  });
  /* the station: its three parts ride in the noses, meet, and join; on the way down it is left high up, and then it crosses the sky */
  const far = filmSm((T - FSTN_BACK) / (FSTN_HOME - FSTN_BACK - 200)), rise = filmSm((T - FSTN_OPEN - 500) / 900);
  const from = FSTN_X.map((x, i) => [x, (T < FSTN_APEX ? tops[i] : 62) - 11 - (i === 1 ? 4 : 0) * rise]);
  const state = { m: csClamp((T - FSTN_MOVE) / (FSTN_DOCK - FSTN_MOVE), 0, 1), u: csClamp((T - FSTN_PANELS) / 1300, 0, 1), lit: csClamp((T - FSTN_LIGHTS) / 800, 0, 1), from };
  const cross = csClamp((T - FSTN_HOME + 200) / 3800, 0, 1), bob = Math.sin(T / 700) * csClamp((T - FSTN_DOCK) / 600, 0, 1) * (1 - far);
  const sx = FSTN_C[0] + (48 - FSTN_C[0]) * far + 150 * cross * cross * (1.6 - 0.6 * cross), sy = FSTN_C[1] + (44 - FSTN_C[1]) * far - 10 * Math.sin(cross * Math.PI * 0.8) + bob, size = 1 - (1 - FSTN_SMALL) * far;
  if (far <= 0) filmStation(g, p, FSTN_C[0], Math.round(FSTN_C[1] + bob), state, T);
  else { const c = FSTN_TMP || (FSTN_TMP = csCanvas()), cg = c.getContext('2d'); cg.clearRect(0, 0, CS_W, CS_H); filmStation(cg, csPainter(cg), FSTN_C[0], FSTN_C[1], state, T); g.drawImage(c, sx * 2 - FSTN_C[0] * 2 * size, sy * 2 - FSTN_C[1] * 2 * size, CS_W * size, CS_H * size) }
  /* a click as each side latches on */
  const hit = (T - FSTN_DOCK + 60) / 500; if (hit > 0 && hit < 1) { g.globalAlpha = 1 - hit; for (const s of [-1, 1]) for (let j = 0; j < 6; j++) { const a = j * Math.PI / 3 + 0.5; p.r('#fff4c8', 122 + s * 6 + Math.cos(a) * hit * 12, 52 + Math.sin(a) * hit * 12, 2, 2) } g.globalAlpha = 1 }
  FSTN_X.forEach((x0, i) => { if (T < FSTN_OPEN) { filmShell(p, x0, tops[i], FSTN_NOSE, -1); filmShell(p, x0, tops[i], FSTN_NOSE, 1) } else if (T < FSTN_OPEN + 3000) filmShellsOpen(g, p, x0, tops[i], FSTN_NOSE, (T - FSTN_OPEN) / 1000) });
  filmGlint(g, p, sx, sy, filmSm((far - 0.6) / 0.4) * (0.8 + 0.2 * Math.sin(T / 210)), T);
  /* the watchers: the same seven; they wave, jump at lift-off, and in the evening come together to watch the light go over */
  if (cam <= 40) { const run = filmSm((T - FSTN_HOME + 100) / 1800), cheer = (T > FSTN_LIFT - 250 && T < FSTN_BACK) || T > FSTN_HOME + 500;
    filmCrowd(p, T, FILM_FOLK.map(([x, y, c], j) => [x + ((j < 3 ? 88 + j * 13 : 128 + (j - 3) * 12) - x) * run, y + cam, c]), cheer) }
  filmAlt(g, Math.round((filmStnAlt(T) + 30) / 10), Math.min(csClamp((T - FSTN_LIFT - 500) / 500, 0, 1), csClamp((FSTN_BACK - T) / 600, 0, 1)));
}
/* sounds of this film */
function sndDock() {                                              // two modules latching: a deep clunk, a metal ring, the hiss of the seal
  if (!sndFxOk()) return; const c = SND.ctx, t = c.currentTime + 0.02;
  for (const [d, pan] of [[0, -0.25], [0.11, 0.25]]) { const g = sndOut(pan, 0); sndEnv(g, t + d, [[0, 0], [0.006, 0.4], [0.35, 0]]); const o = sndOsc('sine', 150, t + d, 0.4, g); o.frequency.exponentialRampToValueAtTime(60, t + d + 0.3); const g2 = sndOut(pan, 0); sndEnv(g2, t + d, [[0, 0], [0.004, 0.07], [0.7, 0]]); sndOsc('sine', 740, t + d, 0.75, g2) }
  { const g = sndOut(0, 0); sndEnv(g, t + 0.3, [[0, 0], [0.08, 0.08], [0.7, 0]]); sndNz(t + 0.3, 0.75, g, 'highpass', 3000, 4500, 0.5) }
}
function sndLights() {                                            // the windows coming on, one soft ping after another
  if (!sndFxOk()) return; const c = SND.ctx, t = c.currentTime + 0.02;
  [784, 988, 1175].forEach((f, i) => { const at = t + i * 0.27, g = sndOut((i - 1) * 0.35, 0); sndEnv(g, at, [[0, 0], [0.01, 0.13], [0.8, 0]]); sndOsc('sine', f, at, 0.85, g); sndOsc('sine', f * 2, at, 0.3, g) });
}
function sndEvening() {                                           // the light going over: a slow, high shimmer and a few crickets
  if (!sndFxOk()) return; const c = SND.ctx, t = c.currentTime + 0.02;
  [523, 659, 784, 1047].forEach((f, i) => { const at = t + i * 0.35, g = sndOut((i % 2 ? 0.4 : -0.4), 0); sndEnv(g, at, [[0, 0], [0.5, 0.05], [3.4 - i * 0.35, 0]]); sndOsc('sine', f, at, 3.5 - i * 0.35, g) });
  for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) { const at = t + 0.3 + i * 0.37 + j * 0.05, g = sndOut(i % 2 ? 0.6 : -0.6, 0); sndEnv(g, at, [[0, 0], [0.004, 0.018], [0.03, 0]]); sndOsc('sine', 4300, at, 0.035, g) }
}
FILMS.station = { name: 'Orbital station', sub: 'A new light in the evening sky', len: 18000, draw: filmStnDraw,
  cues: [[FSTN_LIFT - 960, () => FILM_SND('sndLaunch', 'large', 6000)], [FSTN_LIFT + 150, () => FILM_SND('sndCheer', 2, 1.8)], [FSTN_OPEN, () => FILM_SND('sndShellsOpen')], [FSTN_DOCK, () => FILM_SND('sndDock')],
    [FSTN_PANELS, () => FILM_SND('sndUnfold', 1.3)], [FSTN_LIGHTS, () => FILM_SND('sndLights')], [FSTN_HOME - 200, () => FILM_SND('sndEvening')], [FSTN_HOME + 600, () => FILM_SND('sndCheer', 3, 2.4)]] };
/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
