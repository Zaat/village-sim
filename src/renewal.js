/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   renewal.js — a city that keeps changing (v0.41).
   A town is never finished. Homes wear out and are rebuilt, a worn quarter is
   rebuilt a few homes at a time, noisy workshops are moved out of the dearest
   ground, and when the people leave the empty homes are pulled down and the
   ground is given back. Everything is read from the world and written to
   w.renew (plain data, saved with the world). No random numbers.
   ========================================================================== */
const RENEW = {
  life: [150, 200, 260, 320, 380, 440, 500, 560, 640],      // days a home of each style lasts before it is due for rebuilding (a year is 32 days)
  every: 2, minPop: 60, quarterMin: 3, quarterMax: 8, quarterDays: 140, moveGap: 12, moveDear: 0.62, moveWait: 80, moveTypes: ['workshop', 'foundry', 'farm'], farmMin: 4,
  emptyDays: 48, declinePeak: 0.8, declineBeds: 1.25, keepBeds: 1.15, sayGap: 8, logMax: 14
};
const renewState = w => w.renew || (w.renew = { next: 0, nextMove: 0, log: [], n: { rebuilt: 0, quarters: 0, moved: 0, reclaimed: 0 }, moves: [], q: {}, empty: {}, peak: 0, lastSay: -99, pend: 0 });
const houseLife = b => RENEW.life[Math.min(RENEW.life.length - 1, b.style || 0)];
const houseAge = (w, b) => b.built === undefined ? 0 : w.day - b.built;
const houseCond = b => b.maxHp ? b.hp / b.maxHp : 1;
/* a home is due for rebuilding when it is far past its life, or past it and not sound, or badly worn whatever its age */
function houseDue(w, b) {
  if (b.type !== 'house' || b.heritage || b.cabin || b.use || w.bpAt.has(b.y * CFG.W + b.x)) return false;
  const age = houseAge(w, b), L = houseLife(b), c = houseCond(b);
  return age >= 1.6 * L || (age >= L && c < 0.85) || c < 0.4;
}
const houseWear = (w, b) => houseAge(w, b) / houseLife(b) + (1 - houseCond(b)) * 1.5;
/* worn homes per district, read once a day */
function wearMap(w) {
  if (w._wear && w._wear.day === w.day) return w._wear.m;
  const m = new Map(), c = DIST.cell;
  for (const h of w.houses()) { const k = distKey(Math.floor(h.x / c), Math.floor(h.y / c)); let e = m.get(k); if (!e) m.set(k, e = { n: 0, due: 0, share: 0 }); e.n++; if (houseDue(w, h)) e.due++ }
  for (const e of m.values()) e.share = e.n ? e.due / e.n : 0;
  w._wear = { day: w.day, m }; return m;
}
const inDistrict = (b, d) => Math.floor(b.x / DIST.cell) === d.gx && Math.floor(b.y / DIST.cell) === d.gy;
function renewLog(w, R, text) { R.log.unshift({ day: w.day, year: w.year, text }); if (R.log.length > RENEW.logMax) R.log.pop() }

/* ----- remodel and replace by age and condition ----- */
function rebuildHome(w, R, h, quarter) {
  const want = homesPlenty(w) ? h.style || 0 : Math.max(h.style || 0, Math.min(siteStyle(w, h.x, h.y), styleNow(w)));       // v0.59 (#439): rebuilt as it was while the town has more than enough beds
  const bp = makeBp(w, 'upgrade', h.x, h.y, { target: h.id, toStyle: want, renew: true, fromStyle: h.style || 0 }); R.n.rebuilt++; if (quarter) quarter.left--;
  return bp;
}
/* the world calls this when a rebuild is finished: the home starts its life again, and the people who live there are put out for a short while */
function renewFinished(w, b, bp) {
  b.built = w.day; b.builtEra = techEra(w); b.renewed = (b.renewed || 0) + 1; b.repairs = 0;
  { const from = bp.fromStyle || 0, back = matOf('house', from) === 'iron' ? Math.floor(matQty('house', from) * 0.4) : 0; if (back > 0) w.stock.metal = Math.min(w.capOf('metal'), (w.stock.metal || 0) + back) }       // v0.53 (#344): the steel of a pulled-down tower or high-rise is recovered as scrap
  for (const id of b.occ) { const v = w.vills.find(x => x.id === id); if (v) v.mood = Math.max(0, v.mood - 3) }
  w.sayAt(b, bp.toStyle > (bp.fromStyle || 0) ? `A worn home has been pulled down and rebuilt as a ${HOUSE_STYLES[bp.toStyle].toLowerCase()}.` : 'A worn home has been pulled down and rebuilt on the same ground.');
}

