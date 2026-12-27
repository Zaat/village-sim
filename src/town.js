/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   town.js — the town "mind": what to build, who does which job, and the
   random events that give the story texture. Villagers decide WHEN and HOW.
   ========================================================================== */
const UPGRADE_COST = [null, { wood: 6, stone: 0 }, { wood: 4, stone: 8 }, { wood: 3, stone: 10 }, { wood: 4, stone: 12 }, { wood: 4, stone: 16 }, { wood: 4, stone: 18 }, { wood: 4, stone: 24 }, { wood: 6, stone: 32 }];
function makeBp(w, type, x, y, extra) {
  const tb = type === 'upgrade' ? w.buildings.get(extra.target) : null, [bw, bh] = type === 'road' ? [1, 1] : tb ? [tb.w, tb.h] : CFG.SIZE[type];
  let cost = type === 'upgrade' ? (UPGRADE_COST[extra.toStyle] || { wood: 6, stone: 0 }) : CFG.COST[type];
  cost = matCost(w, type, extra && extra.toStyle, cost);
  const bp = { id: w.bpnext++, type, x, y, w: bw, h: bh, idx: y * CFG.W + x, cost, ...(extra || {}), have: { wood: 0, stone: 0 }, inc: { wood: 0, stone: 0 }, prog: 0, time: CFG.BUILD_TIME[type], workers: 0, alive: true, ready() { return this.have.wood >= this.cost.wood && this.have.stone >= this.cost.stone } };
  w.bps.push(bp); for (let dy = 0; dy < bh; dy++) for (let dx = 0; dx < bw; dx++) w.bpAt.set((y + dy) * CFG.W + x + dx, bp);
  return bp;
}
/* v0.49 (#245): the built-up area as a coarse mask (4x4-tile cells, marked within EDGE.r tiles of any town building or settlement), so a town that has filled the ground around
   its first camp keeps growing from its own edge along the land (valleys, passes, coasts) instead of stopping at a fixed distance from the camp. Rebuilt at most once a day. */
