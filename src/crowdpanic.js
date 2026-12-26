/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* crowdpanic.js — display only, v0.58 (#359): the townsfolk who are only counted (crowd.js) in a disaster. Whoever is out of doors reacts from the very spot where they stood, whoever is at home pours out of the door:
   they run, dash back and forth, freeze, stare and huddle; in a storm or before a meteor they run home instead; in a flood those in the low streets wait on dry ground until the water has gone.
   Afterwards they go back to their day one by one. Places come from the ordinary round (cwPlace) and the village clock, so nobody jumps and a paused picture stands still. */
const CP = { id: null, bv: -1, w: null, ways: new Map(), base: new Map(), n: 0 }, CP_CAP = 480, CP_AFTER = 460, CP_V = 0.14;
/* what the street is doing: {c, k, t0, t2, at, in}, or null on an ordinary day */
function cpNow(w) {
  const C = w.cal, c = C && C.cur, L = C && C.last; if (R.speed > 30) return null; if (c && c.called && w.tick >= c.t0) return { c, k: c.k, id: c.id, t0: c.t0, t2: c.t2, t3: c.t3, inn: c.k === 'tornado' || c.k === 'meteor' };
  return L && L.t0 && L.k !== 'flood' && w.tick - L.at < CP_AFTER ? { c: L, k: L.k, id: L.id, t0: L.t0, t2: L.at - 1, t3: L.at, inn: L.k === 'tornado' || L.k === 'meteor' } : null;
}
const cpEase = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x) }, cpWait = hh => ((hh >>> 10) % 100) / 100, cpKind = hh => (hh >>> 6) % 10;
/* when this one goes back to an ordinary day */
const cpBack = (p, hh) => p.k === 'flood' ? p.t3 - 20 - cpWait(hh) * 260 : p.t2 + 50 + cpWait(hh) * (CP_AFTER - 70);
/* where each of them was when it began (kept while it lasts), and the tile they set out from */
function cpBase(w, h, hh, p) {
  const key = h.id * 4096 + (hh & 4095); let b = CP.base.get(key); if (b) return b; const o = { x: 0, y: 0, dx: 0 }, tod = (((w.tod - (w.tick - p.t0) / CFG.TPD) % 1) + 1) % 1, W = CFG.W, door = cwAdj(w, h), here = cwPlace(w, h, w.crowd, cwHome(w, h, w.crowd), hh, tod, o);
  const out = here; b = { out, x: o.x, y: o.y, mode: out ? o.mode : 'home', role: o.role, dx: o.dx, from: door };
  if (out) { b.from = -1; const x = Math.floor(o.x), y = Math.floor(o.y); for (const [dx, dy] of [[0, 0], [0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const i = (y + dy) * W + x + dx; if (i > W && i < W * (CFG.H - 1) && w.walkable(i)) { b.from = i; break } } }
  b.low = p.k === 'flood' && !!p.c.low && (fldLow(p.c).has(b.from) || fldLow(p.c).has(door)); CP.base.set(key, b); return b;
}
/* does this one take part, and has not yet gone back? Then the ordinary crowd leaves them out */
const cpEnd = (b, p, hh) => p.k === 'flood' && !b.low ? p.t2 + 40 + cpWait(hh) * 200 : cpBack(p, hh);
function cpHeld(w, h, hh, p) { const b = cpBase(w, h, hh, p); return (p.k !== 'flood' || b.low || b.out) && calT(w) < cpEnd(b, p, hh) }
/* they fade in over most of a second when they take up their day again */
function cpFresh(w, h, hh, p) { const b = cpBase(w, h, hh, p); return p.k !== 'flood' || b.low || b.out ? Math.min(1, (calT(w) - cpEnd(b, p, hh)) / 16) : 1 }
/* the ground that can be reached from a tile, with the way back, and which of it is a good place to be */
function cpField(w, from, flood) {
  const key = from * 2 + (flood ? 1 : 0); let F = CP.ways.get(key); if (F !== undefined) return F; if (++CP.n > 12) return null;
  const { W, H } = CFG, low = flood ? fldLow(w.cal.cur) : null, pv = new Map([[from, -1]]), q = [from], good = [], cap = flood ? 900 : 120;
  for (let k = 0; k < q.length && q.length < cap && good.length < (flood ? 26 : 50); k++) { const i = q[k], x = i % W; if (k > 3 && (flood ? !low.has(i) && !calWater(w.terr[i]) : !w.bldAdj[i] || k > 60)) good.push(i); for (const j of [i - 1, i + 1, i - W, i + W]) if (j > W && j < W * (H - 1) && Math.abs((j % W) - x) <= 1 && !pv.has(j) && w.walkable(j)) { pv.set(j, i); q.push(j) } }
  CP.ways.set(key, F = good.length ? { pv, good, ways: new Map() } : false); return F;
}
function cpWay(F, to) { let p = F.ways.get(to); if (p) return p; p = []; for (let i = to; i !== -1 && i !== undefined; i = F.pv.get(i)) p.push(i); p.reverse(); F.ways.set(to, p); return p }
function cpHome(w, from, h) { const key = 'h' + from + '>' + h.id; let p = CP.ways.get(key); if (p !== undefined) return p; if (++CP.n > 12) return null; CP.ways.set(key, p = cwFlood(w, from, h) || false); return p }
const cpArms = (g, ax, ay, s, up) => { g.fillStyle = CW_SKIN[(s >> 3) % 3]; g.fillRect(ax - 3, ay - (up ? 11 : 8), 1, 3); g.fillRect(ax + 3, ay - (up ? 11 : 8), 1, 3) };
/* where one of them is at time t: {x, y, st, run}, or null when out of sight */
function cpSpot(w, h, hh, b, p, t) {
  const W = CFG.W, wait = cpWait(hh), kind = cpKind(hh), flood = p.k === 'flood' && b.low, still = { x: b.x, y: b.y, st: null, run: false }; let way, start, span = 0, st, huddle = kind < 3 || flood && kind < 6, t0 = p.t0, from = b.from, out = b.out;
  if (p.inn && t < p.t2) {       // home, as fast as they can; some stand and stare first
    if (!out) return null; start = t0 + wait * 80 + (kind > 7 ? 60 : 0); if (t < start || from < 0) return { ...still, st: kind > 7 ? 'stare' : null }; way = cpHome(w, from, h); if (!way) return { ...still, st: 'cower' }; const q = (t - start) * CP_V; if (q >= Math.max(1, way.length - 0.5)) return null;
    return cpOn(way, q, b, hh, 'run', true);
  }
  if (p.inn) { t0 = p.t2; out = false; from = cwAdj(w, h); if (kind > 7) return null }       // out of the doors again to look
  if (from < 0) return out ? { ...still, st: 'cower' } : null;
  start = t0 + (p.inn ? 20 + wait * 130 : wait * (p.k === 'quake' ? 30 : 100)); if (t < start) return out ? still : null;
  const F = cpField(w, from, flood); if (!F) return out ? { ...still, st: 'cower' } : null;
  if (huddle) { if (out && !flood) { const cx = ((from % W) / 6 | 0) * 6 + 3, cy = ((from / W) / 6 | 0) * 6 + 3; let bd = 1e9, bi = F.good[0]; if (F.meet === undefined) { for (const i of F.good) { const d = Math.abs(i % W - cx) + Math.abs(((i / W) | 0) - cy); if (d < bd) { bd = d; bi = i } } F.meet = bi } way = cpWay(F, F.meet) } else way = cpWay(F, F.good[(h.id * 31) % Math.min(8, F.good.length)]) }
  else way = cpWay(F, F.good[(hh >>> 5) % (out ? Math.min(16, F.good.length) : F.good.length)]);
  const len = way.length - 1, u = t - start - len / CP_V, V = CP_V * 0.8; if (u < 0) return cpOn(way, (t - start) * CP_V, b, hh, 'run', true);
  if (huddle) { const o = cpOn(way, len, b, hh, 'huddle', false), an = (hh >>> 3) % 63 / 10, d = (0.45 + ((hh >>> 7) % 10) / 16) * cpEase(u / 12); o.x += Math.cos(an) * d; o.y += Math.sin(an) * d * 0.7; return o }
  const calm = p.t2 + 10 + wait * 90 - start - len / CP_V;       // from here on they settle down
  if (kind < 6 && len > 2) {       // up and down, never settling while it lasts; the last run is finished before they stand still
    span = Math.min(3, len); const per = (span * 2 + 3) / V, e = Math.min(u, Math.max(0, Math.ceil(calm / per) * per - 0.01)), z = (e * V) % (span * 2 + 3), d = z < span ? z : z < span + 1.5 ? span : z < span * 2 + 1.5 ? span * 2 + 1.5 - z : 0, run = u < Math.ceil(calm / per) * per && !(z >= span && z < span + 1.5) && z < span * 2 + 1.5; return cpOn(way, len - d, b, hh, run ? 'run' : 'stare', run);
  }
  if (kind === 6) { const r = 0.8 * cpEase(u / 14) * (1 - cpEase((u - Math.max(0, calm)) / 24)), o = cpOn(way, len, b, hh, r > 0.1 ? 'circle' : 'stare', r > 0.1), an = u / 9; o.x += Math.cos(an) * r; o.y += Math.sin(an) * r * 0.6; return o }
  return cpOn(way, len, b, hh, kind === 7 && u < calm ? 'call' : 'stare', false);
}
/* a point along a way; the first tile eases over from the exact spot where they stood */
function cpOn(way, q, b, hh, st, run) {
  const W = CFG.W, len = way.length - 1, a = Math.max(0, Math.min(len, Math.floor(q))), f = Math.max(0, Math.min(1, q - a)), i0 = way[a], i1 = way[Math.min(len, a + 1)], wx = (((hh >>> 2) % 5) - 2) * 0.09, wy = (((hh >>> 4) % 5) - 2) * 0.07;
  const o = { x: (i0 % W) + 0.5 + ((i1 % W) - (i0 % W)) * f + wx, y: ((i0 / W) | 0) + 0.5 + (((i1 / W) | 0) - ((i0 / W) | 0)) * f + wy, st, run, dx: (i1 % W) - (i0 % W) };
  if (b.out && way[0] === b.from) { const e = 1 - cpEase(q / Math.max(1, Math.min(2, len))); o.x += (b.x - (way[0] % W) - 0.5 - wx) * e; o.y += (b.y - ((way[0] / W) | 0) - 0.5 - wy) * e } return o;
}
function drawCrowdPanic(g, w, inView, T, now, p) {
  const C = w.crowd, hs = w.houses(); if (!hs.length) return; if (CW.w !== w) cwReset(w); if ((w._bv | 0) !== CW.bv) cwBuild(w);
  if (CP.w !== w || CP.id !== p.id || Math.abs(CP.t0 - p.t0) > 1) { CP.w = w; CP.id = p.id; CP.t0 = p.t0; CP.base.clear(); CP.ways.clear(); CP.bv = w._bv | 0 } if (CP.bv !== (w._bv | 0)) { CP.bv = w._bv | 0; if (p.k !== 'quake') for (const k of CP.ways.keys()) if (CP.ways.get(k) === false) CP.ways.delete(k) }
  CP.n = 0; const t = calT(w), W = CFG.W, near = (h) => inView(h.x - 9, h.y - 9, h.w + 18, h.h + 18) || cwNear(h, inView); let drawn = 0;
  for (const h of hs) {
    if (drawn > CP_CAP) break; if (!near(h)) continue; const n = cwCount(C, hs, h);
    for (let i = 0; i < n; i++) {
      const hh = hash2(h.id, i + 11), s = hh % 97, small = (s % 7) === 0 ? 2 : 0, kind = cpKind(hh); if (!cpHeld(w, h, hh, p)) continue; const b = cpBase(w, h, hh, p);
      if (b.mode === 'walk' && !p.inn) { const veh = cwVehicleKind(w, b.role, s); if (veh && inView(b.x | 0, b.y | 0, 1, 1) && !(w.under && w.under[(b.y | 0) * W + (b.x | 0)])) cwVehicle(g, Math.round(b.x * T), Math.round(b.y * T), veh, b.dx >= 0 ? 1 : -1, 0, s) }       // the cart is left standing in the road
      const o = cpSpot(w, h, hh, b, p, t); if (!o || !inView(o.x | 0, o.y | 0, 1, 1) || (w.under && w.under[(o.y | 0) * W + (o.x | 0)])) continue;
      const ax = Math.round(o.x * T), ay = Math.round(o.y * T), step = o.run ? ((now / 95 + s) | 0) % 2 : 0, left = cpEnd(b, p, hh) - t; if (left < 16) g.globalAlpha = Math.max(0, left / 16); cwFigure(g, ax, ay, s, small, step, step);
      if (o.st === 'run' && kind > 2 || o.st === 'circle' || o.st === 'call') cpArms(g, ax, ay + small, s, true); else if (o.st === 'huddle' && !o.run) cpArms(g, ax, ay + small, s, false);
      g.globalAlpha = 1; drawn++;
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
