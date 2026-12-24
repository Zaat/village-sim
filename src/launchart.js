/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   launchart.js — v0.48: how the space programme looks (display only: no random numbers, nothing stored in the world).
   The simulation (space.js) keeps a short list of launches in w.space.l: what flew, where, and at which tick. This file watches that list and, when a NEW launch appears (within a day and a half
   of the world's clock), plays it once: a flash and smoke on the pad, a rocket that climbs with a flame and a trail of smoke that spreads and thins, and a lit pad when the village has no
   launch site yet. It never pauses play and it is shorter at higher speeds. A launch loaded from a save, or one that happened while the browser was in the background, is not replayed.
   The orbital station shows as a slow light crossing the evening and morning sky. launchLive(id) tells the launch site's art that its rocket is away.
   ========================================================================== */
const LAUNCH_KIND = { rocket: 'small', satellite: 'medium', crew: 'large', station: 'large', probe: 'medium', colony: 'huge', supply: 'medium' };
const LAUNCH_LOOK = {           // body width, body height: the same cartoon rocket at four sizes (v0.55: red nose, soft outline, porthole, red band and fins, as in the cutscene)
  small: { w: 3, h: 15 }, medium: { w: 5, h: 24 }, large: { w: 7, h: 34 }, huge: { w: 7, h: 38 }
};
const launchDur = sp => sp === undefined || sp <= 1 ? 9000 : sp <= 3 ? 6500 : sp <= 10 ? 4500 : 3000;
function launchStep(w, now) {
  const T = R.lau || (R.lau = { w: null, seen: new Set(), run: [] }), S = w.space;
  if (T.w !== w) { T.w = w; T.seen = new Set(); T.run = []; T.sup = new Map(); if (S && S.l) for (const L of S.l) T.seen.add(L.k + ':' + L.tick); supplyNew(T, w) }          // a world just loaded: what already happened is not replayed
  /* v0.57: a supply ship leaving for a colony is seen too (read off the colony's own count of what was sent; nothing is added to the world) */
  if (supplyNew(T, w) && R.speed < 30) T.run.push({ L: Object.assign({ k: 'supply', tick: w.tick }, launchSpot(w)), t0: now, dur: launchDur(R.speed) });
  if (!S || !S.l || !S.l.length) { T.run = T.run.filter(r => now - r.t0 < r.dur * 1.45); return T.run }
  for (const L of S.l) {
    const key = L.k + ':' + L.tick; if (T.seen.has(key)) continue; T.seen.add(key);
    if (w.tick - L.tick <= CFG.TPD * (R.speed >= 100 ? 8 : 1.5) && !(R.speed >= 100 && (L.k === 'rocket' || L.k === 'satellite'))) T.run.push({ L, t0: now, dur: launchDur(R.speed) });       // v0.49 (#289): the big launches (crew, station, probe, colony ship) play at any speed, in real time; the two small ones are skipped only at 100x and above
  }
  T.run = T.run.filter(r => now - r.t0 < r.dur * 1.45); return T.run;
}
function supplyNew(T, w) {
  let went = false; for (const c of (w.space && w.space.colonies) || []) { const n = (c.sent || 0) + (c.sentParts || 0), was = T.sup.get(c.id); if (was !== undefined && n > was) went = true; T.sup.set(c.id, n) }
  return went;
}
const launchLive = id => !!(id != null && R.lau && R.lau.run.some(r => r.L.b === id));
const climb = s => 700 * Math.pow(Math.max(0, s), 2.1);              // world pixels above the pad after s (0 to 1) of the climb
const lh = (a, b) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 };          // display-only hash, 0 to 1
/* v0.55: pixel-art smoke. A puff is a little cartoon cloud (a few round lobes, a soft outline, light from the top left, a darker underside), drawn once into a small sprite and cached;
   it fades by turning into dither (every pixel, then every other, then one in four) instead of going see-through, so the smoke stays crisp pixel art. tint 0 grey-white, 1 warm, 2 hot. */
