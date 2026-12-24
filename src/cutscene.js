/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   cutscene.js — v0.55 (#290): the colony launch as a short film (display only: no random numbers, nothing stored in the world).
   When the village's own colony ship lifts off, a full-window overlay plays four scenes of about three seconds each (ignition, ascent, arrival, planting the flag), about 13 seconds in all.
   The game is paused while it plays and goes back to its old speed afterwards (if it was paused already, it stays paused). Space skips it. Clicks and touches do NOT skip, and every other
   key is held back until it ends. A launch loaded from a save, or one that happened while the browser was in the background, is not replayed (the same rule as launchart.js).
   The pictures are drawn on a 480x270 canvas in 2x2 pixels, the way the game draws, then shown as large as the window allows.
   csRender(g, T, info) draws the film at T milliseconds onto any 480x270 canvas (the tests and screenshots use it); csFrame(w, now) is called once a frame by the main loop.
   ========================================================================== */
const CS_OUT = '#2b3140', CS_SOFT = '#4a5366', CS_W = 480, CS_H = 270;
const CS_LEN = [3200, 3200, 3000, 3600], CS_START = [0, 3200, 6400, 9400], CS_TOTAL = 13000, CS_FADE = 450;
const CS_BODY = {
  moon: { key: 'moon', label: 'THE MOON', g1: '#9a9aa6', g2: '#7c7c88', rim: '#aaaab6', rk1: '#b6b6c2', rk2: '#8e8e9a', rkHi: '#d6d6e0', rkSh: '#2b3140', top: [2, 4, 10], bot: [16, 24, 42], stars: 60, sun: ['#fffdf0', '#fff6d0', '#ffffff'] },
  mars: { key: 'mars', label: 'MARS', g1: '#bd6a40', g2: '#8e4a2c', rim: '#cf7c4e', rk1: '#d08a5a', rk2: '#a05a34', rkHi: '#e8a878', rkSh: '#5a2a1a', top: [205, 115, 80], bot: [240, 180, 120], stars: 18, sun: ['#ffe9a0', '#ffd36a', '#fff4c8'] },
  ice: { key: 'ice', label: 'AN ICE MOON', g1: '#c8d8e6', g2: '#9db4c8', rim: '#dce8f2', rk1: '#e2eef8', rk2: '#b0c6d8', rkHi: '#ffffff', rkSh: '#5a6f84', top: [10, 20, 36], bot: [58, 90, 122], stars: 40, sun: ['#f0f8ff', '#dff0ff', '#ffffff'] }
};
const csBody = b => !b || /moon of/.test(b) ? CS_BODY.ice : /mars/i.test(b) ? CS_BODY.mars : /moon/i.test(b) ? CS_BODY.moon : CS_BODY.ice;
const CS = { on: false, w: null, seen: new Set(), prev: 0, t0: 0, info: null, el: null, cv: null, g: null, eat: false, cache: null, tmpA: null, tmpB: null, hold: false, lastInput: performance.now(), veil: null };
const CS_AWAY = 120000;
for (const ev of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(ev, () => { CS.lastInput = performance.now() }, { capture: true, passive: true });
const csClamp = (x, a, b) => Math.max(a, Math.min(b, x));
function csPainter(g) {
  const p = { g, r(c, x, y, w, h) { g.fillStyle = c; g.fillRect(Math.round(x) * 2, Math.round(y) * 2, Math.round(w) * 2, Math.round(h) * 2) },
    disc(c, cx, cy, rad) { for (let y = -rad; y <= rad; y++) { const w = Math.round(Math.sqrt(rad * rad - y * y)); p.r(c, cx - w, cy + y, w * 2 + 1, 1) } } };
  return p;
}
const csCanvas = () => { const c = document.createElement('canvas'); c.width = CS_W; c.height = CS_H; return c };
function csLcg(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 } }
function csSky(p, top, bot, h) { for (let y = 0; y < h; y++) { const t = y / h; p.r(`rgb(${Math.round(top[0] + (bot[0] - top[0]) * t)},${Math.round(top[1] + (bot[1] - top[1]) * t)},${Math.round(top[2] + (bot[2] - top[2]) * t)})`, 0, y, 240, 1) } }
function csStars(p, n, ymax, rnd) { const out = []; for (let i = 0; i < n; i++) { const x = rnd() * 240, y = rnd() * ymax, b = rnd(); out.push({ x, y, b }) } return out }
function csDrawStars(p, list, dy, ymax) { for (const s of list) { const y = (s.y + dy) % ymax; p.r(s.b > 0.85 ? '#fff' : '#9fb4d8', s.x, y, s.b > 0.94 ? 2 : 1, s.b > 0.94 ? 2 : 1) } }
function csRocket(p, x, y, flame, t) {          // the cartoon rocket, a little lighter than the first round (the same on the pad and in the ascent)
  const L = x - 4, O = CS_SOFT;
  p.r(O, L - 1, y + 8, 11, 32); p.r(O, L + 1, y, 7, 9); p.r(O, L + 2, y - 3, 5, 4); p.r(O, L + 3, y - 5, 3, 3);
  p.r('#f2f4f6', L, y + 8, 9, 32); p.r('#c9d0d8', L + 6, y + 8, 3, 32); p.r('#ffffff', L + 1, y + 8, 2, 32);
  p.r('#d4332f', L + 1, y, 7, 8); p.r('#ff6a5a', L + 2, y, 2, 7); p.r('#a82420', L + 6, y, 2, 8); p.r('#d4332f', L + 2, y - 3, 5, 3); p.r('#d4332f', L + 3, y - 4, 3, 2);
  p.r('#d4332f', L, y + 25, 9, 2);
  p.r(O, L + 2, y + 16, 5, 5); p.r('#7fc4e8', L + 3, y + 17, 3, 3); p.r('#d8f4ff', L + 3, y + 17, 1, 1);
  p.r(O, L - 5, y + 28, 6, 13); p.r('#d4332f', L - 4, y + 29, 4, 11); p.r('#ff6a5a', L - 4, y + 29, 1, 9); p.r(O, L + 8, y + 28, 6, 13); p.r('#a82420', L + 9, y + 29, 4, 11);
  p.r(O, L + 1, y + 40, 7, 2); p.r('#6a7480', L + 2, y + 40, 5, 1);
  if (flame > 0) { const f = flame, w = Math.sin(t / 60); p.r('#e8541a', L + 1, y + 42, 7, 8 * f + w); p.r('#f6a21c', L + 2, y + 42, 5, 6 * f); p.r('#fff0a0', L + 3, y + 42, 3, 4 * f); p.r('#e8541a', L + 3, y + 42 + 8 * f, 3, 3 * f) }
}
function csPerson(p, x, y, c, arms) {
  p.r(CS_OUT, x - 1, y - 8, 5, 5); p.r('#f0c8a0', x, y - 7, 3, 3); p.r(c, x - 1, y - 4, 5, 5); p.r(CS_OUT, x, y + 1, 2, 2); p.r(CS_OUT, x + 2, y + 1, 2, 2);
  if (arms) { p.r('#f0c8a0', x - 2, y - 9, 1, 4); p.r('#f0c8a0', x + 4, y - 9, 1, 4) }
}
function csAstro(p, x, y, wave) {
  p.r('#f2f4f6', x - 3, y - 18, 8, 8); p.r('#3a3f4c', x - 2, y - 16, 6, 4); p.r('#7fc4e8', x - 1, y - 15, 4, 2);
  p.r('#f2f4f6', x - 4, y - 10, 10, 11); p.r('#c9d0d8', x + 3, y - 10, 3, 11); p.r('#d4332f', x - 2, y - 7, 2, 2);
  p.r('#f2f4f6', x - 3, y + 1, 3, 6); p.r('#f2f4f6', x + 1, y + 1, 3, 6); p.r('#8e8e9a', x - 3, y + 6, 3, 1); p.r('#8e8e9a', x + 1, y + 6, 3, 1);
  p.r('#f2f4f6', x + 6, y - 9 - (wave ? 6 : 0), 2, 7);
}
function csRocks(p, pal, n, y0, span) {
  for (let i = 0; i < n; i++) { const x = (i * 53 + 11) % 236, y = y0 + (i * 29) % span, s = 1 + (i % 4); p.r(pal.rkSh, x - 1, y - 1, s + 2, s + 1); p.r(i % 3 ? pal.rk1 : pal.rk2, x, y - 1, s + 1, s); p.r(pal.rkHi, x, y - 1, 1, 1) }
}
/* the still parts of each scene are drawn once per world body and kept */
function csCacheFor(pal) {
  if (CS.cache && CS.cache.key === pal.key) return CS.cache;
  const C = { key: pal.key, bg: [], stars2: null };
  // 1 Ignition: hills, small plain buildings on the same flat ground as the pad, a concrete apron, the pad tower
  { const c = csCanvas(), p = csPainter(c.getContext('2d'));
    csSky(p, [70, 130, 200], [190, 220, 230], 135);
    p.r('#fff', 30, 20, 26, 6); p.r('#fff', 22, 24, 18, 5); p.r('#fff', 150, 34, 30, 6); p.r('#fff', 160, 30, 16, 5);
    for (let x = 0; x < 240; x++) { const h = 78 + Math.sin(x / 17) * 5 + Math.sin(x / 7) * 2; p.r('#5f9a4a', x, h, 1, 135 - h) }
    p.r('#4d8a3c', 0, 100, 240, 35);
    const bz = 110;
    p.r('#e1e5ea', 14, bz - 9, 26, 9); p.r('#b9c1ca', 14, bz - 9, 26, 2); p.r(CS_OUT, 24, bz - 5, 6, 5);
    p.r('#e1e5ea', 172, bz - 11, 20, 11); for (const x of [175, 181, 187]) p.r('#7fc4e8', x, bz - 7, 3, 2); p.r('#c9d0d8', 182, bz - 19, 1, 8); p.r('#d4332f', 181, bz - 20, 3, 1);
    p.r('#e1e5ea', 204, bz - 7, 16, 7); p.r('#b9c1ca', 204, bz - 7, 16, 2);
    p.r('#9a968c', 0, 112, 240, 23); p.r('#aaa69c', 0, 112, 240, 1);
    p.r('#8f8a80', 84, 108, 44, 5); p.r('#6f6a62', 84, 108, 44, 1);
    p.r('#6a7480', 118, 56, 3, 54); for (let j = 0; j < 8; j++) p.r('#6a7480', 113, 60 + j * 6, 8, 1); p.r('#6a7480', 111, 57, 11, 2);
    C.bg[0] = c }
  // 2 Ascent: night sky only (the stars and the planet move)
  { const c = csCanvas(), p = csPainter(c.getContext('2d')); csSky(p, [38, 64, 130], [8, 14, 40], 135); C.bg[1] = c;
    C.stars2 = csStars(p, 70, 90, csLcg(11)) }
  // 3 Arrival: black sky, stars, Earth, the ground and its rocks
  { const c = csCanvas(), p = csPainter(c.getContext('2d')), g = c.getContext('2d');
    p.r('#05070f', 0, 0, 240, 135); csDrawStars(p, csStars(p, 90, 100, csLcg(23)), 0, 100);
    p.disc('#2f6bb0', 184, 28, 15); p.r('#6fb2ee', 176, 20, 10, 5); p.r('#3f8a4a', 178, 28, 11, 7); p.r('#3f8a4a', 186, 24, 6, 4); p.r('#f2f6fa', 190, 32, 8, 3); p.r('#f2f6fa', 172, 34, 5, 2);
    g.globalAlpha = 0.25; p.r('#05070f', 186, 14, 12, 30); g.globalAlpha = 1;
    for (let x = 0; x < 240; x++) { const h = 100 + Math.sin(x / 11) * 3 + Math.sin(x / 4) * 1.2; p.r(pal.g1, x, h, 1, 135 - h); p.r(pal.g2, x, h + 8, 1, 135) }
    csRocks(p, pal, 30, 104, 28);
    C.bg[2] = c }
  // 4 The flag: the sky of that world, its sun, its ground, a little base module and the flag pole
  { const c = csCanvas(), p = csPainter(c.getContext('2d'));
    csSky(p, pal.top, pal.bot, 135); csDrawStars(p, csStars(p, pal.stars, 40, csLcg(37)), 0, 40);
    p.disc(pal.sun[0], 186, 26, 16); p.disc(pal.sun[1], 186, 26, 13); p.disc(pal.sun[2], 181, 21, 4);
    for (let x = 0; x < 240; x++) { const h = 96 + Math.sin(x / 9) * 4 + Math.sin(x / 3); p.r(pal.g1, x, h, 1, 135 - h); p.r(pal.g2, x, h + 11, 1, 135) }
    p.r(pal.rim, 0, 100, 240, 3);
    csRocks(p, pal, 40, 104, 26);
    p.r(CS_OUT, 214, 84, 14, 10); p.r('#e8e0c0', 215, 85, 12, 6); p.r(CS_OUT, 213, 94, 1, 5); p.r(CS_OUT, 228, 94, 1, 5);
    p.r(CS_OUT, 60, 36, 3, 64); p.r('#ffe08a', 59, 34, 5, 4);
    C.bg[3] = c }
  CS.cache = C; return C;
}
const csEase = x => 1 - (1 - csClamp(x, 0, 1)) * (1 - csClamp(x, 0, 1));
/* one scene at t ms into it, drawn on its own canvas g (480x270) */
function csScene(g, i, t, pal, info, C) {
  const p = csPainter(g), u = csClamp(t / CS_LEN[i], 0, 1);
  g.globalAlpha = 1; g.drawImage(C.bg[i], 0, 0);
  if (i === 0) {
    const flame = csClamp((u - 0.12) / 0.5, 0, 1) * 0.9 + (u > 0.7 ? 0.35 : 0), lift = u > 0.78 ? Math.pow((u - 0.78) / 0.22, 2) * 12 : 0, shake = u > 0.4 && u < 0.78 ? ((t / 45) % 2 < 1 ? 0.5 : -0.5) : 0;
    const glow = csClamp((u - 0.1) / 0.3, 0, 1); g.globalAlpha = 0.5 * glow; p.r('#f6a21c', 97, 111, 16, 3); p.r('#e8541a', 100, 110, 10, 3); g.globalAlpha = 1;
    csRocket(p, 105 + shake, 66 - lift, flame, t);
    const k = csClamp((u - 0.15) / 0.7, 0, 1);
    for (let j = 0; j < 14; j++) { const sx = j < 7 ? -1 : 1, d = (j % 7) * 7; g.globalAlpha = 0.3 * csClamp(k * 2, 0, 1) * (1 - 0.35 * k); p.r('#eae6de', 105 + sx * (8 + d * (0.35 + 0.8 * k)), 104 - (j % 3) * 3 - k * 3, 9 + j % 4 * 2, 6 + j % 3 * 2) } g.globalAlpha = 1;
    [[30, 126, '#c4543c'], [44, 128, '#3f78a8'], [58, 126, '#e0a458'], [170, 128, '#c4543c'], [184, 126, '#6a9a3c'], [198, 128, '#3f78a8']].forEach(([x, y, c], j) => csPerson(p, x, y, c, ((Math.floor(t / 320) + j) % 2) === 0))
  } else if (i === 1) {
    csDrawStars(p, C.stars2, t * 0.018, 90);
    const sink = u * 8; for (let x = -20; x < 260; x++) { const h = 124 + Math.pow((x - 120) / 120, 2) * 10 + sink; p.r('#2f6bb0', x, h, 1, 135 - h); p.r('#6fb2ee', x, h, 1, 2) }
    for (let j = 0; j < 26; j++) { const dy = (j * 2.2 + t * 0.045) % 58, a = 1 - dy / 58; g.globalAlpha = 0.7 * a; p.r('#f0f0ec', 117 - (j % 3), 74 + dy, 7 + dy * 0.36, 5) } g.globalAlpha = 1;
    csRocket(p, 120, 24, 1.2, t);
    const HUD = (x, y, w, h) => { g.globalAlpha = 0.5; p.r('#05101c', x, y, w, h); g.globalAlpha = 1; for (const [a, b, c, d] of [[x, y, w, 1], [x, y + h - 1, w, 1], [x, y, 1, h], [x + w - 1, y, 1, h]]) p.r('#7fe8c4', a, b, c, d) };
    HUD(6, 6, 66, 36); HUD(168, 6, 66, 26);
    const sec = 41 + Math.floor(u * 90), alt = Math.round(12 + u * 118), spd = (0.8 + u * 3.2).toFixed(1);
    g.fillStyle = '#7fe8c4'; g.font = 'bold 11px monospace';
    g.fillText('T+ ' + String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0'), 22, 32); g.fillText('ALT ' + String(alt).padStart(3, ' ') + ' km', 22, 50); g.fillText('SPD ' + spd + ' km/s', 22, 68);
    g.fillText('FUEL', 346, 28); p.r('#143a2c', 194, 10, 34, 5); p.r('#7fe8c4', 195, 11, Math.round(32 * (1 - u * 0.65)), 3);
    g.fillText('STAGE ' + (u > 0.62 ? 2 : 1), 346, 48)
  } else if (i === 2) {
    const lx = 108, down = csEase(u / 0.78), ly = Math.round(-48 + down * (64 + 48)), fl = u < 0.7 ? 1 : csClamp((0.84 - u) / 0.14, 0, 1);
    const k = csClamp((u - 0.55) / 0.45, 0, 1); g.globalAlpha = 0.5 * k; for (let j = 0; j < 10; j++) p.r('#d4d4dc', lx + (-30 + j * 7 + (j % 2) * 3) * (0.5 + 0.9 * k), 100 - (j % 3) * 2, 8, 3); g.globalAlpha = 1;
    p.r(CS_OUT, lx - 10, ly - 1, 22, 18); p.r('#e8e0c0', lx - 9, ly, 20, 14); p.r('#c9a85a', lx - 9, ly + 10, 20, 4); p.r('#7fc4e8', lx - 3, ly + 3, 7, 5);
    p.r(CS_OUT, lx - 14, ly + 16, 3, 22); p.r(CS_OUT, lx + 13, ly + 16, 3, 22); p.r(CS_OUT, lx - 18, ly + 36, 9, 2); p.r(CS_OUT, lx + 11, ly + 36, 9, 2);
    if (fl > 0) { const w = 1 + 0.2 * Math.sin(t / 50); p.r('#e8541a', lx - 4, ly + 15, 10, 8 * fl * w); p.r('#f6a21c', lx - 2, ly + 15, 6, 12 * fl * w); p.r('#fff0a0', lx, ly + 15, 2, 6 * fl * w) }
  } else {
    const flagX = 63, amp = csClamp(0.4 + u * 1.4, 0, 1.1);
    p.r(CS_OUT, flagX, 38, 34, 23);
    for (let x = 0; x < 32; x++) { const w = Math.round(Math.sin(x / 5 - t / 170) * amp); p.r('#3f78a8', 64 + x, 39 + w, 1, 21); p.r('#5f98c8', 64 + x, 39 + w, 1, 2) }
    const ew = Math.round(Math.sin(18 / 5 - t / 170) * amp);          // the emblem: a little house with a sun-yellow roof line, riding the wave
    p.r('#e7d2a4', 73, 46 + ew, 13, 8); p.r('#c4543c', 71, 43 + ew, 17, 4); p.r('#c4543c', 73, 41 + ew, 13, 3); p.r('#6b4a2a', 79, 50 + ew, 3, 4); p.r('#f0c040', 67, 57 + ew, 24, 2);
    [[112, 108], [136, 112], [160, 108]].forEach(([x, y], j) => csAstro(p, x, y, (Math.floor(t / 380) + j) % 2 === 1));
    const a = csClamp((t - 700) / 600, 0, 1);
    if (a > 0 && info) { g.globalAlpha = 0.55 * a; g.fillStyle = '#05101c'; g.fillRect(16, 216, 300, 40); g.globalAlpha = a; g.fillStyle = '#7fe8c4'; g.fillRect(16, 216, 3, 40); g.font = 'bold 15px monospace'; g.fillText(String(info.name || '').toUpperCase(), 28, 233); g.fillStyle = '#9fb4d8'; g.font = '11px monospace'; g.fillText(pal.label, 28, 250); g.globalAlpha = 1 }
  }
  g.globalAlpha = 1;
}
/* the whole film at T ms onto g (480x270), with the cross-fades between scenes and the fade in and out */
function csRender(g, T, info) {
  const pal = csBody(info && info.body), C = csCacheFor(pal);
  if (!CS.tmpA) { CS.tmpA = csCanvas(); CS.tmpB = csCanvas() }
  let i = 0; while (i < 3 && T >= CS_START[i + 1]) i++;
  const t = T - CS_START[i], gA = CS.tmpA.getContext('2d'), gB = CS.tmpB.getContext('2d');
  g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, CS_W, CS_H);
  if (i > 0 && t < CS_FADE) { csScene(gB, i - 1, CS_LEN[i - 1], pal, info, C); g.drawImage(CS.tmpB, 0, 0); csScene(gA, i, t, pal, info, C); g.globalAlpha = t / CS_FADE; g.drawImage(CS.tmpA, 0, 0); g.globalAlpha = 1 }
  else { csScene(gA, i, t, pal, info, C); g.drawImage(CS.tmpA, 0, 0) }
  const fin = csClamp(1 - T / 500, 0, 1), fout = csClamp((T - (CS_TOTAL - 700)) / 700, 0, 1), black = Math.max(fin, fout);
  if (black > 0) { g.globalAlpha = black; g.fillStyle = '#000'; g.fillRect(0, 0, CS_W, CS_H); g.globalAlpha = 1 }
}
/* ---------- playing it in the game ---------- */
function csBegin(w, L, now, which, film) {
  const S = w.space, col = which || (S.colonies && S.colonies.length ? S.colonies[S.colonies.length - 1] : null);
  CS.info = { name: col ? col.name : 'The colony', body: col ? col.body || S.body : S.body };
  CS.film = film || null; CS.cue = 0; CS.total = film ? filmLen(film) : CS_TOTAL;
  CS.prev = speed; setSpeed(0);
  const el = document.createElement('div'); el.id = 'csOv';
  el.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#000;display:flex;align-items:center;justify-content:center;touch-action:none;user-select:none;-webkit-user-select:none;cursor:default';
  const cv = document.createElement('canvas'); cv.width = CS_W; cv.height = CS_H; cv.style.cssText = 'width:min(100vw,177.78vh);height:min(56.25vw,100vh);image-rendering:pixelated;image-rendering:crisp-edges;display:block';
  el.appendChild(cv);
  if (typeof matchMedia === 'function' && matchMedia('(any-hover:hover)').matches) { const h = document.createElement('div'); h.textContent = i18n('Space to skip'); h.style.cssText = 'position:absolute;right:14px;bottom:10px;font:12px monospace;color:#7fe8c4;opacity:.45;letter-spacing:.06em'; el.appendChild(h) }
  for (const ev of ['pointerdown', 'pointerup', 'click', 'dblclick', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'wheel', 'contextmenu']) el.addEventListener(ev, e => { if (CS.hold && ev !== 'wheel' && ev !== 'contextmenu') { e.stopPropagation(); return } e.preventDefault(); e.stopPropagation() }, { passive: false });
  document.body.appendChild(el); CS.el = el; CS.cv = cv; CS.g = cv.getContext('2d'); CS.g.imageSmoothingEnabled = false; CS.t0 = now; CS.on = true; CS.landed = false; CS.hold = false;
  /* v0.56 (#371): nobody at the game (tab hidden, or no input for two minutes): the film waits on a still with a play button */
  if (!which && (document.hidden || performance.now() - CS.lastInput > CS_AWAY)) {
    CS.hold = true; csDraw(1900); const sk = el.children[1]; if (sk) sk.style.display = 'none';
    const v = CS.veil = document.createElement('div'); v.id = 'csHold'; v.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding-top:18vh;gap:14px;cursor:pointer;background:rgba(0,0,0,.35);color:#ffe9a0;font:bold 26px sans-serif;text-align:center';
    v.innerHTML = '<div></div><button aria-label="Play" style="width:72px;height:72px;border-radius:50%;font-size:28px;cursor:pointer">▶</button>'; v.firstChild.textContent = CS.film ? i18n(FILMS[CS.film].name) : i18n('{name} sets off', { name: CS.info.name });
    v.addEventListener('click', csPlay); el.appendChild(v); v.lastChild.focus();
  }
}
const csDraw = T => CS.film ? filmRender(CS.g, CS.film, T) : csRender(CS.g, T, CS.info);
function csPlay() { if (!CS.on || !CS.hold) return; CS.hold = false; CS.t0 = performance.now(); if (CS.veil) CS.veil.remove(); CS.veil = null; const sk = CS.el.children[1]; if (sk) sk.style.display = '' }
function csEnd(restore) {
  if (CS.el && CS.el.parentNode) CS.el.parentNode.removeChild(CS.el);
  CS.el = CS.cv = CS.g = null; CS.on = false;
  if (restore && CS.prev > 0 && typeof speed !== 'undefined' && speed === 0) setSpeed(CS.prev);
}
function csFrame(w, now) {
  if (!w) return;
  if (CS.w !== w) { if (CS.on) csEnd(false); CS.w = w; CS.seen = new Set(); const S0 = w.space; if (S0 && S0.l) for (const L of S0.l) CS.seen.add(L.k + ':' + L.tick) }          // a world just loaded: what already happened is not replayed
  if (!CS.on) {
    const S = w.space; if (!S || !S.l || !S.l.length) return;
    for (const L of S.l) {
      const key = L.k + ':' + L.tick; if (CS.seen.has(key)) continue; CS.seen.add(key);
      if ((L.k === 'colony' || FILMS[L.k]) && w.tick - L.tick <= CFG.TPD * (speed >= 100 ? 8 : 1.5)) { csBegin(w, L, now, null, FILMS[L.k] ? L.k : null); break }       /* v0.57: missions that have a film */
    }
  }
  if (!CS.on || CS.hold) return;
  const T = Math.max(0, now - CS.t0); if (T >= CS.total) { csEnd(true); return }
  if (!CS.film && !CS.landed && T >= CS_START[2]) { CS.landed = true; if (typeof sndLanding === 'function') { try { sndLanding() } catch (e) { } } }       // v0.55 (#361): the touch-down sound at the arrival scene
  if (CS.film) for (const [at, fn] of FILMS[CS.film].cues || []) if (T >= at && (CS.cue || 0) < at) { CS.cue = at; try { fn() } catch (e) { } }       // v0.57: a film's sounds
  csDraw(T);
}
/* Space skips; while it plays every other key is held back, and a held Space does not pause the game when the film ends under it */
addEventListener('keydown', e => {
  if (!CS.on && !CS.eat) return;
  if (e.code === 'Space') { e.preventDefault(); e.stopImmediatePropagation(); CS.eat = true; if (CS.on) { if (CS.hold) csPlay(); else csEnd(true) } return }
  if (CS.hold && e.code === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); csPlay(); return }
  if (CS.on && !e.ctrlKey && !e.metaKey && !e.altKey) e.stopImmediatePropagation();
}, true);
addEventListener('keyup', e => { if (e.code === 'Space') CS.eat = false; }, true);
/* v0.56 (#371): watch a colony's film again */
function csReplay(w, col) { if (!CS.on) csBegin(w, null, performance.now(), col) }
function csAbort() { if (CS.on) csEnd(true) }
