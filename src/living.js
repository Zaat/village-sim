/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   living.js — v0.59 "The living city" (#380, #353, #333, #439).
   A grown town changes what its ground is used for:
   • Fields leave by need. A town keeps the fields it needs and a reserve; the rest are given up, the ones among the
     tallest homes first, never in a lean year and never in the growing season. (The old rule looked only at the price of
     the ground and hardly ever fired: a late city kept 332 fields for a need of 177.)
   • Offices by demand. From the age of the telegraph a share of the grown-ups work at desks; the share follows the age,
     the schools and the trade. When the desks run short and beds are plentiful, a tall building becomes offices; when the
     demand falls, or beds run short, it becomes homes again.
   • No homes for nobody. Homes stop growing taller while the town has far more beds than people, and a worn-out low
     house that nobody lives in is pulled down instead of rebuilt.
   • A nature reserve. Once ecology is known, one good piece of woodland outside the town is left alone.
   • Who works where: the town's hands by the eight fields of jobs.js, for the whole town and not only the villagers in play.
   Everything is a pure function of the state or happens in a fixed order: no dice here.
   ========================================================================== */
const LIVE = { minPop: 150, reserve: 1.3, foodDays: 6, share: 14, bedsFull: 2.5, bedsKeep: 1.25, officeFrom: 7, officeStyle: 5, slack: 0.15, reserveR: 11, reservePop: 300 };
/* the part of the grown-ups who would work at a desk, by age (7 industrial, 8 modern, 9 atomic, 10 information) */
const DESK_SHARE = [0, 0, 0, 0, 0, 0, 0, 0.05, 0.11, 0.18, 0.26];
const liveState = w => { const C = cityState(w); return C.live || (C.live = { gone: 0, off: 0, next: 0, nextOff: 0, nextHome: 0 }) };
const isOffice = b => b.type === 'house' && b.use === 'office';
const desksIn = b => b.type === 'office' ? 60 + 20 * Math.max(0, (b.era || 0) - 7) : isOffice(b) ? homeBeds(b) : 0;
const grownUps = w => { let n = 0; for (const v of w.vills) if (v.isAdult()) n++; return n + (w.crowd ? w.crowd.adults : 0) };
function officeDemand(w) {
  const e = Math.min(10, techEra(w)); if (e < LIVE.officeFrom || !w.has('telegraph')) return 0;
  const learned = 0.65 + 0.35 * Math.min(1, svcFx(w).school), trade = 0.7 + 0.3 * Math.min(1, transportLevel(w) / 4), money = w.has('banking') ? 1 : 0.85;
  return Math.round(grownUps(w) * DESK_SHARE[e] * learned * trade * money);
}
const officeDesks = w => { let n = 0; for (const b of w.of('office')) if (!b.fire) n += desksIn(b); for (const b of w.of('house')) if (b.use === 'office') n += desksIn(b); return n };
function officesDay(w) {
  const S = liveState(w); if (w.pop < 250 || w.day < S.nextOff || !autoOn(w, 'build')) return; S.nextOff = w.day + 6;
  const want = officeDemand(w), have = officeDesks(w), beds = w.beds(), hs = w.of('house');
  const back = hs.filter(isOffice);
  if (back.length && (beds < w.pop * 1.08 || have - want > Math.max(60, want * 0.6))) {       // the desks stand empty, or the town needs the beds: homes again, the cheapest ground first
    back.sort((a, b) => lvAt(w, a.x, a.y) - lvAt(w, b.x, b.y) || a.id - b.id); const b = back[0]; delete b.use; w._bv = (w._bv | 0) + 1;
    w.sayAt(b, beds < w.pop * 1.08 ? 'The town is short of homes, so an office building is turned back into flats.' : 'There is too little work for so many offices. One of them is turned back into flats.'); return;
  }
  if (want - have < 16) return;
  let best = null, bs = -1; for (const h of hs) {
    if (h.use || h.heritage || h.cabin || h.fire || (h.style || 0) < LIVE.officeStyle || w.bpAt.has(h.y * CFG.W + h.x)) continue;
    const n = homeBeds(h); if (n > (want - have) * 1.5 || beds - n < w.pop * LIVE.bedsKeep) continue;
    const s = Math.max(0, lvAt(w, h.x, h.y)) - h.occ.length * 6; if (s > bs || (s === bs && h.id < best.id)) { best = h; bs = s }
  }
  if (!best) return;
  for (const id of best.occ) { const v = w.vills.find(x => x.id === id); if (v) v.home = null } best.occ = []; best.empty = 0; best.use = 'office'; S.off++; w._bv = (w._bv | 0) + 1;       // the few who live there move to one of the many empty flats
  const text = 'An empty tower in the middle of town becomes offices: there is work for more clerks, planners and engineers.';
  if (S.off === 1) w.emit('event', text, { kind: 'city', at: { x: best.x, y: best.y } }); else w.sayAt(best, 'Another empty tower becomes offices.');
}

/* ----- fields leave by need ----- */
const fieldsNeeded = w => Math.max(4, Math.ceil(farmsWanted(w) * LIVE.reserve));
const fieldsSpare = w => w.crowd && w.crowd.n > 0 && w.pop >= LIVE.minPop ? Math.max(0, w.of('farm').length - fieldsNeeded(w)) : 0;
/* how much a field is in the way: the dearness of the ground and the tall homes close by; a field beside ground already given up goes next, so whole blocks come free */
function fieldInWay(w, f, tall, freed) {
  let s = Math.max(0, lvAt(w, f.x, f.y)) / Math.max(1, w.city.vmax);
  for (const h of tall) { const d = Math.abs(h.x - f.x) + Math.abs(h.y - f.y); if (d < 9) s += 0.06 * ((h.style || 0) - 3) * (1 - d / 9) }
  for (const g of freed) if (Math.abs(g.x - f.x) <= 3 && Math.abs(g.y - f.y) <= 2) { s += 0.5; break }
  return s;
}
function fieldsLeave(w) {
  const S = liveState(w); if (w.day < S.next || !w._lv || !autoOn(w, 'build')) return; S.next = w.day + 4;
  const spare = fieldsSpare(w); if (!spare || w.season === 1 || w.stock.food < w.pop * LIVE.foodDays || w.bps.some(b => b.type === 'farm')) return;
  const tall = w.of('house').filter(h => (h.style || 0) >= 4), freed = (S.freed || []).filter(g => w.day - g.day < 96), list = [];
  for (const f of w.of('farm')) { if (f.state !== 0 || w.bpAt.has(f.y * CFG.W + f.x)) continue; const s = fieldInWay(w, f, tall, freed); if (s > 0.12) list.push({ f, s }) }       // only bare soil: a standing crop is brought in first
  if (!list.length) return; list.sort((a, b) => b.s - a.s || a.f.id - b.f.id);
  const n = Math.min(list.length, spare, Math.max(1, Math.ceil(spare / LIVE.share)));
  for (let i = 0; i < n; i++) { const f = list[i].f; freed.push({ x: f.x, y: f.y, day: w.day }); w.removeBuilding(f, 'moved'); S.gone++; w.city.cleared.farm++ }
  S.freed = freed.slice(-80); S.pend = (S.pend || 0) + n;
  if (w.day - (S.said === undefined ? -99 : S.said) >= 24) { const text = S.pend === 1 ? 'A field between the houses is no longer needed. The ground is free for the town.' : `${S.pend} fields between the houses are no longer needed. The ground is free for shops, parks and services.`; S.pend = 0; S.said = w.day; const f = freed[freed.length - 1]; renewLog(w, renewState(w), text); w.emit('event', text, { kind: 'city', at: { x: f.x, y: f.y } }) }
}
/* ----- worn low houses in a town with far too many beds are not rebuilt ----- */
const homesPlenty = w => w.pop >= 250 && w.beds() > w.pop * LIVE.bedsFull;
function emptyHomeGoes(w, h) {
  const S = liveState(w); if (!homesPlenty(w) || h.occ.length || h.use || (h.style || 0) >= 5 || w.day < S.nextHome) return false;
  S.nextHome = w.day + 6; w.removeBuilding(h, 'moved'); S.homes = (S.homes || 0) + 1;
  if (S.homes % 5 === 1) w.sayAt(h, 'A worn-out house that nobody needs is pulled down. The ground is free again.'); return true;
}

/* ----- farmsteads: the barns, machines and silo of a block of fields ----- */
const STEAD = { r: 9, gain: 0.1, per: 30 };
function steadSpot(w) {
  const fs = w.of('farm'), have = w.of('farmstead').concat(w.bps.filter(b => b.type === 'farmstead')), cell = 8, m = new Map(); if (!fs.length) return null;
  for (const f of fs) { if (have.some(b => Math.hypot(b.x - f.x, b.y - f.y) < STEAD.r + 2)) continue; const k = Math.floor(f.y / cell) * 200 + Math.floor(f.x / cell), g = m.get(k) || m.set(k, { k, n: 0, x: 0, y: 0 }).get(k); g.n++; g.x += f.x; g.y += f.y }
  let best = null; for (const g of m.values()) if (g.n >= 4 && (!best || g.n > best.n || (g.n === best.n && g.k < best.k))) best = g;
  return best ? { x: best.x / best.n, y: best.y / best.n } : null;
}
/* the town has grown over the fields: a farmstead with nothing left to serve makes way */
function steadGoes(w) {
  if ((w.day >> 1) % 8 !== 0) return; for (const b of w.of('farmstead')) { if (w.day - (b.built === undefined ? 0 : b.built) < 64) continue; let n = 0; for (const f of w.of('farm')) if (Math.hypot(b.x - f.x, b.y - f.y) < STEAD.r) n++; if (n < 2) { w.removeBuilding(b, 'moved'); w.sayAt({ x: b.x, y: b.y }, 'The town has grown over the fields, and the old farmstead is taken down.'); return } }
}
function steadShare(w) {
  if (!w.of('farmstead').length) return 0; const C = w._stead; if (C && C.day === w.day && C.bv === w._bv) return C.v;
  const fs = w.of('farm'), st = w.of('farmstead').filter(b => !b.fire); let n = 0; for (const f of fs) if (st.some(b => Math.hypot(b.x - f.x, b.y - f.y) < STEAD.r)) n++;
  const v = fs.length ? n / fs.length : 0; w._stead = { day: w.day, bv: w._bv, v }; return v;
}
const steadFx = w => 1 + STEAD.gain * steadShare(w);

/* ----- the nature reserve ----- */
const reserveOf = w => w.city && w.city.reserve || null;
const inReserve = (w, x, y) => { const R = reserveOf(w); return !!R && (x - R.x) * (x - R.x) + (y - R.y) * (y - R.y) <= R.r * R.r };
const inReserveI = (w, i) => reserveOf(w) !== null && inReserve(w, i % CFG.W, (i / CFG.W) | 0);
function reserveDay(w) {
  const S = liveState(w); if (reserveOf(w) || !w.has('ecology') || w.pop < LIVE.reservePop || w.day < (S.nextRes || 0)) return; S.nextRes = w.day + 40;
  const { W, H } = CFG, r = LIVE.reserveR, em = edgeMask(w), blds = [...w.buildings.values()]; let best = null, bn = 60;
  for (let y = r + 3; y < H - r - 3; y += 6) for (let x = r + 3; x < W - r - 3; x += 6) {
    if (nearTown(em, x, y) || !w.seen[y * W + x]) continue; let n = 0;
    for (let dy = -r; dy <= r; dy += 2) for (let dx = -r; dx <= r; dx += 2) { if (dx * dx + dy * dy > r * r) continue; const f = w.feat[(y + dy) * W + x + dx]; if (f === FEAT.OAK || f === FEAT.PINE) n += 4 }
    if (n > bn && !blds.some(b => Math.hypot(b.x - x, b.y - y) < r + 4)) { bn = n; best = { x, y } }
  }
  if (!best) return; const NAMES = ['Stag Wood', 'Heron Marsh', 'Old Oak Forest', 'Foxglove Valley', 'Quiet Pines', 'Owl Forest'];
  w.city.reserve = { x: best.x, y: best.y, r, name: NAMES[(hash2(best.x, best.y) >>> 0) % NAMES.length], day: w.day };
  w.emit('record', `The council sets ${w.city.reserve.name} aside as a nature reserve: no felling and no building there.`, { at: { x: best.x, y: best.y } });
}

/* ----- who works where, for the whole town (the crowd by what it did today, the villagers in play by their own jobs) ----- */
function townFields(w) {
  const out = Object.fromEntries(JOB_FIELDS.map(f => [f, 0])), C = w.crowd, wk = C && C.workers, e = Math.min(10, techEra(w));
  for (const v of w.vills) { const j = jobOf(w, v); if (j) out[j.field]++ }
  if (!wk) return out;
  out['Land'] += (wk.food || 0) + (wk.fish || 0) + (wk.wood || 0); out['Making'] += (wk.stone || 0); let rest = wk.serve || 0;
  const take = (f, n) => { n = Math.max(0, Math.min(rest, Math.round(n))); out[f] += n; rest -= n };
  const fx = svcFx(w), adults = C.adults;
  take('Shops and offices', Math.min(officeDemand(w), officeDesks(w)) + 9 * w.of('shops').length + 6 * w.of('market').length);
  take('Care and safety', adults * (0.03 + 0.05 * Math.min(1, fx.hospital) + 0.02 * Math.min(1, fx.firestation) + 0.01 * w.of('police').length / 4));
  take('Learning and science', adults * (0.01 + 0.03 * Math.min(1, fx.school) + (e >= 8 ? 0.03 : 0)));
  take('Arts', adults * (0.01 + 0.015 * Math.min(1, fx.theatre)));
  if (w.has('spaceflight')) take('Space', adults * 0.012);
  take('Engineering', rest * (e >= 10 ? 0.45 : e >= 9 ? 0.38 : e >= 8 ? 0.3 : e >= 7 ? 0.2 : 0.05)); take('Shops and offices', rest * 0.35); out['Making'] += rest; return out;
}

/* what the jobs of one field are, and in what mix, for a big town: the usual weights of each kind of work, under the names of the age (jobs.js) */
const JOB_WEIGHT = { shopkeeper: 6, clerk: 4, scribe: 4, courier: 3, merchant: 2, innkeeper: 1, banker: 1, washer: 1, builder: 5, porter: 4, baker: 2, carpenter: 2, mender: 4, smith: 4, mason: 2, healer: 3, midwife: 5, barber: 1, guard: 4, minder: 3, helper: 4, teacher: 6, scholar: 4, musician: 2, storyteller: 3, farmer: 6, fisher: 3, gardener: 1, woodcutter: 1, hunter: 1, miner: 1 };
function jobMix(w) {
  const m = new Map(); for (const id of Object.keys(JOB_AGES)) for (let n = 0; n < 24; n++) { const j = jobNamed(w, id, n * 7 + 1); if (!j) continue; const k = j.field + '|' + j.name, e = m.get(k); if (e) e.w += (JOB_WEIGHT[id] || 1) / 24; else m.set(k, { name: j.name, field: j.field, id, w: (JOB_WEIGHT[id] || 1) / 24 }) } return [...m.values()];
}

/* ----- a bus line from the modern age on: a loop past the busiest places. It makes the crowd's trips a little quicker (economy.js). ----- */
const BUS = { pop: 600, age: 8, gain: 0.06, stops: 7 };
function busStops(w) {
  if (w.pop < BUS.pop || techEra(w) < BUS.age || !w.has('engines')) return []; const C = w._bus; if (C && C.bv === w._bv) return C.v;
  const L = [], add = b => { if (b && L.length < BUS.stops && !L.some(o => Math.hypot(o.x - b.x, o.y - b.y) < 9)) L.push(b) };
  for (const t of ['market', 'hall', 'hospital', 'stadium', 'shops', 'school', 'office', 'plaza', 'park']) for (const b of w.of(t).slice().sort((a, c) => a.id - c.id)) add(b);
  let v = []; if (L.length >= 3) { const cx = L.reduce((s, b) => s + b.x, 0) / L.length, cy = L.reduce((s, b) => s + b.y, 0) / L.length; v = L.sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx) || a.id - b.id) }       // round the centre, so the line is a loop
  w._bus = { bv: w._bv, v }; return v;
}
const busFx = w => busStops(w).length ? 1 + BUS.gain : 1;

function livingDay(w) { if (w.pop < LIVE.minPop) return; fieldsLeave(w); steadGoes(w); officesDay(w); reserveDay(w) }