const PUFF = new Map(), PUFF_LOBES = [[[0, 0, 1], [-.6, .3, .62], [.62, .25, .58], [.05, -.55, .6]], [[0, 0, 1], [.55, .35, .66], [-.5, .1, .55], [-.1, -.5, .5], [.1, .55, .5]], [[0, .05, 1], [-.65, .25, .6], [.3, -.5, .62], [.7, .3, .5]], [[0, 0, .95], [-.5, -.35, .62], [.55, -.25, .6], [-.2, .55, .55], [.6, .5, .45]]];
const PUFF_COL = ['#ffffff', '#f1f3f3', '#d6dce1', '#b4bdc7'], PUFF_WARM = ['#fff8e6', '#f6e8cc', '#e8cfa8', '#c8ad92'], PUFF_HOT = ['#fffbe0', '#ffeaa8', '#ffc468', '#e39a52'];
function puffSprite(r, v, dl, tint) {
  const key = r + ':' + v + ':' + dl + ':' + tint, hit = PUFF.get(key); if (hit) return hit;
  const W = Math.ceil(r * 3.1) + 3, c0 = W / 2, lobes = PUFF_LOBES[v], own = new Int8Array(W * W).fill(-1), cols = tint === 2 ? PUFF_HOT : tint === 1 ? PUFF_WARM : PUFF_COL;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { let best = -1, bd = 9; for (let i = 0; i < lobes.length; i++) { const L = lobes[i], lr = Math.max(1.5, L[2] * r), dx = x + .5 - c0 - L[0] * r, dy = y + .5 - c0 - L[1] * r, d = Math.hypot(dx, dy) / lr; if (d <= 1 && d < bd) { bd = d; best = i } } own[y * W + x] = best }
  const cv = document.createElement('canvas'); cv.width = cv.height = W; const g = cv.getContext('2d');
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const i = own[y * W + x]; if (i < 0) continue;
    if (dl === 1 && (x & 1) && (y & 1)) continue; if (dl === 2 && ((x + y) & 1)) continue; if (dl === 3 && !((x & 1) && (y & 1))) continue;
    const L = lobes[i], lr = Math.max(1.5, L[2] * r), dx = x + .5 - c0 - L[0] * r, dy = y + .5 - c0 - L[1] * r, edge = own[y * W + x - 1] < 0 || own[y * W + x + 1] < 0 || own[(y - 1) * W + x] < 0 || own[(y + 1) * W + x] < 0 || x === 0 || y === 0 || x === W - 1 || y === W - 1;
    const light = -(dx + dy) / (1.41 * lr) - (y - c0) / (r * 6);
    g.fillStyle = edge ? (tint === 2 ? '#b8703c' : tint ? '#a89684' : '#8d97a3') : light > 0.42 ? cols[0] : light > -0.12 ? cols[1] : light > -0.55 ? cols[2] : cols[3]; g.fillRect(x, y, 1, 1);
  }
  const out = { cv, w: W }; PUFF.set(key, out); return out;
}
/* one puff at world pixel (x, y): r the radius, age 0 (fresh) to 1 (gone), v the lobe shape, heat 0 to 2 for the glow near the engine */
function puff(g, x, y, r, age, v, heat) {
  if (age >= 0.97) return; const dl = age < 0.5 ? 0 : age < 0.68 ? 1 : age < 0.84 ? 2 : 3, sp = puffSprite(Math.max(2, Math.round(r)), v & 3, dl, heat || 0);
  g.drawImage(sp.cv, Math.round(x - sp.w / 2), Math.round(y - sp.w / 2));
}
/* the flame: a stepped teardrop in four hot layers that flickers, with a few sparks falling out of it; flame 0 to 1.4, y0 the top of it under the engine bell */
function flameArt(g, cx, y0, bw, flame, now) {
  const f = (now / 55) | 0, len = Math.max(5, Math.round(flame * (bw * 1.6 + 6 + 2.5 * Math.sin(now / 45) + (f % 3)))), sway = (f % 4 === 1 ? 1 : f % 4 === 3 ? -1 : 0);
  const layer = (col, wmul, lmul, d) => { const ln = Math.max(2, Math.round(len * lmul)); for (let i = 0; i < ln; i++) { const t = i / ln, wd = Math.max(1, Math.round(bw * wmul * (1 - Math.pow(t, 1.25) * 0.85))), off = i > ln * 0.55 ? sway : 0; rc(g, col, cx - (wd >> 1) + off, y0 + i + d, wd, 1) } };
  rc(g, 'rgba(255,170,70,.28)', cx - bw - 2, y0 - 2, bw * 2 + 4, 3);                                                                 // the glow at the engine bell
  layer('#c8341a', 1.1, 1, 0); layer('#f0701c', 0.95, 0.88, 0); layer('#ffb83a', 0.7, 0.7, 0); layer('#fff0a0', 0.42, 0.5, 0); layer('#ffffff', 0.2, 0.28, 0);
  for (let j = 0; j < 4; j++) { const t = ((now / 90) + j * 0.27) % 1, sx = cx + Math.round((lh(f - ((now / 90 + j * .27) | 0), j) - .5) * bw * 2.2 * (0.4 + t)), sy = y0 + len * 0.5 + t * (len * 0.9 + 5); rc(g, t < 0.5 ? '#ffd27a' : '#f0701c', sx, Math.round(sy), 1, 1) }
}
/* v0.55 (#243): the cartoon rocket of the cutscene, drawn small. cx is the middle, top the tip, bw the body width and h the whole height; flame 0 to 1.4. The pad in render.js uses the same one. */
function cartoonRocket(g, cx, top, bw, h, flame, now) {
  const L = cx - (bw >> 1), O = '#4a5366', nh = Math.max(4, Math.round(h * 0.2)), by = top + nh, bh = h - nh;
  if (bw <= 3) {                                  // the sounding rocket: just a slim body and a red nose
    rc(g, O, L - 1, by - 1, bw + 2, bh + 2); rc(g, O, L, top, bw, nh); rc(g, '#e8ecef', L, by, bw, bh); rc(g, '#c9d0d8', L + bw - 1, by, 1, bh); rc(g, '#d4332f', L, top + 1, bw, nh - 1);
  } else {
    rc(g, O, L - 1, by, bw + 2, bh); rc(g, O, L, top + 2, bw, nh - 1); rc(g, O, L + 1, top, bw - 2, 3);                                 // one soft outline
    rc(g, '#f2f4f6', L, by, bw, bh); rc(g, '#c9d0d8', L + bw - 2, by, 2, bh); rc(g, '#ffffff', L + 1, by, 1, bh);                          // body, shade, highlight
    rc(g, '#d4332f', L + 1, top + 2, bw - 2, nh - 1); rc(g, '#d4332f', L + 2, top + 1, bw - 4, 1); rc(g, '#ff6a5a', L + 1, top + 3, 1, nh - 3); rc(g, '#a82420', L + bw - 2, top + 3, 1, nh - 3);       // the red nose
    rc(g, '#d4332f', L, by + Math.round(bh * 0.62), bw, 2);                                                                                // a red band
    if (bh >= 14) { rc(g, O, cx - 2, by + 3, 5, 5); rc(g, '#7fc4e8', cx - 1, by + 4, 3, 3); rc(g, '#d8f4ff', cx - 1, by + 4, 1, 1) }          // the porthole
    const fh = Math.max(5, Math.round(h * 0.28)), fy = top + h - fh;
    rc(g, O, L - 4, fy - 1, 4, fh + 1); rc(g, '#d4332f', L - 3, fy, 3, fh - 1); rc(g, '#ff6a5a', L - 3, fy, 1, fh - 2);                         // the fins
    rc(g, O, L + bw, fy - 1, 4, fh + 1); rc(g, '#a82420', L + bw + 1, fy, 3, fh - 1);
  }
  rc(g, O, cx - 2, top + h, 5, 2); rc(g, '#6a7480', cx - 1, top + h, 3, 1);                                                                 // the engine bell
  if (flame > 0) flameArt(g, cx, top + h + 2, Math.max(3, bw), flame, now);
}
const rocketBody = (g, X, topY, look, flame, now) => cartoonRocket(g, X, topY, look.w, look.h, flame, now);
/* the rocket waiting on the launch site's pad: the same one as the colony ship (huge), 7 wide and 38 tall, its tip at (cx, top) */
function padRocket(g, cx, top, now) { cartoonRocket(g, cx, top, LAUNCH_LOOK.huge.w, LAUNCH_LOOK.huge.h, 0, now) }
function launchArt(g, w, now) {
  const run = launchStep(w, now); if (!run.length) return;
  const T = CFG.T, c = R.cam, z = c.z;
  for (const r of run) {
    const L = r.L, k = LAUNCH_KIND[L.k] || 'medium', look = LAUNCH_LOOK[k], px = L.x * T, py = L.y * T, u = (now - r.t0) / r.dur; r.__prog = u;
    if (Math.abs(px - c.x) > R.vw / z + 80 || py - c.y > R.vh / z + 40 || c.y - py > R.vh / z + 760) continue;           // off the screen: nothing to draw
    if (!r.__snd) { r.__snd = 1; if (u < 0.12 && L.k !== 'colony' && !(typeof CS !== 'undefined' && CS.on) && typeof sndLaunch === 'function') { try { sndLaunch(k, r.dur) } catch (e) { } } }       // v0.55 (#361): the sound starts with the picture, once, only when it is on screen
    const pre = 0.16, s = Math.max(0, (u - pre) / (1 - pre)), h = u < pre ? 0 : climb(Math.min(1, s)), lean = s * 18, big = k === 'large' || k === 'huge' ? 1.4 : 1;
    if (!L.b) { rc(g, '#8f8a80', px - 12, py - 2, 24, 4); rc(g, '#6f6a62', px - 12, py - 2, 24, 1); rc(g, '#6a7480', px + 9, py - 30, 2, 30); for (let j = 0; j < 4; j++) rc(g, '#6a7480', px + 6, py - 26 + j * 7, 5, 1) }          // a test pad out in the open
    // the glow and the flash on the ground: warm light in pixel steps, a starburst as the engines catch
    if (u > 0.04) { const gl = Math.min(1, (u - 0.04) / 0.1) * (1 - Math.min(1, Math.max(0, (u - 0.5) / 0.4)));
      for (let q = 0; q < 3; q++) { g.fillStyle = `rgba(255,${200 - q * 30},${110 - q * 20},${(0.16 + q * 0.07) * gl})`; const ww = (34 - q * 9) * big; g.fillRect(Math.round(px - ww / 2), py - 4 - q, Math.round(ww), 4 + q) } }
    if (u > pre - 0.02 && u < pre + 0.07) { const t = (u - (pre - 0.02)) / 0.09, rad = Math.round((3 + t * 15) * big), a = 1 - t, fy = py - 3;
      for (const [ox, oy, col] of [[0, 0, '#ffffff'], [1, 0, '#fff0a0'], [-1, 0, '#fff0a0']]) for (let d = 1; d <= rad; d += 2) { rc(g, col, px + ox + d * 1, fy + oy, 1, 1); rc(g, col, px + ox - d, fy + oy, 1, 1); if (d < rad * 0.7) { rc(g, col, px + ox, fy - d, 1, 1) } }
      if (a > 0.2) { rc(g, '#ffffff', px - 2, fy - 2, 5, 5); rc(g, '#fff0a0', px - 4, fy - 1, 9, 3); rc(g, '#fff0a0', px - 1, fy - 4, 3, 9) } }
    // steam and vents on the pad while the engines build up
    if (u < pre + 0.06) for (let j = 0; j < 6; j++) { const side = j % 2 ? 1 : -1, ph = (u * 7 + j * 0.31) % 1, aj = Math.min(1, u / pre); if (ph > 0.95) continue;
      puff(g, px + side * (8 + ph * 12) * big, py - 3 - ph * 7, 2 + ph * 4 * aj, 0.3 + ph * 0.6, j, 0) }
    // the ground cloud: lumpy billows that roll outwards along the ground, rise a little and dissolve
    for (let j = 0; j < 18; j++) {
      const a0 = pre * 0.8 + (j >> 1) * 0.018, age = (u - a0) / 0.6; if (age < 0 || age > 1) continue;
      const side = j % 2 ? 1 : -1, e = 1 - Math.pow(1 - age, 2), dx = side * (6 + e * (40 + lh(j, 1) * 22)) * big, rr = (3.5 + e * 6 + lh(j, 2) * 3) * big;
      puff(g, px + dx, py - rr * 0.55 - e * 5, rr, age * 0.95, j + (L.tick & 3), age < 0.07 ? 2 : age < 0.2 ? 1 : 0);
    }
    // the smoke trail: billows left at earlier heights; hot and small at the engine, growing, cooling to white, then thinning to dither
    if (u > pre) for (let j = 0; j < 80; j++) {
      const sj = s * (j / 80), age = (s - sj) / Math.max(0.05, s) * 0.9 + (u > 1 ? (u - 1) * 1.4 : 0); if (age >= 0.97) continue;
      const hh = climb(sj), side = lh(j, L.tick) - 0.5, xx = px + sj * 18 + side * (4 + age * 22) * big, yy = py - hh - age * 9, rr = (3.5 + Math.pow(age, 0.7) * 12) * big * (0.85 + lh(j, 5) * 0.3);
      puff(g, xx, yy, rr, age, j + (L.tick & 3), age < 0.05 ? 2 : age < 0.11 ? 1 : 0);
    }
    // the rocket itself: shaking on the pad, then climbing
    if (u < 1 + 0.03) {
      const shake = u < pre ? ((now / 40) % 2 < 1 ? 0.5 : -0.5) * Math.min(1, u / pre) : 0, flame = u < pre ? Math.min(1, u / pre) * 0.8 : 1;
      const top = py - look.h - h - 1; if (h < 760) rocketBody(g, Math.round(px + lean + shake), Math.round(top), look, flame, now);
    }
  }
}
/* the orbital station: a slow light across the sky at dusk and dawn (screen space; drawn after the darkness) */
function stationArt(g, w, now, dark) {
  if (!w.space || !w.space.m || !w.space.m.station) return;
  const dusk = w.tod > 0.55 && w.tod < 0.98 || w.tod < 0.06, k = dusk ? Math.min(1, dark + 0.35) : 0; if (k <= 0.05) return;
  const f = ((now / 52000) % 1), x = f * (R.vw + 60) - 30, y = R.vh * (0.1 + 0.1 * Math.sin(f * Math.PI)) + 6;
  g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(190,215,255,${0.16 * k})`; g.fillRect(Math.round(x - 7), Math.round(y - 1), 18, 3);
  g.fillStyle = `rgba(255,255,255,${0.9 * k})`; g.fillRect(Math.round(x), Math.round(y), 3, 1); g.fillStyle = `rgba(160,200,255,${0.8 * k})`; g.fillRect(Math.round(x - 3), Math.round(y), 2, 1); g.fillRect(Math.round(x + 3), Math.round(y), 2, 1); g.restore();
}
