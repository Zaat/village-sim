/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   services.js — v0.46 "A real city". The services a growing town builds for
   its people, in the manner of SimCity: a school, a hospital, a theatre,
   public baths, a fire station, a police station and a quay (warehouses, then
   harbour cranes). Each appears with its technology and the size of the town,
   covers the homes within a radius, and does one small, honest thing to a
   system that already exists: schooling speeds research, the hospital lowers
   the fever and the child deaths, theatre and baths lift spirits, the fire
   station puts out fires, police cut theft (only with Crime and conflict on),
   and the quay holds more.

   Coverage is read from the homes (they do not move), so every effect is a pure
   function of the state: nothing here needs saving except the fire a building
   is burning. Fires are a process now, not a blow: a building catches, burns
   for hours or days, may spread a little, and is put out by neighbours early or
   by the fire station. All of it uses its own random stream (fireR), so the
   main dice are not disturbed.
   ========================================================================== */
const SERVICES = {
  /* v0.59 (#380): shops. One kind of building whose look and name follow the age: stalls under one roof, a row of shops, a department store, a shopping centre. */
  shops:       { name: 'Shops', tech: 'trade', rad: 11, cost: { wood: 18, stone: 8 }, time: 210, size: [3, 2], hp: 240, wear: 0.0008, minPop: 150, per: 170, max: 26, d0: 7, need: w => w.of('market').length > 0,
                 done: 'New shops open their doors: bread, cloth, pots and gossip, all close to home.', gives: 'Daily goods close to home: people nearby are a little happier, and the trade pays a little more tax.', unit: 'customers' },
  school:      { name: 'School', tech: 'writing', rad: 15, cost: { wood: 22, stone: 10 }, time: 240, size: [3, 3], hp: 260, wear: 0.0010, minPop: 36, per: 80, max: 4, d0: 6,
                 done: 'A school opens its doors. The children of the village will learn their letters here.', gives: 'Children nearby learn, and the village studies faster.', unit: 'pupils' },
  hospital:    { name: 'Hospital', tech: 'hospitals', rad: 17, cost: { wood: 24, stone: 30 }, time: 340, size: [4, 3], hp: 320, wear: 0.0008, minPop: 50, per: 120, max: 4, d0: 7,
                 done: 'A hospital is opened. The sick will be tended, and fevers will claim fewer lives.', gives: 'The sick recover faster and fewer die of fever or in childhood.', unit: 'patients' },
  theatre:     { name: 'Theatre', tech: 'philosophy', rad: 20, cost: { wood: 28, stone: 26 }, time: 320, size: [4, 3], hp: 340, wear: 0.0008, minPop: 60, per: 200, max: 3, d0: 8, need: w => w.of('plaza').length > 0,
                 done: 'A theatre opens. Players and musicians will have a stage, and the evenings a little more colour.', gives: 'Artists and musicians perform; spirits are lifted nearby.', unit: 'spectators' },
  baths:       { name: 'Public baths', tech: 'aqueducts', rad: 15, cost: { wood: 20, stone: 28 }, time: 300, size: [4, 3], hp: 300, wear: 0.0010, minPop: 50, per: 150, max: 3, d0: 8,
                 done: 'Public baths open, fed by the new waters. People will come to wash and talk.', gives: 'Cleaner, calmer people: a little better health and mood nearby.', unit: 'bathers' },
  firestation: { name: 'Fire watch', tech: 'guilds', rad: 19, cost: { wood: 20, stone: 14 }, time: 240, size: [3, 3], hp: 280, wear: 0.0010, minPop: 45, per: 110, max: 5, d0: 5,
                 done: 'A fire station is ready. A fire in its district will be fought at once.', gives: 'Fires nearby are fought at once, and start less often.', unit: 'callouts' },
  police:      { name: 'Watch house', tech: 'lawcodes', rad: 17, cost: { wood: 22, stone: 12 }, time: 240, size: [3, 3], hp: 280, wear: 0.0010, minPop: 40, per: 130, max: 24, d0: 7,
                 done: 'A police station is opened. Its patrols will keep the peace.', gives: 'With Crime and conflict on: thefts and brawls fall nearby.', unit: 'patrols' },
  /* v0.52 (#230): the harbour fish market, beside a dock: a place to sell the catch fresh. */
  fishmarket:  { name: 'Fish market', tech: 'seatrade', rad: 12, cost: { wood: 18, stone: 4 }, time: 200, size: [3, 2], hp: 220, wear: 0.0010, minPop: 50, per: 100, max: 3, d0: 10, dock: true, need: w => w.of('dock').length > 0,
                 done: 'A fish market opens at the quay: a striped awning, three stalls and the morning catch laid out fresh.', gives: 'The catch is sold fresh at the quay: a livelier harbour and a little better mood nearby.', unit: 'customers' },
  /* v0.52 (#230): a district hall for every quarter of about 400 people: local rule that lets the town keep order among more people. And one amusement park for the whole city, from the electric age. */
  distrhall:   { name: 'District hall', tech: 'telegraph', rad: 22, cost: { wood: 30, stone: 24 }, time: 300, size: [4, 3], hp: 320, wear: 0.0008, minPop: 400, per: 400, max: 5, d0: 9,
                 done: 'A district hall opens. Clerks and wardens will keep order in this quarter, so the town can grow a little larger in peace.', gives: 'Raises the limit on how many people the town can keep in order by 10% each, up to five halls.', unit: 'petitioners' },
  amusement:   { name: 'Amusement park', tech: 'electricity', rad: 24, cost: { wood: 40, stone: 18 }, time: 380, size: [5, 4], hp: 260, wear: 0.0008, minPop: 300, per: 300, max: 1, d0: 12,
                 done: 'An amusement park opens, with a great wheel lit up against the evening sky.', gives: 'Families come for rides and sweets: a lift in mood for the whole district.', unit: 'visitors' },
  /* v0.51 (#295): the three places the quarters call for. A park lifts the mood round it (the Inner ring), an office block speeds the town's study (Old Town), a stadium lifts the mood of a whole district on match days (the outskirts). */
  park:        { name: 'Park', tech: 'sanitation', rad: 14, cost: { wood: 14, stone: 4 }, time: 200, size: [4, 3], hp: 200, wear: 0.0006, minPop: 90, per: 140, max: 8, d0: 10,
                 done: 'A public park is laid out: lawns, trees and paths in the middle of the town.', gives: 'Calmer, happier people nearby.', unit: 'visitors' },
  /* v0.59 (#333): a farmstead stands among the fields outside the town. It serves the fields, not the homes. */
  farmstead:   { name: 'Farmstead', tech: 'roads', rad: 9, cost: { wood: 24, stone: 8 }, time: 240, size: [3, 2], hp: 260, wear: 0.0009, minPop: 350, per: 0, max: 8, d0: 20, rural: true,
                 done: 'A farmstead is built among the fields, with a barn, a yard and a silo.', gives: 'Barns and machines: the fields around it give a tenth more.', unit: 'loads' },
  office:      { name: 'Office block', tech: 'telegraph', rad: 22, cost: { wood: 30, stone: 44 }, time: 340, size: [3, 3], hp: 340, wear: 0.0008, minPop: 250, per: 400, max: 4, d0: 4, need: w => w.of('market').length > 0,
                 done: 'An office block opens in the heart of the town: clerks, agents and brokers under one roof.', gives: 'Letters, accounts and studies move a little faster town-wide.', unit: 'clerks' },
  stadium:     { name: 'Stadium', tech: 'concrete', rad: 26, cost: { wood: 50, stone: 70 }, time: 420, size: [6, 4], hp: 420, wear: 0.0006, minPop: 400, per: 900, max: 2, d0: 24,
                 done: 'A stadium is built at the edge of the town. Match days will draw crowds from every quarter.', gives: 'Match days lift the mood of everyone within reach.', unit: 'spectators' },
  quay:        { name: 'Warehouse', tech: 'seatrade', rad: 14, cost: { wood: 26, stone: 10 }, time: 260, size: [3, 2], hp: 300, wear: 0.0008, minPop: 40, per: 100, max: 4, d0: 12, dock: true,
                 done: 'A warehouse is built at the quay. The port can hold more.', gives: 'The village keeps more in store; cranes later still.', unit: 'loads' },
};
const SVC_TYPES = Object.keys(SERVICES);
for (const t of SVC_TYPES) {
  const S = SERVICES[t];
  CFG.COST[t] = S.cost; CFG.BUILD_TIME[t] = S.time; CFG.SIZE[t] = S.size; CFG.SOLID[t] = true;
  BLD_HP[t] = S.hp; BLD_WEAR[t] = [S.wear]; BLD_MATERIAL[t] = () => 'Timber and stone';
}
/* the names change with the age a building was raised in */
function svcName(b) {
  const e = b.era || 0, t = b.type;
  if (t === 'hospital') return e >= 9 ? 'Modern hospital' : e >= 7 ? 'Hospital' : 'Infirmary';
  if (t === 'firestation') return e >= 8 ? 'Fire station' : e >= 5 ? 'Fire company' : 'Fire watch';
  if (t === 'police') return e >= 6 ? 'Police station' : 'Watch house';
  if (t === 'quay') return e >= 7 ? 'Harbour cranes' : e >= 4 ? 'Quay and warehouse' : 'Warehouse';
  if (t === 'office') return e >= 7 ? 'Office tower' : 'Office block';
  if (t === 'shops') return e >= 9 ? 'Shopping centre' : e >= 7 ? 'Department store' : e >= 4 ? 'Row of shops' : 'Market shops';
  if (t === 'farmstead') return e >= 8 ? 'Modern farm' : 'Farmstead';
  if (t === 'school') return e >= 7 ? 'Public school' : e >= 4 ? 'Grammar school' : 'School';
  return SERVICES[t].name;
}
Object.assign(PLACE, { shops: { tech: 'trade', zone: 'civic' }, farmstead: { tech: 'roads', zone: 'farm' }, park: { tech: 'sanitation', zone: 'civic' }, office: { tech: 'telegraph', zone: 'civic' }, stadium: { tech: 'concrete', zone: 'work' }, school: { tech: 'writing', zone: 'civic' }, hospital: { tech: 'hospitals', zone: 'civic' }, theatre: { tech: 'philosophy', zone: 'civic' }, baths: { tech: 'aqueducts', zone: 'civic' },
  firestation: { tech: 'guilds', zone: 'civic' }, police: { tech: 'lawcodes', zone: 'civic' }, quay: { tech: 'seatrade', zone: 'work' }, fishmarket: { tech: 'seatrade', zone: 'work' }, distrhall: { tech: 'telegraph', zone: 'civic' }, amusement: { tech: 'electricity', zone: 'civic' } });

