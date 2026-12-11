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
  if (b.type !== 'house' || b.heritage || b.cabin || w.bpAt.has(b.y * CFG.W + b.x)) return false;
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
  const want = Math.max(h.style || 0, Math.min(siteStyle(w, h.x, h.y), styleNow(w)));
  const bp = makeBp(w, 'upgrade', h.x, h.y, { target: h.id, toStyle: want, renew: true, fromStyle: h.style || 0 }); R.n.rebuilt++; if (quarter) quarter.left--;
  return bp;
}
/* the world calls this when a rebuild is finished: the home starts its life again, and the people who live there are put out for a short while */
function renewFinished(w, b, bp) {
  b.built = w.day; b.builtEra = techEra(w); b.renewed = (b.renewed || 0) + 1; b.repairs = 0;
  for (const id of b.occ) { const v = w.vills.find(x => x.id === id); if (v) v.mood = Math.max(0, v.mood - 3) }
  w.sayAt(b, bp.toStyle > (bp.fromStyle || 0) ? `A worn home has been pulled down and rebuilt as a ${HOUSE_STYLES[bp.toStyle].toLowerCase()}.` : 'A worn home has been pulled down and rebuilt on the same ground.');
}

/* ----- rezoning: workshops and foundries leave the dearest ground ----- */
function rezoneDay(w, R) {
  for (const m of R.moves.slice()) {
    const nb = [...w.buildings.values()].find(b => b.type === m.type && b.x === m.x && b.y === m.y);
    if (nb) { const old = w.buildings.get(m.old); if (old) { w.removeBuilding(old, 'moved'); R.n.moved++; const text = m.type === 'farm' ? 'A field in the middle of town is given up for a new one on the edge; the old ground is free for homes.' : `The ${m.type} at the heart of town has moved out to cheaper ground; the old site is free for homes.`; renewLog(w, R, text); w.emit('event', text, { kind: 'city' }) } R.moves.splice(R.moves.indexOf(m), 1) }
    else if (!w.bps.some(b => b.id === m.bp) || w.day - m.day > RENEW.moveWait) R.moves.splice(R.moves.indexOf(m), 1);       // the new one never came: the old one stays
  }
  if (R.moves.length || w.day < R.nextMove || w.stock.wood < 40 || !w.city || !w._lv) return; R.nextMove = w.day + RENEW.moveGap;
  for (const type of RENEW.moveTypes) {
    const list = w.of(type); if (!list.length || !CFG.SIZE[type] || w.bps.some(b => b.type === type)) continue;
    if (type === 'farm' && (list.length < RENEW.farmMin || w.stock.food < w.pop * 3 || w.season === 1)) continue;       // v0.45 (#195): a field in the dear middle of a grown town is given up for one at the edge, but never in a lean year
    let old = null, ov = 0; for (const b of list) { const rel = lvAt(w, b.x, b.y) / w.city.vmax; if (rel >= RENEW.moveDear && rel > ov) { old = b; ov = rel } }
    if (!old) continue; const bp = placeBuilding(w, type); if (!bp) continue;
    const nv = lvAt(w, bp.x, bp.y) / w.city.vmax; if (!(nv >= 0 && nv < ov * 0.8)) { playCancelBp(w, bp.id); continue }       // not cheaper ground: do not bother
    R.moves.push({ old: old.id, bp: bp.id, type, x: bp.x, y: bp.y, day: w.day }); return;
  }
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
function renewDay(w) {
  const R = renewState(w); if (w.pop < RENEW.minPop || w.day < R.next) return; R.next = w.day + RENEW.every;
  rezoneDay(w, R); declineDay(w, R);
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
  if (best) rebuildHome(w, R, best, null);
}

/* what the City card says (through i18n, so the card reads in the player's language) */
function renewText(w) {
  const R = w.renew; if (!R) return '';
  const n = R.n, bits = [], one = (c, a, b) => i18n(c === 1 ? a : b, { n: c });
  if (n.rebuilt) bits.push(one(n.rebuilt, '{n} worn home rebuilt', '{n} worn homes rebuilt')); if (n.quarters) bits.push(one(n.quarters, '{n} quarter renewed', '{n} quarters renewed')); if (n.moved) bits.push(one(n.moved, '{n} workshop moved out of the centre', '{n} workshops moved out of the centre')); if (n.reclaimed) bits.push(one(n.reclaimed, '{n} empty home pulled down', '{n} empty homes pulled down'));
  const act = Object.values(R.q).map(q => i18n('{name} ({n} to go)', { name: q.name, n: q.left }));
  return (bits.length ? bits.join(', ') + '.' : '') + (act.length ? ' ' + i18n('Being rebuilt now: {list}.', { list: act.join(', ') }) : '');
}
