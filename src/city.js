/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   city.js (v0.33): how the village grows into a town and a city.

   • Land value (0-100) on a grid of 4x4 tiles, refreshed every few days: the
     pull of the camp, market, plaza, tavern, hall and other services, roads
     and neighbours' buildings, the shore, minus the nuisance of farms, camps,
     mines and foundries.
   • Density follows value: the best ground gets the best style the village
     knows (towers in the core), the edge keeps log cabins; old homes are
     rebuilt in place as the ground gets dearer (see planUpgrades in tech.js).
   • Redevelopment: ruins are cleared, and bare farmland that the city has
     grown around is given up and the field is moved outward.
   • Hamlets: satellite clusters of homes, founded when the close ground fills
     up or the people prefer to spread out; each gets a store of its own.
   • Desire paths: villagers' footsteps are counted; the most walked ground is
     paved, and the most walked roads get the best surface first.
   • Layout character comes from regime authority, philosophy and danger.

   Pure simulation: no page access, no w.r() calls (decisions are
   deterministic from the world's state). State in w.city is saved; the
   value grid and the footfall counts are rebuilt after a load.
   ========================================================================== */
const CITY_CELL = 4;
const SERVICE_W = { plaza: 30, market: 26, tavern: 18, hall: 24, library: 16, temple: 18, amphitheatre: 14, monument: 10, store: 8, dock: 12, workshop: 6, school: 14, hospital: 16, theatre: 14, baths: 10, firestation: 8, police: 8, quay: 8, fishmarket: 6, distrhall: 10, amusement: 14 };
const NUISANCE = { farm: 9, logcamp: 14, minecamp: 14, lodge: 8, foundry: 16, workshop: 8, power: 12, barracks: 6 };
Object.assign(CFG.COST, { workshop: { wood: 18, stone: 6 } }); Object.assign(CFG.BUILD_TIME, { workshop: 170 }); Object.assign(CFG.SIZE, { workshop: [3, 2] }); Object.assign(CFG.SOLID, { workshop: true });
const COMPASS = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];

function cityState(w) { return w.city || (w.city = { hamlets: [], cleared: { farm: 0, ruin: 0 }, nextRenew: 0, nextHam: 0, lvDay: -99, placed: 0, vmax: 40, paved: 0, surfaced: 0 }) }
const lvGrid = w => { const g = Math.ceil(CFG.W / CITY_CELL); return { gw: g, gh: Math.ceil(CFG.H / CITY_CELL) } };
/* land value at a tile, or -1 before the first count */
function lvAt(w, x, y) { if (!w._lv) return -1; const { gw } = lvGrid(w); return w._lv[((y / CITY_CELL) | 0) * gw + ((x / CITY_CELL) | 0)] }
/* how the people like to lay the place out: compact (tight, walled, orderly) against spread out (hamlets, wide lanes) */
function layoutBias(w) {
  const A = w.rx ? Math.min(1, w.rx.A || 0) : 0.3, ph = (w.settings && w.settings.philosophy) || 'balanced', threat = typeof threatLevel === 'function' ? Math.min(1, threatLevel(w)) : 0;
  const age = clamp(((w.year || 0) - 6) / 60, 0, 1) * 0.3;       // v0.51: early on new homes may go to hamlets and outposts; as the town ages consolidation wins, the core fills first
  const compact = clamp(0.35 + 0.4 * A + age + (ph === 'martial' ? 0.2 : 0) + 0.3 * threat - (ph === 'practical' ? 0.08 : 0) + (typeof designCompact === 'function' ? designCompact(w) : 0), 0.1, 1);
  return { compact, shore: ph === 'mercantile' ? 1.6 : 1, spread: 1 - compact };
}
const waterAt = (w, x, y) => x < 0 || y < 0 || x >= CFG.W || y >= CFG.H ? false : w.terr[y * CFG.W + x] <= TERR.SHALLOW;