/* ----- coverage: a grid per service, rebuilt only when the buildings change ----- */
const svcRadius = b => Math.round(SERVICES[b.type].rad * (1 + 0.03 * (b.era || 0)));
function svcGrid(w, type) {
  let C = w._svcG; if (!C || C.bv !== w._bv) C = w._svcG = { bv: w._bv, g: {} };
  let g = C.g[type]; if (g) return g;
  const { W, H } = CFG; g = C.g[type] = new Uint8Array(W * H);
  for (const b of w.of(type)) {
    if (b.fire || b.maxHp === undefined || b.hp < b.maxHp * 0.15) continue;            // a station that is burning or falling down serves nobody
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2, r = svcRadius(b), r2 = r * r;
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(H - 1, Math.ceil(cy + r)); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(W - 1, Math.ceil(cx + r)); x++) {
      const dx = x - cx, dy = y - cy; if (dx * dx + dy * dy <= r2) { const i = y * W + x; if (g[i] < 3) g[i]++ }
    }
  }
  return g;
}
/* strength at a tile: 0 uncovered, 1 one building, up to 1.5 with overlap */
const svcStr = n => n <= 0 ? 0 : Math.min(1.5, 1 + 0.5 * (n - 1));
const svcAt = (w, type, x, y) => (x < 0 || y < 0 || x >= CFG.W || y >= CFG.H) ? 0 : svcStr(svcGrid(w, type)[(y | 0) * CFG.W + (x | 0)]);
function svcHome(w, v) { const h = v.home != null ? w.buildings.get(v.home) : null; return h ? [h.x + (h.w >> 1), h.y + (h.h >> 1)] : [Math.round(v.x), Math.round(v.y)] }
const svcOf = (w, v, type) => { if (!w._svcG && !w.of(type).length) return 0; const [x, y] = svcHome(w, v); return svcAt(w, type, x, y) };
/* the building that serves a tile best (the nearest one in reach) */
function svcNearest(w, type, x, y) {
  let best = null, bd = 1e9; for (const b of w.of(type)) { if (b.fire) continue; const d = Math.hypot(b.x + b.w / 2 - x, b.y + b.h / 2 - y); if (d <= svcRadius(b) && d < bd) { bd = d; best = b } }
  return best;
}
/* how much of the village each service reaches, 0 to 1.5, weighted by who sleeps in each home. Cached per day and per set of buildings. */
function svcFx(w) {
  const C = w._svcFx; if (C && C.day === w.day && C.bv === w._bv) return C.v;
  const v = {}; for (const t of SVC_TYPES) v[t] = 0;
  if (SVC_TYPES.some(t => w.of(t).length)) {
    let tot = 0; const hs = w.houses();
    for (const h of hs) { const n = Math.max(1, h.occ.length), x = h.x + (h.w >> 1), y = h.y + (h.h >> 1); tot += n; for (const t of SVC_TYPES) if (w.of(t).length) v[t] += n * svcAt(w, t, x, y) }
    if (tot > 0) for (const t of SVC_TYPES) v[t] /= tot;
  }
  w._svcFx = { day: w.day, bv: w._bv, v }; return v;
}