/* ----- rezoning: workshops and foundries leave the dearest ground ----- */
function rezoneDay(w, R) {
  for (const m of R.moves.slice()) {
    const nb = [...w.buildings.values()].find(b => b.type === m.type && b.x === m.x && b.y === m.y);
    if (nb) { const old = w.buildings.get(m.old); if (old) { w.removeBuilding(old, 'moved'); R.n.moved++; const text = m.type === 'farm' ? 'A field in the middle of town is given up for a new one on the edge; the old ground is free for the town.' : `The ${m.type} at the heart of town has moved out to cheaper ground; the old site is free for homes.`; if (m.type !== 'farm' || w.day - (R.saidF === undefined ? -99 : R.saidF) >= 32) { if (m.type === 'farm') R.saidF = w.day; renewLog(w, R, text); w.emit('event', text, { kind: 'city' }) } } R.moves.splice(R.moves.indexOf(m), 1) }
    else if (!w.bps.some(b => b.id === m.bp) || w.day - m.day > RENEW.moveWait) R.moves.splice(R.moves.indexOf(m), 1);       // the new one never came: the old one stays
  }
  if (R.moves.length || w.day < R.nextMove || w.stock.wood < 40 || !w.city || !w._lv) return; R.nextMove = w.day + RENEW.moveGap;
  for (const type of RENEW.moveTypes) {
    const list = w.of(type); if (!list.length || !CFG.SIZE[type] || w.bps.some(b => b.type === type)) continue;
    if (type === 'farm' && (list.length < RENEW.farmMin || w.stock.food < w.pop * 3 || w.season === 1)) continue;       // v0.45 (#195): a field in the dear middle of a grown town is given up for one at the edge, but never in a lean year
    const city = type === 'farm' && w.crowd && w.pop >= LIVE.minPop, tall = city ? w.of('house').filter(h => (h.style || 0) >= 4) : null, val = b => city ? fieldInWay(w, b, tall, []) : lvAt(w, b.x, b.y) / w.city.vmax, dear = city ? 0.5 : RENEW.moveDear;       // v0.59: in a city a field is in the way when tall homes stand round it, not only when the ground is dear
    if (city && w.pop >= 600) R.nextMove = w.day + 4;
    let old = null, ov = 0; for (const b of list) { const rel = val(b); if (rel >= dear && rel > ov) { old = b; ov = rel } }
    if (!old) continue; const bp = placeBuilding(w, type, city); if (!bp) continue;
    const nv = val(bp); if (!(nv >= 0 && nv < ov * 0.8)) { playCancelBp(w, bp.id); continue }       // not cheaper ground: do not bother
    R.moves.push({ old: old.id, bp: bp.id, type, x: bp.x, y: bp.y, day: w.day }); return;
  }
}

/* ----- the council makes room (v0.51, #309) -----------------------------------------------
   A big work (the power station, a pilot site, a great project) that finds no free ground used to fail without a word, and on a crowded island the whole space age stopped there. Now the
   council picks the cheapest ground it can clear: empty homes, a field the town no longer needs, a store it has too many of. The order is power station first, then the pilot sites, then any other
   great work. It only happens when the normal search has failed, so a town with room never notices. */