function landValueDay(w) {
  const C = cityState(w); if (w._lv && w.day - C.lvDay < 6) return; C.lvDay = w.day;
  const { W, H } = CFG, { gw, gh } = lvGrid(w), lv = w._lv && w._lv.length === gw * gh ? w._lv : (w._lv = new Float32Array(gw * gh));
  const pts = [[w.cx, w.cy, 22]], bad = [], pop = w.pop;
  for (const b of w.buildings.values()) { const s = SERVICE_W[b.type]; if (s) pts.push([b.x + b.w / 2, b.y + b.h / 2, s]); const n = NUISANCE[b.type]; if (n) bad.push([b.x + b.w / 2, b.y + b.h / 2, n]) }
  const R = 12 + Math.min(14, pop / 35), R2 = R * R, bias = layoutBias(w), bv = []; let vmax = 0;
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
    const cx = gx * CITY_CELL + 2, cy = gy * CITY_CELL + 2, g = gy * gw + gx; if (cx >= W || cy >= H || w.terr[cy * W + cx] < TERR.SAND) { lv[g] = 0; continue }
    let v = 0; for (const p of pts) { const dx = p[0] - cx, dy = p[1] - cy, d2 = dx * dx + dy * dy; if (d2 < R2) v += p[2] * (1 - Math.sqrt(d2) / R) } v = Math.min(70, v);       // squared distances first: this loop was most of a day-change spike (v0.40)
    let roads = 0, built = 0; for (let dy = 0; dy < CITY_CELL; dy++) for (let dx = 0; dx < CITY_CELL; dx++) { const j = (gy * CITY_CELL + dy) * W + gx * CITY_CELL + dx; if (j < W * H) { if (w.road[j]) roads++; if (w.bmap[j]) built++ } }
    v += Math.min(14, roads * 2.5) + Math.min(8, built * 0.8);
    for (const p of bad) { const dx = p[0] - cx, dy = p[1] - cy, d2 = dx * dx + dy * dy; if (d2 < 49) v -= p[2] * (1 - Math.sqrt(d2) / 7) }
    if (waterAt(w, cx + 6, cy) || waterAt(w, cx - 6, cy) || waterAt(w, cx, cy + 6) || waterAt(w, cx, cy - 6)) v += 6 * bias.shore;
    if (w.terr[cy * W + cx] === TERR.ROCK) v += 5 * bias.shore;       // v0.52: the view from a hillside terrace
    v = clamp(v, 0, 100); lv[g] = v; if (v > vmax) vmax = v; if (built) bv.push(v);
  }
  C.vmax = Math.max(35, vmax);
  if (bv.length >= 12) { bv.sort((a, b) => a - b); C.thOld = Math.max(bv[Math.floor(bv.length * 0.85)], 0.5 * C.vmax); C.thInner = Math.max(bv[Math.floor(bv.length * 0.55)], 0.25 * C.vmax) } else { C.thOld = QUARTER_REL.old * C.vmax; C.thInner = QUARTER_REL.inner * C.vmax }       // v0.51: Old Town is the dearest sixth of the built ground, the Inner ring the next third
}
/* the best style that fits a site: the top style the village knows on the dearest ground, falling off with value; log cabins at the edge */
function siteStyle(w, x, y) {
  const top = styleNow(w), v = lvAt(w, x, y); if (v < 0 || !w.city) return top;
  const rel = v / w.city.vmax, st = clamp(Math.round(top * clamp((rel - 0.15) / 0.7, 0, 1)), 0, top);
  return top >= 4 && rel >= 0.18 && valueClass(w, v) === 0 && plentyOf(w) < 0.35 ? Math.max(st, 4) : st;       // v0.51: where land is short even the outer ground gets tight lots and row houses (townhouses)
}

/* ---------- v0.51 (#295): quarters ----------
   The town sorts itself into quarters by what the ground is worth (bid-rent from the land value, which has several centres: the camp, markets, squares, docks), not by painted zones; Play keeps its painting on top.
   Old Town (the dearest ground: towers, offices, the square), the Inner ring, Row houses (tight lots where land is short), Suburbs (detached homes on garden lots), Farmland (outside the town, never inside), The Works (workshops, foundries and power on cheap ground near mines and roads) and The Harbour (quays and docks).
   The sim reads the quarters only through the scores below; the Districts overlay and card show them (districts.js). No dice here. */