/* ----- the village builds them ----- */
function uncoveredHomes(w, type) {
  const out = []; for (const h of w.houses()) if (!svcAt(w, type, h.x + (h.w >> 1), h.y + (h.h >> 1))) out.push(h); return out;
}
/* v0.53 (#343, #337): where the next one goes. The town is cut into the 16 x 16 blocks of the districts; the block (with its eight neighbours) holding the most people out of reach is the weakest quarter, and the target is the middle of the uncovered homes there. The old target was the middle of all uncovered homes, which could lie in the covered centre between two outskirts. */
const SVC_GAP = 0.8;       /* a second place of one kind never opens within this share of its reach of the first (a firm rule; the soft penalty in svcScore stays for the rest) */
function svcWeakest(w, unc) {
  const c = DIST.cell, m = new Map(), key = (x, y) => Math.floor(y / c) * 100 + Math.floor(x / c);
  for (const h of unc) { const k = key(h.x, h.y), g = m.get(k) || m.set(k, { k, gx: Math.floor(h.x / c), gy: Math.floor(h.y / c), n: 0 }).get(k); g.n += Math.max(1, h.occ.length) }
  let best = null, bn = -1; for (const g of m.values()) { let n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const o = m.get((g.gy + dy) * 100 + g.gx + dx); if (o) n += o.n } if (n > bn || (n === bn && g.k < best.k)) { bn = n; best = g } }
  const near = unc.filter(h => Math.abs(Math.floor(h.x / c) - best.gx) <= 1 && Math.abs(Math.floor(h.y / c) - best.gy) <= 1);
  return { x: near.reduce((s, h) => s + h.x, 0) / near.length, y: near.reduce((s, h) => s + h.y, 0) / near.length };
}
function svcTooClose(w, type, x, y, gap) {
  for (const o of w.of(type)) if (Math.hypot(o.x - x, o.y - y) < gap) return true;
  for (const o of w.bps) if (o.type === type && Math.hypot(o.x - x, o.y - y) < gap) return true;
  return false;
}
function svcWanted(w, type, n) {
  const S = SERVICES[type], pop = w.pop; if (pop < S.minPop || !w.has(S.tech) || (S.need && !S.need(w))) return 0;
  if (S.dock) { const docks = w.of('dock').length; return docks ? Math.min(S.max, Math.ceil(docks / 2) + (pop > 200 ? 1 : 0)) : 0 }
  if (type === 'shops') return Math.min(S.max, Math.floor(pop / S.per));       // v0.59: one for every 170 people
  if (type === 'farmstead') return steadSpot(w) ? Math.min(S.max, Math.max(n, Math.floor(w.of('farm').length / STEAD.per))) : n;
  if (type === 'distrhall') return Math.min(S.max, Math.floor(pop / S.per));       // v0.52: one for every quarter of about 400 people, up to five
  if (n === 0) return 1;
  if (type === 'office' && pop >= LIVE.minPop && officeDemand(w) > 0) return officeDemand(w) - officeDesks(w) > 50 ? Math.min(S.max, n + 1) : n;       // v0.59: only when there is work for the desks
  if (type === 'park' && pop >= 400 && n < Math.min(18, Math.floor(pop / 240))) return n + 1;       // v0.59: a big town wants green between its towers, not only one park in reach
  const unc = uncoveredHomes(w, type), hs = w.houses().length;
  return n < S.max && pop >= S.per * n && unc.length >= Math.max(3, hs * 0.3) ? n + 1 : n;
}
function svcScore(w, type, x, y, d) {
  const T = w._svcTarget, v = lvAt(w, x, y), k = v >= 0 && w.city ? valueClass(w, v) : 1;       // v0.51: the quarters pull their own places: offices to Old Town, parks to the Inner ring, the stadium to the outskirts
  const pull = type === 'office' ? [14, 6, 0][k] : type === 'park' ? [8, 0, 5][k] : type === 'stadium' ? [0, 10, 25][k] : 0;
  /* v0.52 (#275): no duplicate clusters. A second place of the same kind inside about half its reach of the first adds a growing penalty, so fire watches, schools and the rest spread out by coverage instead of standing side by side */
  let crowd = 0; const R0 = (SERVICES[type].rad || 12) * 0.55;
  for (const o of w.of(type)) { const dd = Math.hypot(o.x - x, o.y - y); if (dd < R0) crowd += (R0 - dd) * 4 }
  for (const o of w.bps) if (o.type === type) { const dd = Math.hypot(o.x - x, o.y - y); if (dd < R0) crowd += (R0 - dd) * 4 }
  if (type === 'farmstead') return T ? Math.hypot(x - T.x, y - T.y) + w.r() : 99;
  if (!T || type === 'office' || type === 'stadium') return Math.abs(d - SERVICES[type].d0) + pull + crowd + w.r() * 2;
  return Math.hypot(x - T.x, y - T.y) * 0.9 + 0.2 * Math.abs(d - 6) + pull + crowd + w.r() * 2;
}
/* more lights only where the coast asks: a dock far (40+ tiles) from every lighthouse, after the first one stands; never more than three in all */
function planBeacons(w) {
  if (!projBuilt(w, 'lighthouse') || w.pop < 120) return false;
  const have = w.of('lighthouse').concat(w.bps.filter(b => b.type === 'lighthouse')); if (have.length >= 3 || w.bps.some(b => b.type === 'lighthouse')) return false;
  const C = CFG.COST.lighthouse; if (w.stock.wood < C.wood + 12 || w.stock.stone < C.stone + 4) return false;
  const far = w.of('dock').filter(d => have.every(l => Math.hypot(l.x - d.x, l.y - d.y) > 40)); if (!far.length) return false;
  return !!placeLighthouse(w, [far[0]]);
}
function planServices(w) {
  if (w.tick % 240 !== 0 || w.pop < 36) return;
  if (planBeacons(w)) return;
  const pend = w.bps.filter(b => SERVICES[b.type]).length; if (pend >= Math.min(4, 1 + Math.floor(w.pop / 1200))) return;       // one new service at a time; a big city manages up to four
  for (const type of SVC_TYPES) {
    const S = SERVICES[type]; if (!w.has(S.tech)) continue;
    const n = w.of(type).length + w.bps.filter(b => b.type === type).length, want = svcWanted(w, type, n); if (n >= want) continue;
    if (w.stock.wood < S.cost.wood + 12 || w.stock.stone < S.cost.stone + 4) continue;
    let ats = [null];
    if (S.dock) { ats = w.of('dock').filter(d => !w.of(type).some(q => Math.hypot(q.x - d.x, q.y - d.y) < 14)); if (!ats.length) continue }       // v0.52: every dock without one is tried in turn (the first dock used to block the rest when it had no room)
    w._svcTarget = null; w._svcGap = 0; if (n > 0) { const unc = uncoveredHomes(w, type); if (unc.length) w._svcTarget = svcWeakest(w, unc); w._svcGap = S.dock ? 0 : type === 'shops' ? 5 : (S.rad || 12) * SVC_GAP } if (type === 'farmstead') { w._svcTarget = steadSpot(w); w._svcGap = STEAD.r }       // v0.53 (#343, #337): the weakest quarter, and a firm gap to the others of its kind
    let bp = null; for (const at of ats) { bp = placeBuilding(w, type, w.pop >= 120 && !at, at); if (bp) break } if (!bp && !S.dock && !S.rural && w.pop >= ROOM.minPop) bp = makeRoom(w, type); w._svcTarget = null; w._svcGap = 0;       // v0.59 (#353): no free ground: a spare field, an empty building or a worn-out home makes way
    if (bp) break;
  }
}

