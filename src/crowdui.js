/* The living crowd (browser only, render only).
   The townsfolk beyond the villagers in play (crowd.js keeps them as counts) are drawn as small figures that follow the day:
   at their door at sunrise, off to the field, camp, quarry, dock or market, working there, to the plaza in the evening, home, and inside at night.
   Nothing here touches the simulation: no sim state, no saves, no random numbers, and it never calls world.search (that would spend the sim's own search budget).
   It runs its own small flood over the walkable tiles, a few per frame, and keeps every route it finds. */

const CW = {
  w: null, bv: -1, lists: null, grid: null, adj: new Map(), homes: new Map(), routes: new Map(), fails: new Map(),
  stamp: null, prev: null, queue: null, gen: 0, floods: 0, perFrame: 3, cap: 9000, staleDays: 24,
  stats: { floods: 0, hits: 0, misses: 0, fails: 0, figures: 0, walking: 0, working: 0 }
};
const CW_ROLES = ['food', 'wood', 'stone', 'fish', 'serve'];
const CW_SITE = { food: ['farm'], wood: ['logcamp', 'lodge'], stone: ['minecamp'], fish: ['dock'], serve: ['market', 'shops', 'office', 'workshop', 'tavern', 'hall', 'school', 'hospital', 'plaza'] };
const CW_SOCIAL = ['plaza', 'campfire', 'tavern'];
const CW_CELL = 12;
const CW_COAT = ['#5b7fb5', '#b5655b', '#6a9b5a', '#8a6ab0', '#c99a4a', '#5b9ba5'], CW_SKIN = ['#e8c9a4', '#c99a74', '#8d6240'];

/* the day's timetable, in fractions of a day (0 = sunrise); each figure is shifted a little so the town does not move in step */
const CW_DAY = { leave: 0.06, arrive: 0.14, finish: 0.52, social: 0.60, home: 0.70, in: 0.78 };