const QUARTERS = {
  old: { name: 'Old Town', rgb: [222, 170, 84] }, inner: { name: 'Inner ring', rgb: [214, 112, 84] }, row: { name: 'Row houses', rgb: [178, 108, 160] }, sub: { name: 'Suburbs', rgb: [96, 172, 108] },
  village: { name: 'The village', rgb: [170, 150, 120] }, farm: { name: 'Farmland', rgb: [190, 192, 84] }, works: { name: 'The Works', rgb: [128, 138, 160] }, harbour: { name: 'The Harbour', rgb: [64, 156, 206] }
};
const QUARTER_REL = { old: 0.66, inner: 0.40 };       /* the fallback before the town has enough built ground to rank */
/* 2 = Old Town ground, 1 = Inner ring ground, 0 = the rest */
function valueClass(w, v) { const C = w.city, to = C && C.thOld !== undefined ? C.thOld : QUARTER_REL.old * (C ? C.vmax : 40), ti = C && C.thInner !== undefined ? C.thInner : QUARTER_REL.inner * (C ? C.vmax : 40); return v >= to ? 2 : v >= ti ? 1 : 0 }
const WORKS_TYPES = ['workshop', 'foundry', 'power', 'minecamp'], HARBOUR_TYPES = ['dock', 'quay', 'fishmarket', 'lighthouse'];
/* what a cell of the town is: o = { x, y, homes, top (the usual home style there), farms, ind (works buildings), hb (harbour buildings) } */
function quarterKind(w, o) {
  const v = lvAt(w, o.x, o.y), d = Math.hypot(o.x - w.cx, o.y - w.cy);
  if (o.homes < 3) { if (o.hb && o.hb >= (o.ind || 0)) return 'harbour'; if (o.ind) return 'works'; if (o.farms && o.homes <= 2) return 'farm' }
  const k = v >= 0 && w.city && w.city.thOld !== undefined ? valueClass(w, v) : d < 10 ? 2 : d < 22 ? 1 : 0;
  if (k >= 2) return 'old'; if (k === 1) return 'inner';
  return (o.top || 0) >= 4 ? 'row' : 'sub';
}
/* how plentiful the free ground close to the town is, 0 (short) to 1 (plenty); read every six days and saved with the city */
function landPlentyDay(w) {
  const C = cityState(w); if (C.plDay !== undefined && w.day - C.plDay < 6 && C.plDay <= w.day) return; C.plDay = w.day;
  const f = placeFunnel(w, 'house', false), short = w.noRoom != null && w.day - w.noRoom < 24; C.plenty = short ? 0 : clamp((f.reach - 10) / 50, 0, 1);
}
const plentyOf = w => w.city && w.city.plenty !== undefined ? w.city.plenty : 1;
/* garden lots: where the ground is cheap and plentiful the homes keep a wider yard (two free tiles round them instead of one); the council's design taste nudges how far out this goes, and as the town consolidates and land runs short the yards fill in */
function lotRelLimit(w) { const b = layoutBias(w), C = w.city; return plentyOf(w) >= 0.5 && C && C.thInner !== undefined ? C.thInner * clamp(0.45 + 0.5 * (1 - b.compact), 0.3, 1) : 0 }
function lotYard(w, x, y, bw, bh) {
  const W = CFG.W; for (let yy = y - 2; yy < y + bh + 2; yy++) for (let xx = x - 2; xx < x + bw + 2; xx++) { if (xx >= x && xx < x + bw && yy >= y && yy < y + bh) continue; if (xx < 0 || yy < 0 || xx >= W || yy >= CFG.H) continue; const i = yy * W + xx; if (w.bmap[i] || w.bpAt.has(i)) return false } return true;
}
/* works go on cheaper ground, together, near the camps and docks; fields keep out of the dear ground */
function worksNear(w, x, y, r) { let n = 0; for (const b of w.buildings.values()) if (WORKS_TYPES.includes(b.type) && Math.abs(b.x - x) <= r && Math.abs(b.y - y) <= r) n++; return n }