/* ----- daily: what the services do to the people they cover ----- */
const svcR = (w, salt) => { let h = (w.seed ^ 0x5EC7A11E ^ Math.imul(w.day + 1, 0x9E3779B1) ^ Math.imul((salt | 0) + 13, 0x85EBCA6B)) | 0; h = Math.imul(h ^ h >>> 16, 0x45D9F3B); h = Math.imul(h ^ h >>> 16, 0x45D9F3B); const r = mulberry32((h ^ h >>> 16) >>> 0); r(); r(); return r };
function servicesDay(w) {
  if (!SVC_TYPES.some(t => w.of(t).length)) return;
  const R = svcR(w, 1), crime = !!w.settings.crime;
  for (const v of w.vills) {
    if (!v.alive) continue; const [hx, hy] = svcHome(w, v);
    for (const t of SVC_TYPES) {
      if (t === 'quay' || t === 'farmstead' || (t === 'police' && !crime)) continue; const s = svcAt(w, t, hx, hy); if (!s) continue;
      const b = svcNearest(w, t, hx, hy); if (!b) continue;
      const use = t === 'school' ? (v.isChild() ? 0.9 : 0.05) : t === 'hospital' ? (v.health < 80 ? 0.9 : 0.04) : t === 'theatre' ? (v.isAdult() ? 0.25 : 0.1) : t === 'baths' ? 0.2 : t === 'shops' ? 0.35 : t === 'firestation' ? 0 : 0.05;
      if (use > 0 && R() < use) recordVisit(w, b, v)
    }
    if (v.alive && v.health < 100 && v.health >= 1) { const hs = svcAt(w, 'hospital', hx, hy); if (hs && v.health < 75) v.health = Math.min(100, v.health + 1.2 * hs) }       // the sick are tended
  }
  if (crime) for (const b of w.of('police')) { if (b.fire) continue; rollVisits(w, b); const n = 1 + Math.floor(w.pop / 60); b.vh[0] += n; b.vtot += n }
  { const sh = w.of('shops').filter(b => !b.fire); if (sh.length) { const n = Math.max(1, Math.round((w.crowd ? w.crowd.n : 0) * 0.3 / sh.length)); if (w.crowd) for (const b of sh) { rollVisits(w, b); b.vh[0] += n; b.vtot += n } } }       // v0.59: the townsfolk shop too
  for (const b of w.of('quay')) { if (b.fire) continue; const d = Math.max(1, Math.round(w.of('dock').length)); recordOutput(w, b, d) }
}
/* the multipliers other systems read; all of them 1 or below when there is nothing built */
const svcFever = (w, v) => 1 - 0.35 * Math.min(1, svcOf(w, v, 'hospital')) - 0.12 * Math.min(1, svcOf(w, v, 'baths'));
const svcChildMort = (w, v) => 1 - 0.4 * Math.min(1, svcOf(w, v, 'hospital'));
const svcMood = (w, v) => 2.5 * Math.min(1, svcOf(w, v, 'theatre')) + 1.5 * Math.min(1, svcOf(w, v, 'baths')) + 1.2 * Math.min(1, svcOf(w, v, 'park')) + 1.5 * Math.min(1, svcOf(w, v, 'stadium')) + 0.8 * Math.min(1, svcOf(w, v, 'fishmarket')) + 2 * Math.min(1, svcOf(w, v, 'amusement')) + 0.8 * Math.min(1, svcOf(w, v, 'shops'));
/* how many of one kind stand and work (not burning, not falling down) */
const svcWorking = (w, type) => w.of(type).filter(b => !b.fire && b.maxHp !== undefined && b.hp >= b.maxHp * 0.15).length;
const svcCrime = (w, v) => w.settings.crime ? 1 - 0.35 * Math.min(1, svcOf(w, v, 'police')) : 1;
const svcResearch = w => 1 + 0.15 * Math.min(1, svcFx(w).school) + 0.08 * Math.min(1, svcFx(w).office);
const svcStore = w => { let n = 0; for (const b of w.of('quay')) if (!b.fire) n += (b.era || 0) >= 7 ? 160 : (b.era || 0) >= 4 ? 110 : 80; return n };