function cwReset(w) {
  CW.w = w; CW.bv = -1; CW.routes.clear(); CW.fails.clear(); CW.adj.clear(); CW.homes.clear();
  CW.stats = { floods: 0, hits: 0, misses: 0, fails: 0, figures: 0, walking: 0, working: 0 };
}
/* the lists of places by kind and a coarse grid over them, rebuilt only when a building went up or came down */
function cwBuild(w) {
  CW.bv = w._bv | 0; CW.adj.clear(); CW.homes.clear();
  CW.lists = {}; CW.grid = {};
  const kinds = new Set([...CW_SOCIAL]); for (const r of CW_ROLES) for (const k of CW_SITE[r]) kinds.add(k);
  for (const k of kinds) {
    const a = w.of(k).filter(b => !b.site), m = new Map(); CW.lists[k] = a;
    for (const b of a) { const key = ((b.x / CW_CELL) | 0) + ',' + ((b.y / CW_CELL) | 0); let c = m.get(key); if (!c) m.set(key, c = []); c.push(b) }
    CW.grid[k] = m;
  }
}
/* the few places of this kind nearest to a building (ring by ring over the grid), nearest first */
function cwNearest(kinds, h, n) {
  const cx = ((h.x / CW_CELL) | 0), cy = ((h.y / CW_CELL) | 0), out = [];
  for (const k of kinds) {
    const m = CW.grid[k]; if (!m || !m.size) continue;
    let found = 0;
    for (let r = 0; r < 12; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const c = m.get((cx + dx) + ',' + (cy + dy)); if (c) for (const b of c) { out.push(b); found++ }
      }
      if (found >= n && r >= 1) break;
    }
  }
  out.sort((a, b) => (Math.abs(a.x - h.x) + Math.abs(a.y - h.y)) - (Math.abs(b.x - h.x) + Math.abs(b.y - h.y)) || a.id - b.id);
  return out.slice(0, n);
}
/* where a building can be entered from: the walkable tile nearest its door (the middle of its bottom edge) */
function cwAdj(w, b) {
  let a = CW.adj.get(b.id); if (a !== undefined) return a;
  const { W, H } = CFG, mx = b.x + (b.w >> 1); let best = -1, bd = 1e9;
  for (let y = b.y - 1; y <= b.y + b.h; y++) for (let x = b.x - 1; x <= b.x + b.w; x++) {
    if (x < 0 || y < 0 || x >= W || y >= H) continue; if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) continue;
    if (!w.walkable(y * W + x)) continue; const d = Math.abs(x - mx) + (y < b.y + b.h ? 6 : 0) + Math.abs(y - (b.y + b.h));
    if (d < bd) { bd = d; best = y * W + x }
  }
  CW.adj.set(b.id, best); return best;
}
/* a plain flood from one tile until a tile next to the target building is reached; returns the tile indices or null */
function cwFlood(w, from, dest) {
  const { W, H } = CFG, N = W * H;
  if (!CW.stamp || CW.stamp.length !== N) { CW.stamp = new Int32Array(N); CW.prev = new Int32Array(N); CW.queue = new Int32Array(N); CW.gen = 0 }
  const st = CW.stamp, pv = CW.prev, q = CW.queue, gen = ++CW.gen; let qh = 0, qt = 0;
  st[from] = gen; pv[from] = -1; q[qt++] = from;
  while (qh < qt && qh < CW.cap) {
    const i = q[qh++], x = i % W, y = (i / W) | 0;
    if (w.nearRect(x, y, dest)) { const out = []; for (let k = i; k !== -1; k = pv[k]) out.push(k); out.reverse(); return out }
    if (x > 0) { const j = i - 1; if (st[j] !== gen && w.walkable(j)) { st[j] = gen; pv[j] = i; q[qt++] = j } }
    if (x < W - 1) { const j = i + 1; if (st[j] !== gen && w.walkable(j)) { st[j] = gen; pv[j] = i; q[qt++] = j } }
    if (y > 0) { const j = i - W; if (st[j] !== gen && w.walkable(j)) { st[j] = gen; pv[j] = i; q[qt++] = j } }
    if (y < H - 1) { const j = i + W; if (st[j] !== gen && w.walkable(j)) { st[j] = gen; pv[j] = i; q[qt++] = j } }
  }
  return null;
}
/* a route between two buildings as points (tile centres) and running lengths; kept until it is old; a few new floods per frame at most */
function cwRoute(w, a, b) {
  const key = a.id + '>' + b.id, r = CW.routes.get(key);
  if (r && (w.day - r.day <= CW.staleDays || CW.floods >= CW.perFrame)) { CW.stats.hits++; return r }
  if (!r && CW.fails.has(key) && w.day - CW.fails.get(key) < 12) return null;
  if (CW.floods >= CW.perFrame) { CW.stats.misses++; return r || null }
  CW.floods++; CW.stats.floods++;
  const from = cwAdj(w, a); if (from < 0 || !w.buildings.has(a.id) || !w.buildings.has(b.id)) { CW.fails.set(key, w.day); return null }
  const path = cwFlood(w, from, b); if (!path) { CW.fails.set(key, w.day); CW.stats.fails++; CW.routes.delete(key); return null }
  const { W } = CFG, n = path.length, xs = new Float32Array(n), ys = new Float32Array(n), len = new Float32Array(n);
  for (let k = 0; k < n; k++) { xs[k] = (path[k] % W) + 0.5; ys[k] = ((path[k] / W) | 0) + 0.5; if (k) len[k] = len[k - 1] + Math.hypot(xs[k] - xs[k - 1], ys[k] - ys[k - 1]) }
  const out = { xs, ys, len, n, total: len[n - 1], day: w.day }; CW.routes.set(key, out); CW.fails.delete(key); return out;
}
/* the point a fraction p (0..1) of the way along a route, binary search over the running lengths */
function cwAt(r, p, out) {
  const d = Math.max(0, Math.min(1, p)) * r.total; let lo = 0, hi = r.n - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (r.len[m] <= d) lo = m; else hi = m }
  const seg = r.len[hi] - r.len[lo], t = seg > 0 ? (d - r.len[lo]) / seg : 0;
  out.x = r.xs[lo] + (r.xs[hi] - r.xs[lo]) * t; out.y = r.ys[lo] + (r.ys[hi] - r.ys[lo]) * t; out.dx = r.xs[hi] - r.xs[lo]; return out;
}
/* what a house's people do: the role of each figure follows the share of the town doing each job (crowd.js workers) */
function cwHome(w, h, C) {
  let p = CW.homes.get(h.id); if (p) return p;
  p = { soc: cwNearest(CW_SOCIAL, h, 1)[0] || null, site: {} };
  for (const r of CW_ROLES) p.site[r] = cwNearest(CW_SITE[r], h, 3);
  CW.homes.set(h.id, p); return p;
}
function cwRole(C, u) {
  const n = Math.max(1, C.n), wk = C.workers || {}; let acc = 0;
  for (const r of CW_ROLES) { acc += (wk[r] || 0) / n; if (u < acc) return r }
  return null;
}
/* a spot at the workplace: inside the field, or around the other buildings */
function cwSpot(b, role, hs, out) {
  if (role === 'food' && b.type === 'farm') { out.x = b.x + (hs % b.w) + 0.5; out.y = b.y + (((hs >> 4) % b.h)) + 0.5; return out }
  const a = ((hs >> 3) % 628) / 100, rx = b.w / 2 + 0.75, ry = b.h / 2 + 0.6;
  out.x = b.x + b.w / 2 + Math.cos(a) * rx; out.y = b.y + b.h / 2 + Math.sin(a) * ry; return out;
}
function cwTool(g, role, ax, ay, sw) {
  if (role === 'food') { g.fillStyle = '#8a6a4a'; g.fillRect(ax + 3, ay - 9 + sw * 3, 1, 7); g.fillStyle = '#9aa0a6'; g.fillRect(ax + 3, ay - 3 + sw * 3, 2, 1) }
  else if (role === 'wood') { g.fillStyle = '#8a6a4a'; g.fillRect(ax + 3 - sw * 2, ay - 9 + sw * 2, 1, 6); g.fillStyle = '#c0c4c8'; g.fillRect(ax + 2 - sw * 2, ay - 9 + sw * 2, 3, 2) }
  else if (role === 'stone') { g.fillStyle = '#8a6a4a'; g.fillRect(ax + 3, ay - 9 + sw * 3, 1, 7); g.fillStyle = '#c0c4c8'; g.fillRect(ax + 1, ay - 9 + sw * 3, 5, 1) }
  else if (role === 'fish') { g.fillStyle = '#8a6a4a'; g.fillRect(ax + 3, ay - 12, 1, 8); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(ax + 4, ay - 12, 3, 1) }
}
function cwFigure(g, ax, ay, s, small, bob, step) {
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(ax - 2, ay + 1, 5, 1);
  g.fillStyle = '#3a3a4a'; g.fillRect(ax - 1, ay - 2 + (step ? 1 : 0), 1, 3 - (step ? 1 : 0)); g.fillRect(ax + 1, ay - 2 + (step ? 0 : 1), 1, 3 - (step ? 0 : 1));
  g.fillStyle = CW_COAT[s % 6]; g.fillRect(ax - 2, ay - 7 + small - bob, 5, 5 - small);
  g.fillStyle = CW_SKIN[(s >> 3) % 3]; g.fillRect(ax - 1, ay - 10 + small - bob, 3, 3);
}

