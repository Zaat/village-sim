/* v0.57 (#371, #364): the mission films. Display only: no dice from the world, nothing saved. A film is one continuous picture on the 240x135 grid of the colony film (cutscene.js): the camera follows, nothing cuts or cross-fades, and each thing keeps its look from start to end.
   The standard every film follows is docs/FILMS.md; this one is the reference. */
/* the small rocket of the first flight: (x, y) is the top of its body */
function filmSmallRocket(p, x, y, flame, t) {
  const O = CS_SOFT; p.r(O, x - 2, y - 3, 5, 24); p.r(O, x - 1, y - 6, 3, 3); p.r('#f2f4f6', x - 1, y, 3, 19); p.r('#c9d0d8', x + 1, y, 1, 19); p.r('#d4332f', x - 1, y - 3, 3, 5); p.r('#d4332f', x - 1, y + 11, 3, 2);
  p.r(O, x - 5, y + 13, 4, 8); p.r('#d4332f', x - 4, y + 14, 2, 6); p.r(O, x + 2, y + 13, 4, 8); p.r('#a82420', x + 3, y + 14, 2, 6);
  if (flame > 0) { const w = Math.round(Math.sin(t / 45)); p.r('#e8541a', x - 1, y + 21, 3, 8 * flame + w); p.r('#f6a21c', x - 1, y + 21, 3, 5 * flame); p.r('#fff0a0', x, y + 21, 1, 3 * flame) }
}
/* a striped parachute, its top at y: the dark edge first, then the cloth, then the lines to the load */
function filmChute(g, p, cx, y, w, lx, ly) {
  const row = j => Math.round(w * Math.sqrt(1 - Math.pow((7 - j) / 8, 2)));
  for (let j = 0; j < 8; j++) p.r(CS_OUT, cx - row(j) - 1, y + j - 1, row(j) * 2 + 2, 3);
  for (let j = 0; j < 8; j++) { const hw = row(j); p.r('#e8541a', cx - hw, y + j, hw * 2, 1); p.r('#f4f4f0', cx - hw / 3, y + j, hw * 2 / 3, 1) }
  g.strokeStyle = '#3a3f4c'; g.lineWidth = 1; g.beginPath(); for (const e of [-w, -w / 3, w / 3, w]) { g.moveTo((cx + e) * 2, (y + 8) * 2); g.lineTo(lx * 2, ly * 2) } g.stroke();
}
const filmCrowd = (p, t, list, jump) => list.forEach(([x, y, c], j) => { const up = jump && ((t / 170 + j * 3) % 4) < 2; csPerson(p, x, y - (up ? 2 : 0), c, jump ? up : ((Math.floor(t / 420) + j) % 2 === 0)) });
const FILM_FOLK = [[40, 126, '#c4543c'], [54, 129, '#3f78a8'], [70, 125, '#e0a458'], [166, 128, '#8a6aa8'], [182, 126, '#6a9a3c'], [196, 129, '#c4543c'], [210, 126, '#3f78a8']];
/* ---------- the sounding rocket: one camera from the launch field to the top of the sky and back ---------- */
const FILM_TOP = 900, FILM_LIFT = 1800, FILM_APEX = 7000, FILM_DROP = 7600, FILM_DOWN = 12800;
const filmSm = q => { q = csClamp(q, 0, 1); return q * q * (3 - 2 * q) };
const filmMix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
/* how high the rocket is, and how high the capsule (it rides in the nose, 21 above the fins, until the top) */
const filmRocketAlt = T => { const q = csClamp((T - FILM_LIFT) / (FILM_APEX - FILM_LIFT), 0, 1); return FILM_TOP * (q < 0.5 ? 2 * q * q : 1 - 2 * (1 - q) * (1 - q)) };
const filmCapAlt = T => T < FILM_APEX ? filmRocketAlt(T) + 21 : T < FILM_DROP ? FILM_TOP + 21 + 14 * Math.sin((T - FILM_APEX) / (FILM_DROP - FILM_APEX) * Math.PI / 2) : (FILM_TOP + 35) * (1 - filmSm((T - FILM_DROP) / (FILM_DOWN - FILM_DROP)));
const filmCam = a => a <= 20 ? 0 : a <= 80 ? (a - 20) * (a - 20) / 120 : a - 50;
function filmSky(p, cam, t) {
  const k = csClamp(cam / 850, 0, 1), top = k < 0.5 ? filmMix([70, 130, 200], [30, 60, 130], k * 2) : filmMix([30, 60, 130], [6, 10, 26], k * 2 - 1), bot = k < 0.5 ? filmMix([196, 224, 232], [120, 170, 220], k * 2) : filmMix([120, 170, 220], [20, 40, 84], k * 2 - 1);
  csSky(p, top, bot, 135);
  const st = csClamp((cam - 450) / 300, 0, 1); if (st > 0) { p.g.globalAlpha = st; csDrawStars(p, csStars(p, 80, 90, csLcg(9)), cam * 0.02, 90); p.g.globalAlpha = 1 }
  /* clouds hang at their own heights, so they pass on the way up and again on the way down */
  for (const [x0, h, w, v] of [[20, 88, 28, 4], [130, 74, 34, 2.5], [200, 94, 22, 3.2], [60, 190, 36, 3], [170, 250, 44, 2], [16, 330, 40, 4], [190, 390, 30, 3], [84, 460, 52, 2], [30, 560, 36, 3]]) {
    const y = 108 - h + cam, x = (x0 + t / 1000 * v) % 290 - 40; if (y < -8 || y > 140) continue; p.g.globalAlpha = h > 400 ? 0.6 : 0.95; p.r('#fff', x, y, w, 6); p.r('#fff', x + 6, y - 4, w - 14, 5); p.g.globalAlpha = 1 }
  /* from very high the ground is a round world */
  const r = filmSm((cam - 520) / 330); if (r > 0) { const base = 152 - 44 * r; for (let x = 0; x < 240; x++) { const h = base + Math.pow((x - 120) / 120, 2) * 16; p.r('#2f6bb0', x, h, 1, 135 - h); p.r('#8fd0ff', x, h, 1, 2) } for (const [x, y, w, h] of [[36, 12, 32, 6], [50, 19, 40, 8], [150, 10, 44, 6], [170, 17, 28, 9]]) p.r('#3f8a4a', x, base + y, w, h) }
}
/* the launch field: the same hills, roofs, grass and rail at the start and at the end */
function filmGround(p, cam) {
  if (cam > 70) return; const d = cam;
  for (let x = 0; x < 240; x++) { const h = 80 + Math.sin(x / 17) * 5 + Math.sin(x / 7) * 2 + d * 0.8; p.r('#5f9a4a', x, h, 1, 135 - h) }
  p.r('#4d8a3c', 0, 100 + d, 240, 35);
  for (const [x, c] of [[12, '#c4543c'], [30, '#8a6a3c'], [194, '#c4543c'], [214, '#3f78a8']]) { p.r('#e7d2a4', x, 93 + d, 12, 8); p.r(c, x - 1, 90 + d, 14, 4); p.r(c, x + 1, 88 + d, 10, 3); p.r('#6b4a2a', x + 5, 96 + d, 3, 5) }
  p.r('#9a968c', 96, 108 + d, 52, 6); p.r('#6a7480', 112, 58 + d, 2, 50); p.r('#6a7480', 109, 106 + d, 12, 3);
}
const filmNose = (p, x, y) => { p.r(CS_SOFT, x - 2, y - 4, 5, 4); p.r(CS_SOFT, x - 1, y - 6, 3, 3); p.r('#d4332f', x - 1, y - 3, 3, 4); p.r('#d4332f', x, y - 5, 1, 2) };
function filmBody(p, x, y, flame, t) {
  p.r(CS_SOFT, x - 2, y + 1, 5, 20); p.r('#f2f4f6', x - 1, y + 1, 3, 18); p.r('#c9d0d8', x + 1, y + 1, 1, 18); p.r('#d4332f', x - 1, y + 11, 3, 2);
  p.r(CS_SOFT, x - 5, y + 13, 4, 8); p.r('#d4332f', x - 4, y + 14, 2, 6); p.r(CS_SOFT, x + 2, y + 13, 4, 8); p.r('#a82420', x + 3, y + 14, 2, 6);
  if (flame > 0) { const w = Math.round(Math.sin(t / 45)); p.r('#e8541a', x - 1, y + 21, 3, 9 * flame + w); p.r('#f6a21c', x - 1, y + 21, 3, 6 * flame); p.r('#fff0a0', x, y + 21, 1, 3 * flame) }
}
/* the instrument capsule: (x, y) is the middle of its top edge */
function filmCapsule(p, x, y, t) { p.r(CS_OUT, x - 5, y - 1, 10, 10); p.r('#e8c86a', x - 4, y, 8, 8); p.r('#b9953f', x + 2, y, 2, 8); p.r('#7fc4e8', x - 2, y + 2, 3, 3); p.r((t / 260 | 0) % 2 ? '#ff6a5a' : '#7a2a24', x, y - 3, 2, 2) }
function filmRocketDraw(g, p, T) {
  const t = T, capA = filmCapAlt(T), cam = filmCam(Math.max(0, capA - 21 + 36 * filmSm((T - FILM_APEX) / 1400) * csClamp(capA / 320, 0, 1)));       // after the top the camera lets the package sit lower, so the whole chute shows
  filmSky(p, cam, t); filmGround(p, cam);
  const feet = a => 108 - (a - cam);                       // the screen line of something standing at height a
  /* the rocket: on the rail, climbing, then, emptied, falling away */
  const rA = T < FILM_APEX ? filmRocketAlt(T) : FILM_TOP - Math.pow((T - FILM_APEX) / 1000, 2) * 70, gone = Math.max(0, T - FILM_APEX) / 1000;
  const rx = 122 - gone * gone * 7, ry = feet(rA) - 21, burning = T >= FILM_LIFT - 250 && T < FILM_APEX - 900 ? 1 : T < FILM_APEX - 300 && T >= FILM_LIFT ? (FILM_APEX - 300 - T) / 600 : 0;
  if (T > FILM_LIFT && T < FILM_APEX + 1200) for (let j = 0; j < 26; j++) { const back = j * 95, at = T - back; if (at < FILM_LIFT || at > FILM_APEX - 900) continue; const y = feet(filmRocketAlt(at)) + 2; if (y > 135) continue; g.globalAlpha = Math.max(0, 0.6 - back / 3600); p.r('#f4f4f0', 121 - back / 420 + Math.sin(j * 2.3) * back / 700, y, 3 + back / 260, 5) } g.globalAlpha = 1;
  if (T >= FILM_LIFT - 250 && T < FILM_LIFT + 900) { const d = csClamp((T - FILM_LIFT + 250) / 700, 0, 1); for (let j = 0; j < 12; j++) { const sx = j % 2 ? 1 : -1; g.globalAlpha = (0.75 - (j >> 1) * 0.08) * (1 - csClamp((T - FILM_LIFT - 400) / 500, 0, 1)); p.r('#eceae2', 118 + sx * d * (4 + (j >> 1) * 7), 106 - (j % 3) * 3 + cam, 8, 5) } g.globalAlpha = 1 }
  if (T < FILM_LIFT - 250) { const u = T / (FILM_LIFT - 250), fx = 96 + u * 24; p.r('#6b4a2a', fx, 112, 122 - fx, 1); p.r((T / 60 | 0) % 2 ? '#fff0a0' : '#f6a21c', fx - 1, 111, 3, 3) }
  if (ry > -40 && ry < 150) { g.save(); g.translate(rx * 2, (ry + 10) * 2); g.rotate(-gone * gone * 0.9); g.translate(-rx * 2, -(ry + 10) * 2); filmBody(p, Math.round(rx), ry, burning, t); if (T < FILM_APEX) filmNose(p, Math.round(rx), ry); g.restore() }
  if (T >= FILM_APEX && gone < 1.6) filmNose(p, 122 + gone * 34, feet(FILM_TOP + 21) + gone * gone * 45 - gone * 26);        // the nose comes off and tumbles clear
  /* the package: out of the nose, a small chute, then the big one; it lands beside the rail */
  if (T >= FILM_APEX) {
    const down = filmSm((T - FILM_DROP) / (FILM_DOWN - FILM_DROP)), sway = Math.sin(T / 430) * 5 * csClamp((T - FILM_DROP) / 800, 0, 1) * (1 - down * down);
    const after = Math.max(0, T - FILM_DOWN), hop = after < 420 ? Math.sin(after / 420 * Math.PI) * 4 : 0;
    const cx = 122 + 28 * filmSm((T - FILM_APEX) / 2500) + sway, top = feet(capA) - 8 - hop;
    const q = csClamp((T - FILM_DROP + 100) / 800, 0, 1), open = q <= 0 ? 0 : 1 + 2.7 * Math.pow(q - 1, 3) + 1.7 * Math.pow(q - 1, 2), fold = filmSm(after / 900);
    if (T > FILM_APEX + 150 && open < 0.35) { const dy = top - 14; p.r(CS_OUT, cx - 4, dy - 1, 8, 4); p.r('#e8541a', cx - 3, dy, 6, 2); p.r(CS_SOFT, cx - 2, dy + 3, 1, 11); p.r(CS_SOFT, cx + 2, dy + 3, 1, 11) }
    if (open > 0.05) { const w = Math.max(4, Math.round(22 * open * (1 - fold * 0.35))), chy = top - 30 * Math.min(1, open) + fold * 34; filmChute(g, p, cx + sway * 0.5 + fold * 22, chy, w, cx, top) }
    if (T < FILM_APEX + 450) { const d = (T - FILM_APEX) / 450; g.globalAlpha = 0.8 * (1 - d); for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4; p.r('#fff', cx + Math.cos(a) * d * 14, top + 4 + Math.sin(a) * d * 14, 3, 3) } g.globalAlpha = 1 }
    filmCapsule(p, cx, top, t);
    if (after > 0 && after < 700) { const d = after / 700; g.globalAlpha = 0.8 * (1 - d); for (let j = 0; j < 8; j++) p.r('#d8cfae', cx + (j % 2 ? 1 : -1) * (5 + d * (6 + (j >> 1) * 5)), 106 - (j % 3) * 2, 5, 3); g.globalAlpha = 1 }
  }
  /* the watchers: the same seven, waving at the start, jumping at lift-off, running to the package at the end */
  if (cam <= 40) { const run = filmSm((T - FILM_DOWN - 250) / 1700), home = T > FILM_DOWN - 1000, cheer = (T > FILM_LIFT - 250 && !home) || T > FILM_DOWN + 1900;
    filmCrowd(p, t, FILM_FOLK.map(([x, y, c], j) => [x + ((j < 3 ? 112 + j * 9 : 164 + (j - 3) * 9) - x) * run, y + cam, c]), cheer) }
  /* height, read off the package */
  const hud = Math.min(csClamp((T - FILM_LIFT - 500) / 500, 0, 1), csClamp((FILM_DOWN - 200 - T) / 600, 0, 1));
  if (hud > 0) { g.globalAlpha = 0.45 * hud; p.r('#05101c', 8, 8, 56, 14); g.globalAlpha = hud; g.fillStyle = '#7fe8c4'; g.font = 'bold 12px monospace'; g.fillText('ALT ' + Math.round(capA / 10) + ' km', 24, 35); g.globalAlpha = 1 }
}
const FILM_SND = (f, ...a) => { try { if (typeof window[f] === 'function') window[f](...a) } catch (e) { } };
const FILMS = {          // the standard for every film is docs/FILMS.md
  rocket: { name: 'Sounding rocket', sub: 'The first readings of the upper air', len: 16000, draw: filmRocketDraw,
    cues: [[FILM_LIFT - 960, () => { if (typeof sndLaunch === 'function') sndLaunch('sounding', 6000) }], [FILM_LIFT + 150, () => { if (typeof sndCheer === 'function') sndCheer(2, 1.8) }], [FILM_DROP, () => { if (typeof sndChute === 'function') sndChute() }],
      [FILM_DOWN, () => { if (typeof sndThud === 'function') sndThud() }], [FILM_DOWN + 1500, () => { if (typeof sndCheer === 'function') sndCheer(3, 2) }]] }
};
const filmLen = id => FILMS[id].len;
/* the film at T ms onto g (480x270): the name comes up once the package is down */
function filmRender(g, id, T) {
  const F = FILMS[id], total = F.len;
  g.globalAlpha = 1; g.imageSmoothingEnabled = false; g.fillStyle = '#000'; g.fillRect(0, 0, CS_W, CS_H); F.draw(g, csPainter(g), T); g.globalAlpha = 1;
  const a = csClamp((T - (total - 2600)) / 600, 0, 1);
  if (a > 0) { g.globalAlpha = 0.6 * a; g.fillStyle = '#05101c'; g.fillRect(16, 14, 300, 44); g.globalAlpha = a; g.fillStyle = '#7fe8c4'; g.fillRect(16, 14, 3, 44); g.font = 'bold 15px monospace'; g.fillText((F.title ? F.title(CS.info) : i18n(F.name)).toUpperCase(), 28, 32); g.fillStyle = '#c8d6ee'; g.font = '11px monospace'; g.fillText(F.line ? F.line(CS.info) : i18n(F.sub), 28, 49); g.globalAlpha = 1 }
  const black = Math.max(csClamp(1 - T / 500, 0, 1), csClamp((T - (total - 700)) / 700, 0, 1));
  if (black > 0) { g.globalAlpha = black; g.fillStyle = '#000'; g.fillRect(0, 0, CS_W, CS_H); g.globalAlpha = 1 }
}