/* ==========================================================================
   Fire, v0.46: a process. `b.fire` = { t0, n, lv } while a building burns.
   Every 100 ticks (eight times a day) each blaze burns, may grow, may spread a
   little, and may be put out: by neighbours (more of them, the better) or by the
   fire station, which answers at once. Stone stands up to it far better than log.
   ========================================================================== */
const fireR = (w, salt) => { let h = (w.seed ^ 0xF17E0B5D ^ Math.imul(w.tick + 1, 0x9E3779B1) ^ Math.imul((salt | 0) + 17, 0x85EBCA6B)) | 0; h = Math.imul(h ^ h >>> 16, 0x45D9F3B); h = Math.imul(h ^ h >>> 16, 0x45D9F3B); const r = mulberry32((h ^ h >>> 16) >>> 0); r(); r(); return r };
const FIRE_STEP = 100;
function flammable(b) {
  if (b.type === 'campfire' || b.type === 'road') return 0;
  if (b.type === 'house' || b.type === 'store') { const s = b.style || 0; return s <= 1 ? 1 : s <= 3 ? 0.5 : 0.25 }
  return Math.max(0.25, 0.8 - 0.07 * (b.era || 0));
}
const burningOf = w => { const a = []; for (const b of w.buildings.values()) if (b.fire) a.push(b); return a };
function igniteFire(w, b, how) {
  ensureStats(w, b); if (b.fire) return false;
  b.fire = { t0: w.tick, n: 0, lv: how === 'meteor' ? 2 : 1 }; w._bv = (w._bv | 0) + 1;
  let up = 0; for (const v of w.vills) if (up < 7 && v.alive && v.isAdult() && v.sleeping && !v.boat && Math.hypot(v.x - b.x, v.y - b.y) < 16) { up++; v.abort(0) }       // v0.58: shouting wakes the neighbours
  return true;
}
const buildingWord = b => b.type === 'house' ? 'cabin' : b.type === 'store' ? 'storehouse' : (SERVICES[b.type] ? svcName(b).toLowerCase() : (typeof BUILDING_NAMES !== 'undefined' && BUILDING_NAMES[b.type] ? BUILDING_NAMES[b.type].toLowerCase() : b.type));
function fireHelpers(w, b) {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2; let n = 0;
  for (const v of w.vills) if (v.alive && v.isAdult() && Math.hypot(v.x - cx, v.y - cy) < 12) n++;
  const C = w.crowd; if (C && C.n && C.adults > 0) { const hs = w.houses(), near = hs.filter(h => Math.hypot(h.x - cx, h.y - cy) < 12).length; n += Math.min(8, Math.round(C.adults * near / Math.max(1, hs.length))) }
  return n;
}
function fireTick(w) {
  const fires = burningOf(w); if (!fires.length) return;
  for (const b of fires) {
    if (!w.buildings.has(b.id) || !b.fire) continue;
    const F = b.fire, R = fireR(w, b.id * 31 + F.n); F.n++;
    if (F.n % 8 === 0 && F.lv < 3) F.lv++;
    const who = whoWord(w, b.occ), word = buildingWord(b), cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    /* put out? neighbours first, the station if there is one */
    const hasStn = svcAt(w, 'firestation', Math.round(cx), Math.round(cy)), helpers = fireHelpers(w, b);
    const water = 0.03 * (w.has('cisterns') ? 1 : 0) + 0.04 * (w.has('aqueducts') ? 1 : 0), lvPen = 1 + 0.35 * (F.lv - 1);
    const pStn = hasStn ? Math.min(0.75, 0.4 * hasStn) / lvPen : 0, wet = Math.min(6, F.wet || 0), pVil = Math.min(0.75, 0.02 + 0.008 * Math.min(8, helpers) + 0.07 * wet + water) / lvPen, roll = R();
    F.wet = wet * 0.6;       // v0.58: buckets really thrown on it (planFireFight); water dries off between rounds
    if (F.n >= 1 && roll < pStn + (1 - pStn) * pVil) {
      const byStn = roll < pStn; delete b.fire; w._bv = (w._bv | 0) + 1;
      if (hasStn) { const stn = svcNearest(w, 'firestation', Math.round(cx), Math.round(cy)); if (stn && byStn) { recordOutput(w, stn, 1); statCount(w, 'fires_fought') } }
      w.emit('event', byStn ? `The fire at the ${word} is put out by the fire brigade${b.hp / b.maxHp < 0.5 ? ', but it is badly scorched' : ''}.` : `${who ? who + ' and the neighbours' : 'The neighbours'} put out the fire at the ${word}${b.hp / b.maxHp < 0.5 ? ', which is badly scorched' : ''}.`, { kind: 'fireout', at: b, out: byStn ? 'brigade' : 'neighbours' });
      continue;
    }
    /* it burns */
    const dmg = baseHp(b) * 0.03 * F.lv * (0.7 + 0.6 * R()) * flammable(b);
    const occ0 = b.occ ? b.occ.slice() : [];
    if (damageBuilding(w, b, dmg, 'fire')) {
      for (const id of occ0) { const o = vById(w, id); if (o) remember(w, o, 'fire') }
      w.emit('event', `The ${word} burned to the ground${who ? ', leaving ' + who + ' homeless' : ''}.`, { kind: 'fireout', at: b, out: 'ruin' }); continue;
    }
    /* it spreads, a little */
    if (F.lv >= 2 && burningOf(w).length < 4) {
      const pSpread = 0.05 * F.lv * (1 - 0.5 * Math.min(1, hasStn));
      for (const o of w.buildings.values()) {
        if (o === b || o.fire || !flammable(o)) continue; if (Math.hypot(o.x + o.w / 2 - cx, o.y + o.h / 2 - cy) > 4.6) continue;
        if (R() < pSpread * flammable(o)) { if (igniteFire(w, o, 'spread')) w.emit('event', `The fire spreads to a neighbouring ${buildingWord(o)}.`, { kind: 'fireout', at: o, out: 'spread' }); break }
      }
    }
  }
}
/* a new blaze: the one-shot of old, now only the spark */
function fire(w) {
  const hs = w.houses(), st = w.of('store'); if (!hs.length) return;
  const b = w.r() < 0.2 && st.length > 1 ? st[(w.r() * st.length) | 0] : hs[(w.r() * hs.length) | 0], who = whoWord(w, b.occ);
  if (svcAt(w, 'firestation', b.x + (b.w >> 1), b.y + (b.h >> 1)) && fireR(w, b.id)() < 0.3) return;       // the watch caught it before it took hold
  if (!igniteFire(w, b, 'spark')) return;
  w.emit('event', `Fire! A ${buildingWord(b)} has caught fire${who ? ', with ' + who + ' inside' : ''}.`, { kind: 'fire', at: b, bid: b.id, start: true });
}