/* where one of the townsfolk is at this hour of the day (tod) and what they do there; false: indoors, or the way is not known yet */
function cwPlace(w, h, C, home, hh, tod, P) {
  const t = (tod + ((hh >> 8) % 40) / 1000) % 1; if (t >= CW_DAY.in) return false;        // a stagger of up to 0.04 of a day; asleep inside
  const role = cwRole(C, ((hh >> 12) % 1000) / 1000), sites = role ? home.site[role] : null, site = sites && sites.length ? sites[(hh >> 4) % sites.length] : null, soc = home.soc, going = (hh >> 20) % 5 !== 0, wob = ((hh >> 2) % 5 - 2) * 0.09;       // one in five stays in of an evening
  P.x = h.x + h.w / 2 + (((hh >> 5) % 9) - 4) * 0.3; P.y = h.y + h.h + 0.5 + (((hh >> 9) % 4)) * 0.28; P.mode = 'idle'; P.role = role; P.rolePlay = null; P.dx = 0;
  const along = (r, p, rev) => { if (!r) return false; cwAt(r, rev ? 1 - p : p, P); P.x += wob; P.y += wob * 0.6; P.mode = 'walk'; return true };
  if (site && t >= CW_DAY.leave && t < CW_DAY.finish) {
    if (t < CW_DAY.arrive) return along(cwRoute(w, h, site), (t - CW_DAY.leave) / (CW_DAY.arrive - CW_DAY.leave), false);       // out to work
    cwSpot(site, role, hh, P); P.mode = 'work'; P.rolePlay = role; return true;
  }
  if (soc && going && t >= CW_DAY.finish && t < CW_DAY.home) {
    if (t < CW_DAY.social) return along(cwRoute(w, site || h, soc), (t - CW_DAY.finish) / (CW_DAY.social - CW_DAY.finish), false);
    cwSpot(soc, 'serve', hh, P); P.mode = 'chat'; return true;
  }
  if (site && t >= CW_DAY.finish && t < CW_DAY.social) return along(cwRoute(w, h, site), (t - CW_DAY.finish) / (CW_DAY.social - CW_DAY.finish), true);       // home again, the way they came
  if (t >= CW_DAY.home && soc && going) return along(cwRoute(w, h, soc), (t - CW_DAY.home) / (CW_DAY.in - CW_DAY.home), true);
  return true;
}
const cwCount = (C, hs, h) => Math.min(8, Math.max(0, Math.round(C.n / hs.length + ((h.id * 7919) % 5 - 2) * 0.3)));       // how many of them live behind this door
function drawCrowd(g, w, inView, T, now, panic) {
  const C = w.crowd, hs = w.houses(); if (!hs.length) return;
  if (CW.w !== w) cwReset(w);
  CW.floods = 0;
  const sp = R.speed === undefined ? 1 : R.speed, live = sp <= 30;      // fast play: the old still look at the doors, there is no time to follow anyone
  if ((w._bv | 0) !== CW.bv) cwBuild(w);
  const tod = w.tod, st = CW.stats; st.figures = 0; st.walking = 0; st.working = 0;
  const P = { x: 0, y: 0, dx: 0 };
  for (const h of hs) {
    if (!inView(h.x, h.y, h.w, h.h) && !(live && cwNear(h, inView))) continue;
    const k = cwCount(C, hs, h);
    const home = live ? cwHome(w, h, C) : null, doorX = h.x + h.w / 2, doorY = h.y + h.h + 0.5;
    for (let i = 0; i < k; i++) {
      const hh = hash2(h.id, i + 11), s = hh % 97, small = (s % 7) === 0 ? 2 : 0;
      if (!live) {                                                 // the still look at the doors; v0.40: shown at every hour, because at 100x a day lasts under a second and hiding them at night made the crowd blink
        const ph = ((now / 700) + s) % 6.283, bob = Math.abs(Math.sin(ph)) < 0.35 ? 1 : 0;
        const ax = Math.round((doorX + ((s % 9) - 4) * 0.34 + Math.sin(ph * 0.4) * 0.15) * T), ay = Math.round((doorY + (((s / 9) | 0) % 4) * 0.3) * T) - bob;
        cwFigure(g, ax, ay, s, small, 0, 0); st.figures++; continue;
      }
      if (panic && cpHeld(w, h, hh, panic)) continue;              // v0.58: drawn by crowdpanic.js instead
      if (!cwPlace(w, h, C, home, hh, tod, P)) continue;
      const { x, y, mode, role, rolePlay } = P, step = mode === 'walk' ? ((now / 140 + s) | 0) % 2 : 0, bob = step; if (mode === 'walk') st.walking++; else if (mode === 'work') st.working++;
      const gx = Math.floor(x), gy = Math.floor(y); if (!inView(gx, gy, 1, 1) || (w.under && w.under[gy * CFG.W + gx])) continue;
      const ph = (now / 700) + s, still = mode === 'idle' || mode === 'chat' ? (Math.abs(Math.sin(ph)) < 0.35 ? 1 : 0) : 0, sw = mode === 'work' ? ((now / 220 + s) | 0) % 2 : 0;
      const ax = Math.round(x * T), ay = Math.round(y * T);
      const veh = mode === 'walk' ? cwVehicleKind(w, role, s) : null; if (panic) g.globalAlpha = Math.max(0, cpFresh(w, h, hh, panic));
      if (veh) { cwVehicle(g, ax, ay, veh, P.dx >= 0 ? 1 : -1, now, s); st.vehicles = (st.vehicles || 0) + 1 }
      else cwFigure(g, ax, ay, s, small, mode === 'work' ? (rolePlay === 'food' ? 0 : sw) : mode === 'walk' ? bob : still, mode === 'walk' ? step : 0);
      if (rolePlay) cwTool(g, rolePlay, ax, ay, sw);
      if (panic) g.globalAlpha = 1; st.figures++;
    }
  }
  if (live) { cwServices(g, w, inView, T, now, hs); goodsTraffic(g, w, inView, T, now, CWK.t) }       // v0.59 (#349, #350)
}
/* v0.42: vehicles on the roads. Haulers (wood, stone) ride a cart from paved ways on, a truck from engines on; from highways a share of the other walkers drive a car. Display only, no random numbers. */
function cwVehicleKind(w, role, s) {
  const L = transportLevel(w); if (!L) return null;
  if (role === 'wood' || role === 'stone') return L >= 3 ? 'truck' : 'cart';
  if (L >= 4 && s % 3 === 0) return 'car'; return null;
}
function cwVehicle(g, ax, ay, kind, dir, now, s) {
  const r = (c, x, y, w2, h2) => { g.fillStyle = c; g.fillRect(dir > 0 ? ax + x : ax - x - w2 + 1, ay + y, w2, h2) }, bob = ((now / 140 + s) | 0) % 2;
  R.vehSeen = R.vehSeen || []; if (R.vehSeen.length < 12) R.vehSeen.push({ s, ax, ay, kind }); if (s === R.vehFollow) R.vehPos = { x: ax, y: ay, t: now };       // v0.43: the camera can follow one vehicle (key V)
  const big = kind === 'police' || kind === 'car';       // v0.53: cars were smaller than the people beside them; they are about a third bigger now (people are never scaled)
  r('rgba(0,0,0,.25)', big ? -8 : -6, 0, big ? 17 : 13, 2);
  if (kind === 'cart') { r('#8a6a3a', -6, -6, 9, 4); r('#b98a4a', -5, -7, 7, 1); r('#3a2a18', -5, -2 + bob * 0, 3, 3); r('#3a2a18', 0, -2, 3, 3); r('#7a5a34', 4, -5, 5, 3); r('#4a3622', 8, -7, 2, 3); r('#c9b48a', 9, -9, 2, 2) }
  else if (kind === 'truck') { r('#6f7a86', -7, -8, 9, 6); r('#b98a4a', -6, -9, 7, 1); r('#c8553a', 2, -7, 5, 5); r('#9ad0e8', 5, -6, 2, 2); r('#2a2a30', -5, -2, 3, 3); r('#2a2a30', 3, -2, 3, 3) }
  else if (kind === 'fire') { r('#c8302a', -7, -8, 14, 5); r('#e8e8ec', -6, -4, 12, 1); r('#9ad0e8', 4, -7, 2, 2); r('#b8b8c0', -6, -10, 8, 1); r('#2a2a30', -5, -2, 3, 3); r('#2a2a30', 3, -2, 3, 3); if (((now / 200) | 0) % 2) r('#ffd040', 0, -11, 2, 1) }
  else if (kind === 'ambulance') { r('#f0f0f4', -6, -8, 12, 6); r('#d03a3a', -1, -7, 3, 1); r('#d03a3a', 0, -8, 1, 3); r('#9ad0e8', 4, -7, 2, 2); r('#2a2a30', -4, -2, 3, 3); r('#2a2a30', 3, -2, 3, 3); if (((now / 250) | 0) % 2) r('#5090ff', -1, -10, 2, 1) }
  else if (kind === 'police') { r('#2f3a50', -7, -6, 14, 4); r('#e8e8ec', -3, -9, 8, 3); r('#9ad0e8', -2, -9, 6, 2); r('#2a2a30', -5, -2, 3, 3); r('#2a2a30', 3, -2, 3, 3); if (((now / 250) | 0) % 2) r('#d03a3a', 0, -11, 2, 2); else r('#5090ff', 2, -11, 2, 2) }
  else { r('#3d7fc8', -7, -6, 14, 4); r('#2f65a0', -3, -9, 8, 3); r('#9ad0e8', -2, -9, 6, 2); r('#2a2a30', -5, -2, 3, 3); r('#2a2a30', 3, -2, 3, 3); r('#ffe9a0', 6, -5, 1, 1) }
}

