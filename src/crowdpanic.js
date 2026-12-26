/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* crowdpanic.js — display only, v0.58 (#359): the townsfolk who are only counted (crowd.js) in a disaster. They pour out of their doors, run, dash back and forth, freeze, stare and huddle in the street;
   in a storm or before a meteor they run home instead; in a flood those from the low streets wait on dry ground until the water has gone. Places come from the house and the village clock, so a paused picture stands still. */
const CP = { id: null, bv: -1, fields: new Map(), n: 0 }, CP_CAP = 280, CP_AFTER = 460;
/* what the street does now: 'out' into the open, 'in' to the doors, 'dazed' in the first hours, 'away' while the low streets are under water, null: an ordinary day */
function cpMode(w) {
  const C = w.cal, c = C && C.cur; if (c && c.called && w.tick >= c.t0) { if (w.tick < c.t2) return c.k === 'quake' || c.k === 'flood' ? 'out' : 'in'; if (c.k === 'flood') return 'away' } const L = C && C.last; return L && L.k !== 'flood' && w.tick - L.at < CP_AFTER ? 'dazed' : null;
}
const cpC = w => w.cal.cur || w.cal.last;
/* the ground that can be reached from a door, with the way back, and which of it is a good place to be */
function cpField(w, h, c) {
  if (CP.id !== c.id || CP.bv !== (w._bv | 0) || CP.w !== w) { CP.w = w; CP.id = c.id; CP.bv = w._bv | 0; CP.fields.clear() } let F = CP.fields.get(h.id); if (F !== undefined) return F; if (++CP.n > 10) return null;
  const { W, H } = CFG, from = cwAdj(w, h); if (from < 0) { CP.fields.set(h.id, F = null); return F } const flood = c.k === 'flood' && c.low, low = flood ? fldLow(c) : null, pv = new Map([[from, -1]]), q = [from], good = [], cap = flood ? 900 : 120;
  for (let k = 0; k < q.length && q.length < cap && good.length < (flood ? 26 : 60); k++) { const i = q[k], x = i % W; if (k > 3 && (flood ? !low.has(i) && !calWater(w.terr[i]) : !w.bldAdj[i] || k > 60)) good.push(i); for (const j of [i - 1, i + 1, i - W, i + W]) if (j > W && j < W * (H - 1) && Math.abs((j % W) - x) <= 1 && !pv.has(j) && w.walkable(j)) { pv.set(j, i); q.push(j) } }
  F = { from, pv, good, ways: new Map(), low: !!(low && low.has(from)) }; CP.fields.set(h.id, F); return F;
}
function cpWay(F, to) { let p = F.ways.get(to); if (p) return p; p = []; for (let i = to; i !== -1 && i !== undefined; i = F.pv.get(i)) p.push(i); p.reverse(); F.ways.set(to, p); return p }
/* does this house belong to the drowned streets? its people are not on their ordinary round */
const cpOut = (w, h) => { const c = w.cal && w.cal.cur; if (!c || c.k !== 'flood') return false; const F = cpField(w, h, c); return !!(F && F.low) };
const cpArms = (g, ax, ay, s, up) => { g.fillStyle = CW_SKIN[(s >> 3) % 3]; g.fillRect(ax - 3, ay - (up ? 11 : 8), 1, 3); g.fillRect(ax + 3, ay - (up ? 11 : 8), 1, 3) };
function drawCrowdPanic(g, w, inView, T, now, mode) {
  const C = w.crowd, hs = w.houses(), c = cpC(w); if (!hs.length || !c) return; if (CW.w !== w) cwReset(w); if ((w._bv | 0) !== CW.bv) cwBuild(w); CP.n = 0;
  const t = calT(w), W = CFG.W, per = C.n / hs.length, V = 0.14, t0 = mode === 'dazed' ? w.cal.last.at : c.t0, over = mode === 'dazed' ? t - t0 : 0; let drawn = 0;
  for (const h of hs) {
    if (drawn > CP_CAP) break; if (!inView(h.x - 9, h.y - 9, h.w + 18, h.h + 18)) continue; const F = cpField(w, h, c); if (!F || !F.good.length || (mode === 'away' && !F.low)) continue;
    const k = Math.min(6, Math.max(0, Math.round(per + ((h.id * 7919) % 5 - 2) * 0.3))), meet = F.good[(h.id * 31) % Math.min(8, F.good.length)];
    for (let i = 0; i < k; i++) {
      const hh = hash2(h.id, i + 11), s = hh % 97, small = (s % 7) === 0 ? 2 : 0, kind = (hh >> 6) % 10, wait = ((hh >> 10) % 100) / 100, huddle = kind < 3 || mode === 'away' && kind < 6; if (mode === 'dazed' && wait * 150 > CP_AFTER - over) continue;       // one by one they go back in
      const A = huddle ? meet : F.good[(hh >> 5) % F.good.length], way = cpWay(F, A), len = way.length - 1; let q, run = true, st = null, still = false;
      if (mode === 'in') {       // from wherever they were, home; some stand and stare first
        const start = c.t0 + wait * 90 + (kind > 7 ? 60 : 0); q = len - Math.max(0, t - start) * V; if (q <= 0 || t > c.t1 - 14) continue; if (t < start) { run = false; st = kind > 7 ? 'stare' : null }
      } else {
        const start = t0 + wait * (c.k === 'quake' ? 34 : 110); q = (t - start) * V; if (q < 0) { if (mode === 'out' && c.k === 'flood') q = 0; else continue; run = false }
        if (q >= len) {
          const u = (t - start) - len / V, r = mode === 'out' ? 1 : 0.45;
          if (huddle) { q = len; run = false; st = 'huddle' } else if (kind < 6 && len > 2) { const span = Math.min(3, len), z = (u * V * r * 0.8) % (span * 2 + 3); q = len - (z < span ? z : z < span + 1.5 ? span : z < span * 2 + 1.5 ? span * 2 + 1.5 - z : 0); run = !(z >= span && z < span + 1.5) && z < span * 2 + 1.5; st = run && mode === 'out' ? 'run' : 'stare' }       // up and down, never settling
          else if (kind === 6 && mode === 'out') { q = len; st = 'circle' } else { q = len; run = false; st = kind === 7 ? 'call' : 'stare' }
        } else st = 'run';
      }
      let a = Math.max(0, Math.min(len, Math.floor(q))); if (w.under) while (a < len && w.under[way[a]]) { a++; q = a } if (w.under && w.under[way[a]]) continue; const i0 = way[a], i1 = way[Math.min(len, a + 1)], f = Math.max(0, Math.min(1, q - a));
      let x = (i0 % W) + 0.5 + ((i1 % W) - (i0 % W)) * f + (((hh >> 2) % 5) - 2) * 0.09, y = ((i0 / W) | 0) + 0.5 + (((i1 / W) | 0) - ((i0 / W) | 0)) * f + (((hh >> 4) % 5) - 2) * 0.07;
      if (st === 'huddle') { const an = hh % 63 / 10, d = 0.45 + ((hh >> 7) % 10) / 16; x += Math.cos(an) * d; y += Math.sin(an) * d * 0.7 } else if (st === 'circle') { const an = t / 9 + s; x += Math.cos(an) * 0.8; y += Math.sin(an) * 0.5 }
      if (!inView(x | 0, y | 0, 1, 1) || (w.under && w.under[(y | 0) * W + (x | 0)]) || !w.walkable((y | 0) * W + (x | 0))) continue;
      const ax = Math.round(x * T), ay = Math.round(y * T), step = run ? ((now / (mode === 'out' || mode === 'in' ? 95 : 140) + s) | 0) % 2 : 0, jit = !run && mode === 'out' && kind > 7 ? Math.round(Math.sin(now / 45 + s) * 0.6) : 0;
      cwFigure(g, ax + jit, ay, s, small, step, step); if (st === 'run' && kind > 2 || st === 'circle' || st === 'call') cpArms(g, ax, ay + small, s, true); else if (st === 'huddle') cpArms(g, ax, ay + small, s, false);
      if (mode === 'out' && hh % 9 === 0 && ((now / 700 + s) | 0) % 3 === 0) { g.fillStyle = 'rgba(255,255,255,.92)'; g.fillRect(ax - 2, ay - 21, 5, 8); g.fillStyle = '#d2452e'; g.fillRect(ax, ay - 20, 1, 4); g.fillRect(ax, ay - 15, 1, 1) }
      drawn++;
    }
  }
  CW.stats.panic = drawn;
}
/* arms and stance of a villager who is afraid (called inside drawVillager, already placed) */
function fearStance(g, v, fear, now) { if (fear === 'cower') g.scale(1, 0.76); else if (fear === 'freeze') g.translate(Math.sin(now / 38 + v.id) * 0.45, 0) }
function fearArms(g, v, fear, skin, ph, now) {
  const a = ((now / 150 + v.id) | 0) % 2; if (fear === 'run' && v.id % 5 < 3) { calPx(g, skin, -4, -14 + ph, 1, 5); calPx(g, skin, 3, -14 + (ph ? 0 : 1), 1, 5) } else if (fear === 'wave') { calPx(g, skin, -5 + a, -15, 1, 6); calPx(g, skin, 4 - a, -15, 1, 6) }
  else if (fear === 'cower') { calPx(g, skin, -3, -14, 1, 4); calPx(g, skin, 3, -14, 1, 4); calPx(g, skin, -2, -15, 5, 1) } else if (fear === 'huddle') { calPx(g, skin, 3, -8, 3, 1); calPx(g, skin, 3, -6, 3, 1) } else if (fear === 'watch') { calPx(g, skin, -4, -8, 1, 3); calPx(g, skin, 3, -11, 1, 3); calPx(g, skin, 1, -12, 3, 1) } else { calPx(g, skin, -4, -8 + (ph ? 1 : 0), 1, 3); calPx(g, skin, 3, -8 + (ph ? 0 : 1), 1, 3) }
}
