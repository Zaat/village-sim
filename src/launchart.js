/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   launchart.js — v0.48: how the space programme looks (display only: no random numbers, nothing stored in the world).
   The simulation (space.js) keeps a short list of launches in w.space.l: what flew, where, and at which tick. This file watches that list and, when a NEW launch appears (within a day and a half
   of the world's clock), plays it once: a flash and smoke on the pad, a rocket that climbs with a flame and a trail of smoke that spreads and thins, and a lit pad when the village has no
   launch site yet. It never pauses play and it is shorter at higher speeds. A launch loaded from a save, or one that happened while the browser was in the background, is not replayed.
   The orbital station shows as a slow light crossing the evening and morning sky. launchLive(id) tells the launch site's art that its rocket is away.
   ========================================================================== */
const LAUNCH_KIND = { rocket: 'small', satellite: 'medium', crew: 'large', station: 'large', probe: 'medium', colony: 'huge' };
const LAUNCH_LOOK = {           // body width, body height, nose colour, body colour, boosters
  small: { w: 3, h: 15, nose: '#d8d4cc', body: '#e8ecef', boost: 0 }, medium: { w: 5, h: 22, nose: '#c4282c', body: '#f2f4f6', boost: 0 },
  large: { w: 7, h: 32, nose: '#c4282c', body: '#f2f4f6', boost: 2 }, huge: { w: 9, h: 38, nose: '#3f78a8', body: '#f2f4f6', boost: 2 }
};
const launchDur = sp => sp === undefined || sp <= 1 ? 9000 : sp <= 3 ? 6500 : sp <= 10 ? 4500 : 3000;
function launchStep(w, now) {
  const T = R.lau || (R.lau = { w: null, seen: new Set(), run: [] }), S = w.space;
  if (T.w !== w) { T.w = w; T.seen = new Set(); T.run = []; if (S && S.l) for (const L of S.l) T.seen.add(L.k + ':' + L.tick) }          // a world just loaded: what already happened is not replayed
  if (!S || !S.l || !S.l.length) return T.run;
  for (const L of S.l) {
    const key = L.k + ':' + L.tick; if (T.seen.has(key)) continue; T.seen.add(key);
    if (w.tick - L.tick <= CFG.TPD * (R.speed >= 100 ? 8 : 1.5) && !(R.speed >= 100 && (L.k === 'rocket' || L.k === 'satellite'))) T.run.push({ L, t0: now, dur: launchDur(R.speed) });       // v0.49 (#289): the big launches (crew, station, probe, colony ship) play at any speed, in real time; the two small ones are skipped only at 100x and above
  }
  T.run = T.run.filter(r => now - r.t0 < r.dur * 1.45); return T.run;
}
const launchLive = id => !!(id != null && R.lau && R.lau.run.some(r => r.L.b === id));
const climb = s => 700 * Math.pow(Math.max(0, s), 2.1);              // world pixels above the pad after s (0 to 1) of the climb
function rocketBody(g, X, topY, look, flame, now) {
  const w2 = look.w, h = look.h;
  rc(g, look.body, X - (w2 >> 1), topY + 4, w2, h - 4); rc(g, 'rgba(0,0,0,.18)', X - (w2 >> 1), topY + 4, Math.max(1, w2 >> 2), h - 4);
  rc(g, look.nose, X - (w2 >> 1), topY, w2, 5); rc(g, look.nose, X - (w2 >> 1) + 1, topY - 2, Math.max(1, w2 - 2), 2);
  if (w2 >= 5) rc(g, '#7fc4e8', X - 1, topY + 9, 2, 3);
  if (look.boost) for (const sx of [-1, 1]) { const bx = X + sx * ((w2 >> 1) + 1) - (sx < 0 ? 2 : 0); rc(g, '#d8dde2', bx, topY + (h >> 1), 2, (h >> 1)); rc(g, look.nose, bx, topY + (h >> 1) - 2, 2, 2) }
  if (flame > 0) {
    const fl = flame * (8 + 3 * Math.sin(now / 45)), y0 = topY + h;
    rc(g, '#e8541a', X - (w2 >> 1), y0, w2, fl); rc(g, '#f6a21c', X - (w2 >> 1) + 1, y0, Math.max(1, w2 - 2), fl * 0.75); rc(g, '#fff0a0', X - 1, y0, 2, fl * 0.5);
    if (look.boost) for (const sx of [-1, 1]) { const bx = X + sx * ((w2 >> 1) + 1) - (sx < 0 ? 2 : 0); rc(g, '#f6a21c', bx, y0, 2, fl * 0.6) }
  }
}
function launchArt(g, w, now) {
  const run = launchStep(w, now); if (!run.length) return;
  const T = CFG.T, c = R.cam, z = c.z;
  for (const r of run) {
    const L = r.L, k = LAUNCH_KIND[L.k] || 'medium', look = LAUNCH_LOOK[k], px = L.x * T, py = L.y * T, u = (now - r.t0) / r.dur; r.__prog = u;
    if (Math.abs(px - c.x) > R.vw / z + 80 || py - c.y > R.vh / z + 40 || c.y - py > R.vh / z + 760) continue;           // off the screen: nothing to draw
    const pre = 0.16, s = Math.max(0, (u - pre) / (1 - pre)), h = u < pre ? 0 : climb(Math.min(1, s)), lean = s * 18, big = look.boost ? 1.4 : 1;
    if (!L.b) { rc(g, '#8f8a80', px - 12, py - 2, 24, 4); rc(g, '#6f6a62', px - 12, py - 2, 24, 1); rc(g, '#6a7480', px + 9, py - 30, 2, 30); for (let j = 0; j < 4; j++) rc(g, '#6a7480', px + 6, py - 26 + j * 7, 5, 1) }          // a test pad out in the open
    // the glow and the cloud on the ground
    if (u > 0.04) { const gl = Math.min(1, (u - 0.04) / 0.1) * (1 - Math.min(1, Math.max(0, (u - 0.5) / 0.4))); g.fillStyle = `rgba(255,190,90,${0.35 * gl})`; g.fillRect(px - 16 * big, py - 3, 32 * big, 3) }
    for (let j = 0; j < 14; j++) {                                              // the ground cloud: puffs that roll outwards and fade
      const a0 = pre * 0.7 + j * 0.011, age = (u - a0) / 0.55; if (age < 0 || age > 1) continue;
      const side = j % 2 ? 1 : -1, dx = side * (6 + age * (34 + (j * 7) % 16)) * big, rr = 3 + age * 6 * big + (j % 3);
      g.fillStyle = `rgba(226,222,214,${0.7 * (1 - age)})`; g.fillRect(Math.round(px + dx - rr), Math.round(py - rr * 0.8 - age * 4), Math.round(rr * 2), Math.round(rr * 1.4));
    }
    // the smoke trail: puffs left at earlier heights, widening and thinning with age
    if (u > pre) for (let j = 0; j < 64; j++) {
      const sj = s * (j / 64), age = (s - sj) / Math.max(0.05, s) * 0.9 + (u > 1 ? (u - 1) * 1.4 : 0); if (age >= 1) continue;
      const hh = climb(sj), xx = px + sj * 18 + ((j * 5) % 5) - 2, rr = (2.5 + age * 7) * big;
      g.fillStyle = `rgba(96,106,118,${0.28 * (1 - age)})`; g.fillRect(Math.round(xx - rr) + 1, Math.round(py - hh - rr * 0.5) + 1, Math.round(rr * 2), Math.round(rr * 1.1));
      g.fillStyle = `rgba(240,240,236,${0.8 * (1 - age)})`; g.fillRect(Math.round(xx - rr), Math.round(py - hh - rr * 0.5), Math.round(rr * 2), Math.round(rr * 1.1));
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