/* ---------- where homes and fields go ---------- */
function houseScore(w, x, y, d, pop) {
  const b = layoutBias(w), v = lvAt(w, x, y);
  return d * (0.35 + 0.65 * b.compact) - (v > 0 ? v * 0.18 : 0) + w.r() * 2 + (pop > 40 ? w.r() * Math.min(10, pop / 12) : 0);
}
/* v0.42 farm blocks: a new field wants to share a side with a field that is already there, so the farms form blocks on the edge of town instead of a scatter; the first fields of a village are free to go where the ground is best. */
function farmTouch(w, x, y) {
  const [bw, bh] = CFG.SIZE.farm, W = CFG.W; let n = 0;
  for (const [px, py] of [[x - 1, y + (bh >> 1)], [x + bw, y + (bh >> 1)], [x + (bw >> 1), y - 1], [x + (bw >> 1), y + bh]]) { const id = w.bmap[py * W + px]; if (id) { const b = w.buildings.get(id); if (b && b.type === 'farm') n++ } }
  return n;
}
function farmScore(w, x, y, d, pop) {
  const v = lvAt(w, x, y), rel = v > 0 && w.city ? v / w.city.vmax : 0, farms = w.of('farm').length, touch = farms >= 3 ? farmTouch(w, x, y) : 0;
  const far = 9 + Math.min(26, pop / 12), out = pop >= 400 && w.crowd ? Math.max(far, edgeMask(w).far * 0.8) : far;       // v0.59: a city's new fields go out to its edge
  return Math.abs(d - out) * (out > far ? 0.6 : 1) + (v > 0 ? v * 0.1 : 0) + (pop >= 60 && rel > 0.5 ? 30 : 0) + (pop >= 40 && v > 0 && valueClass(w, v) >= 1 ? 60 : 0) + w.r() * 3 - 7 * touch + (farms >= 3 && !touch ? 8 : 0)       // fields keep out of the dear ground once the town has grown
}       // fields keep out of the dear ground once the town has grown
function homesNear(w, x, y, r) { let n = 0, p = 0; for (const b of w.buildings.values()) if (b.type === 'house' && Math.hypot(b.x - x, b.y - y) <= r) { n++; p += b.occ.length } return { n, p } }
/* houses alternate between the main town and the hamlets in proportion to how spread out the people like to live */
function placeHouse(w) {
  const C = cityState(w), b = layoutBias(w); C.placed++;
  const atHamlets = () => { const hs = C.hamlets.filter(h => !isleHam(w, h)).map(h => ({ h, n: homesNear(w, h.x, h.y, 11).n })).sort((a, c) => a.n - c.n); for (const { h } of hs) { const r = placeBuilding(w, 'house', true, h); if (r) return r; h.full = w.day } return null };
  if (C.hamlets.length && (C.placed % 5) < Math.round(5 * b.spread * 0.5)) { const r = atHamlets(); if (r) return r }
  return placeBuilding(w, 'house') || (C.hamlets.length ? atHamlets() : null) || placeSpare(w);       // v0.49 (#245): when the town itself is full, the settlements take the new homes whatever the layout taste
}
/* v0.49: a settlement's size word, from its homes */
const settleStage = n => n >= 25 ? 'town' : n >= 8 ? 'village' : 'hamlet';
/* workshops: a trade quarter on cheaper ground a little way from the centre (smoke and noise), where the crafts work together */
function workshopScore(w, x, y, d) {       // v0.42 soft zoning: the trade quarter sits on cheaper ground and as near as it can to the camps and stores the goods come from
  const v = lvAt(w, x, y), rel = v > 0 && w.city ? v / w.city.vmax : 0.5; let near = 40; for (const b of w.buildings.values()) if (b.type === 'minecamp' || b.type === 'logcamp' || b.type === 'dock') { const e = Math.hypot(b.x - x, b.y - y); if (e < near) near = e }
  return Math.abs(d - 11) + Math.abs(rel - 0.22) * 14 + near * 0.25 - Math.min(6, worksNear(w, x, y, 12) * 1.5) + w.r() * 2       // v0.51: The Works: cheaper ground, side by side
}
function planWorkshops(w) {
  const pop = w.pop; if (pop < 30 || !w.has('tools') || w.stock.wood < 40 || w.bps.some(b => b.type === 'workshop')) return;
  if (w.of('workshop').length >= Math.min(5, 1 + Math.floor(pop / 55))) return; placeBuilding(w, 'workshop');
}
function foundHamlet(w) {
  const C = cityState(w), pop = w.pop, { W, H } = CFG, L = CFG.LATTICE, b = layoutBias(w), sc = clamp(Math.sqrt(pop / 1200), 1, 2), RR = Math.round(62 * sc);
  if (pop < 50 || w.day < C.nextHam || !w._lv) return null;
  const closeFree = placeFunnel(w, 'house', false), outOfLand = w.noRoom != null && w.day - w.noRoom < 24, squeezed = closeFree.reach < 25 || outOfLand;
  const land = C.hamlets.filter(h => !isleHam(w, h)), filling = land.every(h => homesNear(w, h.x, h.y, 11).n >= 6 || (h.full != null && w.day - h.full < 24));
  const cap = outOfLand && filling ? 4 + Math.floor(pop / 150) : Math.min(Math.round(6 * sc), 1 + Math.floor(pop / 110));       // v0.49 (#245): no fixed limit once the town is out of land and its settlements are filling up (a loose ceiling keeps the work bounded)
  if (land.length >= cap) return null;
  if (!squeezed && !(b.spread > 0.5 && pop >= 80)) return null;
  C.nextHam = w.day + (outOfLand ? 12 : 24);
  const em = edgeMask(w), edgeDist = edgeDistance(w, em), M = 48, cands = [], bx0 = Math.min(w.cx - RR, em.x0 - M), bx1 = Math.max(w.cx + RR, em.x1 + M), by0 = Math.min(w.cy - RR, em.y0 - M), by1 = Math.max(w.cy + RR, em.y1 + M);
  for (let y = by0; y <= by1; y += L * 2) for (let x = bx0; x <= bx1; x += L * 2) {
    const d = Math.hypot(x - w.cx, y - w.cy), ed = edgeDist(x + 6, y + 4); if (x < 6 || y < 6 || x + 12 >= W - 2 || y + 9 >= H - 2) continue;
    if (d > 58 * sc ? (ed < 0 || ed > 40) : (d < 20 || (ed >= 0 && ed < 8))) continue;       // near the old camp as before; beyond it, a little way out from the town's own edge
    if (C.hamlets.some(h => Math.hypot(h.x - x, h.y - y) < 18)) continue;
    let free = 0, tot = 0; for (let dy = 0; dy < 9; dy += 2) for (let dx = 0; dx < 12; dx += 2) { tot++; const i = (y + dy) * W + x + dx; if (w.terr[i] === TERR.GRASS && !w.feat[i] && !w.bmap[i] && !w.road[i] && !w.bpAt.has(i) && w.claim[i] < 0) free++ }
    if (free < tot * 0.75) continue;
    const wet = waterAt(w, x - 4, y + 4) || waterAt(w, x + 16, y + 4) || waterAt(w, x + 6, y - 4) || waterAt(w, x + 6, y + 13);
    const op = outpostNear(w, x + 5, y + 4);
    cands.push({ x: x + 5, y: y + 4, op, score: (d > 58 * sc ? Math.abs(ed - 18) + d * 0.04 : Math.abs(d - 32)) - (wet ? 5 : 0) - (lvAt(w, x, y) > 0 ? lvAt(w, x, y) * 0.05 : 0) + (hash2(x, y) % 7) * 0.4 - (op ? 12 : 0) });
  }
  cands.sort((a, c) => a.score - c.score); if (!cands.length) return null;
  const s0 = w._st; w.search(w.cx - 1, w.cy, () => false, Math.max(420, edgeReach(em) + 160)); if (w._st === s0) return null; const seen = w._seen, st = w._st;
  for (const c of cands.slice(0, 24)) {
    if (seen[c.y * W + c.x] !== st) continue;
    const ang = Math.atan2(c.y - w.cy, c.x - w.cx), dir = COMPASS[(Math.round(ang / (Math.PI / 4)) + 8) % 8], same = C.hamlets.filter(h => h.dir === dir).length;
    const h = { x: c.x, y: c.y, day: w.day, dir, name: c.op ? c.op.name : `${dir} hamlet${same ? ' ' + (same + 1) : ''}` }; if (c.op) h.out = c.op.id; C.hamlets.push(h);
    w.emit('event', c.op ? `Families move out to ${c.op.name}: the outpost becomes a place to live.` : `Families are settling at a new spot to the ${dir}: the ${h.name}.`, { kind: 'city', at: { x: h.x, y: h.y } }); return h;
  }
  return null;
}
/* v0.49: distance in tiles from a point to the town's built-up mask (0 inside it, -1 when more than 60 tiles away); a breadth-first pass over the coarse cells, cached per mask */
function edgeDistance(w, em) {
  if (!em.dist) {
    const { gw, gh, m } = em, D = new Int16Array(gw * gh).fill(-1), q = new Int32Array(gw * gh); let h = 0, t = 0;
    for (let i = 0; i < m.length; i++) if (m[i]) { D[i] = 0; q[t++] = i }
    while (h < t) { const i = q[h++], x = i % gw, y = (i / gw) | 0; if (D[i] >= 15) continue; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= gw || yy >= gh) continue; const j = yy * gw + xx; if (D[j] < 0) { D[j] = D[i] + 1; q[t++] = j } } }
    em.dist = D;
  }
  return (x, y) => { const gx = Math.floor(x / EDGE.cell), gy = Math.floor(y / EDGE.cell); if (gx < 0 || gy < 0 || gx >= em.gw || gy >= em.gh) return -1; const v = em.dist[gy * em.gw + gx]; return v < 0 ? -1 : v * EDGE.cell };
}
/* v0.49 (#245): island colonies. A settlement is on an island when its ground is not connected to the home tile by walkable land (a bridge makes it part of the mainland again). */
const homeRegion = w => { const R = landRegions(w), h = { x: w.cx, y: w.cy + 2 }; return R.label[h.y * CFG.W + h.x] };
const regionAt = (w, x, y) => landRegions(w).label[(y | 0) * CFG.W + (x | 0)];
const isleHam = (w, h) => { const r = regionAt(w, h.x, h.y); return r > 0 && r !== homeRegion(w) };
function instantBuild(w, type, x, y, extra) {       // the founders arrive with a store and a few huts already standing (their ship's cargo): built at once from the stock
  const bp = makeBp(w, type, x, y, extra); bp.have = { wood: bp.cost.wood, stone: bp.cost.stone }; bp.prog = bp.time; w.stock.wood = Math.max(0, w.stock.wood - bp.cost.wood); w.stock.stone = Math.max(0, w.stock.stone - bp.cost.stone); w.complete(bp); return bp;
}
/* an outpost on good land becomes a real settlement once the home ground is full: its settlers come back as villagers who live and work there, share the village stock, and build there */
function settleOutpost(w, o) {
  const C = cityState(w), { W } = CFG, folk = Math.max(6, Math.min(14, o.pop));
  if (w.stock.wood < 30 || w.stock.food < w.pop + 10) return false;
  const h = { x: o.x, y: o.y, day: w.day, dir: compass(w, o.x, o.y), name: o.name, out: o.id, sea: o.mode === 'sea' };
  const spots = []; for (let dy = -3; dy <= 3; dy += CFG.LATTICE) for (let dx = -4; dx <= 4; dx += CFG.LATTICE) spots.push([o.x + dx, o.y + dy]);
  let store = null; for (const [x, y] of spots) { const [bw, bh] = CFG.SIZE.store; let ok = x > 2 && y > 2 && x + bw < W - 2 && y + bh < CFG.H - 2; for (let j = 0; j < bh && ok; j++) for (let i = 0; i < bw; i++) { const k = (y + j) * W + x + i; if (w.terr[k] !== TERR.GRASS || w.feat[k] || w.bmap[k] || w.bpAt.has(k) || w.road[k]) { ok = false; break } } if (ok) { store = [x, y]; break } }
  if (!store) return false;
  for (let k = 0; k < folk; k++) { const adult = k < Math.ceil(folk * 0.7), v = new Villager(w, k % 2 ? 'f' : 'm', adult ? CFG.ADULT_DAYS + w.r() * 22 : w.r() * CFG.ADULT_DAYS * 0.8, o.x, o.y + 2); v.hunger = 85; v.story(`Settled ${o.name}, a new home across the water.`); w.vills.push(v) }
  C.hamlets.push(h); o.state = 'gone'; o.fate = 'settled'; o.endDay = w.day;
  instantBuild(w, 'store', store[0], store[1]); let homes = 0;
  for (let n = 0; n < 3; n++) { if (w.stock.wood < 20) break; const b = placeBuilding(w, 'house', true, h); if (b) { b.have = { wood: b.cost.wood, stone: b.cost.stone }; b.prog = b.time; w.stock.wood = Math.max(0, w.stock.wood - b.cost.wood); w.stock.stone = Math.max(0, w.stock.stone - b.cost.stone); w.complete(b); homes++ } }
  w.emit('event', `${o.name} is no longer just an outpost: ${folk} settlers make their homes there, ${homes} huts and a store standing. The village has taken to the water.`, { kind: 'city', at: { x: o.x, y: o.y } });
  return true;
}
function isleDay(w) {
  const C = cityState(w); if (!w.out || w.pop < 90 || w.day < (C.nextIsle || 0)) return; C.nextIsle = w.day + 6;
  const outOfLand = w.noRoom != null && w.day - w.noRoom < 40, fc = placeFunnel(w, 'house', true); if (!outOfLand && fc.reach >= 12) return;
  const isles = C.hamlets.filter(h => isleHam(w, h)).length; if (isles >= 1 + Math.floor(w.pop / 220)) return;
  if (isles && C.hamlets.some(h => isleHam(w, h) && w.day - h.day < 60)) return;       // let the last colony find its feet first
  const home = homeRegion(w), regs = landRegions(w), cand = [];
  for (const o of w.out.list) {
    if (o.state !== 'active' || o.pop < 8 || o.loyalty < 0.35) continue; const r = regionAt(w, o.x, o.y); if (!r || r === home) continue;
    const s = siteRead(w, o.x, o.y); if (s.grass < 45) continue;
    const wt = islandWeight(regs.sizes[r] || 0); if (!wt) continue;       /* v0.51 (#303): only the practical floor rules an island out; size, nearness and what the ground offers rank the rest */
    const rich = Math.max(0, ...Object.values(richness(s)));
    cand.push({ o, sc: wt * (0.5 + s.grass / 120) * (0.7 + 0.6 * Math.min(1, rich)) / (1 + Math.hypot(o.x - w.cx, o.y - w.cy) / 90) });
  }
  cand.sort((a, b) => b.sc - a.sc); for (const c of cand) if (settleOutpost(w, c.o)) return;       /* the best island first, the next if it cannot be settled */
}
/* the homes, fields and store an island settlement needs as it grows, built by the people who live there */
function isleGrowth(w) {
  const C = cityState(w); if (w.stock.wood < 14) return; const home = homeRegion(w);
  for (const h of C.hamlets) {
    if (!isleHam(w, h)) continue; const r = regionAt(w, h.x, h.y), here = w.vills.filter(v => regionAt(w, v.x, v.y) === r).length; if (!here) continue;
    let beds = 0, farms = 0; for (const b of w.buildings.values()) { if (regionAt(w, b.x, b.y) !== r) continue; if (b.type === 'house') beds += bedsOf(b); else if (b.type === 'farm') farms++ }
    if (w.bps.some(b => b.type !== 'road' && regionAt(w, b.x, b.y) === r && b.type !== 'road')) continue;
    if (!w.vills.some(v => v.role === 'builder' && regionAt(w, v.x, v.y) === r)) { const b = w.vills.find(v => !v.isChild() && !v.isElder() && !v.roleLock && !v.trade && regionAt(w, v.x, v.y) === r); if (b) b.role = 'builder' }       // somebody there must be able to raise a house: mainland builders cannot walk across
    if (beds < here + 2 && placeBuilding(w, 'house', true, h)) return;
    if (farms < Math.max(1, Math.floor(here / 5)) && placeBuilding(w, 'farm', true, h)) return;
  }
}
/* a land outpost close to a site: families may settle there instead of on empty ground (v0.49: one idea of settlements) */
function outpostNear(w, x, y) { if (!w.out) return null; for (const o of w.out.list) if (o.state !== 'gone' && o.mode !== 'sea' && Math.hypot(o.x - x, o.y - y) < 10 && !(w.city && w.city.hamlets.some(h => h.out === o.id))) return o; return null }
/* v0.53 (#335): when the built-up town reaches a hamlet (houses within four tiles of each other, all the way from the old core) the hamlet joins the city as a district that keeps its name, with a record. Nothing about where homes go changes. */
function hamletJoin(w) {
  const C = cityState(w); const cand = C.hamlets.filter(h => h.joined === undefined && !isleHam(w, h)); if (!cand.length) return;
  const CS = 4, W = CFG.W, H = CFG.H, gw = Math.ceil(W / CS), occ = new Uint8Array(gw * Math.ceil(H / CS));
  for (const b of w.buildings.values()) if (b.type === 'house') occ[((b.y / CS) | 0) * gw + ((b.x / CS) | 0)] = 1;
  const seen = new Uint8Array(occ.length), q = []; const start = ((w.cy / CS) | 0) * gw + ((w.cx / CS) | 0);
  let s0 = -1; for (let r = 0; r < 6 && s0 < 0; r++) for (let dy = -r; dy <= r && s0 < 0; dy++) for (let dx = -r; dx <= r; dx++) { const i = start + dy * gw + dx; if (i >= 0 && i < occ.length && occ[i]) { s0 = i; break } }
  if (s0 < 0) return; seen[s0] = 1; q.push(s0);
  for (let k = 0; k < q.length; k++) { const i = q[k], x = i % gw, y = (i / gw) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= gw || ny >= Math.ceil(H / CS)) continue; const j = ny * gw + nx; if (occ[j] && !seen[j]) { seen[j] = 1; q.push(j) } } }
  for (const h of cand) {
    if (homesNear(w, h.x, h.y, 8).n < 4) continue; if (w.day - h.day < 40) continue;
    const c = ((h.y / CS) | 0) * gw + ((h.x / CS) | 0); let touched = false; for (let dy = -1; dy <= 1 && !touched; dy++) for (let dx = -1; dx <= 1; dx++) { const j = c + dy * gw + dx; if (j >= 0 && j < occ.length && seen[j]) { touched = true; break } }
    if (!touched) continue;
    h.joined = w.day; w.emit('record', `${h.name} is now part of the city: the streets have grown together, and it keeps its name as a district.`, { at: { x: h.x, y: h.y }, hamlet: h.name });
    return;       // one at a time
  }
}
/* a hamlet with enough homes gets its own store */
function hamletStores(w) {
  const C = cityState(w); if (w.stock.wood < 24 || w.bps.some(b => b.type === 'store')) return;
  for (const h of C.hamlets) {
    if (homesNear(w, h.x, h.y, 12).n < 6) continue; if (w.of('store').some(s => Math.hypot(s.x - h.x, s.y - h.y) < 14)) continue;
    if (placeBuilding(w, 'store', true, h)) return;
  }
}