const EDGE = { cell: 4, r: 12, far: 9999 };
const EDGE_SKIP = new Set(['logcamp', 'minecamp', 'lodge', 'road']);
function edgeMask(w) {
  const n = w.buildings.size; if (w._em && w._em.day === w.day && w._em.n === n) return w._em;
  const C = EDGE.cell, gw = Math.ceil(CFG.W / C), gh = Math.ceil(CFG.H / C), m = new Uint8Array(gw * gh), R = Math.ceil(EDGE.r / C); let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, far = 0;
  const mark = (x, y) => { const cx = Math.floor(x / C), cy = Math.floor(y / C); for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const gx = cx + dx, gy = cy + dy; if (gx < 0 || gy < 0 || gx >= gw || gy >= gh || dx * dx + dy * dy > R * R + 1) continue; m[gy * gw + gx] = 1; if (gx < x0) x0 = gx; if (gx > x1) x1 = gx; if (gy < y0) y0 = gy; if (gy > y1) y1 = gy } far = Math.max(far, Math.hypot(x - w.cx, y - w.cy)) };
  for (const b of w.buildings.values()) if (!EDGE_SKIP.has(b.type)) mark(b.x + (b.w >> 1), b.y + (b.h >> 1));
  const C2 = w.city; if (C2 && C2.hamlets) for (const h of C2.hamlets) mark(h.x, h.y);
  return (w._em = { day: w.day, n, m, gw, gh, x0: x0 * C, y0: y0 * C, x1: x1 * C + C, y1: y1 * C + C, far });
}
const nearTown = (em, x, y) => { const gx = Math.floor(x / EDGE.cell), gy = Math.floor(y / EDGE.cell); return gx >= 0 && gy >= 0 && gx < em.gw && gy < em.gh && em.m[gy * em.gw + gx] === 1 };
const edgeReach = em => Math.max(320, Math.round(em.far * 2.2 + 80));       // the walking flood must cover the whole town once it has spread
function placeBuilding(w, type, wide, at, noLot) {       // `at` (a hamlet) restricts the search to the ground around it
  if (calWaiting(w, type)) return null;       // v0.58: what fell in a disaster is rebuilt where it stood, before anything new of its kind
  const [bw, bh] = CFG.SIZE[type], L = CFG.LATTICE, cands = [], { W, H } = CFG, pop = w.pop, sc = wide ? clamp(Math.sqrt(pop / 1200), 1, 2) : 1, k = wide ? 1.9 * sc : 1, dmax = at ? 200 : wide ? 74 * sc : 40;       // a bigger town reaches further for ground (a city of thousands covers more land than a village)
  const isle = at && typeof isleHam === 'function' && isleHam(w, at), ir = isle ? clamp(12 + 0.9 * homesNear(w, at.x, at.y, 30).n, 12, 42) : 0;       // v0.49: an island settlement searches a window that grows with its homes
  let ax0 = at ? at.x - (isle ? ir : 10) : w.cx - Math.round(45 * k), ax1 = at ? at.x + (isle ? ir : 10) : w.cx + Math.round(45 * k), ay0 = at ? at.y - (isle ? ir * 0.8 : 8) : w.cy - Math.round(36 * k), ay1 = at ? at.y + (isle ? ir * 0.8 : 8) : w.cy + Math.round(36 * k);
  if (isle) { ax0 = Math.round(ax0); ay0 = Math.round(ay0); ax1 = Math.round(ax1); ay1 = Math.round(ay1) }
  const dockSide = !!(SERVICES[type] && SERVICES[type].dock), hillSide = type === 'park' || (type === 'power' && w.has('renewables')), quarries = hillSide ? w.of('minecamp') : [], lotLim = type === 'house' && !noLot && w.city ? lotRelLimit(w) : 0, em = wide && !at ? edgeMask(w) : null; if (em) { if (em.x0 < ax0) ax0 -= Math.ceil((ax0 - em.x0) / L) * L; if (em.y0 < ay0) ay0 -= Math.ceil((ay0 - em.y0) / L) * L; ax1 = Math.max(ax1, em.x1); ay1 = Math.max(ay1, em.y1) }       // v0.49: the wide search also covers the town's own edge
  for (let y = ay0; y <= ay1; y += L) for (let x = ax0; x <= ax1; x += L) {
    if (x < 2 || y < 2 || x + bw >= W - 2 || y + bh >= H - 2) continue;
    let ok = !inReserve(w, x, y), trees = 0;
    for (let dy = 0; dy < bh && ok; dy++) for (let dx = 0; dx < bw; dx++) {
      const i = (y + dy) * W + x + dx;
      const ft = w.feat[i], wood = ((type === 'farm' || (type === 'house' && wide)) && w.trees > w.trees0 * 0.55 || (at && (type === 'plaza' || type === 'monument'))) && (ft === FEAT.OAK || ft === FEAT.PINE);       // v0.41: a square or a monument the council has chosen for a district may be cut out of the trees there       // a field, or a home when the close ground is full, may be made by clearing woodland while at least half the forest stands (it is the town's fuel and timber): the timber is kept
      if ((w.terr[i] !== TERR.GRASS && !((w.terr[i] === TERR.SAND || w.terr[i] === TERR.SHALLOW) && dockSide) || (w.terr[i] === TERR.ROCK && hillSide)) || (ft && !wood) || w.bmap[i] || w.road[i] || w.bpAt.has(i) || w.claim[i] >= 0 || (w._lkT && w._lkT.has(i))) { ok = false; break }
      if (wood) trees++;
    }
    if (!ok) continue;
    if (dockSide && blocksMooring(w, x, y, bw, bh)) continue;
    if (hillSide && w.terr[y * W + x] === TERR.ROCK && quarries.some(q => Math.hypot(q.x - x, q.y - y) < 9)) continue;       // v0.52: late cities may use the hills (a park with a lookout, wind turbines), never the rock the quarry works
    if (lotLim && type === 'house') { const v = lvAt(w, x, y); if (v >= 0 && v < lotLim && !lotYard(w, x, y, bw, bh)) continue }       // v0.51: garden lots on cheap ground while land is plentiful
    const d = Math.hypot(x - w.cx, y - w.cy); if (d < 2.5 || (d > dmax && !isle && !(em && nearTown(em, x, y)))) continue;
    if (w._svcGap && SERVICES[type] && !at && svcTooClose(w, type, x, y, w._svcGap)) continue;       // v0.53 (#343): a firm gap between two of one kind
    const score = at ? Math.hypot(x - at.x, y - at.y) + w.r() * 2 : SERVICES[type] ? svcScore(w, type, x, y, d) : type === 'house' ? houseScore(w, x, y, d, pop) : type === 'farm' ? farmScore(w, x, y, d, pop) : type === 'workshop' || type === 'foundry' ? workshopScore(w, x, y, d) : type === 'power' ? powerScore(w, x, y, d) : type === 'store' ? Math.abs(d - 5) + w.r() * 2 : type === 'market' ? Math.abs(d - 5.5) + w.r() * 2 : type === 'plaza' ? Math.abs(d - 4.5) + w.r() * 1.5 : type === 'tavern' ? Math.abs(d - 7) + w.r() * 2 : Math.abs(d - 9) + w.r() * 3;
    cands.push({ x, y, score: score + trees * 1.2 - (hillSide && w.terr[y * W + x] === TERR.ROCK ? 4 : 0) });
  }
  if (w.play && w.play.nz && PLACE[type]) { const zs = [], uz = []; for (const c of cands) { const f = zoneFit(w, type, c.x, c.y, bw, bh); if (f > 0) zs.push(c); else if (f === 0) uz.push(c) } cands.splice(0, cands.length, ...(zs.length ? zs : uz)) }       // painted zones (Play): inside the right zone first, never inside another
  cands.sort((a, b) => a.score - b.score);
  if (cands.length) {
    const s0 = w._st; w.search(isle ? at.x : w.cx - 1, isle ? at.y + 2 : w.cy, () => false, isle ? 260 : em ? edgeReach(em) : wide ? 320 : 120); if (w._st === s0) return null;       // one flood from camp tells which sites can be walked to (many floods for the best few used to fail together when they were all cut off)
    const seen = w._seen, st = w._st;
    for (const c of cands.slice(0, 700)) {       // the best sites first; a pocket the people cannot walk to (across water, behind woods) must not hide the ones they can
      let ok = false; for (let dy = -1; dy <= bh && !ok; dy++) for (let dx = -1; dx <= bw; dx++) { if ((dx < 0 || dx >= bw) && (dy < 0 || dy >= bh)) continue; const xx = c.x + dx, yy = c.y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H && seen[yy * W + xx] === st) { ok = true; break } }
      if (ok) { if (wide) w.sprawl = (w.sprawl || 0) + 1; const bp = makeBp(w, type, c.x, c.y); if (dockSide && onWater(w, bp)) { bp.stilt = true; bp.cost = stiltCost(bp.cost) } return bp }       // v0.52: a quay or a fish market may stand out on piles over the shallows
    }
  }
  if (lotLim) { if (!wide && !at) { const r = placeBuilding(w, type, true); if (!r && !w.deferredSearch) w.noRoom = w.day; return r } return placeBuilding(w, type, wide, at, true) }       // v0.51: yards first, near and then far; only then do the yards fill in
  if (!wide && !at && (type === 'house' || type === 'farm' || type === 'store')) { const r = placeBuilding(w, type, true); if (!r && type === 'house' && !w.deferredSearch) w.noRoom = w.day; return r }   // the close ground is full: look further out, in suburbs and hamlets
  return null;
}
/* ----- v0.52 (#230): the stilt quarter. When the dry ground round the town is full, homes may stand on shallow water, on piles, with plank walks between them. The water tiles themselves are not changed (fish stay, boats still pass the gaps): `w.deck` marks the shallow tiles that are walked on. ----- */
const onWater = (w, b) => { for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++) if (w.terr[(b.y + dy) * CFG.W + b.x + dx] === TERR.SHALLOW) return true; return false };
/* a quay, fish market or stilt home must never close the water in front of a dock where the boats moor */
function blocksMooring(w, x, y, bw, bh) { for (const d of w.of('dock')) { const [ux, uy] = d.dir || [0, 0]; for (let k = 1; k <= 3; k++) { const mx = d.x + ux * k, my = d.y + uy * k; if (mx >= x - 1 && mx <= x + bw && my >= y - 1 && my <= y + bh) return true } } return false }
const stiltCost = c => ({ wood: Math.ceil(c.wood * 1.5), stone: c.stone });
/* the plank walks round a finished stilt home: shallow tiles on the four sides (not the corners) become walkable, so the next home can be reached from this one */
function deckRing(w, b) {
  const { W, H } = CFG; let n = 0;
  const mk = (x, y) => { if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) return; const i = y * W + x; if (w.terr[i] === TERR.SHALLOW && !w.deck[i] && !w.bmap[i] && !w.feat[i]) { w.deck[i] = 1; n++ } };
  for (let k = 0; k < b.w; k++) { mk(b.x + k, b.y - 1); mk(b.x + k, b.y + b.h) } for (let k = 0; k < b.h; k++) { mk(b.x - 1, b.y + k); mk(b.x + b.w, b.y + k) }
  if (n) { w.terrVer = (w.terrVer || 0) + 1; w._bv = (w._bv | 0) + 1 }
}
/* a hillside terrace: a home cut into bare rock, with a retaining wall. More stone to build, and the foundation returns some of it. Never on the rock the quarry works. */
const terraceCost = c => ({ wood: c.wood, stone: c.stone + 5 });
function spareSite(w, kind) {
  const water = kind === 'stilt';
  if (water ? (!w.has('seatrade') || w.pop < 40 || w.stock.wood < stiltCost(CFG.COST.house).wood + 6) : (!w.has('masonry') || w.pop < 30 || w.stock.wood < CFG.COST.house.wood + 6 || w.stock.stone < terraceCost(CFG.COST.house).stone + 2)) return null;
  const [bw, bh] = CFG.SIZE.house, L = CFG.LATTICE, { W, H } = CFG, cands = [], want = water ? TERR.SHALLOW : TERR.ROCK, quarries = water ? [] : w.of('minecamp');
  for (let y = w.cy - 48; y <= w.cy + 48; y += L) for (let x = w.cx - 60; x <= w.cx + 60; x += L) {
    if (x < 2 || y < 2 || x + bw >= W - 2 || y + bh >= H - 2) continue;
    let ok = true;
    for (let dy = 0; dy < bh && ok; dy++) for (let dx = 0; dx < bw; dx++) { const i = (y + dy) * W + x + dx; if (w.terr[i] !== want || w.feat[i] || w.bmap[i] || w.road[i] || w.bpAt.has(i) || w.claim[i] >= 0) { ok = false; break } }
    if (!ok) continue;
    const d = Math.hypot(x - w.cx, y - w.cy); if (d < 2.5 || d > 62) continue;
    if (water && blocksMooring(w, x, y, bw, bh)) continue;
    if (!water && (quarries.some(q => Math.hypot(q.x - x, q.y - y) < 10) || countFeat(w, x + 1, y + 1, 3, f => f === FEAT.STONE) > 0)) continue;       // the rock the quarry needs stays as it is
    cands.push({ x, y, score: d + (x * 0.0007 + y * 0.0003) });       // no random draws: ties are broken by position
  }
  if (!cands.length) return null;
  cands.sort((a, b) => a.score - b.score);
  const s0 = w._st; w.search(w.cx - 1, w.cy, () => false, 320); if (w._st === s0) return null;
  const seen = w._seen, st = w._st;
  for (const c of cands.slice(0, 400)) {
    let ok = false; for (let dy = -1; dy <= bh && !ok; dy++) for (let dx = -1; dx <= bw; dx++) { if ((dx < 0 || dx >= bw) && (dy < 0 || dy >= bh)) continue; const xx = c.x + dx, yy = c.y + dy; if (seen[yy * W + xx] === st) { ok = true; break } }
    if (ok) return { ...c, kind };
  }
  return null;
}
/* when the dry ground is full: the nearer of a terrace on the rock and a stilt home on the shallows */
function placeSpare(w) {
  if (calWaiting(w, 'house')) return null;
  const t = spareSite(w, 'terrace'), s = spareSite(w, 'stilt'), c = t && (!s || t.score <= s.score) ? t : s; if (!c) return null;
  const first = !w.houses().some(h => h[c.kind]);
  const bp = makeBp(w, 'house', c.x, c.y); bp[c.kind] = true; bp.cost = c.kind === 'stilt' ? stiltCost(bp.cost) : terraceCost(bp.cost);
  if (first) w.say(c.kind === 'stilt' ? 'The dry ground is full. The council weighs dikes and drained land against building on piles over the shallows, and chooses the piles: cheaper over twenty years, and the fish stay.' : 'The flat ground is full. The council weighs levelling the hillside against building into it, and chooses terraces: no great works, and the foundation stone is used again.');
  return bp;
}
const placeStilt = placeSpare;
/* why can no home be placed? Counts every lattice site by the first thing that rules it out, then how many of the free ones can be walked to from camp. Read only; used by concerns, the diagnostics and the probes. */
function placeFunnel(w, type, wide) {
  type = type || 'house'; const [bw, bh] = CFG.SIZE[type], L = CFG.LATTICE, { W, H } = CFG, sc = wide ? clamp(Math.sqrt(w.pop / 1200), 1, 2) : 1, k = wide ? 1.9 * sc : 1, dmax = wide ? 74 * sc : 40, f = { cells: 0, edge: 0, water: 0, tree: 0, built: 0, road: 0, plan: 0, claimed: 0, near: 0, far: 0, free: 0, reach: 0, unreach: 0 }, free = [];
  const em = wide ? edgeMask(w) : null; let ax0 = w.cx - Math.round(45 * k), ax1 = w.cx + Math.round(45 * k), ay0 = w.cy - Math.round(36 * k), ay1 = w.cy + Math.round(36 * k);       // v0.49: the same search area as placeBuilding (the town's own edge included)
  if (em) { if (em.x0 < ax0) ax0 -= Math.ceil((ax0 - em.x0) / L) * L; if (em.y0 < ay0) ay0 -= Math.ceil((ay0 - em.y0) / L) * L; ax1 = Math.max(ax1, em.x1); ay1 = Math.max(ay1, em.y1) }
  for (let y = ay0; y <= ay1; y += L) for (let x = ax0; x <= ax1; x += L) {
    f.cells++; if (x < 2 || y < 2 || x + bw >= W - 2 || y + bh >= H - 2) { f.edge++; continue }
    let why = null;
    for (let dy = 0; dy < bh && !why; dy++) for (let dx = 0; dx < bw; dx++) {
      const i = (y + dy) * W + x + dx;
      if (w.terr[i] !== TERR.GRASS) why = 'water'; else if (w.feat[i]) why = 'tree'; else if (w.bmap[i]) why = 'built'; else if (w.road[i]) why = 'road'; else if (w.bpAt.has(i)) why = 'plan'; else if (w.claim[i] >= 0) why = 'claimed';
      if (why) break;
    }
    if (why) { f[why]++; continue }
    const d = Math.hypot(x - w.cx, y - w.cy); if (d < 2.5) { f.near++; continue } if (d > dmax && !(em && nearTown(em, x, y))) { f.far++; continue }
    f.free++; free.push([x, y]);
  }
  if (free.length) {
    w.search(w.cx - 1, w.cy, () => false, em ? edgeReach(em) : wide ? 320 : 120); const seen = w._seen, st = w._st;       // one flood from camp: every tile it touched can be walked to
    for (const [x, y] of free) { let ok = false; for (let dy = -1; dy <= bh && !ok; dy++) for (let dx = -1; dx <= bw; dx++) { if ((dx < 0 || dx >= bw) && (dy < 0 || dy >= bh)) continue; const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H && seen[yy * W + xx] === st) { ok = true; break } } if (ok) f.reach++; else f.unreach++ }
  }
  return f;
}
/* the housing diagnosis: when beds run short, what is actually in the way? Cached for six days; also kept in w.hdiag for the diagnostics report. */
function housingDiag(w) {
  if (w.hdiag && w.day - w.hdiag.day < 6) return w.hdiag;
  const pop = w.pop, bps = w.bps.filter(b => b.type !== 'road'), cap = 2 + Math.floor(pop / 8) + (ordersOf(w).build ? 4 : 0), hb = bps.filter(b => b.type === 'house'), cost = CFG.COST.house, why = [];
  const wait = bps.filter(b => !b.ready()).length, f = placeFunnel(w, 'house', true), fc = placeFunnel(w, 'house', false);
  if (bps.length >= cap) why.push(`${bps.length} building projects are already open, which is as many as the village can run at once (${cap})${wait ? `; ${wait} of them still wait for materials` : ''}`);
  if (w.stock.wood < cost.wood || w.stock.stone < cost.stone) why.push(`there is not enough ${w.stock.wood < cost.wood ? 'wood' : 'stone'} in store for another home`);
  if (!f.reach) why.push(`there is no free ground that people can walk to (${f.free} sites are free, but cut off by water, trees or buildings)`);
  else if (!fc.reach) why.push('the ground close to the village is full; homes now go up further out');
  if (hb.length && hb.every(b => !b.workers) && w.day > 3) why.push('homes are planned, but nobody is working on them');
  const d = { day: w.day, pop, beds: w.beds(), homes: w.houses().length, open: hb.length, cap, wait, stock: { wood: Math.floor(w.stock.wood), stone: Math.floor(w.stock.stone), food: Math.floor(w.stock.food) }, close: fc, wide: f, why }; w.hdiag = d; return d;
}
/* camps: built beside dense resources once the village has the know-how */
const CAMP_INFO = {
  logcamp: { tech: 'forestry', res: 'wood', limit: pop => Math.min(3, 1 + Math.floor(pop / 45)), min: 16, r: 8, count: (w, x, y, r) => countFeat(w, x, y, r, f => f === FEAT.OAK || f === FEAT.PINE) },
  minecamp: { tech: 'mining', res: 'stone', limit: pop => Math.min(2, 1 + Math.floor(pop / 60)), min: 8, r: 7, count: (w, x, y, r) => countFeat(w, x, y, r, f => f === FEAT.STONE) },
  lodge: { tech: 'lodges', res: 'food', limit: pop => Math.min(2, 1 + Math.floor(pop / 70)), min: 3, r: 12, count: (w, x, y, r) => w.animals.reduce((n, a) => n + (a.alive && a.kind !== 'wolf' && Math.hypot(a.x - x, a.y - y) <= r ? 1 : 0), 0) },
};
function countFeat(w, x, y, r, pred) {
  let n = 0; for (let yy = Math.max(0, y - r); yy <= Math.min(CFG.H - 1, y + r); yy++) for (let xx = Math.max(0, x - r); xx <= Math.min(CFG.W - 1, x + r); xx++) if (pred(w.feat[yy * CFG.W + xx])) n++;
  return n;
}
function placeCamp(w, type) {
  const info = CAMP_INFO[type], { W, H } = CFG, same = w.of(type), cands = [];
  const miss = Math.min(5, w['miss_' + type] || 0), need = Math.max(info.min * 0.4, info.min * (1 - 0.15 * miss)), reach = 52 + 6 * miss;       // every miss in a row lowers the bar a little and looks further out (v0.36: far forests got no camp)
  for (let y = 4; y < H - 5; y += 2) for (let x = 4; x < W - 5; x += 2) {
    const d = Math.hypot(x - w.cx, y - w.cy); if (d < 10 || d > reach || same.some(c => Math.hypot(c.x - x, c.y - y) < 14)) continue;
    let ok = true;
    for (let dy = 0; dy < 2 && ok; dy++) for (let dx = 0; dx < 2; dx++) { const i = (y + dy) * W + x + dx, t = w.terr[i]; if (!(t === TERR.GRASS || t === TERR.ROCK || t === TERR.SAND) || w.feat[i] || w.bmap[i] || w.road[i] || w.bpAt.has(i) || w.claim[i] >= 0) { ok = false; break } }
    if (!ok) continue;
    const sc = info.count(w, x + 1, y + 1, info.r); if (sc < need) continue;
    cands.push({ x, y, score: sc - d * 0.35 + w.r() });
  }
  cands.sort((a, b) => b.score - a.score);
  for (const c of cands.slice(0, 6)) if (w.search(w.cx - 1, w.cy, (x, y) => w.nearRect(x, y, { x: c.x, y: c.y, w: 2, h: 2 }), 180 + 40 * miss)) { w['miss_' + type] = 0; return makeBp(w, type, c.x, c.y) }
  w['miss_' + type] = (w['miss_' + type] || 0) + 1; return null;
}
function planCamps(w) {
  const pop = w.pop, count = type => w.bps.filter(b => b.type === type).length;
  for (const type of Object.keys(CAMP_INFO)) {
    const info = CAMP_INFO[type]; if (!w.has(info.tech) || w.day < (w['next_' + type] || 0)) continue;
    if (w.of(type).length + count(type) >= info.limit(pop) || w.stock.wood < CFG.COST[type].wood + 12 || w.stock.food < pop * 2) continue;
    w['next_' + type] = w.day + 2; if (placeCamp(w, type)) return;
  }
}
function placeDock(w) {
  const { W, H } = CFG, docks = w.of('dock'), cands = [];
  const xa = Math.max(3, Math.floor(w.cx - 48)), xb = Math.min(W - 3, Math.ceil(w.cx + 49)), ya = Math.max(3, Math.floor(w.cy - 48)), yb = Math.min(H - 3, Math.ceil(w.cy + 49));       // v0.47: only the square around the camp (the circle test below is unchanged), same order, so the same candidates and the same random draws
  for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) {
    const i = y * W + x, t = w.terr[i]; if ((t !== TERR.SAND && t !== TERR.GRASS) || w.feat[i] || w.bmap[i] || w.road[i] || w.bpAt.has(i)) continue;
    const d = Math.hypot(x - w.cx, y - w.cy); if (d > 48 || docks.some(k => Math.hypot(k.x - x, k.y - y) < 7)) continue;
    for (const [ux, uy] of NB) {
      let n = 0, deep = 0; for (let k = 1; k <= 8; k++) { const xx = x + ux * k, yy = y + uy * k; if (xx < 0 || yy < 0 || xx >= W || yy >= H || w.terr[yy * W + xx] > TERR.SHALLOW) break; n = k; if (w.terr[yy * W + xx] === TERR.DEEP) deep++ }
      if (n >= 5 && deep >= 2) { cands.push({ x, y, dir: [ux, uy], score: d - deep * 0.5 + w.r() * 3 }); break }
    }
  }
  if (w.neigh) { const sea = seaMask(w), open = cands.filter(c => sea[(c.y + c.dir[1]) * W + c.x + c.dir[0]]); if (open.length) cands.splice(0, cands.length, ...open) }     // with other islands out there, prefer docks on the open sea over an inland lake
  cands.sort((a, b) => a.score - b.score);
  for (const c of cands.slice(0, 6)) {
    if (w.search(w.cx - 1, w.cy, (x, y) => x === c.x && y === c.y, 160)) return makeBp(w, 'dock', c.x, c.y, { dir: c.dir });       // must be reachable on foot from the camp
  }
  return null;
}
function planRoads(w) {
  if (!autoOn(w, 'build')) return;
  if (w.bps.filter(b => b.type === 'road').length >= 8) return;
  const targets = [...w.houses(), ...w.of('farm'), ...w.of('store'), ...w.of('logcamp'), ...w.of('minecamp'), ...w.of('lodge'), ...w.of('market'), ...w.of('plaza'), ...w.of('tavern'), ...w.of('workshop')];
  for (const b of targets) {
    if (w.connected.has(b.id)) continue; w.connected.add(b.id);
    const path = w.search(b.x, b.y, (x, y, i) => w.storeAdj[i] === 1 && !(w.bmap[i] && w.blk[i])); if (!path) continue;
    for (const i of path) { if (w.bmap[i] || w.bpAt.has(i) || w.road[i]) continue; makeBp(w, 'road', i % CFG.W, (i / CFG.W) | 0) }
    return;
  }
}
/* ---------- growth: how forgiving the world is, and how well life is going ---------- */
const HARDSHIP = [
  { name: 'Gentle', fert: 1.3, imm: 1.6, wolf: 0.6, sick: 0.7, cold: 0.7, crop: 1.08, note: 'more births and newcomers, fewer wolves, fevers and hard winters' },
  { name: 'Normal', fert: 1, imm: 1, wolf: 1, sick: 1, cold: 1, crop: 1, note: 'the usual balance' },
  { name: 'Harsh', fert: 0.75, imm: 0.55, wolf: 1.4, sick: 1.3, cold: 1.3, get crop() { return CFG.HARSH_CROP || 0.8 }, note: 'fewer births and newcomers, more wolves, fevers and hard winters' },
];
const hardOf = w => HARDSHIP[w.settings.hardship == null ? 1 : w.settings.hardship] || HARDSHIP[1];
/* how many people the town can keep the peace among, and the parts of that number (the limit card names the weakest part) */
function orderCapacity(w) {
  const def = 1 + Math.min(2, techFx(w, 'defence')), auth = 0.7 + 0.6 * (w.regime ? w.regime.ax.auth : 0.35), cov = typeof svcFx === 'function' ? Math.min(1.5, svcFx(w).police || 0) : 0,
    police = 1 + CFG.ORDER_POLICE * cov,       // the age counts through defence knowledge (def), which grows with it
    halls = typeof svcWorking === 'function' ? Math.min(5, svcWorking(w, 'distrhall')) : 0, hall = 1 + 0.1 * halls;       // v0.52: each district hall adds 10%, up to five
  return { keep: CFG.ORDER_BASE * def * auth * police * hall, def, auth, police, cov, halls, hall };
}
/* prosperity 0.3..1.8, refreshed daily: food in store, spare beds, mood and health. It nudges births, newcomers and how far ahead builders plan. */
function prosperityDay(w) {
  const pop = Math.max(1, w.pop), food = clamp(w.stock.food / pop / 6, 0, 1.5), room = clamp((w.beds() - pop) / (pop * 0.15 + 2), 0, 1);
  let mood = 0, hp = 0; for (const v of w.vills) { mood += v.mood; hp += v.health } const nv = Math.max(1, w.vills.length); mood /= nv * 100; hp /= nv * 100;       // the villagers in play speak for the town (dividing by the whole crowd made big towns look gloomy and sickly, and cut their births)
  const fa = w.vills.filter(v => v.isAdult() && v.age <= CFG.FERTILE_MAX * (w.lifeScale || 1)); w.pairNeed = fa.length >= 6 ? clamp(1 - (fa.filter(v => v.partner != null).length / fa.length) / 0.55, 0, 1) : 0;       // few couples among the fertile: people are readier to settle down
  w.lifeScale = 1 + 0.5 * Math.min(0.75, techFx(w, 'health'));       // medicine, nutrition and sanitation stretch a life by up to about 37%
  w.prosp = clamp(0.4 + 0.35 * food + 0.35 * room + 0.5 * (mood - 0.5) + 0.3 * (hp - 0.7), 0.3, 1.8);
  // order: a town can keep the peace for only so many people; beyond that crime, feuds and distrust slow births and newcomers until laws, guards and wiser rule catch up
  // v0.50 (#293): the limit is soft and moves with what the town has built: guards that reach the homes (police coverage, which grows with the city), the government and defence knowledge (which grows with the age).
  // No floor and no fixed pace: the further past the limit, the slower the growth; raise the limit and growth comes back.
  const cap = orderCapacity(w), keep = cap.keep, strain = clamp((w.pop - keep) / keep, 0, 50);
  w.order = 1 / (1 + CFG.ORDER_BITE * strain); w.orderKeep = Math.round(keep); w.prosp = clamp(w.prosp * w.order, 0.3, 1.8);
}
const fertilityMult = w => clamp(w.prosp == null ? 1 : w.prosp, 0.5, 1.6);
function crowdWant(w, pending, pop) {
  const P = w.priv; if (!P || !P.list || w.day < 60 || pop < 24) return false;
  const ad = Math.max(1, w.vills.filter(v => v.isAdult()).length), houses = w.houses(), empty = houses.filter(h => h.occ.length === 0).length;
  return P.list.length >= Math.max(4, ad * 0.3) && empty + pending < 1 && houses.length < pop / 2.5 + 6 && w.stock.wood >= 24 && w.stock.food > pop * 3;
}
function planTown(w) {
  if (!autoOn(w, 'build')) return;                  // Play: the player places the buildings (v0.35)
  const pop = w.pop, count = t => w.bps.filter(b => b.type === t).length;
  const houses = w.houses().length + count('house'), farms = w.of('farm').length + count('farm'), stores = w.of('store').length + count('store'), cap = w.beds() + count('house') * bedsOf({ style: styleNow(w) });
  const structBps = w.bps.filter(b => b.type !== 'road').length;
  const drive = ordersOf(w).build;
  if (structBps < 2 + Math.floor(pop / 8) + (drive ? 4 : 0)) {
    const room = w.cap(), yard = w.capOf('wood'), full = (w.stock.food > room * 0.8 || w.stock.wood > yard * 0.9 || winterWood(w) * CFG.DPS * 0.9 > yard * 0.85) && stores < Math.ceil(pop / 9) + 1;
    if (cap < pop + 1) placeHouse(w);
    else if (farms < farmsWanted(w) * (pop >= 1500 && w.crowd ? 1.1 : 1) && !(w.stock.food > room * 0.85 && farms >= Math.ceil(pop / 5))) { if (!placeBuilding(w, 'farm')) { w.noFarmRoom = w.day; if (cap < pop * 1.1 + 3 && w.stock.wood >= 10) placeHouse(w) } }       // no ground for a field: do not let that hold up the homes
    else if (full && stores < Math.max(10, Math.ceil(pop / 20))) placeBuilding(w, 'store');
    else if (crowdWant(w, count('house'), pop)) placeHouse(w);                                       // crowded households need somewhere to move to
    else if (cap < pop * (1.1 + 0.2 * clamp((w.prosp || 1) - 0.8, 0, 1) + (drive ? 0.3 : 0)) + 3 && w.stock.food > pop * 3 && w.stock.wood >= 10) placeHouse(w);       // build ahead when life is good
  }
  if (w.has('boats') && w.fishOK && !w.bps.some(b => b.type === 'dock') && w.of('dock').length < Math.min(8, 1 + Math.floor(pop / (pop > 150 ? 70 : 40))) && w.stock.wood > 30) placeDock(w);
  if (w.has('trade') && pop >= 20 && w.of('market').length + count('market') < Math.min(3, 1 + Math.floor(pop / 70)) && w.stock.wood > 30) placeBuilding(w, 'market');
  if (w.has('carpentry') && pop >= 14 && !w.of('plaza').length && !count('plaza') && w.stock.wood >= 14) placeBuilding(w, 'plaza');
  if (w.has('trade') && w.of('plaza').length && pop >= 30 && w.of('tavern').length + count('tavern') < Math.min(3, 1 + Math.floor(pop / 90)) && w.stock.wood > 40) placeBuilding(w, 'tavern');
  planWorkshops(w);
  planPower(w);
  planCamps(w);
  planUpgrades(w);
  planServices(w);
  planRoads(w);
}

