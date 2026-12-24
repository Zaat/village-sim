/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   links.js — v0.53 "Transport and the shape of the city" (#317 ferries, #318 first railway).
   A link joins two places that walking joins badly: two shores of one water (a ferry) or the town and a far
   quarry, mine, outpost or satellite town (a railway). Both are the same kind of thing: a record with two end
   tiles, a path between them, a speed that grows with the village's age and a fixed timetable. The timetable
   is a pure function of the tick, so nothing about a moving vessel is stored and a loaded game sails on exactly
   as before. Route-finding sees every finished link as one extra step between its two end tiles, costing the
   expected wait plus the ride; villagers who take it wait at the end, ride along the path and step off on the
   far side. Outposts count the same ride when they work out how long a haul takes, so loads arrive sooner.
   Nothing here draws: render.js reads lkState / lkAt. No random numbers: sites are chosen by scanning in a fixed order.
   ========================================================================== */
const LK = {
  ferry: { sail: 0.12, steam: 0.2, motor: 0.3, future: 0.45 }, rail: { steam: 0.3, diesel: 0.42, electric: 0.6, future: 1.0 },       // tiles per tick, by look
  dwell: 80, walk: 0.09, minLeg: 60,       // ticks at the pier or station; walking speed (one cost unit = one tile on grass); the shortest ride
  maxWater: 60, minWater: 4, minGain: 30, near: 14, maxFerries: 3, maxRails: 4, railMin: 45, railMax: 150, turn: 1
};
const ferryLook = w => { const a = villageAge(w); return a >= 10 ? 'future' : a >= 8 ? 'motor' : a >= 7 ? 'steam' : 'sail' };
const trainLook = w => { const a = villageAge(w); return a >= 10 ? 'future' : a >= 9 ? 'electric' : a >= 8 ? 'diesel' : 'steam' };
const lkLook = (w, L) => L.kind === 'ferry' ? ferryLook(w) : trainLook(w);
const lkSpeed = (w, L) => LK[L.kind][lkLook(w, L)];
const LKS = w => w.links || (w.links = []);
const lkDone = (w, L) => L.ready !== undefined && w.day >= L.ready;
/* the vessels per link: a ferry is one boat; a long railway runs two trains, so waiting is halved */
const lkCount = L => L.kind === 'rail' && L.len > 60 ? 2 : 1;
const lkLeg = (w, L) => Math.max(LK.minLeg, Math.ceil(L.len / lkSpeed(w, L)));
const lkPeriod = (w, L) => 2 * (lkLeg(w, L) + LK.dwell);

/* geometry of a path: points at tile centres and the length so far (derived, never saved) */
function lkGeo(L) {
  if (L._geo && L._geo.n === L.path.length) return L._geo; const W = CFG.W, px = [], py = [], cum = [0];
  for (let i = 0; i < L.path.length; i++) { px.push(L.path[i] % W + 0.5); py.push(((L.path[i] / W) | 0) + 0.5); if (i) cum.push(cum[i - 1] + Math.hypot(px[i] - px[i - 1], py[i] - py[i - 1])) }
  return (L._geo = { n: L.path.length, px, py, cum, len: cum[cum.length - 1] });
}
/* the point s (0 = end A, 1 = end B) of the way along a link, with the heading */
function lkAt(L, s) {
  const G = lkGeo(L), d = Math.max(0, Math.min(1, s)) * G.len; let i = 1; while (i < G.n - 1 && G.cum[i] < d) i++;
  const u = G.cum[i] - G.cum[i - 1] || 1, f = Math.max(0, Math.min(1, (d - G.cum[i - 1]) / u));
  return { x: G.px[i - 1] + (G.px[i] - G.px[i - 1]) * f, y: G.py[i - 1] + (G.py[i] - G.py[i - 1]) * f, dx: G.px[i] - G.px[i - 1], dy: G.py[i] - G.py[i - 1] };
}
/* where vessel number k of a link is at a given tick: s is the share of the way from end A, moving is +1 (towards B), -1 (towards A) or 0 (at a landing) */
function lkState(w, L, tick, k = 0) {
  const leg = lkLeg(w, L), D = LK.dwell, P = 2 * (leg + D), n = lkCount(L), ph = (((tick + L.off + k * P / n) % P) + P) % P;
  if (ph < leg) return { s: ph / leg, moving: 1 };
  if (ph < leg + D) return { s: 1, moving: 0 };
  if (ph < 2 * leg + D) return { s: 1 - (ph - leg - D) / leg, moving: -1 };
  return { s: 0, moving: 0 };
}
/* the next tick at or after `tick` when a vessel leaves end `side` (0 = A, 1 = B) */
function lkNext(w, L, side, tick) {
  const leg = lkLeg(w, L), D = LK.dwell, P = 2 * (leg + D), n = lkCount(L), base = side === 0 ? 0 : leg + D; let best = 1e12;
  for (let k = 0; k < n; k++) { const ph = (((tick + L.off + k * P / n) % P) + P) % P, wait = ((base - ph) % P + P) % P; if (wait < best) best = wait }
  return tick + Math.round(best);
}
/* what a step along the link costs route-finding, in tiles of walking: the average wait plus the ride */
function lkCost(w, L) { const leg = lkLeg(w, L), P = 2 * (leg + LK.dwell); return (P / (2 * lkCount(L)) + leg) * LK.walk }

/* ----- the tiles the links hold, and the extra steps route-finding may take (rebuilt on load and when a link changes; never saved) ----- */
function lkIndex(w) {
  const W = CFG.W, T = new Set(), F = new Map();
  for (const q of (w.hill && w.hill.works) || []) for (let dy = 0; dy < q.h; dy++) for (let dx = 0; dx < q.w; dx++) T.add((q.y + dy) * W + q.x + dx);       // hill works keep their ground
  for (const L of LKS(w)) {
    if (L.kind === 'rail') for (const t of L.path) T.add(t);
    for (const e of L.ends || []) for (let dy = 0; dy < e.h; dy++) for (let dx = 0; dx < e.w; dx++) T.add((e.y + dy) * W + e.x + dx);
    T.add(L.a); T.add(L.b);
    if (!lkDone(w, L)) continue;
    const c = lkCost(w, L); L._cost = c;
    for (const [from, to, dir] of [[L.a, L.b, 0], [L.b, L.a, 1]]) { const arr = F.get(from) || []; arr.push({ to, cost: c, L, dir }); F.set(from, arr) }
  }
  w._lkT = T; w._fx = F.size ? F : null; w._lkDay = w.day;
}
/* equivalent length, in walking tiles, of a route found by w.search: each ride counts as its cost instead of one step (outposts turn this into days) */
function lkRouteLen(w, route, start = null) {
  if (!w._fx || !route || !route.length) return route ? route.length : 0; let len = route.length, prev = start;
  for (const t of route) { if (prev !== null) { const es = w._fx.get(prev); const e = es && es.find(q => q.to === t); if (e) len += e.cost - 1 } prev = t }
  return len;
}

/* ----- villagers on a link ----- */
function lkBoard(v, e) {
  const w = v.w; v.ride = { id: e.L.id, side: e.dir, dep: lkNext(w, e.L, e.dir, w.tick), dur: lkLeg(w, e.L) }; e.L.use = (e.L.use || 0) + 1;
  v.label = e.L.kind === 'ferry' ? 'Waiting for the ferry' : 'Waiting for the train';
}
function lkRide(v) {
  const w = v.w, r = v.ride, L = LKS(w).find(l => l.id === r.id); v.stuck = 0;
  if (!L) { v.ride = null; return }
  if (w.tick < r.dep) return;       // waiting at the landing
  const s = (w.tick - r.dep) / r.dur;
  if (s >= 1) { lkAlight(v, L, r.side); return }
  const p = lkAt(L, r.side === 0 ? s : 1 - s); v.x = p.x; v.y = p.y; if (Math.abs(p.dx) > 0.01) v.dir = (r.side === 0 ? p.dx : -p.dx) > 0 ? 1 : -1;
  v.label = L.kind === 'ferry' ? 'On the ferry' : 'On the train';
}
function lkAlight(v, L, side) {
  const W = CFG.W, to = side === 0 ? L.b : L.a; v.x = to % W + 0.5; v.y = ((to / W) | 0) + 0.5; v.ride = null; if (v.path.length && v.path[0] === to) v.path.shift(); v.label = 'Idle';
}
/* a villager who is interrupted on a link is put ashore at the end he was heading for (or stays where he waited) */
function lkAbort(v) { const r = v.ride; if (!r) return; const L = LKS(v.w).find(l => l.id === r.id); if (L && v.w.tick >= r.dep) lkAlight(v, L, r.side); v.ride = null }
/* after a load: anyone standing on water is put at the nearest landing */
function lkFixRiders(w) {
  const W = CFG.W, ls = LKS(w); if (!ls.length) return;
  for (const v of w.vills) { const i = v.ty * W + v.tx; if (w.walkable(i)) continue; let best = null, bd = 1e9; for (const L of ls) for (const t of [L.a, L.b]) { const d = Math.hypot(t % W - v.x, ((t / W) | 0) - v.y); if (d < bd) { bd = d; best = t } } if (best !== null) { v.x = best % W + 0.5; v.y = ((best / W) | 0) + 0.5 } }
}

/* ----- finding places ----- */
const lkWater = (w, i) => w.terr[i] <= TERR.SHALLOW && !w.deck[i];
const lkGround = (w, i) => (w.terr[i] === TERR.GRASS || w.terr[i] === TERR.SAND) && (w.feat[i] === 0 || w.passable(i)) && w.blk[i] === 0 && !w.bmap[i] && !w.bpAt.has(i) && w.claim[i] < 0;       // trees and brush are cleared when a pier or a station is built
/* a free rectangle of ground for a station or a pier landing */
function lkFreeRect(w, x, y, bw, bh) {
  const W = CFG.W, H = CFG.H; if (x < 3 || y < 3 || x + bw >= W - 3 || y + bh >= H - 3) return false;
  for (let dy = 0; dy < bh; dy++) for (let dx = 0; dx < bw; dx++) { const i = (y + dy) * W + x + dx; if (!lkGround(w, i) || w.road[i] || (w._lkT && w._lkT.has(i))) return false } return true;
}
function lkSpiral(w, cx, cy, bw, bh, rad, ok) {
  for (let r = 0; r <= rad; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const x = Math.round(cx + dx), y = Math.round(cy + dy); if (lkFreeRect(w, x, y, bw, bh) && (!ok || ok(x, y))) return { x, y } }
  return null;
}
/* how much walkable ground lies round a tile, up to a cap (is there anything over there?) */
function lkLandSize(w, start, cap) {
  const W = CFG.W, N = W * CFG.H, seen = new Set([start]), q = [start]; let h = 0;
  while (h < q.length && seen.size < cap) { const u = q[h++], ux = u % W, uy = (u / W) | 0; for (const [dx, dy] of NB) { const x = ux + dx, y = uy + dy; if (x < 0 || y < 0 || x >= W || y >= CFG.H) continue; const v = y * W + x; if (!seen.has(v) && w.walkable(v)) { seen.add(v); q.push(v) } } }
  return seen.size;
}
/* a coarse grid of buildings (8-tile cells) so asking how many stand near a tile is cheap; w._lkG is rebuilt once per planning pass */
function lkGrid(w) { const G = new Map(); for (const b of w.buildings.values()) { if (b.type === 'road') continue; const k = (b.y >> 3) * 1000 + (b.x >> 3); G.set(k, (G.get(k) || 0) + 1) } w._lkG = G; return G }
const lkBuildingsNear = (w, x, y, r) => { const G = w._lkG || lkGrid(w); let n = 0; for (let cy = (y - r) >> 3; cy <= (y + r) >> 3; cy++) for (let cx = (x - r) >> 3; cx <= (x + r) >> 3; cx++) n += G.get(cy * 1000 + cx) || 0; return n };

/* ----- the ferry planner: where a crossing beats the long way round, or opens a lot of land ----- */
function lkPlanFerry(w) {
  const ls = LKS(w); if (ls.filter(l => l.kind === 'ferry').length >= Math.min(LK.maxFerries, 1 + Math.floor(w.pop / 500)) || ls.some(l => !lkDone(w, l))) return false;
  if (!w.has('boats') || w.pop < 120 || w.stock.wood < 60 || w.stock.stone < 14) return false;
  const W = CFG.W, H = CFG.H; lkGrid(w); if (!w.search(w.cx, w.cy + 2, () => false, 400) && w.deferredSearch) { w.deferredSearch = false; return false }
  const seen = w._seen, st = w._st, dist = w._d, lookT = LK.ferry[ferryLook(w)], P = 2 * (Math.ceil(30 / lookT) + LK.dwell);
  let best = null, bs = -1e9, scanned = 0;
  for (let y = 4; y < H - 4; y += 2) for (let x = 4; x < W - 4; x += 2) {
    const i = y * W + x; if (seen[i] !== st || dist[i] > 220 || !lkGround(w, i) || w.road[i] || (w._lkT && w._lkT.has(i))) continue;
    for (const [dx, dy] of NB) {
      if (!lkWater(w, (y + dy) * W + x + dx)) continue; scanned++;
      let n = 0, xx = x + dx, yy = y + dy; while (n <= LK.maxWater && xx > 2 && yy > 2 && xx < W - 3 && yy < H - 3 && lkWater(w, yy * W + xx)) { xx += dx; yy += dy; n++ }
      const j = yy * W + xx; if (n < LK.minWater || n > LK.maxWater || !lkGround(w, j) || w.road[j]) continue;
      if (lkBuildingsNear(w, x, y, 4) > 6) continue;       // a pier does not go in the middle of a street
      const reach = seen[j] === st, land = lkLandSize(w, j, 160), there = lkBuildingsNear(w, xx, yy, LK.near);
      let score;
      if (reach) { const saved = dist[j] - dist[i] - (n / lookT + 2 * LK.dwell) * LK.walk * 1.2; if (saved < LK.minGain || there < 4) continue; score = Math.min(saved, 160) / 3 + Math.min(there, 20) }
      else { if (land < 90) continue; score = Math.min(land, 160) / 4 + Math.min(there, 20) * 1.5 }
      score -= n * 0.5 + dist[i] * 0.2;
      if (score > bs) { bs = score; best = { x, y, dx, dy, n, xx, yy, reach } }
    }
  }
  if (!best || bs < 6) return false;
  return lkMakeFerry(w, best);
}
function lkMakeFerry(w, c) {
  const W = CFG.W, a = c.y * W + c.x, b = c.yy * W + c.xx, path = [a]; let x = c.x + c.dx, y = c.y + c.dy; for (let k = 0; k < c.n; k++) { path.push(y * W + x); x += c.dx; y += c.dy } path.push(b);
  const cost = { wood: 22 + Math.round(c.n * 0.5), stone: 8 }; if (w.stock.wood < cost.wood + 30 || w.stock.stone < cost.stone + 6) return false;
  w.stock.wood -= cost.wood; w.stock.stone -= cost.stone;
  const L = { id: w.nextLink = (w.nextLink || 0) + 1, kind: 'ferry', a, b, path, len: path.length - 1, off: 0, day: w.day, ready: w.day + 4, use: 0, ends: [{ x: c.x, y: c.y, w: 1, h: 1, dir: [c.dx, c.dy] }, { x: c.xx, y: c.yy, w: 1, h: 1, dir: [-c.dx, -c.dy] }], serves: c.reach ? 'a shorter way round' : 'the land across', name: lkName(w, c) };
  L.off = (L.id * 211) % lkPeriod(w, L); LKS(w).push(L); lkIndex(w); return true;
}
function lkName(w, c) { const d = Math.hypot(c.xx - w.cx, c.yy - w.cy); return (Math.abs(c.xx - w.cx) > Math.abs(c.yy - w.cy) ? (c.xx > w.cx ? 'East' : 'West') : (c.yy > w.cy ? 'South' : 'North')) + ' ferry' + (LKS(w).some(l => l.kind === 'ferry' && l.name === (Math.abs(c.xx - w.cx) > Math.abs(c.yy - w.cy) ? (c.xx > w.cx ? 'East' : 'West') : (c.yy > w.cy ? 'South' : 'North')) + ' ferry') ? ' 2' : '') }

/* ----- the rail planner: stations, 45-degree track and tunnels ----- */
const LKD8 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
function lkTrackCost(w, i, tracks) {
  const t = w.terr[i]; if (t <= TERR.SHALLOW || t === TERR.FORD || t === TERR.BRIDGE) return -1;
  if (w.bmap[i] || w.bpAt.has(i) || w.claim[i] >= 0 || (w.feat[i] !== 0 && !w.passable(i)) || w.blk[i]) return -1;
  if (w._lkT && w._lkT.has(i) && !(tracks && tracks.has(i))) return -1;
  if (w._lkBlock && w._lkBlock.has(i)) return -1;       // the two station sites being planned: track must go round them
  let c = t === TERR.GRASS ? 1 : t === TERR.SAND ? 1.2 : t === TERR.ROCK ? 2.4 : 3.2; if (w.feat[i] !== 0) c += 1.5; if (w.road[i]) c += 2; if (tracks && tracks.has(i)) c = 0.35; return c;
}
/* the cheapest track between two tiles that never turns more than 45 degrees at a time (the eight directions only) */
function lkTrack(w, a, b) {
  const W = CFG.W, H = CFG.H, N = W * H, g = new Float32Array(N * 8).fill(1e9), prev = new Int32Array(N * 8).fill(-1), closed = new Uint8Array(N * 8);
  const tracks = new Set(); for (const L of LKS(w)) if (L.kind === 'rail') for (const t of L.path) tracks.add(t);
  const bx = b % W, by = (b / W) | 0, hf = i => { const dx = Math.abs(i % W - bx), dy = Math.abs(((i / W) | 0) - by); return 0.35 * (Math.max(dx, dy) + 0.414 * Math.min(dx, dy)) };
  const heap = []; const push = (k, v) => { let i = heap.length; heap.push([k, v]); while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= k) break; heap[i] = heap[p]; i = p } heap[i] = [k, v] };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { let i = 0; for (; ;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= last[0]) break; heap[i] = heap[c]; i = c } heap[i] = last } return top };
  for (let d = 0; d < 8; d++) { g[a * 8 + d] = 0; push(hf(a), a * 8 + d) }
  let nodes = 0;
  while (heap.length && nodes < 140000) {
    const [, s] = pop(); if (closed[s]) continue; closed[s] = 1; nodes++; const i = (s / 8) | 0, d = s % 8;
    if (i === b) { const out = []; for (let c = s; c >= 0; c = prev[c]) { const t = (c / 8) | 0; if (!out.length || out[out.length - 1] !== t) out.push(t) } return out.reverse() }
    const x = i % W, y = (i / W) | 0;
    for (const nd of [d, (d + 1) & 7, (d + 7) & 7]) {
      const nx = x + LKD8[nd][0], ny = y + LKD8[nd][1]; if (nx < 2 || ny < 2 || nx >= W - 2 || ny >= H - 2) continue; const j = ny * W + nx, cc = lkTrackCost(w, j, tracks); if (cc < 0) continue;
      if (LKD8[nd][0] && LKD8[nd][1] && (lkTrackCost(w, y * W + nx, tracks) < 0 || lkTrackCost(w, ny * W + x, tracks) < 0)) continue;       // no cutting a corner
      const ns = j * 8 + nd, ng = g[s] + cc * (LKD8[nd][0] && LKD8[nd][1] ? 1.414 : 1) + (nd === d ? 0 : 0.6); if (ng < g[ns]) { g[ns] = ng; prev[ns] = s; push(ng + hf(j), ns) }
    }
  }
  return null;
}
/* stretches where the track runs through rock or peaks are tunnels: [first, last] indices into the path */
function lkTunnels(w, path) {
  const out = []; let s = -1; for (let k = 0; k <= path.length; k++) { const hill = k < path.length && w.terr[path[k]] >= TERR.ROCK && w.terr[path[k]] <= TERR.PEAK; if (hill && s < 0) s = k; else if (!hill && s >= 0) { if (k - s >= 4) out.push([s + 1, k - 2]); s = -1 } }
  return out;
}
function lkRailTargets(w) {
  const t = [], far = (x, y) => { const d = Math.hypot(x - w.cx, y - w.cy); return d >= LK.railMin && d <= LK.railMax }, ls = LKS(w).filter(l => l.kind === 'rail');
  const served = (x, y) => ls.some(l => [l.b, l.a].some(e => Math.hypot(e % CFG.W - x, ((e / CFG.W) | 0) - y) < 22));
  for (const q of (w.hill && w.hill.works) || []) if (q.kind === 'quarry' && far(q.x, q.y) && !served(q.x, q.y)) t.push({ x: q.x + 3, y: q.y + 5, what: 'the quarry pit', pri: 1 });
  for (const b of w.of('minecamp')) if (far(b.x, b.y) && !served(b.x, b.y)) t.push({ x: b.x, y: b.y, what: 'a quarry', pri: 1 });
  if (w.out) for (const o of w.out.list) if (o.state === 'active' && o.mode !== 'sea' && far(o.x, o.y) && !served(o.x, o.y)) t.push({ x: o.x, y: o.y, what: 'an outpost', pri: 2 });
  if (w.city && w.city.hamlets) for (const h of w.city.hamlets) if (far(h.x, h.y) && !served(h.x, h.y)) t.push({ x: h.x, y: h.y, what: 'a satellite town', pri: 0 });
  return t.sort((p, q) => p.pri - q.pri || Math.hypot(p.x - w.cx, p.y - w.cy) - Math.hypot(q.x - w.cx, q.y - w.cy));
}
function lkPlanRail(w) {
  const ls = LKS(w); if (ls.filter(l => l.kind === 'rail').length >= Math.min(LK.maxRails, 1 + Math.floor(w.pop / 800)) || ls.some(l => !lkDone(w, l))) return false;
  if (!w.has('railways') || w.pop < 250 || w.stock.wood < 90 || w.stock.stone < 70) return false;
  const targets = lkRailTargets(w); if (!targets.length) return false;
  for (const tg of targets.slice(0, 4)) if (lkTryRail(w, tg)) return true;
  return false;
}
function lkTryRail(w, tg) {
  const W = CFG.W, dd = Math.hypot(tg.x - w.cx, tg.y - w.cy), ux = (tg.x - w.cx) / dd, uy = (tg.y - w.cy) / dd; let ex = w.cx, ey = w.cy, found = false;
  /* station A: out from the middle of town towards the target until the houses thin out */
  for (let r = 8; r < dd - 16; r += 2) { const x = w.cx + ux * r, y = w.cy + uy * r; ex = x; ey = y; if (homesNear(w, x, y, 9).n < 3) { found = true; break } }
  if (!found) { const r = Math.max(10, dd * 0.4); ex = w.cx + ux * r; ey = w.cy + uy * r }       // a town that spreads all the way: the station stands part of the way out
  const front = (x, y) => y + 3 < CFG.H - 3 && lkTrackCost(w, (y + 3) * W + x + 2, null) >= 0;       // the rail-head in front (south) of the station must be usable
  const sb = lkSpiral(w, tg.x, tg.y, 5, 3, 30, front), sa = lkSpiral(w, ex, ey, 5, 3, 40, (x, y) => front(x, y) && (!sb || Math.hypot(x - sb.x, y - sb.y) > 18)); if (!sa || !sb) return false;
  const ha = (sa.y + 3) * W + sa.x + 2, hb = (sb.y + 3) * W + sb.x + 2;       // the rail-head: the tile in front (south) of the long side of each station, so the train always stops in front of the building
  const stA = (sa.y + 3 < CFG.H - 3 && lkTrackCost(w, ha, null) >= 0) ? ha : (sa.y - 1) * W + sa.x + 2, stB = (sb.y + 3 < CFG.H - 3 && lkTrackCost(w, hb, null) >= 0) ? hb : (sb.y - 1) * W + sb.x + 2;
  if (lkTrackCost(w, stA, null) < 0 || lkTrackCost(w, stB, null) < 0) return false;
  w._lkBlock = new Set(); for (const r of [sa, sb]) for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 5; dx++) w._lkBlock.add((r.y + dy) * W + r.x + dx);
  w._lkBlock.delete(stA); w._lkBlock.delete(stB); let path; try { path = lkTrack(w, stA, stB) } finally { w._lkBlock = null }       // (the heads are never inside a station)
  if (!path || path.length < 20) return false;
  const cost = { wood: 30 + Math.round(path.length * 0.4), stone: 24 + Math.round(path.length * 0.7) }; if (w.stock.wood < cost.wood + 30 || w.stock.stone < cost.stone + 20) return false;
  w.stock.wood -= cost.wood; w.stock.stone -= cost.stone;
  const L = { id: w.nextLink = (w.nextLink || 0) + 1, kind: 'rail', a: stA, b: stB, path, len: path.length - 1, off: 0, day: w.day, ready: w.day + 6 + Math.ceil(path.length / 12), use: 0, tun: lkTunnels(w, path), ends: [{ x: sa.x, y: sa.y, w: 5, h: 3, dir: [0, stA > sa.y * W ? 1 : -1] }, { x: sb.x, y: sb.y, w: 5, h: 3, dir: [0, stB > sb.y * W ? 1 : -1] }], serves: tg.what, name: `Line ${LKS(w).filter(l => l.kind === 'rail').length + 1}` };
  L.off = (L.id * 211) % lkPeriod(w, L); LKS(w).push(L); lkIndex(w); return true;
}