/* ---------- redevelopment ---------- */
function renewalDay(w) {
  const C = cityState(w), pop = w.pop; if (pop < 40 || w.day < C.nextRenew || !w._lv) return; C.nextRenew = w.day + 3;
  for (const b of w.buildings.values()) if (b.type === 'house' && b.maxHp && b.hp < b.maxHp * 0.18 && !b.occ.length && !w.bpAt.has(b.y * CFG.W + b.x)) { w.removeBuilding(b, 'ruin'); C.cleared.ruin++; return }
  const pressure = (w.noRoom != null && w.day - w.noRoom < 20) || w.beds() < pop + 4, thr = pressure ? 0.5 : 0.8;
  if (w.stock.wood < 20 || w.season === 1) return;
  let best = null, bv = 0;
  for (const f of w.of('farm')) { if (f.state !== 0) continue; const v = lvAt(w, f.x, f.y) / C.vmax; if (v >= thr && v > bv) { best = f; bv = v } }
  if (best && w.of('farm').length >= 3 && w.day - (C.lastFarm || -99) >= 12) { C.lastFarm = w.day; w.removeBuilding(best); C.cleared.farm++; w.emit('event', 'A field at the heart of the town is given up for building; the farmers will plough new ground further out.', { kind: 'city' }) }
}