const ROOM = { cool: 8, minPop: 90, maxClear: 4, maxWait: 60, farmStock: 3, bedSlack: 1.3 };
const roomRank = type => type === 'power' ? 0 : type === 'hospital' ? 1 : SERVICES[type] ? 3 : (typeof PROJECTS !== 'undefined' && PROJECTS[type] && PROJECTS[type].pilot) ? 1 : 2;
const roomName = type => type === 'power' ? 'power station' : SERVICES[type] ? SERVICES[type].name.toLowerCase() : (typeof PROJECTS !== 'undefined' && PROJECTS[type] ? PROJECTS[type].name.toLowerCase() : type);
const roomState = w => { const R = renewState(w); return R.room || (R.room = { cool: {}, want: null, n: 0 }) };
/* what the council is willing to pull down for one work: a cost per building, or 0 when it will not touch it */
function clearables(w, urgent) {
  const farms = w.of('farm'), stores = w.of('store'), pop = w.pop, out = new Map(), bedsLeft = w.beds();
  const spare = farms.length - Math.max(3, Math.ceil(typeof farmsWanted === 'function' ? farmsWanted(w) : farms.length)), foodOk = w.stock.food >= pop * ROOM.farmStock && w.season !== 1;
  const storeSpare = stores.length - Math.max(10, Math.ceil(pop / 20)), capOk = ['food', 'wood', 'stone'].every(k => w.stock[k] < w.capOf(k) * 0.6), capUrgent = ['food', 'wood', 'stone'].every(k => w.stock[k] < w.capOf(k) * 0.8);
  for (const b of w.buildings.values()) {
    if (w.bpAt.has(b.y * CFG.W + b.x)) continue;
    if (b.type === 'house') { if (b.heritage || b.cabin || b.use || (!urgent && (b.style || 0) >= 5)) continue; const worn = houseDue(w, b), many = bedsLeft - bedsOf(b) >= pop * ROOM.bedSlack; if (!b.occ.length && (worn || !w.crowd)) out.set(b.id, 1); else if (!many) continue; else if (worn) out.set(b.id, 2 + 0.2 * b.occ.length); else if (urgent) out.set(b.id, 9 + 0.5 * b.occ.length) }       // v0.59 (#353): a worn-out home may go when there are beds to spare elsewhere (its people are moved, not put out); a healthy one only for the most urgent works (power, the first hospital, a pilot site), at a cost that makes it the last choice
    else if (b.type === 'farm') { if ((spare > 0 || urgent) && foodOk) out.set(b.id, spare > 0 ? 0.8 : 4) }       // an urgent work (power, a pilot site) may also take a field that is still needed, while the stores are full enough to cover it
    else if (b.type === 'store') { if ((storeSpare > 0 && capOk) || (urgent && capUrgent)) out.set(b.id, storeSpare > 0 ? 2 : 3) }
  }
  return out;
}
function makeRoom(w, type) {
  const R = renewState(w), M = roomState(w), size = CFG.SIZE[type]; if (!size || w.pop < ROOM.minPop || w.day < (M.cool[type] || 0)) return null; if (type === 'hospital' && w.of('hospital').length) return makeRoomFor(w, type, false); return makeRoomFor(w, type, roomRank(type) < 2);
}
function makeRoomFor(w, type, urgent) {
  const M = roomState(w), size = CFG.SIZE[type], R = renewState(w);
  if (M.want && ((M.want.type === 'power' && powerCount(w) > 0) || (M.want.type !== 'power' && typeof projBuilt === 'function' && projBuilt(w, M.want.type)) || w.day - M.want.since > ROOM.maxWait)) M.want = null;       // done, or given up on
  if (type === 'power' && powerCount(w) > 0) return null;       // only the first station is worth pulling homes down for; later ones wait for ground like any other building
  if (M.want && M.want.type !== type && roomRank(M.want.type) < roomRank(type)) return null;       // something more important is waiting for ground
  const T = w._svcTarget, [bw, bh] = size, L = 1, { W, H } = CFG, can = clearables(w, urgent), maxClear = urgent ? 6 : ROOM.maxClear, sc = clamp(Math.sqrt(w.pop / 1200), 1, 2), k = 1.9 * sc, em = edgeMask(w), cands = [];
  let ax0 = w.cx - Math.round(45 * k), ax1 = w.cx + Math.round(45 * k), ay0 = w.cy - Math.round(36 * k), ay1 = w.cy + Math.round(36 * k);
  if (em.x0 < ax0) ax0 = em.x0; if (em.y0 < ay0) ay0 = em.y0; ax1 = Math.max(ax1, em.x1); ay1 = Math.max(ay1, em.y1);
  for (let y = ay0; y <= ay1; y += L) for (let x = ax0; x <= ax1; x += L) {
    if (x < 2 || y < 2 || x + bw >= W - 2 || y + bh >= H - 2) continue;
    let ok = true; const hit = new Set();
    for (let dy = 0; dy < bh && ok; dy++) for (let dx = 0; dx < bw; dx++) {
      const i = (y + dy) * W + x + dx;
      if (w.terr[i] !== TERR.GRASS || w.feat[i] || w.road[i] || w.bpAt.has(i) || w.claim[i] >= 0) { ok = false; break }
      const id = w.bmap[i]; if (id) { if (!can.has(id)) { ok = false; break } hit.add(id) }
    }
    if (!ok || hit.size > maxClear) continue;       // v0.51: every tile position is tried (the normal search steps in threes and can miss a free 5x3 patch), and sites with something on them cost more
    const d = Math.hypot(x - w.cx, y - w.cy); if (d < 2.5) continue; if (w._svcGap && SERVICES[type] && svcTooClose(w, type, x, y, w._svcGap)) continue;
    let cost = 0; for (const id of hit) cost += can.get(id);
    const rel = w._lv && w.city && w.city.vmax ? Math.max(0, lvAt(w, x, y)) / w.city.vmax : 0.5;
    cands.push({ x, y, hit, score: cost * 2 + (SERVICES[type] ? (T ? Math.hypot(x - T.x, y - T.y) * 0.5 : d * 0.12) - rel * 2 : rel * 6 + d * 0.04) });
  }
  const fail = () => { M.cool[type] = w.day + ROOM.cool * (roomRank(type) > 2 ? 2 : 1); if (roomRank(type) > 2) return null; if (!M.want || M.want.type !== type) M.want = { type, since: w.day }; return null };
  if (!cands.length) return fail();
  cands.sort((a, b) => a.score - b.score);
  w.search(w.cx - 1, w.cy, () => false, edgeReach(em)); const seen = w._seen, st = w._st;       // the site must be somewhere the people can walk to
  for (const c of cands) {
    let ok = false; for (let dy = -1; dy <= bh && !ok; dy++) for (let dx = -1; dx <= bw; dx++) { if ((dx < 0 || dx >= bw) && (dy < 0 || dy >= bh)) continue; const xx = c.x + dx, yy = c.y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H && seen[yy * W + xx] === st && !w.bmap[yy * W + xx]) { ok = true; break } }
    if (!ok) continue;
    let lost = 0; for (const id of c.hit) { const b = w.buildings.get(id); if (b && b.type === 'house') lost += bedsOf(b) } if (w.beds() - lost < w.pop * ROOM.bedSlack) continue;
    const gone = { house: 0, farm: 0, store: 0 }; for (const id of c.hit) { const b = w.buildings.get(id); if (b) { gone[b.type] = (gone[b.type] || 0) + 1; for (const vid of b.occ) { const v = w.vills.find(x => x.id === vid); if (v) v.home = null } b.occ = []; w.removeBuilding(b, 'moved') } }       // the people of a pulled-down home are rehoused, with no penalty
    const bp = makeBp(w, type, c.x, c.y); if (!bp) return fail();
    const worn = urgent ? '' : 'worn-out ', bits = []; if (gone.house) bits.push(gone.house === 1 ? `a ${worn}home` : `${gone.house} ${worn}homes`); if (gone.farm) bits.push(gone.farm === 1 ? 'a field the town no longer needs' : `${gone.farm} fields the town no longer needs`); if (gone.store) bits.push(gone.store === 1 ? 'a spare store' : `${gone.store} spare stores`);
    const text = bits.length ? `The council has cleared ${bits.join(' and ')} to make room for the ${roomName(type)}.` : `The council has found ground for the ${roomName(type)}.`; M.n++; if (roomRank(type) <= 2) M.want = null; M.cool[type] = 0; if (roomRank(type) <= 2 || gone.house) { renewLog(w, R, text); w.emit('event', text, { kind: 'city', at: { x: c.x, y: c.y } }) }       // v0.59: a shop on an old field is no news
    return bp;
  }
  return fail();
}