/* ----- resource targets: what the village wants in stock, and what it has coming ----- */
function resourceTargets(w) {
  const pop = w.pop, pend = w.pending(), s = w.season, cap = w.cap();
  const tgt = {
    wood: 16 + 3 * pop + pend.wood + ((s === 2 ? pop * 3 + w.houses().length * 6 : 0) + (s === 3 ? pop * 2 : 0)) * (1 + 0.4 * lesson(w, 'cold')), stone: 6 + 2 * pop + pend.stone,
    food: (10 + 4 * pop + (s === 2 ? pop * 8 : 0) + (s === 1 ? pop * 3 : 0)) * (1 + 0.5 * lesson(w, 'famine'))
  };
  for (const k in tgt) tgt[k] = Math.min(tgt[k], w.capOf(k) * 0.95);
  const eff = { wood: w.stock.wood + w.inbound.wood, stone: w.stock.stone + w.inbound.stone, food: w.stock.food + w.inbound.food };
  return { tgt, eff };
}

/* ----- roles ----- */
const AFFINITY = {
  builder: v => v.skill.build + v.trait.ind + v.trait.cur * 0.5, farmer: v => v.skill.farm + v.trait.ind * 0.8 + (1 - v.trait.brave) * 0.2,
  hunter: v => v.skill.hunt + v.trait.brave * 1.2 + (1 - v.trait.soc) * 0.3, fisher: v => v.skill.fish + (1 - v.trait.soc) * 0.6 + (1 - v.trait.brave) * 0.3,
  woodcutter: v => v.skill.wood + v.trait.ind * 0.8 + v.trait.brave * 0.2, miner: v => v.skill.stone + v.trait.ind * 0.7 + (1 - v.trait.soc) * 0.3
};
const DESIRE_ROLE = { wood: 'woodcutter', stone: 'miner', farm: 'farmer', build: 'builder', hunt: 'hunter', fish: 'fisher' };
const HEAVY = new Set(['builder', 'hunter', 'miner', 'woodcutter']);
const aff = (r, v) => AFFINITY[r](v) + (v.desire && v.desire.kind === 'master' && DESIRE_ROLE[v.desire.key] === r ? 0.5 : 0);
function assignRoles(w) {
  if (!autoOn(w, 'jobs')) return;                  // Play: the player gives the roles (v0.35)
  const adults = w.vills.filter(v => !v.isChild() && !v.trade && !v.roleLock), n = adults.length; if (!n) return;       // people with a trade of their own are not conscripted into the heavy roles
  const winter = w.season === 3, wolves = w.animals.some(a => a.kind === 'wolf' && a.alive);
  const farms = w.of('farm').length, building = w.bps.length, watch = Math.max(0, w.gov.policy.defense);
  const q = {
    builder: n >= 3 ? clamp(Math.round(n * 0.14) + (building > 3 ? 1 : 0) + (ordersOf(w).build ? Math.ceil(n * 0.1) : 0), 1, ordersOf(w).build ? 10 : 6) : 0,
    farmer: winter ? 0 : Math.min(farms, Math.round(n * 0.3)),
    hunter: n >= 5 ? clamp(Math.round(n * 0.1) + (wolves ? 2 : 0) + Math.round(watch * 2), 1, 7) : 0,
    fisher: w.fishOK && n >= 6 ? clamp(Math.round(n * 0.09), 1, 5) : 0,
    woodcutter: Math.max(1, Math.round(n * (w.season >= 2 ? 0.27 : 0.2))),
    miner: Math.max(n >= 4 ? 1 : 0, Math.round(n * 0.13)),
  };
  const O = ordersOf(w), hands = O.allhands;
  const { tgt, eff } = resourceTargets(w), ratio = k => eff[k] / Math.max(1, tgt[k]);       // self-correct: fewer hands on a surplus, more on a shortage
  if (ratio('wood') > 1.4) q.woodcutter = Math.max(1, Math.round(q.woodcutter * 0.5)); else if (ratio('wood') < 0.5) q.woodcutter = Math.min(Math.ceil(q.woodcutter * 1.5), Math.round(n * 0.3));
  if (ratio('stone') > 1.6) q.miner = Math.max(n >= 4 ? 1 : 0, Math.round(q.miner * 0.5)); else if (ratio('stone') < 0.5) q.miner = Math.ceil(q.miner * 1.5);
  if (ratio('food') > 1.6) { q.hunter = Math.max(1, Math.round(q.hunter * 0.5)); q.fisher = Math.round(q.fisher * 0.5) } else if (ratio('food') < 0.6) { q.hunter = Math.ceil(q.hunter * 1.5); q.fisher = Math.ceil(q.fisher * 1.5) }
  if (O.food || hands) { if (!winter) q.farmer = Math.min(farms, Math.round(n * (hands ? 0.5 : 0.42))); q.hunter = Math.min(Math.round(n * 0.25), Math.ceil(q.hunter * (hands ? 2 : 1.6))); if (q.fisher) q.fisher = Math.min(Math.round(n * 0.2), Math.ceil(q.fisher * (hands ? 2 : 1.6))) }       // standing orders from the player
  if (O.stone || hands) q.miner = Math.min(Math.round(n * 0.4), Math.ceil(q.miner * (hands ? 1.8 : 1.7)));
  if (O.fuel || hands) q.woodcutter = Math.min(Math.round(n * 0.4), Math.ceil(q.woodcutter * (hands ? 1.8 : 1.7)));
  for (const v of adults) if (v.role && HEAVY.has(v.role) && v.isElder()) v.role = null;     // elders step back from heavy labor
  const cnt = {}; for (const r of ROLES) cnt[r] = 0;
  for (const v of adults) if (v.role) cnt[v.role]++;
  for (const r of ROLES) if (cnt[r] > q[r]) {
    const mem = adults.filter(v => v.role === r).sort((a, b) => aff(r, a) - aff(r, b));
    while (cnt[r] > q[r]) { mem.shift().role = null; cnt[r]-- }
  }
  for (const r of ['builder', 'farmer', 'hunter', 'fisher', 'woodcutter', 'miner']) {
    while (cnt[r] < q[r]) {
      const pool = adults.filter(v => !v.role && !(HEAVY.has(r) && v.isElder()) && !(r === 'hunter' && !v.isAdult())); if (!pool.length) break;
      pool.sort((a, b) => aff(r, b) - aff(r, a)); const v = pool[0]; v.role = r; cnt[r]++;
      if (w.tick > 0) { w.sayAt(v, `${v.name} takes up work as a ${r}.`); v.story(`Took up work as a ${r}.`) }
    }
  }
}