/* ----- the daily round ----- */
function linksDay(w) {
  const ls = LKS(w); if (!ls.length) return;
  for (const L of ls) { if (L.done) continue; if (lkDone(w, L)) { L.done = true; lkIndex(w); lkOpened(w, L) } }
  if (w._lkDay === undefined || w._lkLook !== ferryLook(w) + trainLook(w)) { w._lkLook = ferryLook(w) + trainLook(w); lkIndex(w) }
  for (const L of ls) if (L.use) L.use = Math.max(0, L.use - 0.02 * L.use);
}
function lkOpened(w, L) {
  { const W = CFG.W, clear = i => { if (w.feat[i] !== 0 && w.passable(i)) w.clearTile(i) }; for (const t of L.path) if (L.kind === 'rail') clear(t); for (const e of L.ends) for (let dy = 0; dy < e.h; dy++) for (let dx = 0; dx < e.w; dx++) clear((e.y + dy) * W + e.x + dx) }
  const text = L.kind === 'ferry' ? `A ferry opens: ${L.name}. Piers on both shores, and a boat across the water every few minutes.` : `A railway opens: ${L.name}, from the station at the edge of town to ${L.serves}.`;
  try { w.emit('transport', text, { link: L.id }) } catch (e) { w.say(text) }
}
/* the heavy day job (runs in its own slot): look for the next crossing or line */
function linksPlanDay(w) {
  if (w.day < 20 || w.day % 6 !== 3) return;
  try { hillDay(w) } catch (e) { w.fault('hill', e) }
  if (LKS(w).some(l => w.day - (l.day || 0) < 14)) return;       // one new link at a time, a fortnight apart
  if (!lkPlanFerry(w)) lkPlanRail(w);
}

