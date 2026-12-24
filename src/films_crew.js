/* v0.57: the first crewed flight. The standard is docs/FILMS.md. Display only: no dice from the world, nothing saved.
   One camera: three of the village walk to the rocket, ride the lift into the capsule, fly to orbit, one steps outside on a tether, and the same capsule comes home under its parachute. */
const CREW_LIFT = 4200, CREW_APEX = 7600, CREW_OPEN = 8000, CREW_DROP = 11700, CREW_DOWN = 15200;
const crewAlt = T => { if (T < CREW_DROP) { const q = csClamp((T - CREW_LIFT) / (CREW_APEX - CREW_LIFT), 0, 1); return FILM_TOP * (q < 0.5 ? 2 * q * q : 1 - 2 * (1 - q) * (1 - q)) } return FILM_TOP * (1 - filmSm((T - CREW_DROP) / (CREW_DOWN - CREW_DROP))) };
/* a person of the village in a flight suit: the size and feet of csPerson */
function filmSuit(p, x, y, arms) {
  p.r(CS_OUT, x - 1, y - 10, 5, 7); p.r(CS_OUT, x - 2, y - 9, 7, 5); p.r('#f2f4f6', x - 1, y - 9, 5, 5); p.r('#39424f', x, y - 8, 3, 3); p.r('#f0c8a0', x + 1, y - 7, 2, 2);
  p.r(CS_OUT, x - 2, y - 4, 7, 6); p.r('#f2f4f6', x - 1, y - 3, 5, 4); p.r('#d4332f', x - 1, y - 2, 5, 1); p.r(CS_OUT, x - 1, y + 1, 3, 2); p.r(CS_OUT, x + 2, y + 1, 3, 2);
  if (arms) { p.r(CS_OUT, x - 4, y - 9, 3, 6); p.r(CS_OUT, x + 4, y - 9, 3, 6); p.r('#f2f4f6', x - 3, y - 8, 1, 5); p.r('#f2f4f6', x + 5, y - 8, 1, 5) }
}
/* the capsule: (x, y) is the middle of its heat shield's lower edge. open: 0..1 the hatch */
function filmPod(p, x, y, open, face) {
  p.r(CS_OUT, x - 3, y - 20, 7, 4); p.r('#d4332f', x - 2, y - 19, 5, 2);
  for (let i = 0; i < 14; i++) { const w = 4 + Math.round(i * 0.42); p.r(CS_OUT, x - w - 1, y - 17 + i, w * 2 + 3, 1); p.r('#e6eaee', x - w, y - 17 + i, w * 2 + 1, 1); p.r('#c0c7cf', x + Math.round(w * 0.4), y - 17 + i, w - Math.round(w * 0.4) + 1, 1) }
  p.r('#d4332f', x - 8, y - 6, 17, 2);
  p.r(CS_OUT, x - 10, y - 3, 21, 4); p.r('#6a5040', x - 9, y - 3, 19, 3);
  p.r(CS_OUT, x - 4, y - 14, 9, 8); p.r('#7fc4e8', x - 3, y - 13, 7, 6); p.r('#d8f4ff', x - 3, y - 13, 3, 1);
  if (face) { p.r('#f0c8a0', x - 1, y - 11, 3, 3); p.r('#3d2b1f', x - 1, y - 12, 3, 1); p.r(CS_OUT, x, y - 10, 1, 1) }
  if (open > 0) { const h = Math.round(6 * open); p.r('#141a28', x - 3, y - 13, 7, h); p.r(CS_OUT, x + 4, y - 14 - h, 3, h + 2); p.r('#e6eaee', x + 5, y - 13 - h, 1, h) }
}
/* the booster under the capsule: (x, y) is the middle of its top edge, 26 tall */
function filmBooster(p, x, y, flame, t) {
  p.r(CS_SOFT, x - 8, y, 17, 24); p.r('#f2f4f6', x - 7, y, 15, 23); p.r('#c9d0d8', x + 3, y, 5, 23); p.r('#d4332f', x - 7, y + 4, 15, 2); p.r('#d4332f', x - 7, y + 14, 15, 2);
  p.r(CS_SOFT, x - 13, y + 14, 6, 12); p.r('#d4332f', x - 12, y + 15, 4, 10); p.r(CS_SOFT, x + 8, y + 14, 6, 12); p.r('#a82420', x + 9, y + 15, 4, 10);
  p.r(CS_SOFT, x - 5, y + 23, 11, 3);
  if (flame > 0) { const w = Math.round(Math.sin(t / 45) * 1.5); p.r('#e8541a', x - 5, y + 26, 11, 11 * flame + w); p.r('#f6a21c', x - 3, y + 26, 7, 8 * flame); p.r('#fff0a0', x - 1, y + 26, 3, 5 * flame) }
}
function filmCrewDraw(g, p, T) {
  const t = T, A = crewAlt(T), cam = filmCam(A + 10 * filmSm((T - CREW_DROP) / 600)), feet = 108 - (A - cam);          // feet: the screen line of whatever stands at height A
  filmSky(p, cam, t); filmGround(p, cam);
  /* slow cloud over the world while they are up there */
  const up = filmSm((T - CREW_APEX + 600) / 900) * (1 - filmSm((T - CREW_DROP) / 500));
  if (up > 0) { g.globalAlpha = 0.55 * up; for (const [x0, y, w] of [[30, 116, 26], [120, 126, 34], [190, 112, 22]]) p.r('#e8f0f6', ((x0 - (T - CREW_APEX) / 260) % 270 + 270) % 270 - 30, y, w, 3); g.globalAlpha = 1 }
  const orb = filmSm((T - CREW_APEX) / 1100), land = filmSm((T - CREW_DROP) / (CREW_DOWN - CREW_DROP)), back = filmSm((T - CREW_DROP) / 900), o = orb * (1 - back);
  const sway = Math.sin(T / 430) * 4 * csClamp((T - 13300) / 700, 0, 1) * (1 - land * land), after = Math.max(0, T - CREW_DOWN);
  const cx = 124 - 40 * orb + 68 * filmSm((T - CREW_DROP) / (CREW_DOWN - CREW_DROP - 300)) + Math.sin(T / 1100) * 2 * o + sway;
  const float = 64 + Math.sin(T / 700) * 2, py = T < CREW_DROP ? (feet - 26) * (1 - orb) + float * orb : float * (1 - back) + feet * back;          // the capsule's lower edge: on the booster going up, on the ground coming down
  /* smoke: at the pad, and the trail on the way up */
  if (T > CREW_LIFT && T < CREW_APEX + 600) for (let j = 0; j < 60; j++) { const at = T - j * 42; if (at < CREW_LIFT || at > CREW_APEX - 700) continue; const a = crewAlt(at), y = 108 - (a - cam) + 4; if (y > 135) continue; const h = Math.max(6, a - crewAlt(at - 42) + 1); g.globalAlpha = Math.max(0, 0.45 - j / 135); p.r('#f4f4f0', 120 - j / 9 + Math.sin(j * 2.3) * j / 14, y, 8 + j / 5, h) } g.globalAlpha = 1;
  /* the lift beside the rail, the crew on it */
  const rise = filmSm((T - 2300) / 1000) * (1 - filmSm((T - 4000) / 600)), liftY = 110 - 31 * rise + cam;
  if (cam <= 40) { p.r(CS_OUT, 89, liftY, 23, 3); p.r('#8d99a5', 90, liftY + 1, 21, 1) }
  /* the rocket */
  const flame = T >= CREW_LIFT - 250 && T < CREW_APEX - 500 ? 1 : T >= CREW_APEX - 500 && T < CREW_APEX ? (CREW_APEX - T) / 500 : 0;
  if (T < CREW_APEX) filmBooster(p, 124, Math.round(feet - 26), flame, t);
  else { const gone = (T - CREW_APEX) / 1000; if (gone < 2.6) { const bx = 124 + gone * gone * 14 + gone * 8, by = 108 - (FILM_TOP - filmCam(FILM_TOP)) - 26 + gone * 8 + gone * gone * 22; g.save(); g.translate(bx * 2, (by + 13) * 2); g.rotate(gone * gone * 0.45); g.translate(-bx * 2, -(by + 13) * 2); filmBooster(p, bx, by, 0, t); g.restore() } }
  if (T >= CREW_APEX && T < CREW_APEX + 500) { const d = (T - CREW_APEX) / 500; g.globalAlpha = 0.8 * (1 - d); for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4; p.r('#fff', 124 - 40 * orb + Math.cos(a) * d * 18, py + Math.sin(a) * d * 8, 3, 3) } g.globalAlpha = 1 }
  if (T >= CREW_LIFT - 250 && T < CREW_LIFT + 900) { const d = csClamp((T - CREW_LIFT + 250) / 700, 0, 1); for (let j = 0; j < 14; j++) { const sx = j % 2 ? 1 : -1; g.globalAlpha = (0.8 - (j >> 1) * 0.08) * (1 - csClamp((T - CREW_LIFT - 400) / 500, 0, 1)); p.r('#eceae2', 120 + sx * d * (6 + (j >> 1) * 8), 104 - (j % 3) * 3 + cam, 10, 7) } g.globalAlpha = 1 }
  /* the little engine that starts them down, and the glow of the air */
  if (T > CREW_DROP - 300 && T < CREW_DROP + 250) { const w = 1 + Math.round(Math.sin(T / 40)); p.r('#e8541a', cx - 3, py + 1, 7, 5 + w); p.r('#fff0a0', cx - 1, py + 1, 3, 3 + w) }
  const heat = filmSm((T - CREW_DROP - 300) / 500) * (1 - filmSm((T - 12900) / 500));
  if (heat > 0) { g.globalAlpha = 0.8 * heat; p.r('#e8541a', cx - 14, py - 3, 29, 5); p.r('#f6a21c', cx - 11, py + 1, 23, 3); p.r('#fff0a0', cx - 6, py + 2, 13, 2); for (let j = 0; j < 8; j++) { const h = 8 + ((j * 7 + (T / 50 | 0) * 3) % 13), side = j < 4 ? -1 : 1; p.r(j % 2 ? '#f6a21c' : '#e8541a', cx + side * (11 + (j % 4) * 2), py - h - (j % 4) * 3, 1, h) } g.globalAlpha = 1 }
  /* the parachute */
  const q = csClamp((T - 13000) / 800, 0, 1), open = q <= 0 ? 0 : 1 + 2.7 * Math.pow(q - 1, 3) + 1.7 * Math.pow(q - 1, 2), fold = filmSm(after / 900);
  const hop = after < 420 ? Math.sin(after / 420 * Math.PI) * 3 : 0, by = py - hop;
  if (open > 0.05) { const w = Math.max(4, Math.round(24 * open * (1 - fold * 0.4))), chy = by - 20 - 28 * Math.min(1, open) + fold * 42; filmChute(g, p, cx + sway * 0.5 + fold * 28, chy, w, cx, by - 19) }
  const hatch = Math.max(filmSm((T - 3200) / 150) * (1 - filmSm((T - 3950) / 200)), filmSm((T - CREW_OPEN) / 300) * (1 - filmSm((T - 11250) / 300)), filmSm((T - CREW_DOWN - 450) / 300));
  if (T < 3200) filmPod(p, 124, Math.round(feet - 26), 0, false);
  else filmPod(p, Math.round(cx), Math.round(by), hatch, T > 3900 && T < CREW_DOWN + 500 && hatch < 0.4);
  /* the space walk: out of the hatch on a tether, a wave, and back in */
  const out = filmSm((T - CREW_OPEN - 300) / 1300) * (1 - filmSm((T - 10100) / 1200));
  if (out > 0.01) { const hx = cx, hy = by - 9, u = out, ax = (1 - u) * (1 - u) * hx + 2 * u * (1 - u) * 118 + u * u * 160, ay = (1 - u) * (1 - u) * (hy + 4) + 2 * u * (1 - u) * 26 + u * u * (58 + Math.sin(T / 320) * 4);
    g.strokeStyle = '#e8eef4'; g.lineWidth = 2; g.beginPath(); g.moveTo(hx * 2, hy * 2); g.bezierCurveTo((hx + 22 * u) * 2, (hy + (24 + Math.sin(T / 400) * 6) * u) * 2, (ax - 18 * u) * 2, (ay + (16 - Math.sin(T / 400) * 6) * u) * 2, ax * 2, (ay - 2) * 2); g.stroke();
    filmSuit(p, Math.round(ax), Math.round(ay), u > 0.85 && (T / 300 | 0) % 2 === 0) }
  if (after > 0 && after < 700) { const d = after / 700; g.globalAlpha = 0.8 * (1 - d); for (let j = 0; j < 10; j++) p.r('#d8cfae', cx + (j % 2 ? 1 : -1) * (9 + d * (6 + (j >> 1) * 5)), 108 - (j % 3) * 2, 6, 3); g.globalAlpha = 1 }
  /* the crew walk out to the lift, ride it, and step in; at the end they climb out again */
  for (let j = 0; j < 3; j++) {
    if (T < 3900) { const walk = filmSm((T - j * 60) / 2150), step = filmSm((T - 3300 - (2 - j) * 120) / 320), x = (30 + j * 13) + (62 - j * 4) * walk + (124 - (92 + j * 9)) * step, bob = walk > 0 && walk < 1 && ((T / 130 + j) | 0) % 2 ? 1 : 0;
      const y = walk < 1 ? 113 - 6 * filmSm((walk - 0.7) / 0.3) - bob : liftY - 3; if (step < 0.8) filmSuit(p, Math.round(x), Math.round(y), false) }
    else if (T > CREW_DOWN + 600 + j * 350 && cam <= 40) { const s = filmSm((T - CREW_DOWN - 600 - j * 350) / 800), to = [136, 171, 122][j]; filmSuit(p, Math.round(cx + (to - cx) * s), Math.round(105 + 8 * s + cam), s > 0.9 && ((T / 260 | 0) + j) % 2 === 0) }
  }
  /* the watchers: the same seven; they cheer the launch and run to the capsule */
  if (cam <= 40) { const run = filmSm((T - CREW_DOWN - 150) / 1500), home = T > CREW_DOWN - 1500, cheer = (T > CREW_LIFT - 250 && !home) || T > CREW_DOWN + 1400;
    filmCrowd(p, t, FILM_FOLK.map(([x, y, c], j) => [x + ((j < 3 ? 110 + j * 12 : 165 + (j - 3) * 11) - x) * run, y + cam, c]), cheer) }
  const hud = Math.min(csClamp((T - CREW_LIFT - 500) / 500, 0, 1), csClamp((CREW_DOWN - 100 - T) / 600, 0, 1));
  if (hud > 0) { g.globalAlpha = 0.45 * hud; p.r('#05101c', 8, 8, 60, 14); g.globalAlpha = hud; g.fillStyle = '#7fe8c4'; g.font = 'bold 12px monospace'; g.fillText('ALT ' + Math.round(A / 3) + ' km', 24, 35); g.globalAlpha = 1 }
}
function sndHatch(shut) {                                      // a hatch: a soft breath of air and a latch
  if (!sndFxOk()) return; const c = SND.ctx, t = c.currentTime + 0.03, at = shut ? t + 0.25 : t;
  { const g = sndOut(0, 0); sndEnv(g, t, [[0, 0], [0.06, 0.09], [0.4, 0]]); sndNz(t, 0.45, g, 'highpass', 2400, 4200, 0.6) }
  { const g = sndOut(0, 0); sndEnv(g, at, [[0, 0], [0.006, 0.22], [0.12, 0]]); const o = sndOsc('triangle', 210, at, 0.14, g); o.frequency.exponentialRampToValueAtTime(90, at + 0.1) }
}
function sndRadio(notes) {                                     // the radio from orbit: a few soft tones
  if (!sndFxOk()) return; const t = SND.ctx.currentTime + 0.03;
  notes.forEach((m, i) => { const at = t + i * 0.16, g = sndOut(0.15, 0); sndEnv(g, at, [[0, 0], [0.01, 0.07], [0.12, 0.05], [0.3, 0]]); sndOsc('sine', mtof(m), at, 0.32, g) })
}
function sndEntry(d) {                                         // coming back through the air: a rush that swells and dies away
  if (!sndFxOk()) return; const t = SND.ctx.currentTime + 0.03, g = sndOut(0, 0); sndEnv(g, t, [[0, 0], [d * 0.45, 0.3], [d, 0]]); sndNz(t, d, g, 'bandpass', 260, 900, 0.7);
}
FILMS.crew = { name: 'First crewed flight', sub: 'Out to orbit, and home again', len: 18000, draw: filmCrewDraw,
  cues: [[2300, () => sndRadio([67, 72])], [CREW_LIFT - 960, () => FILM_SND('sndLaunch', 'large', 6000)], [3900, () => sndHatch(true)], [CREW_LIFT + 150, () => FILM_SND('sndCheer', 2, 1.8)], [CREW_APEX, () => FILM_SND('sndChute')], [CREW_OPEN, () => sndHatch(false)],
    [9500, () => sndRadio([72, 76, 79])], [11300, () => sndHatch(true)], [CREW_DROP - 280, () => sndEntry(1.8)], [13000, () => FILM_SND('sndChute')], [CREW_DOWN, () => FILM_SND('sndThud')], [CREW_DOWN + 500, () => sndHatch(false)], [CREW_DOWN + 1100, () => FILM_SND('sndCheer', 3, 2.4)]] };
/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