/* ---------- desire paths ---------- */
function cityTick(w) {
  const { W, H } = CFG, h = w._heat && w._heat.length === W * H ? w._heat : (w._heat = new Uint16Array(W * H));
  for (const v of w.vills) { if (v.sleeping) continue; const x = v.x | 0, y = v.y | 0; if (x < 0 || y < 0 || x >= W || y >= H) continue; const i = y * W + x; if (!w.bmap[i] && h[i] < 60000) h[i]++ }
}
function pathDay(w) {
  const { W, H } = CFG, h = w._heat; if (!h) return; for (let i = 0; i < h.length; i++) if (h[i]) h[i] -= (h[i] >> 3) + 1;
  const C = cityState(w), pop = w.pop; if (pop < 25 || w.stock.stone < 3) return;
  const paving = treasuryRoads(w), thr = paving ? 10 : 18, level = w.has('concrete') ? 4 : w.has('roads') ? 3 : w.has('masonry') ? 2 : 1, open = w.bps.filter(b => b.type === 'road').length;
  const hot = []; for (let i = 0; i < h.length; i++) if (h[i] >= thr) hot.push(i);
  hot.sort((a, b) => h[b] - h[a] || a - b);
  let made = 0, up = 0;
  for (const i of hot) {
    const x = i % W, y = (i / W) | 0;
    if (w.road[i]) { if (w.road[i] < level && up < (paving ? 10 : 4) && (paving || w.stock.stone >= 3)) { w.road[i] = level; if (!paving) w.stock.stone -= 1; up++; C.surfaced++ } continue }
    if (made >= (paving ? 5 : 2) || open + made >= (paving ? 18 : 10) || !autoOn(w, 'build')) continue;
    if (w.terr[i] !== TERR.GRASS && w.terr[i] !== TERR.SAND) continue; if (w.feat[i] || w.bmap[i] || w.bpAt.has(i) || w.claim[i] >= 0) continue;
    let touch = false; for (let dy = -1; dy <= 1 && !touch; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const j = yy * W + xx; if (w.road[j] || w.bmap[j] || w.bpAt.has(j)) { touch = true; break } }
    if (!touch) continue; makeBp(w, 'road', x, y); made++; C.paved++;
  }
}