/* ----- events ----- */
function ringSpot(w, d0, d1) {
  for (let k = 0; k < 40; k++) {
    const a = w.r() * 6.28, d = d0 + w.r() * (d1 - d0), x = Math.round(w.cx + Math.cos(a) * d), y = Math.round(w.cy + Math.sin(a) * d);
    if (x > 2 && y > 2 && x < CFG.W - 2 && y < CFG.H - 2 && w.walkable(y * CFG.W + x) && w.search(w.cx - 1, w.cy, (xx, yy) => xx === x && yy === y, d1 * 2.6)) return { x, y };   // must be able to walk to the village
  } return null;
}
/* v0.44 (#219): up to 3 people by name; more than that as a count with the ages (children, adults, elders) */
function whoWord(w, ids) {
  const vs = ids.map(id => w.vills.find(v => v.id === id)).filter(Boolean); if (!vs.length) return '';
  if (vs.length <= 3) return vs.length === 1 ? vs[0].name : vs.slice(0, -1).map(v => v.name).join(', ') + ' and ' + vs[vs.length - 1].name;
  const k = vs.filter(v => v.isChild()).length, e = vs.filter(v => v.isElder()).length, a = vs.length - k - e, bits = [];
  if (k) bits.push(k + (k === 1 ? ' child' : ' children')); if (a) bits.push(a + (a === 1 ? ' adult' : ' adults')); if (e) bits.push(e + (e === 1 ? ' elder' : ' elders'));
  return vs.length + ' people (' + bits.join(', ') + ')';
}
function storm(w) {
  const sh = typeof weatherShield === 'function' ? weatherShield(w) : 0, warn = sh ? ' Warnings from the satellites gave time to prepare.' : '';        // v0.48: weather satellites
  let n = 0; for (const b of w.of('farm')) if (b.state === 1 && w.r() < 0.6 * (1 - 0.5 * lesson(w, 'storm')) * (1 - sh)) { b.state = 0; b.g = 0; n++ }
  let roofs = 0; for (const b of [...w.buildings.values()]) if (b.type !== 'campfire' && (b.style || 0) < 2 && w.r() < 0.3 * (1 - sh)) { damageBuilding(w, b, baseHp(b) * (0.05 + 0.13 * w.r()), 'storm'); roofs++ }
  if (n) w.emit('event', `A violent storm tears across the island and flattens the young crops in ${n} field${n > 1 ? 's' : ''}${roofs ? ' and batters ' + roofs + ' roofs' : ''}.${warn}`, { kind: 'storm' });
  else if (roofs) w.emit('event', `A storm batters ${roofs} roofs and fences.${warn}`, { kind: 'storm' });
}
function townNewDay(w) {
  prosperityDay(w);
  const pop = w.pop, s = w.season, d = w.day, sv = w.settings.survival ? CFG.SURV_RISK : 1, dis = w.settings.disasters, hd = hardOf(w);
  if (w.seasonDay === 1 && dis) {
    if (s === 3 && w.r() < CFG.HARSH_P * sv * hd.cold) { w.harsh = true; w.emit('event', 'A bitter winter sets in. The cold will be harsh this year.', { kind: 'harsh' }) }
    if (s === 1 && w.r() < CFG.DROUGHT_P * sv) { w.drought = true; w.emit('event', 'The summer is dry. The crops grow slowly.', { kind: 'drought' }) }
  }
  if (d < 4) return;
  if (dis && s >= 1 && s <= 2) { if (w.houses().length && w.r() < 0.012 * sv * (0.35 + 0.65 * Math.min(1, w.houses().length / 8)) * (w.drought ? 2 : 1) * (1 - 0.5 * lesson(w, 'fire')) * (1 - 0.3 * Math.min(1, svcFx(w).firestation))) fire(w); if (w.r() < 0.02 * sv * (1 - 0.4 * lesson(w, 'storm'))) storm(w) }
  const cap = w.beds(), gp = w.gov.policy.growth;
  if (cap > pop + 1 && gp > -0.75 && w.r() < CFG.IMM_CHANCE * (projBuilt(w, 'monument') ? 1.35 : 1) * (projBuilt(w, 'airport') ? 1.2 : 1) * renownMul(w) * (1 + 0.8 * gp) / (w.settings.survival ? 2 : 1) * hardOf(w).imm * clamp(((w.prosp == null ? 1 : w.prosp) - 0.5) * 1.3, 0, 1.4) * (pop < 70 ? 1 : 120 / (120 + pop - 70)) * (pop < 8 && d >= 24 ? 2.5 : 1)) {            // travelers seek a home (a failing village with room and food is where survivors turn up: the way out of a collapse)
    const sp = ringSpot(w, 24, 32), n = 1 + ((w.r() * CFG.IMM_MAX) | 0);
    if (sp) {
      const names = []; for (let k = 0; k < n; k++) { const v = new Villager(w, w.r() < 0.5 ? 'f' : 'm', CFG.ADULT_DAYS + w.r() * 18, sp.x, sp.y); v.hunger = 85; v.story('Arrived at the village as a traveler seeking shelter.'); v.came = { d: w.day }; remember(w, v, 'arrive'); w.vills.push(v); names.push(v.name) }
      noteFlow(w, 'arrived', n); w.emit('event', `${names.join(', ')} arrive${n === 1 ? 's' : ''} seeking shelter, and ${n === 1 ? 'is' : 'are'} welcomed.`, { kind: 'newcomers', names, at: { x: sp.x, y: sp.y } });       // v0.58 (#417): the pin goes where they walked in
    }
  }
  if (dis && pop >= 14 && s >= 2 && w.r() < 0.045 * sv * hd.sick * clamp(pop / 40, 0.4, 1) * (1 - 0.3 * lesson(w, 'fever'))) {               // a fever sweeps through; the weak and hungry suffer most
    let sick = 0;
    for (const v of w.vills) if (w.r() < 0.28 * clamp(pop / 30, 0.55, 1)) { const frail = v.isChild() || v.isElder() ? 1.25 : 1; v.health -= (35 + w.r() * 50) * frail * (1.15 - 0.4 * v.hunger / 100) * (w.has('medicine') ? 0.6 : 1) * (1 - 0.3 * lesson(w, 'fever')) * (1 - Math.min(0.75, techFx(w, 'health'))) * svcFever(w, v); v.cause = 'fever'; sick++ }
    w.emit('event', `A fever sweeps through the village; ${sick} fall ill.`, { kind: 'fever', sick });
  }
  const preyN = w.animals.filter(a => a.alive && a.kind === 'deer').length, wolfChance = (s >= 2 ? 0.14 : s === 0 ? 0.03 : 0.05) * sv * hd.wolf * (projBuilt(w, 'bastion') ? 0.5 : 1) * (1 - 0.08 * wallsLevel(w)) * clamp(preyN / 25, 0.3, 1.4) * (1 - (w.liv ? w.liv.fx.guard : 0));       // packs return to where there is game
  if (pop >= 6 && w.r() < wolfChance && !w.animals.some(a => a.kind === 'wolf' && a.alive)) {
    const sp = ringSpot(w, 24, 32), n = 2 + ((w.r() * 3) | 0);
    if (sp) { for (let k = 0; k < n; k++) w.animals.push(new Animal(w, 'wolf', sp.x, sp.y)); w.emit('event', `A pack of ${n} wolves has been spotted near the village!`, { kind: 'wolves', at: sp }) }
  }
}
function chatTopic(w, a, b) {
  const s = w.season, pool = [];
  pool.push(`${a.name} and ${b.name} talked about the ${['sowing', 'long days', 'harvest', 'cold'][s]}.`);
  if (a.trait.cur > 0.6 && b.trait.cur > 0.6) pool.push(`${a.name} and ${b.name} argued late into the evening about why the stars move.`, `${a.name} and ${b.name} wondered what lies beyond the far hills.`, `${a.name} and ${b.name} debated how to build a stronger granary.`);
  if (a.trait.kind > 0.6 || b.trait.kind > 0.6) pool.push(`${a.name} and ${b.name} shared stories of old friends.`);
  if (w.animals.some(x => x.kind === 'wolf' && x.alive)) pool.push(`${a.name} and ${b.name} whispered about the wolves.`);
  if (w.stock.food < w.pop * 3) pool.push(`${a.name} and ${b.name} worried about the food stores.`);
  return pool[(w.r() * pool.length) | 0];
}
