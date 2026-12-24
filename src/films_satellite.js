/* v0.57: the first satellite, to the standard of docs/FILMS.md: one camera from the launch field to orbit and back down to the radio in the village. Display only. */
const FSAT_LIFT = 1800, FSAT_APEX = 6400, FSAT_OPEN = 6700, FSAT_UNFOLD = 7800, FSAT_SIGNAL = 9500, FSAT_BACK = 10500, FSAT_HOME = 13200, FSAT_ANSWER = 13400;
const FSAT_PULSE = 1500;          // how long one ring of the signal takes from the satellite to the ground
const FSAT_AT = [122, 54], FSAT_FAR = [192, 30], FSAT_RADIO = [153, 96];          // the satellite in orbit, the same satellite seen from the village, the tip of the radio's aerial
/* the bigger rocket of the space programme, in the small one's colours: (x, top) is the middle of the top of its body */
function filmBigRocket(p, x, top, flame, t) {
  const O = CS_SOFT;
  p.r(O, x - 4, top, 9, 29); p.r('#f2f4f6', x - 3, top + 1, 7, 27); p.r('#c9d0d8', x + 2, top + 1, 2, 27); p.r('#ffffff', x - 2, top + 1, 1, 27); p.r('#d4332f', x - 3, top + 3, 7, 2); p.r('#d4332f', x - 3, top + 17, 7, 2);
  p.r(O, x - 7, top + 19, 4, 11); p.r('#d4332f', x - 6, top + 20, 2, 9); p.r(O, x + 4, top + 19, 4, 11); p.r('#a82420', x + 5, top + 20, 2, 9); p.r(O, x - 2, top + 29, 5, 1);
  if (flame > 0) { const w = Math.round(Math.sin(t / 45)); p.r('#e8541a', x - 2, top + 30, 5, 11 * flame + w); p.r('#f6a21c', x - 1, top + 30, 3, 8 * flame); p.r('#fff0a0', x, top + 30, 1, 4 * flame) }
}
/* one half of the nose shell (side -1 or 1), h high, standing on (x, top) */
function filmShell(p, x, top, h, side) {
  for (let j = 0; j < h; j++) { const hw = Math.min(6, 1 + Math.floor(j * 0.6)), y = top - h + j, tip = j < 5;
    p.r(CS_SOFT, side < 0 ? x - hw - 1 : x + 1, y, hw + 1, 1); p.r(tip ? '#d4332f' : side < 0 ? '#f2f4f6' : '#c9d0d8', side < 0 ? x - hw : x, y, side < 0 ? hw : hw + 1, 1) }
  p.r(CS_SOFT, x - 1, top - h - 1, 3, 1); p.r('#d4332f', side < 0 ? x - 6 : x + 1, top - 3, 6, 2);
}
/* the two halves part from the nose, turn outward and drop away, d seconds after they let go */
function filmShellsOpen(g, p, x, top, h, d) {
  for (const s of [-1, 1]) { const dx = s * (d * 16 + d * d * 5), dy = d * d * 34 - d * 5; if (top + dy - h > 150) continue; g.save(); g.translate((x + dx) * 2, (top + dy) * 2); g.rotate(s * Math.min(2.4, d * d * 0.7 + d * 0.35)); g.translate(-x * 2, -top * 2); filmShell(p, x, top, h, s); g.restore() }
}
/* the satellite: a gold box, a dish under it, an aerial on top, and three panels a side that fold out one after another (u 0 folded, 1 open) */
function filmSatellite(p, x, y, u, a, t) {
  for (const s of [-1, 1]) {
    const arm = Math.round(3 * filmSm(u * 4)); let e = s < 0 ? x - 4 - arm : x + 5 + arm;
    p.r('#8d939c', s < 0 ? x - 4 - arm : x + 5, y - 1, arm, 2);
    if (u <= 0.02) { p.r('#2d4a7a', s < 0 ? x - 5 : x + 5, y - 5, 1, 10); continue }
    for (let k = 0; k < 3; k++) {
      const w = Math.round(10 * filmSm(u * 3 - k)); if (w < 1) { p.r('#3b5f96', s < 0 ? e - 1 : e, y - 5, 1, 10); break }
      const X = s < 0 ? e - w : e; p.r(CS_OUT, X - 1, y - 6, w + 2, 12); p.r('#c8cdd2', X, y - 5, w, 10); if (w > 2) { p.r('#2d4a7a', X + 1, y - 4, w - 2, 8); p.r('#3b5f96', X + 1, y - 4, w - 2, 2); p.r('#223a62', X + (w >> 1), y - 4, 1, 8) } e += s * (w + 1) }
  }
  p.r(CS_OUT, x - 5, y - 7, 11, 14); p.r('#e8c86a', x - 4, y - 6, 9, 12); p.r('#f6e09a', x - 4, y - 6, 9, 2); p.r('#b9953f', x + 3, y - 6, 2, 12); p.r(CS_OUT, x - 2, y - 2, 5, 5); p.r('#7fc4e8', x - 1, y - 1, 3, 3); p.r('#d8f4ff', x - 1, y - 1, 1, 1);
  if (a > 0) { const m = Math.round(7 * a), dw = Math.round(1 + 6 * a); p.r('#8d939c', x, y - 7 - m, 1, m); p.r((t / 260 | 0) % 2 ? '#ff6a5a' : '#7a2a24', x - 1, y - 9 - m, 3, 2);
    p.r('#8d939c', x, y + 7, 1, 3); p.r(CS_OUT, x - dw - 1, y + 9, dw * 2 + 3, 3); p.r('#f2f4f6', x - dw, y + 10, dw * 2 + 1, 1); p.r('#c9d0d8', x - dw + 2, y + 11, Math.max(1, dw * 2 - 3), 1) }
}
/* a small bright point with four rays: how something high up looks from the ground */
function filmGlint(g, p, x, y, k, t) {
  if (k <= 0) return; const b = 2 + Math.round(Math.sin(t / 190));
  g.globalAlpha = 0.22 * k; p.disc('#fff4c8', x, y, 6); g.globalAlpha = 0.85 * k; p.r('#fff', x - b - 2, y, b * 2 + 5, 1); p.r('#fff', x, y - b - 2, 1, b * 2 + 5); p.r('#fff', x - 1, y - 1, 3, 3); g.globalAlpha = 1;
}
/* a puff trail under a rocket that left the ground at `lift`: each puff stays where it was made */
function filmTrail(g, p, x, T, lift, stop, feet, alt) {
  for (let j = 0; j < 26; j++) { const back = j * 95, at = T - back; if (at < lift || at > stop) continue; const y = feet(alt(at)) + 4; if (y > 135) continue; g.globalAlpha = Math.max(0, 0.6 - back / 3600); p.r('#f4f4f0', x - 2 - back / 420 + Math.sin(j * 2.3) * back / 700, y, 4 + back / 240, 5) } g.globalAlpha = 1;
}
/* the steam and dust round a pad at lift-off */
function filmPadSmoke(g, p, x, T, lift, cam) {
  if (T < lift - 250 || T >= lift + 900) return; const d = csClamp((T - lift + 250) / 700, 0, 1);
  for (let j = 0; j < 12; j++) { const sx = j % 2 ? 1 : -1; g.globalAlpha = (0.75 - (j >> 1) * 0.08) * (1 - csClamp((T - lift - 400) / 500, 0, 1)); p.r('#eceae2', x - 4 + sx * d * (4 + (j >> 1) * 7), 106 - (j % 3) * 3 + cam, 8, 5) } g.globalAlpha = 1;
}
function filmAlt(g, km, a) { if (a <= 0) return; g.globalAlpha = 0.45 * a; g.fillStyle = '#05101c'; g.fillRect(16, 16, 112, 28); g.globalAlpha = a; g.fillStyle = '#7fe8c4'; g.font = 'bold 12px monospace'; g.fillText('ALT ' + km + ' km', 24, 35); g.globalAlpha = 1 }
/* evening coming on, k 0..1: the sky warms towards the horizon (before the ground is drawn), then the ground itself dims */
function filmDuskSky(g, p, k) { if (k <= 0) return; g.globalAlpha = k; for (let y = 0; y < 135; y += 3) { const q = csClamp(y / 90, 0, 1); p.r(`rgb(${filmMix([26, 30, 78], [236, 128, 78], q * q).join(',')})`, 0, y, 240, 3) } g.globalAlpha = 1 }
function filmDuskGround(g, p, k, d) { if (k <= 0 || d > 70) return; g.globalAlpha = 0.45 * k; for (let x = 0; x < 240; x++) { const h = Math.round(80 + Math.sin(x / 17) * 5 + Math.sin(x / 7) * 2 + d * 0.8); p.r('#141a46', x, h, 1, 135 - h) } g.globalAlpha = 1 }
/* the radio beside the pad: dark until the signal reaches it */
function filmRadio(g, p, d, on, t) {
  const y = 108 + d; p.r('#6b4a2a', 147, y + 9, 2, 8); p.r('#6b4a2a', 158, y + 9, 2, 8); p.r(CS_OUT, 144, y - 3, 19, 13); p.r('#9a6a3c', 145, y - 2, 17, 11); p.r('#b98a54', 145, y - 2, 17, 2);
  for (let j = 0; j < 4; j++) p.r('#4a3520', 147, y + 1 + j * 2, 7, 1); p.r(CS_OUT, 156, y + 1, 5, 5); p.r(on ? '#ffe9a0' : '#3a3f4c', 157, y + 2, 3, 3);
  p.r('#6a7480', 153, y - 11, 1, 8); p.r(CS_OUT, 151, y - 15, 5, 5); p.r(on ? '#fff4c8' : '#5a6474', 152, y - 14, 3, 3);
  if (on) { g.globalAlpha = 0.28 + 0.08 * Math.sin(t / 130); p.disc('#ffe9a0', 153, y - 13, 8); g.globalAlpha = 1;
    /* what it says: little notes rising */
    for (let j = 0; j < 3; j++) { const q = ((t / 1100 + j / 3) % 1), nx = 165 + q * 12 + j * 2, ny = y - 2 - q * 20; g.globalAlpha = 1 - q; p.r('#fff4c8', nx, ny, 3, 2); p.r('#fff4c8', nx + 2, ny - 5, 1, 6); p.r('#fff4c8', nx + 3, ny - 5, 2, 1) } g.globalAlpha = 1 }
}
/* the windows of the four houses, dark or lit */
function filmWindows(g, p, d, lit) {
  [12, 30, 194, 214].forEach((x, j) => { const k = csClamp(lit * 4 - j, 0, 1); p.r('#5a6474', x + 1, 95 + d, 3, 3); p.r('#5a6474', x + 9, 95 + d, 2, 3); if (k > 0) { g.globalAlpha = k; p.r('#ffe070', x + 1, 95 + d, 3, 3); p.r('#ffe070', x + 9, 95 + d, 2, 3); g.globalAlpha = 0.25 * k; p.r('#ffe9a0', x, 94 + d, 5, 5); p.r('#ffe9a0', x + 8, 94 + d, 4, 5); g.globalAlpha = 1 } });
}
const filmSatAlt = T => { const q = csClamp((T - FSAT_LIFT) / (FSAT_APEX - FSAT_LIFT), 0, 1); return 900 * (q < 0.5 ? 2 * q * q : 1 - 2 * (1 - q) * (1 - q)) };
const filmSatCamUp = T => { const c = filmCam(filmSatAlt(T)); return c + 34 * csClamp(c / 100, 0, 1) };          // the rocket is held low enough for its whole nose to show
function filmSatDraw(g, p, T) {
  const back = filmSm((T - FSAT_BACK) / (FSAT_HOME - FSAT_BACK)), cam = filmSatCamUp(T) * (1 - back);
  const feet = a => 108 - (a - cam), alt = filmSatAlt(T);
  const dusk = 0.55 * back;
  filmSky(p, cam, T); filmDuskSky(g, p, dusk); filmGround(p, cam); filmDuskGround(g, p, dusk, cam);
  if (cam <= 60) { filmWindows(g, p, cam, filmSm((T - FSAT_ANSWER - 100) / 1300)); filmRadio(g, p, cam, T >= FSAT_ANSWER, T) }
  if (T < FSAT_APEX + 800) filmTrail(g, p, 122, T, FSAT_LIFT, FSAT_APEX - 900, feet, filmSatAlt);
  filmPadSmoke(g, p, 122, T, FSAT_LIFT, cam);
  if (T < FSAT_LIFT - 250) { const u = T / (FSAT_LIFT - 250), fx = 96 + u * 24; p.r('#6b4a2a', fx, 112, 122 - fx, 1); p.r((T / 60 | 0) % 2 ? '#fff0a0' : '#f6a21c', fx - 1, 111, 3, 3) }
  const flame = T >= FSAT_LIFT - 250 && T < FSAT_APEX - 900 ? 1 : T >= FSAT_LIFT ? csClamp((FSAT_APEX - 300 - T) / 600, 0, 1) : 0;
  const top = Math.round(T < FSAT_APEX ? feet(alt) - 30 : 62);          // the top of the rocket's body on the screen
  const free = Math.max(0, T - FSAT_OPEN - 500) / 1000;                   // the empty rocket lets go and falls behind
  if (T < FSAT_OPEN + 3400) { const rx = 122 - free * free * 6, ry = top + free * free * 22; if (ry < 160) { g.save(); g.translate(rx * 2, (ry + 15) * 2); g.rotate(-Math.min(1.6, free * free * 0.35)); g.translate(-rx * 2, -(ry + 15) * 2); filmBigRocket(p, Math.round(rx), ry, flame, T); g.restore() } }
  /* the satellite: in the nose until it opens; then it stays with the camera, and on the way down it is left behind high in the sky */
  const far = filmSm((T - FSAT_BACK) / (FSAT_HOME - FSAT_BACK - 300)), rise = filmSm((T - FSAT_OPEN - 300) / 1100);
  const sx = FSAT_AT[0] + (FSAT_FAR[0] - FSAT_AT[0]) * far, sy = (T < FSAT_APEX ? top - 8 : FSAT_AT[1] - 2 * rise + Math.sin(T / 700) * 1.2 * rise * (1 - far)) + (FSAT_FAR[1] - FSAT_AT[1]) * far;
  const u = csClamp((T - FSAT_UNFOLD) / 1500, 0, 1), ant = filmSm((T - FSAT_UNFOLD - 900) / 700), size = 1 - 0.8 * far;
  if (size > 0.99) filmSatellite(p, FSAT_AT[0], Math.round(sy), u, ant, T);
  else { const c = FSAT_TMP || (FSAT_TMP = csCanvas()), cg = c.getContext('2d'); cg.clearRect(0, 0, CS_W, CS_H); filmSatellite(csPainter(cg), FSAT_AT[0], FSAT_AT[1], 1, 1, T); g.drawImage(c, sx * 2 - FSAT_AT[0] * 2 * size, sy * 2 - FSAT_AT[1] * 2 * size, CS_W * size, CS_H * size) }
  if (T < FSAT_OPEN) { filmShell(p, 122, top, 20, -1); filmShell(p, 122, top, 20, 1) } else if (T < FSAT_OPEN + 3000) filmShellsOpen(g, p, 122, top, 20, (T - FSAT_OPEN) / 1000);
  filmGlint(g, p, sx, sy, filmSm((far - 0.7) / 0.3) * (0.75 + 0.25 * Math.sin(T / 240)), T);
  /* the signal: ring after ring from the dish, down to the world, and at last to the radio */
  const aim = [FSAT_AT[0] + (FSAT_RADIO[0] - FSAT_AT[0]) * back, 122 + (FSAT_RADIO[1] - 122) * back];
  for (let at = FSAT_SIGNAL; at <= 15000; at += 300) { const q = (T - at) / FSAT_PULSE; if (q < 0 || q > 1) continue;
    const ox = sx, oy = sy + 12 * size, x = ox + (aim[0] - ox) * q, y = oy + (aim[1] - oy) * q, dir = Math.atan2(aim[1] - oy, aim[0] - ox), r = 6 + 14 * Math.sin(q * Math.PI * 0.85);
    g.globalAlpha = 0.9 * Math.min(1, q * 6, (1 - q) * 5); for (const [col, w] of [['#14324a', 7], ['#8ff6d4', 3]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc((x - Math.cos(dir) * r * 0.6) * 2, (y - Math.sin(dir) * r * 0.6) * 2, r * 2, dir - 0.75, dir + 0.75); g.stroke() } }
  g.globalAlpha = 1;
  /* the watchers: the same seven; they wave, jump at lift-off, and gather round the radio when it speaks */
  if (cam <= 40) { const run = filmSm((T - FSAT_ANSWER - 100) / 1600), cheer = (T > FSAT_LIFT - 250 && T < FSAT_HOME - 800) || T > FSAT_ANSWER + 400;
    filmCrowd(p, T, FILM_FOLK.map(([x, y, c], j) => [x + ((j < 3 ? 106 + j * 13 : 166 + (j - 3) * 10) - x) * run, y + cam, c]), cheer) }
  filmAlt(g, Math.round((alt + 30) / 10), Math.min(csClamp((T - FSAT_LIFT - 500) / 500, 0, 1), csClamp((FSAT_BACK - T) / 600, 0, 1)));
}
let FSAT_TMP = null;
/* sounds of this film */
function sndShellsOpen() {                                        // the nose shell letting go: a sharp pop, a metal ring, a sigh of gas
  if (!sndFxOk()) return; const c = SND.ctx, t = c.currentTime + 0.02;
  { const g = sndOut(0, 0); sndEnv(g, t, [[0, 0], [0.006, 0.34], [0.14, 0]]); sndNz(t, 0.16, g, 'bandpass', 1400, 700, 0.8) }
  [[523, 0.07], [1290, 0.045]].forEach(([f, v]) => { const g = sndOut(0.15, 0); sndEnv(g, t + 0.02, [[0, 0], [0.008, v], [0.9, 0]]); sndOsc('sine', f, t + 0.02, 1, g) });
  { const g = sndOut(-0.15, 0); sndEnv(g, t, [[0, 0], [0.12, 0.09], [0.9, 0]]); sndNz(t, 1, g, 'highpass', 2400, 4200, 0.5) }
}
function sndUnfold(len) {                                         // panels folding out: a soft motor and a click at each hinge
  if (!sndFxOk()) return; const c = SND.ctx, t = c.currentTime + 0.02;
  { const g = sndOut(0, 0); sndEnv(g, t, [[0, 0], [0.15, 0.06], [len - 0.2, 0.06], [len, 0]]); const o = sndOsc('triangle', 180, t, len + 0.05, g); o.frequency.linearRampToValueAtTime(330, t + len) }
  for (let i = 1; i <= 3; i++) { const at = t + len * i / 3, g = sndOut(i % 2 ? -0.3 : 0.3, 0); sndEnv(g, at, [[0, 0], [0.004, 0.22], [0.09, 0]]); sndNz(at, 0.1, g, 'bandpass', 2600, 1800, 2); const g2 = sndOut(0, 0); sndEnv(g2, at, [[0, 0], [0.006, 0.08], [0.25, 0]]); sndOsc('sine', 660 + i * 110, at, 0.3, g2) }
}
function sndSignal() {                                            // the signal: clear little beeps, getting nearer
  if (!sndFxOk()) return; const c = SND.ctx, t = c.currentTime + 0.02;
  for (let i = 0; i < 10; i++) { const at = t + i * 0.38, g = sndOut(Math.sin(i) * 0.3, 0), v = 0.05 + i * 0.006; sndEnv(g, at, [[0, 0], [0.01, v], [0.09, v], [0.13, 0]]); sndOsc('sine', i % 3 === 2 ? 1319 : 988, at, 0.15, g) }
}
function sndRadioAnswer() {                                       // the radio waking: a crackle, then a warm three-note call
  if (!sndFxOk()) return; const c = SND.ctx, t = c.currentTime + 0.02;
  { const g = sndOut(0.2, 0); sndEnv(g, t, [[0, 0], [0.02, 0.1], [0.3, 0]]); sndNz(t, 0.32, g, 'bandpass', 2200, 900, 1.5) }
  [659, 784, 1047].forEach((f, i) => { const at = t + 0.2 + i * 0.18, g = sndOut(0.2, 0); sndEnv(g, at, [[0, 0], [0.02, 0.14], [i === 2 ? 1.3 : 0.4, 0]]); sndOsc('triangle', f, at, i === 2 ? 1.4 : 0.45, g) });
}
FILMS.satellite = { name: 'First satellite', sub: 'A voice from above the sky', len: 17200, draw: filmSatDraw,
  cues: [[FSAT_LIFT - 960, () => FILM_SND('sndLaunch', 'medium', 6000)], [FSAT_LIFT + 150, () => FILM_SND('sndCheer', 2, 1.8)], [FSAT_OPEN, () => FILM_SND('sndShellsOpen')], [FSAT_UNFOLD, () => FILM_SND('sndUnfold', 1.5)],
    [FSAT_SIGNAL, () => FILM_SND('sndSignal')], [FSAT_ANSWER, () => FILM_SND('sndRadioAnswer')], [FSAT_ANSWER + 700, () => FILM_SND('sndCheer', 3, 2.2)]] };
/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