/* ----- decline and reclaim: when the people have gone, the empty homes go too ----- */
function declineDay(w, R) {
  const pop = w.pop; R.peak = Math.max(R.peak || 0, pop);
  const beds = w.beds(), houses = w.houses();
  for (const h of houses) { if (h.occ.length) delete R.empty[h.id]; else if (R.empty[h.id] === undefined) R.empty[h.id] = w.day }
  for (const id of Object.keys(R.empty)) if (!w.buildings.has(+id)) delete R.empty[id];
  if (R.peak < 80 || pop > R.peak * RENEW.declinePeak || beds < pop * RENEW.declineBeds) return;
  let best = null, bd = -1; for (const h of houses) { const since = R.empty[h.id]; if (since === undefined || h.heritage || w.bpAt.has(h.y * CFG.W + h.x) || w.day - since < RENEW.emptyDays || houseCond(h) >= 0.7) continue; if (beds - bedsOf(h) < pop * RENEW.keepBeds) continue; const d = w.day - since; if (d > bd) { best = h; bd = d } }
  if (!best) return;
  w.removeBuilding(best); delete R.empty[best.id]; R.n.reclaimed++; R.pend++;
  if (w.day - R.lastSay >= RENEW.sayGap) { const text = R.pend > 1 ? `${R.pend} empty homes that no one will come back to are pulled down; the ground goes back to the fields and the wild.` : 'An empty home that no one will come back to is pulled down; the ground goes back to the fields and the wild.'; R.pend = 0; R.lastSay = w.day; renewLog(w, R, text); w.emit('event', text, { kind: 'city' }) }
}