/* ---------- daily hook ---------- */
function cityDay(w) {
  landValueDay(w); landPlentyDay(w); pathDay(w); designDay(w); treasuryDay(w); ranksDay(w);
  if (w.day % 3 === 0 && autoOn(w, 'build')) { foundHamlet(w); renewalDay(w); hamletStores(w); isleDay(w); isleGrowth(w); hamletJoin(w) }
  if (w.day % 2 === 0 && autoOn(w, 'build')) renewDay(w)
}
/* what the city looks like, for the card and the diagnostics */
function cityStats(w) {
  const C = cityState(w), houses = w.houses(), byStyle = [0, 0, 0, 0, 0, 0, 0], beds = [0, 0, 0, 0, 0, 0, 0]; let core = 0, inner = 0, outer = 0, hamlet = 0, lvSum = 0, lvN = 0;
  for (const b of houses) {
    const s = b.style || 0; byStyle[s]++; beds[s] += bedsOf(b); const d = Math.hypot(b.x - w.cx, b.y - w.cy);
    if (C.hamlets.some(h => Math.hypot(h.x - b.x, h.y - b.y) < 12)) hamlet++; else if (d < 10) core++; else if (d < 22) inner++; else outer++;
    const v = lvAt(w, b.x, b.y); if (v >= 0) { lvSum += v; lvN++ }
  }
  return { houses: houses.length, byStyle, beds, core, inner, outer, hamlet, avgLv: lvN ? Math.round(lvSum / lvN) : 0, vmax: Math.round(C.vmax), hamlets: C.hamlets.map(h => ({ ...h, ...homesNear(w, h.x, h.y, 12) })), cleared: C.cleared, paved: C.paved, surfaced: C.surfaced, bias: layoutBias(w) };
}