/* v0.46: the services at work, display only (no random numbers, nothing saved). Fire engines race from the station to a blaze, an ambulance shuttles from the hospital to a home,
   pupils walk to school in the morning, a patrol car circles its station, artists play at the theatre and bathers gather at the baths; a helicopter flies the far sick in the modern age.
   Capped, and only what is on screen. */
const CW_SVC = { maxVeh: 8, maxFig: 24 };
const CWK = { t: 0, last: 0 };
/* v0.53: the clock that moves the service vehicles along their roads: it runs with the real time but stops while the game is paused (the lights and rotors keep their own animation) */
function cwClock(now, sp) { const d = CWK.last ? Math.min(250, Math.max(0, now - CWK.last)) : 0; CWK.last = now; if (sp > 0) CWK.t += d; return CWK.t }
function cwServices(g, w, inView, T, now, hs) {
  if (!w.of) return; const mv = cwClock(now, typeof R !== 'undefined' && R.speed !== undefined ? R.speed : 1); let veh = 0, fig = 0; const P = { x: 0, y: 0, dx: 0 }, tod = w.tod, near = (b, pad) => inView(b.x - pad, b.y - pad, b.w + pad * 2, b.h + pad * 2);
  const L = transportLevel(w), drive = (b, c, kind, ph, s) => {         // a vehicle going along the road from a to b and back (ph 0..1), or standing when there is no road
    const r = cwRoute(w, b, c); if (!r) return false; const f = ph < 0.5 ? ph * 2 : 2 - ph * 2; cwAt(r, f, P); if (w.under && w.under[(P.y | 0) * CFG.W + (P.x | 0)]) return false;
    cwVehicle(g, Math.round(P.x * T), Math.round(P.y * T), kind, (ph < 0.5 ? P.dx : -P.dx) >= 0 ? 1 : -1, now, s); veh++; return true };
  const fires = typeof burningOf === 'function' ? burningOf(w) : [];
  if (fires.length) { const sts = w.of('firestation'); for (const f of fires.slice(0, 3)) { if (veh >= CW_SVC.maxVeh || !near(f, 20)) continue; const st = sts.slice().sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[0]; if (st) drive(st, f, 'fire', ((mv / 6000) + f.id * 0.37) % 1, f.id) } }
  for (const h of w.of('hospital')) {
    if (veh >= CW_SVC.maxVeh || !near(h, 14)) continue; const homes = hs; if (!homes.length) continue;
    const far = L >= 5 && w.pop > 400 && (h.id % 3 === 0), to = cwHomesNear(h, hs, 6)[(((w.day * 7 + h.id) % 6) | 0)] || homes[(w.day + h.id) % homes.length];
    if (far) { const ph = ((mv / 9000) + h.id * 0.21) % 1, f = ph < 0.5 ? ph * 2 : 2 - ph * 2, ax = Math.round((h.x + 1.5 + f * 26) * T), ay = Math.round((h.y - 3 - Math.sin(f * 3.14) * 2) * T); cwHelicopter(g, ax, ay, now); veh++ }
    else if (to) drive(h, to, 'ambulance', ((mv / 8000) + h.id * 0.29) % 1, h.id + 5);
  }
  for (const b of w.of('police')) { if (veh >= CW_SVC.maxVeh || !near(b, 14)) continue; const to = cwHomesNear(b, hs, 4)[(b.id + w.day) % 4]; if (to) drive(b, to, 'police', ((mv / 10000) + b.id * 0.17) % 1, b.id + 9) }
  const pupil = tod >= CW_DAY.leave && tod < CW_DAY.arrive + 0.02;
  for (const sc of w.of('school')) {
    if (fig >= CW_SVC.maxFig || !near(sc, 14)) continue; const homes = cwHomesNear(sc, hs, 5);
    for (let i = 0; i < 4 && i < homes.length; i++) {
      const hm = homes[i], s = (sc.id * 31 + i * 17) % 97;
      if (pupil) { const r = cwRoute(w, hm, sc); if (!r) continue; cwAt(r, Math.min(1, (tod - CW_DAY.leave) / (CW_DAY.arrive - CW_DAY.leave)), P); if (isWet(w, P.x, P.y)) continue; cwFigure(g, Math.round(P.x * T), Math.round(P.y * T), s, 2, ((now / 140 + s) | 0) % 2, ((now / 140 + s) | 0) % 2); fig++ }
      else if (tod >= CW_DAY.arrive && tod < CW_DAY.finish && i < 2) { cwFigure(g, Math.round((sc.x + 0.7 + i * 1.1) * T), Math.round((sc.y + sc.h + 0.5) * T), s, 2, 0, 0); fig++ }       // at play by the door
    }
  }
  const eve = tod >= CW_DAY.finish && tod < CW_DAY.in;
  for (const th of w.of('theatre')) { if (fig >= CW_SVC.maxFig || !near(th, 8)) continue; for (let i = 0; i < 3; i++) { const s = (th.id * 13 + i * 29) % 97, x = th.x + 1 + i * 1.2, y = th.y + th.h + 0.6; cwFigure(g, Math.round(x * T), Math.round(y * T), s, 0, eve ? ((now / 300 + s) | 0) % 2 : 0, 0); if (eve) { g.fillStyle = '#e8c860'; g.fillRect(Math.round(x * T) + 3, Math.round(y * T) - 9 - (((now / 300 + s) | 0) % 2), 2, 2) } fig++ } }
  for (const ba of w.of('baths')) { if (fig >= CW_SVC.maxFig || !near(ba, 8)) continue; for (let i = 0; i < 3; i++) { const s = (ba.id * 11 + i * 23) % 97; cwFigure(g, Math.round((ba.x + 0.8 + i * 1.3) * T), Math.round((ba.y + ba.h + 0.5) * T), s, 0, 0, 0); g.fillStyle = '#d8f0f8'; g.fillRect(Math.round((ba.x + 0.8 + i * 1.3) * T) - 2, Math.round((ba.y + ba.h + 0.5) * T) - 11, 5, 2); fig++ } }       // a towel on the head
  const st = CW.stats; st.svcVeh = veh; st.svcFig = fig;
}
const CWH = { bv: -1, m: new Map() };
function cwHomesNear(b, hs, n) {         // the nearest homes to a service building, cached until a building goes up or comes down
  if (CWH.bv !== (CW.bv | 0)) { CWH.bv = CW.bv | 0; CWH.m.clear() }
  const k = b.id + ':' + n; let a = CWH.m.get(k); if (a) return a;
  a = hs.slice().sort((p, q) => Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y)).slice(0, n); CWH.m.set(k, a); return a;
}
function cwHelicopter(g, ax, ay, now) {
  g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(ax - 4, ay + 14, 9, 2);
  g.fillStyle = '#e8e8ec'; g.fillRect(ax - 4, ay - 2, 9, 4); g.fillStyle = '#c8553a'; g.fillRect(ax - 4, ay, 9, 1); g.fillStyle = '#9ad0e8'; g.fillRect(ax + 2, ay - 1, 3, 2); g.fillStyle = '#e8e8ec'; g.fillRect(ax - 9, ay, 5, 1);
  const sp = ((now / 60) | 0) % 2; g.fillStyle = '#2a2a30'; g.fillRect(ax - (sp ? 7 : 4), ay - 4, sp ? 14 : 8, 1);
}
/* a house just off the screen may still have a worker on screen: only the houses within a few tiles of the view are counted in */
function cwNear(h, inView) { return inView(h.x - 14, h.y - 14, h.w + 28, h.h + 28) }