/* ----- the day (city slot, every other day) ----- */
/* v0.52 (#236): a field keeps the look of the age it was laid out in, so when the age moves on the council has the oldest fields re-laid, a few every season, for a little wood */
function fieldsDay(w, R) {
  if (w.day < (R.nextField || 0) || w.stock.wood < 60) return;
  const age = techEra(w), now = farmTier(age), old = w.of('farm').filter(b => farmTier(eraBuilt(w, b)) < now && !w.bpAt.has(b.y * CFG.W + b.x));
  if (!old.length) return; old.sort((a, b) => (a.built || 0) - (b.built || 0) || a.id - b.id);
  R.nextField = w.day + CFG.DPS; const n = Math.min(old.length, Math.max(1, Math.ceil(old.length / 24)));       // a big farmland is re-laid over some six years, a small one a field a season
  for (let i = 0; i < n; i++) { old[i].builtEra = age; old[i].relaid = w.day; w.stock.wood = Math.max(0, w.stock.wood - 3) }
  if (R.fieldTier !== now) { R.fieldTier = now; w.sayAt(old[0], 'The council has the old fields re-laid with the methods of the age, the oldest first.') }
}
function renewDay(w) {
  const R = renewState(w); if (w.pop < RENEW.minPop || w.day < R.next) return; R.next = w.day + RENEW.every;
  fieldsDay(w, R);
  rezoneDay(w, R); declineDay(w, R); livingDay(w);
  for (const k of Object.keys(R.q)) { const q = R.q[k]; if (q.left <= 0 || w.day - q.since > RENEW.quarterDays) { if (q.left <= 0) { R.n.quarters++; renewLog(w, R, `${q.name} has been rebuilt, home by home.`); w.emit('event', `The worn homes of ${q.name} have all been rebuilt.`, { kind: 'city' }) } delete R.q[k] } }
  const cap = 1 + Math.floor(w.pop / 200) + (Object.keys(R.q).length ? 1 : 0), open = w.bps.filter(b => b.type === 'upgrade' && b.renew).length; if (open >= cap) return;
  if (w.stock.wood < 30 || w.stock.stone < 15 || w.stock.food < w.pop * 2 || w.season === 1) return;       // the materials are taken from the stores as the work goes on
  const view = districtsView(w);
  for (const k of Object.keys(R.q)) {       // a quarter in redevelopment comes first, worst home first
    const q = R.q[k], d = view.list.find(x => String(x.key) === k); if (!d) { delete R.q[k]; continue }
    let best = null, bw = -1; for (const h of w.houses()) { if (!inDistrict(h, d) || h.heritage || h.cabin || w.bpAt.has(h.y * CFG.W + h.x)) continue; const s = houseWear(w, h); if (s > bw && (houseDue(w, h) || s > 1.2)) { best = h; bw = s } }
    if (!best) { q.left = 0; continue } rebuildHome(w, R, best, q); return;
  }
  let best = null, bw = 0; for (const h of w.houses()) { if (!houseDue(w, h)) continue; const s = houseWear(w, h); if (s > bw) { best = h; bw = s } }
  if (best && !emptyHomeGoes(w, best)) rebuildHome(w, R, best, null);
}

/* what the City card says (through i18n, so the card reads in the player's language) */
function renewText(w) {
  const R = w.renew; if (!R) return '';
  const n = R.n, bits = [], one = (c, a, b) => i18n(c === 1 ? a : b, { n: c });
  if (n.rebuilt) bits.push(one(n.rebuilt, '{n} worn home rebuilt', '{n} worn homes rebuilt')); if (n.quarters) bits.push(one(n.quarters, '{n} quarter renewed', '{n} quarters renewed')); if (n.moved) bits.push(one(n.moved, '{n} workshop moved out of the centre', '{n} workshops moved out of the centre')); if (n.reclaimed) bits.push(one(n.reclaimed, '{n} empty home pulled down', '{n} empty homes pulled down'));
  const act = Object.values(R.q).map(q => i18n('{name} ({n} to go)', { name: q.name, n: q.left }));
  return (bits.length ? bits.join(', ') + '.' : '') + (act.length ? ' ' + i18n('Being rebuilt now: {list}.', { list: act.join(', ') }) : '');
}