/* ----- v0.53 (#340): hill works for late cities: quarry pits, reservoirs and telecom masts, on the hills the city looks at. Mostly scenery with a purpose: a quarry pit is a rail target, a reservoir sits at a hill's foot. No effect on growth. ----- */
const HILL = { quarry: { w: 6, h: 5, age: 7, pop: 600, per: 2500, max: 2, min: 12, far: 46 }, reservoir: { w: 5, h: 3, age: 7, pop: 900, per: 3000, max: 2, min: 10, far: 42 }, mast: { w: 1, h: 1, age: 8, pop: 700, per: 2500, max: 2, min: 12, far: 50 } };
function hillTileOk(w, i, kinds) { const t = w.terr[i]; if (!kinds.includes(t)) return false; return w.feat[i] === 0 && !w.road[i] && !w.bmap[i] && !w.bpAt.has(i) && w.claim[i] < 0 && !w.blk[i] && !(w._lkT && w._lkT.has(i)) }
function hillFind(w, kind) {
  const H = HILL[kind], W = CFG.W, HH = CFG.H, mine = ((w.hill && w.hill.works) || []).filter(q => q.kind === kind);
  const ground = kind === 'reservoir' ? [TERR.GRASS, TERR.SAND] : kind === 'mast' ? [TERR.PEAK, TERR.ROCK] : [TERR.ROCK, TERR.PEAK];
  let best = null;
  for (let y = 3; y < HH - H.h - 3; y += 2) for (let x = 3; x < W - H.w - 3; x += 2) {
    const d = Math.hypot(x + H.w / 2 - w.cx, y + H.h / 2 - w.cy); if (d < H.min || d > H.far) continue; if (best && d >= best.d) continue;
    if (mine.some(q => Math.hypot(q.x - x, q.y - y) < (kind === 'mast' ? 24 : 16))) continue;
    let ok = true, rock = 0; for (let dy = -1; dy <= H.h && ok; dy++) for (let dx = -1; dx <= H.w; dx++) { const i = (y + dy) * W + x + dx, inside = dx >= 0 && dy >= 0 && dx < H.w && dy < H.h, t = w.terr[i]; if (inside) { if (!hillTileOk(w, i, ground)) { ok = false; break } } else if (t === TERR.ROCK || t === TERR.PEAK) rock++; else if (w.road[i] && kind === 'quarry') { ok = false; break } else if (t <= TERR.SHALLOW || w.bmap[i]) { if (kind !== 'reservoir' || w.bmap[i]) { ok = false; break } } }
    if (!ok) continue; if (kind === 'reservoir' && rock < 3) continue; if (kind === 'quarry' && !(w.terr[(y + 2) * W + x + 3] >= TERR.ROCK)) continue;
    best = { d, x, y };
  }
  return best;
}
function hillDay(w) {
  const age = villageAge(w), W = w.hill || (w.hill = { works: [], next: 0 }); if (w.day < W.next) return; W.next = w.day + 18;
  for (const q of W.works) if (q.kind === 'quarry') for (let dy = 0; dy < q.h; dy++) for (let dx = 0; dx < q.w; dx++) w.road[(q.y + dy) * CFG.W + q.x + dx] = 0;       // v0.56 (#393): a pit from an older save gives up the road that ran across it
  for (const kind of ['quarry', 'reservoir', 'mast']) {
    const H = HILL[kind]; if (age < H.age || w.pop < H.pop) continue; const n = W.works.filter(q => q.kind === kind).length; if (n >= Math.min(H.max, 1 + Math.floor(w.pop / H.per))) continue;
    const at = hillFind(w, kind); if (!at) continue; W.works.push({ kind, x: at.x, y: at.y, w: H.w, h: H.h, day: w.day, id: (W.id = (W.id || 0) + 1) }); lkIndex(w);
    const names = { quarry: 'A quarry pit is opened in the hills; stone is cut out of the rock there.', reservoir: 'A reservoir is dug at the foot of the hills to keep the city in water.', mast: 'A telecom mast goes up on the heights.' };
    try { w.emit('hill', names[kind], { x: at.x, y: at.y, kind }) } catch (e) { w.say(names[kind]) } return;
  }
}
