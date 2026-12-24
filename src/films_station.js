/* v0.57: the orbital station, to the standard of docs/FILMS.md: one rocket leaves the launch field, its ship docks under the station above the lights of the night side, and the village cheers the station's light across the evening. Display only.
   Uses the bigger rocket, the shell, the smoke, the evening and the sounds of films_satellite.js. */
const FSTN_LIFT = 1800, FSTN_APEX = 6200, FSTN_OPEN = 6400, FSTN_MOVE = 8000, FSTN_DOCK = 9800, FSTN_PANELS = 10100, FSTN_LIGHTS = 11100, FSTN_BACK = 12200, FSTN_HOME = 14800;
const FSTN_C = [122, 44], FSTN_NOSE = 26, FSTN_SMALL = 0.22;          // the middle of the station in orbit, the height of the nose shell, the station's size seen from the village
const FSTN_HOLD = 93, FSTN_PORT = 61;                                  // the ship's middle: waiting below, and docked
const filmStnAlt = T => { const q = csClamp((T - FSTN_LIFT) / (FSTN_APEX - FSTN_LIFT), 0, 1); return 900 * (q < 0.5 ? 2 * q * q : 1 - 2 * (1 - q) * (1 - q)) };
const filmStnCamUp = T => { const c = filmCam(filmStnAlt(T)); return c + 34 * csClamp(c / 100, 0, 1) };
function filmStnWindow(g, p, x, y, lit) { p.r('#39424f', x, y, 3, 3); if (lit > 0) { g.globalAlpha = lit; p.r('#ffe070', x, y, 3, 3); g.globalAlpha = 0.25 * lit; p.r('#ffe9a0', x - 1, y - 1, 5, 5); g.globalAlpha = 1 } }
/* a module lying flat, (cx, cy) its middle */
function filmModule(g, p, cx, cy, band, lit) {
  const x = cx - 10, y = cy - 5;
  p.r(CS_OUT, x - 1, y - 1, 22, 12); p.r('#e6eaee', x, y, 20, 10); p.r('#ffffff', x, y, 20, 2); p.r('#b8c0c9', x, y + 8, 20, 2); p.r(band, x + (band === '#d4332f' ? 3 : 15), y, 2, 10);
  for (const dx of band === '#d4332f' ? [8, 14] : [3, 9]) filmStnWindow(g, p, x + dx, cy - 2, lit);
}
/* the ship that rides up in the nose: a short body with a red docking collar on top, one window, an engine under it */
function filmStnShip(g, p, cx, cy, flame, lit, t) {
  const x = cx - 5, y = cy - 8;
  p.r(CS_OUT, x + 3, y - 3, 5, 3); p.r('#d4332f', x + 4, y - 2, 3, 2); p.r(CS_OUT, x - 1, y - 1, 13, 18); p.r('#e6eaee', x, y, 11, 16); p.r('#ffffff', x, y, 2, 16); p.r('#b8c0c9', x + 9, y, 2, 16); p.r('#3f78a8', x, y + 11, 11, 2); p.r('#6a7480', x + 3, y + 16, 5, 2);
  filmStnWindow(g, p, cx - 1, y + 4, lit);
  if (flame > 0) { const w = Math.round(Math.sin(t / 40)); p.r('#8fd0ff', cx - 1, y + 18, 3, Math.max(1, Math.round(5 * flame) + w)); p.r('#e8f8ff', cx, y + 18, 1, Math.round(3 * flame)) }
}
/* the truss and its four pairs of gold panels, u 0..1: they unroll up and down from the truss */
function filmPanels(p, cx, cy, u) {
  p.r(CS_OUT, cx - 54, cy - 2, 109, 3); p.r('#8d939c', cx - 54, cy - 1, 109, 1);
  for (const dx of [-53, -40, 31, 44]) for (const s of [-1, 1]) {
    const h = Math.round(4 + 18 * filmSm(u)), y = s < 0 ? cy - 3 - h : cy + 3;
    p.r(CS_OUT, cx + dx - 1, y - 1, 12, h + 2); p.r('#c9a85a', cx + dx, y, 10, h); for (let j = 1; j < h - 1; j += 5) { p.r('#a07a34', cx + dx + 1, y + j, 8, Math.min(4, h - 1 - j)); p.r('#e8cc84', cx + dx + 1, y + j, 8, 1) } p.r('#8a6a2a', cx + dx + 5, y, 1, h);
  }
}
/* the whole station round (cx, cy). s: u 0..1 the panels, lit 0..1 the windows, docked the ship is part of it */
function filmStation(g, p, cx, cy, s, T) {
  filmPanels(p, cx, cy, s.u);
  filmModule(g, p, cx - 16, cy, '#d4332f', csClamp(s.lit * 3, 0, 1)); filmModule(g, p, cx + 17, cy, '#3f78a8', csClamp(s.lit * 3 - 1.4, 0, 1));
  if (s.docked) filmStnShip(g, p, cx, cy + FSTN_PORT - FSTN_C[1], 0, csClamp(s.lit * 3 - 2, 0, 1), T);
  p.r(CS_OUT, cx - 6, cy - 9, 13, 18); p.r('#e6eaee', cx - 5, cy - 8, 11, 16); p.r('#ffffff', cx - 5, cy - 8, 11, 2); p.r('#b8c0c9', cx - 5, cy + 6, 11, 2); filmStnWindow(g, p, cx - 1, cy - 2, csClamp(s.lit * 3 - 0.7, 0, 1));
  p.r('#8d939c', cx, cy - 16, 1, 8); p.r((T / 300 | 0) % 2 ? '#ff6a5a' : '#7a2a24', cx - 1, cy - 18, 3, 2);
}
/* the night side below: a dark world with a blue rim and the lights of its towns, turning slowly */
const FSTN_TOWNS = [[20, 5], [44, 14], [70, 7], [96, 18], [128, 9], [150, 6], [176, 15], [205, 8], [232, 17], [258, 10]];
function filmStnNight(g, p, k, cam, T) {
  const r0 = filmSm((cam - 520) / 330); if (k <= 0 || r0 <= 0) return; const base = 152 - 44 * r0; g.globalAlpha = k;
  const rim = x => base + Math.pow((x - 120) / 120, 2) * 16;          // the same edge as the day world in filmSky, so one darkens into the other
  for (let x = 0; x < 240; x++) { const h = Math.round(rim(x)); p.r('#16233f', x, h, 1, 135 - h); p.r('#5b9ad8', x, h, 1, 2); p.r('#24406e', x, h + 2, 1, 2) }
  const r = csLcg(77), drift = T / 260;
  FSTN_TOWNS.forEach(([tx, ty]) => { for (let i = 0; i < 16; i++) { const x = Math.round(((tx + (r() - 0.5) * (i < 9 ? 12 : 34) - drift) % 270 + 270) % 270 - 15), y = Math.round(rim(x) + 6 + ty + (r() - 0.5) * (i < 9 ? 6 : 16)), tw = r();
    if (y > rim(x) + 4 && y < 134) p.r(tw > 0.8 ? '#fff6c8' : '#e8b85a', x, y, tw > 0.55 ? 2 : 1, 1) } });
  g.globalAlpha = 1;
}
let FSTN_TMP = null;
function filmStnDraw(g, p, T) {
  const back = filmSm((T - FSTN_BACK) / (FSTN_HOME - FSTN_BACK)), cam = filmStnCamUp(T) * (1 - back);
  const feet = a => 108 - (a - cam), dusk = filmSm((T - FSTN_BACK) / 2400), night = filmSm((T - FSTN_HOME + 400) / 2600);
  filmSky(p, cam, T);
  filmStnNight(g, p, filmSm((T - FSTN_APEX + 900) / 1100) * (1 - filmSm((T - FSTN_BACK) / 900)), cam, T);
  filmDuskSky(g, p, 0.85 * dusk);
  if (night > 0 && cam < 60) { g.globalAlpha = 0.8 * night; csDrawStars(p, csStars(p, 45, 55, csLcg(31)), 0, 55); g.globalAlpha = 1 }
  filmGround(p, cam);
  filmDuskGround(g, p, dusk, cam); if (cam <= 60) filmWindows(g, p, cam, filmSm((T - FSTN_HOME + 600) / 2000));
  /* the station waits up there: it comes into view from the upper right, is joined by the ship, and on the way down stays high and then crosses the sky */
  const far = filmSm((T - FSTN_BACK) / (FSTN_HOME - FSTN_BACK - 200)), come = filmSm((T - FSTN_OPEN) / 1500), docked = T >= FSTN_DOCK;
  const cross = csClamp((T - FSTN_HOME + 200) / 3400, 0, 1), bob = Math.sin(T / 700) * (1 - far);
  const sx = FSTN_C[0] + (1 - come) * 150 + (46 - FSTN_C[0]) * far + 156 * cross * cross * (1.6 - 0.6 * cross), sy = FSTN_C[1] - (1 - come) * 60 + (55 - FSTN_C[1]) * far - 11 * Math.sin(cross * Math.PI * 0.8) + bob, size = 1 - (1 - FSTN_SMALL) * far;
  const state = { u: csClamp((T - FSTN_PANELS) / 1300, 0, 1), lit: csClamp((T - FSTN_LIGHTS) / 900, 0, 1), docked };
  if (T > FSTN_OPEN) {
    if (far <= 0) filmStation(g, p, Math.round(sx), Math.round(sy), state, T);
    else { const c = FSTN_TMP || (FSTN_TMP = csCanvas()), cg = c.getContext('2d'); cg.clearRect(0, 0, CS_W, CS_H); filmStation(cg, csPainter(cg), FSTN_C[0], FSTN_C[1], state, T); g.drawImage(c, sx * 2 - FSTN_C[0] * 2 * size, sy * 2 - FSTN_C[1] * 2 * size, CS_W * size, CS_H * size) }
  }
  /* the rocket, its nose and the ship in it */
  const top = Math.round(T < FSTN_APEX ? feet(filmStnAlt(T)) - 30 : 62);
  if (T < FSTN_APEX + 800) filmTrail(g, p, 122, T, FSTN_LIFT, FSTN_APEX - 900, feet, filmStnAlt);
  filmPadSmoke(g, p, 122, T, FSTN_LIFT, cam);
  if (T < FSTN_LIFT - 250) { const u = T / (FSTN_LIFT - 250), fx = 96 + u * 24; p.r('#6b4a2a', fx, 112, 122 - fx, 1); p.r((T / 60 | 0) % 2 ? '#fff0a0' : '#f6a21c', fx - 1, 111, 3, 3) }
  const free = Math.max(0, T - FSTN_OPEN - 500) / 1000;
  if (T < FSTN_OPEN + 3400) { const rx = 122 - free * free * 9, ry = top + free * free * 24, flame = T >= FSTN_LIFT - 250 && T < FSTN_APEX - 900 ? 1 : T >= FSTN_LIFT ? csClamp((FSTN_APEX - 300 - T) / 600, 0, 1) : 0;
    if (ry < 160) { g.save(); g.translate(rx * 2, (ry + 15) * 2); g.rotate(-Math.min(1.6, free * free * 0.4)); g.translate(-rx * 2, -(ry + 15) * 2); filmBigRocket(p, Math.round(rx), ry, flame, T); g.restore() } }
  if (!docked && T >= FSTN_OPEN) {
    const out = filmSm((T - FSTN_OPEN - 300) / 1300), up = filmSm((T - FSTN_MOVE) / (FSTN_DOCK - FSTN_MOVE));
    const y = 52 + (FSTN_HOLD - 52) * out + (FSTN_PORT - FSTN_HOLD) * up;
    const flame = T > FSTN_MOVE && T < FSTN_DOCK - 300 ? 1 - up * 0.7 : 0;
    filmStnShip(g, p, 122, Math.round(y), flame, 1, T);
    if (up > 0.45 && up < 0.97) { g.globalAlpha = 0.35; for (let y2 = FSTN_PORT - 8; y2 > FSTN_PORT - 14; y2--) p.r('#7fe8c4', 122, y2, 1, 1); g.globalAlpha = 1; if ((T / 110 | 0) % 2) { p.r('#bfe6ff', 113, Math.round(y) - 3, 3, 2); p.r('#bfe6ff', 129, Math.round(y) + 4, 3, 2) } }
  }
  /* a flash as the ship latches on */
  const hit = (T - FSTN_DOCK) / 500; if (hit >= 0 && hit < 1) { g.globalAlpha = 1 - hit; for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4 + 0.4; p.r('#fff4c8', 122.5 + Math.cos(a) * (6 + hit * 12), 52 + Math.sin(a) * hit * 9, 2, 2) } g.globalAlpha = 1 }
  if (T < FSTN_OPEN) { filmShell(p, 122, top, FSTN_NOSE, -1); filmShell(p, 122, top, FSTN_NOSE, 1) } else if (T < FSTN_OPEN + 3000) filmShellsOpen(g, p, 122, top, FSTN_NOSE, (T - FSTN_OPEN) / 1000);
  filmGlint(g, p, sx, sy, filmSm((far - 0.6) / 0.4) * (0.75 + 0.25 * Math.sin(T / 210)), T);
  /* the watchers: the same seven; they wave, jump at lift-off, and in the evening come together to cheer the light going over */
  if (cam <= 40) { const run = filmSm((T - FSTN_HOME + 100) / 1800), cheer = (T > FSTN_LIFT - 250 && T < FSTN_BACK) || T > FSTN_HOME + 400;
    filmCrowd(p, T, FILM_FOLK.map(([x, y, c], j) => [x + ((j < 3 ? 80 + j * 14 : 128 + (j - 3) * 13) - x) * run, y + cam, c]), cheer) }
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
FILMS.station = { name: 'Orbital station', sub: 'A new light in the evening sky', len: 18400, draw: filmStnDraw,
  cues: [[FSTN_LIFT - 960, () => FILM_SND('sndLaunch', 'large', 6000)], [FSTN_LIFT + 150, () => FILM_SND('sndCheer', 2, 1.8)], [FSTN_OPEN, () => FILM_SND('sndShellsOpen')], [FSTN_DOCK, () => FILM_SND('sndDock')],
    [FSTN_PANELS, () => FILM_SND('sndUnfold', 1.3)], [FSTN_LIGHTS, () => FILM_SND('sndLights')], [FSTN_HOME - 200, () => FILM_SND('sndEvening')], [FSTN_HOME + 600, () => FILM_SND('sndCheer', 3, 2.4)]] };
/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
