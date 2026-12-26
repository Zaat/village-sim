/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   casualties.js — v0.58 what happens to people who are trapped, badly hurt or dead (#426).
   Trapped: buried alive in a fallen building; a real villager whose strength runs down until somebody digs them out.
   Hurt:    cannot stand; lies where it happened until carried to the hospital or home, then recovers there, or does not.
   Dead:    lies where they fell until carried to the graveyard. Wolves may take a body nobody fetched.
   One system for every cause: disasters, wolves, bears, hunger, cold, old age. The townspeople who are only counted (crowd.js) are not part of it.
   Everything here is decided from fixed numbers per person, so it is the same after a reload. Drawing is in casualtyart.js.
   ========================================================================== */
const CAS = { hurtAt: 22, letGo: 0.35 /* how often a wolf or bear leaves somebody lying instead of finishing the attack: rarely, so that they stay as deadly as before v0.58 */, ownDay: 0.011, bed: 0.0075, hosp: 0.014, up: 70, yards: 3, yard: [[5, 4, 26, 2], [4, 3, 34, 2], [3, 2, 34, 2], [5, 4, 80, 2], [3, 2, 80, 1], [2, 2, 80, 1], [2, 2, 80, 0]], stale: 5 };
const casOf = w => w.cas || (w.cas = { bodies: [], graves: [], yards: [], n: 0, saved: 0 });
const casDown = v => !!(v.trap || v.hurt);
const casWho = (w, id) => w.vills.find(v => v.id === id);
const casFrom = k => k === 'tornado' ? 'the tornado' : k === 'meteor' ? 'the meteor strike' : k === 'bear' ? 'a bear attack' : k === 'wolf' ? 'a wolf attack' : k === 'quake' ? 'the earthquake' : k === 'flood' ? 'the flood' : 'an accident';

/* ----- being caught ----- */
/* somebody inside or beside a building that has just come down on them; e is its heap of wreckage */
function casTrap(w, v, e, kind) {
  if (!v.alive || v.boat || casDown(v)) return; v.abort(0); v.sleeping = false;
  const u = calHash(v.id, w.tick & 0xffff); v.health = Math.min(v.health, 38 + 40 * calHash(v.id, 7)); v.mood = Math.max(0, v.mood - 20);
  v.trap = { k: kind, t: w.tick, e: e.hid, d: u < 0.2 ? 0.075 : 0.026 };       // one in five is badly pinned and has only hours
  v.x = e.x + 0.6 + (e.w - 1.2) * calHash(v.id, 3); v.y = e.y + e.h * 0.55; v.label = 'Trapped under the wreckage'; v.steps = []; v.cur = null; v.path = [];
  const n = casTrappedIn(w, e).length; e.dig = Math.max(e.dig || 0, 4 + n + Math.round(e.w * e.h / 3));
}
const casTrappedIn = (w, e) => w.vills.filter(v => v.trap && v.trap.e === e.hid);
/* too badly hurt to stand */
function casHurt(w, v, kind) {
  if (!v.alive || v.hurt || v.boat) return; v.trap = null; v.abort(0); v.sleeping = false; v.fighting = false; v.steps = []; v.cur = null; v.path = [];
  v.health = Math.max(16, Math.min(v.health, 30)); v.hurt = { k: kind, t: w.tick, by: 0, bed: 0, bad: calHash(v.id, (w.tick >> 5) & 0xffff) }; v.label = 'Badly hurt';
}
/* one tick for somebody who is trapped or hurt: called instead of the ordinary day (villager.js) */
function casLie(w, v) {
  v.age += 1 / (CFG.TPD * CFG.LIFE_BASE); if (v.preg > 0) { v.preg--; if (v.preg === 0) w.birth(v) }
  if (v.trap) {
    const e = w.cal && (w.cal.wrecks || []).find(o => o.hid === v.trap.e); if (!e) return casFreed(w, v);
    v.health -= v.trap.d; v.label = 'Trapped under the wreckage'; if (v.health <= 0) { casCount(w); w.kill(v, `died trapped in the wreckage after ${casFrom(v.trap.k)}`) } return;
  }
  const H = v.hurt;
  if (H.by) {       // on the way: they are where their bearer is
    const c = casWho(w, H.by); if (c && c.alive && c.bear === v.id && c.cur && c.cur.litter) { v.x = c.x; v.y = c.y; v.label = 'Being carried to safety'; v.health -= CAS.ownDay * 0.3; if (v.health <= 0) casDie(w, v); return }
    if (!c || !c.alive || c.bear !== v.id) H.by = 0;
  }
  const b = H.bed && w.buildings.get(H.bed); if (H.bed && !b) H.bed = 0;
  if (b) {
    const hosp = b.type === 'hospital', med = w.has('medicine'); v.label = hosp ? 'Recovering in the hospital' : 'Recovering in bed'; v.hunger = Math.max(v.hunger, 45); v.energy = Math.min(100, v.energy + 0.05);
    if ((w.tick + v.id) % 400 === 0 && w.stock.food > 0) w.stock.food--;       // somebody brings them a meal
    const lost = H.bad < (hosp ? 0.03 : med ? 0.07 : 0.12); v.health += lost ? -CAS.bed * 0.8 : hosp ? CAS.hosp : CAS.bed * (med ? 1.25 : 0.85);
    if (v.health <= 0) return casDie(w, v);
    if (v.health >= CAS.up) { v.hurt = null; v.label = 'Back on their feet'; v.mood = Math.min(100, v.mood + 10); v.story(`Recovered from ${casFrom(H.k)}.`); w.sayAt(v, `${v.name} has recovered and is back on their feet.`) }
    return;
  }
  v.label = 'Badly hurt, waiting for help'; v.health -= CAS.ownDay * (w.cold ? 1.6 : 1) * (H.k === 'wolf' || H.k === 'bear' ? 1.3 : 1); if (v.health <= 0) casDie(w, v);
}
/* deaths in the days after belong to the same disaster */
function casCount(w) { const L = w.cal && w.cal.last; if (L && w.day - L.day < 8) L.t.dead++ }
function casDie(w, v) { if (v.hurt && CAL_WHY[v.hurt.k]) casCount(w); w.kill(v, `died of wounds from ${casFrom(v.hurt ? v.hurt.k : v.trap.k)}`) }
/* the wreckage above them is gone */
function casFreed(w, v) {
  const T = v.trap, hrs = Math.max(1, Math.round((w.tick - T.t) / CFG.TPD * 24)); v.trap = null; casOf(w).saved++; if (w.cal && w.cal.last) w.cal.last.dug = (w.cal.last.dug || 0) + 1;
  v.story(`Was pulled alive from the wreckage after ${hrs} hour${hrs === 1 ? '' : 's'}.`); casAshore(w, v); if (v.health < 48) { const hp = v.health; casHurt(w, v, T.k); v.health = hp } else { v.label = 'Pulled alive from the wreckage'; v.wait = 30 }
}
/* to the nearest spot they can be reached or walk away from */
function casAshore(w, v) { if (w.walkable((v.y | 0) * CFG.W + (v.x | 0))) return; calAshore(w, v) }

/* ----- the dead ----- */
/* called for every death of a named villager. Children are laid to rest quietly by their family, and are never shown. */
function casDeath(w, v, why) {
  const C = casOf(w); if (v.boat || v.ride || v.jobKind === 'expedition' || v.jobKind === 'voyage' || /lost at sea|battle/.test(why)) return;
  const b = { id: v.id, n: fullName(v), x: v.x, y: v.y, t: w.tick, k: deathKey(why), look: v.look, sex: v.sex, el: v.isElder() ? 1 : 0, age: Math.floor(v.age * CFG.LIFE_BASE / (CFG.DPS * 4)), by: 0, alive: true, kin: [v.partner, ...v.kids, ...v.parentIds].filter(i => i != null).slice(0, 10) };
  if (!v.isAdult() || v.lost) { casGrave(w, b, true); return }
  if (v.trap) b.e = v.trap.e; C.bodies.push(b); if (C.bodies.length > 60) casGrave(w, C.bodies.shift(), true);
}
/* ----- the graveyard ----- */
const YARD_AT = 2;       // graves in one tile, side by side
function casYard(w) {
  const C = casOf(w), room = C.yards.find(y => y.n < y.w * y.h * YARD_AT); if (room) return room; if (C.yards.length >= CAS.yards || C.noYard > w.day) return oldestYard(C);
  const { W, H } = CFG, old = C.yards[C.yards.length - 1], from = w.vills.find(v => v.isAdult() && !v.boat && !casDown(v) && w.walkable((v.y | 0) * W + (v.x | 0))); if (!from) return oldestYard(C);
  const reach = new Uint8Array(W * H), Q = [(from.y | 0) * W + (from.x | 0)]; reach[Q[0]] = 1;       // only ground people can walk to
  for (let q = 0; q < Q.length; q++) { const i = Q[q], x = i % W; for (const j of [x > 0 ? i - 1 : i, x < W - 1 ? i + 1 : i, i - W, i + W]) if (j >= 0 && j < W * H && !reach[j] && w.walkable(j)) { reach[j] = 1; Q.push(j) } }
  /* running sums over the map, so any plot is judged in one step: ground a grave cannot use, walls, trees, and ground people can stand on */
  const N = W + 1, sum = f => { const S = new Int32Array(N * (H + 1)); for (let y = 0; y < H; y++) { let row = 0; for (let x = 0; x < W; x++) { row += f(y * W + x) ? 1 : 0; S[(y + 1) * N + x + 1] = S[y * N + x + 1] + row } } return S }, box = (S, x, y, a, b) => S[(y + b) * N + x + a] - S[y * N + x + a] - S[(y + b) * N + x] + S[y * N + x];
  const bad = sum(i => w.terr[i] !== TERR.GRASS || w.bmap[i] || w.bpAt.has(i) || w.road[i] || w.claim[i] >= 0 || w.feat[i] === FEAT.STONE), wall = sum(i => w.bmap[i] || (w.bpAt.has(i) && w.bpAt.get(i).type !== 'road')), tree = sum(i => w.feat[i]), near = sum(i => reach[i]);
  let best = null, bw = 0, bh = 0; const R0 = 11 + Math.min(16, Math.sqrt(w.buildings.size) * 0.9);
  for (const [sw, sh, far, gap] of w.vills.length < 40 ? CAS.yard.slice(2, 3).concat(CAS.yard) : CAS.yard) {       // a full town settles for a small plot, or one further out; gap: open ground between the fence and the nearest wall
    bw = sw; bh = sh; let bs = 1e9;
    for (let y = 4; y < H - bh - 4; y++) for (let x = 4; x < W - bw - 4; x++) {
      if (box(bad, x, y, bw, bh) || box(wall, x - gap, y - gap, bw + 2 * gap, bh + 2 * gap) || !box(near, x, y + bh - 1, bw, 2)) continue; const d = Math.hypot(x + bw / 2 - w.cx, y + bh / 2 - w.cy); if (d < 7 || d > R0 + far) continue;
      const s = Math.abs(d - R0) + box(tree, x, y, bw, bh) * 0.4 + (old ? Math.hypot(x - old.x, y - old.y) * 0.6 : 0) + calHash(x, y) * 1.5; if (s < bs) { bs = s; best = { x, y } }
    }
    if (best) break;
  }
  if (!best) { C.noYard = w.day + 20; return oldestYard(C) }
  const yd = { yard: true, x: best.x, y: best.y, w: bw, h: bh, n: 0, day: w.day }; for (let dy = 0; dy < bh; dy++) for (let dx = 0; dx < bw; dx++) { const i = (yd.y + dy) * W + yd.x + dx; if (w.feat[i]) w.clearTile(i) }
  C.yards.push(yd); calHold(w, yd, true);
  if (C.yards.length === 1) w.emit('event', 'The village chooses a quiet spot at its edge for a graveyard.', { kind: 'graveyard', at: { x: yd.x + 2, y: yd.y + 2 } }); return yd;
}
/* no room for another yard: the oldest grave gives its place */
function oldestYard(C) { const g = C.graves[0]; return g ? C.yards[g.y] : null }
const casNext = (C, yd) => yd.n < yd.w * yd.h * YARD_AT ? yd.n : (C.graves.find(g => C.yards[g.y] === yd) || { s: 0 }).s;
/* quiet: no burial is shown (a child, somebody never found) */
function casGrave(w, b, quiet) {
  const C = casOf(w), yd = casYard(w); if (!yd) return null; const k = C.yards.indexOf(yd), s = casNext(C, yd); if (yd.n < yd.w * yd.h * YARD_AT) yd.n++; else C.graves.splice(C.graves.findIndex(g => g.y === k && g.s === s), 1);
  const g = { n: b.n, k: b.k, age: b.age, day: w.day, y: k, s, id: b.id }; if (quiet) g.q = 1;
  C.graves.push(g); C.n++; return g;
}
const casSpot = (w, g) => { const y = casOf(w).yards[g.y]; return y && { x: y.x + (g.s / YARD_AT | 0) % y.w + ((g.s % YARD_AT) + 0.5) / YARD_AT, y: y.y + ((g.s / YARD_AT / y.w) | 0) * 0.9 + 0.78 } };

/* ----- helping: called when a grown villager is choosing what to do ----- */
const casWade = f => { f.wade = true; return f };       // helpers go through flood water
function casHelp(w, v) {
  const C = w.cas, cal = w.cal; if (!v.isAdult() || v.boat || v.energy < 12 || (cal && calShelterNow(w))) return false;
  const far = o => Math.hypot(v.x - o.x, v.y - o.y);
  /* 1 dig out the living: up to five to a heap, day or night */
  if (cal && (cal.wrecks || []).some(e => e.dig > 0)) {
    const all = calOrder(w, 'd_search'), e = cal.wrecks.filter(e => e.dig > 0 && (e.diggers || 0) < (all ? 9 : 5) && far(e) < (all ? 160 : 55)).sort((a, b) => (far(a) + (a.diggers || 0) * 6) - (far(b) + (b.diggers || 0) * 6))[0];
    if (e) {
      e.diggers = (e.diggers || 0) + 1; v.digs = e; v.jobKind = 'rescue'; const on = () => cal.wrecks.includes(e) && e.dig > 0;
      v.steps = [go(casWade(w.goalRect(e)), null, 'Running to the wreckage', { maxCost: all ? 260 : 130, check: on }), work(v.wt(55, 'build'), 'Digging for survivors', () => { if (on() && --e.dig <= 0) casOpen(w, e, v) }, { check: on, dig: true })]; return true;
    }
  }
  /* 2 carry the hurt to a bed */
  const hurt = w.vills.filter(o => o.hurt && !o.hurt.by && !o.hurt.bed && o !== v && far(o) < 60).sort((a, b) => far(a) - far(b))[0];
  if (hurt) {
    const bed = casBed(w, hurt); if (bed) {
      hurt.hurt.by = v.id; v.bear = hurt.id; v.jobKind = 'bearer'; const on = () => hurt.alive && !!hurt.hurt && hurt.hurt.by === v.id;
      v.steps = [go(casWade((x, y) => Math.abs(x + 0.5 - hurt.x) + Math.abs(y + 0.5 - hurt.y) <= 1.8), null, 'Running to help the injured', { maxCost: 130, check: on }), work(14, 'Lifting the injured', null, { check: on }),
        go(w.goalRect(bed), null, 'Carrying the injured', { maxCost: 260, check: on, litter: 'hurt' }), work(8, 'Laying them in bed', () => { if (!on()) return; hurt.hurt.by = 0; hurt.hurt.bed = bed.id; v.bear = 0; v.mood = Math.min(100, v.mood + 3); if (hurt.id !== v.partner) v.story(`Carried ${hurt.name} to safety.`) }, { check: on, litter: 'hurt' })]; return true;
    }
  }
  /* 3 by day, bring the dead to the graveyard */
  if (!C || !C.bodies.length || w.isNight() || v.hunger < 40 || v.energy < 28) return false;
  const busy = C.bodies.filter(b => b.by).length; if (busy >= Math.max(1, Math.round(w.vills.length / 14))) return false;
  const b = C.bodies.filter(b => !b.by && b.e == null && far(b) < (w.tick - b.t < 250 ? 18 : 70) && (b.skip || 0) <= w.tick).sort((p, q) => p.t - q.t || p.id - q.id)[0]; if (!b) return false;
  const yd = casYard(w); if (!yd) { b.skip = w.tick + 1200; return false }
  b.by = v.id; v.bear = b.id; v.jobKind = 'bearer'; const on = () => C.bodies.includes(b) && b.by === v.id, s = casNext(C, yd), at = { x: yd.x + (s / YARD_AT | 0) % yd.w, y: yd.y + ((s / YARD_AT / yd.w) | 0), w: 1, h: 1 };
  v.steps = [go((x, y) => Math.abs(x + 0.5 - b.x) + Math.abs(y + 0.5 - b.y) <= 1.8, null, 'Going to fetch the dead', { maxCost: 160, check: on }), work(16, 'Covering the dead', () => { b.cov = 1 }, { check: on }),
    go(w.goalRect(at), null, 'Carrying the dead to the graveyard', { maxCost: 320, check: on, litter: 'dead' }), work(v.wt(70, 'build'), 'Burying the dead', () => { if (!on()) return; C.bodies.splice(C.bodies.indexOf(b), 1); v.bear = 0; const g = casGrave(w, b); if (g) casRites(w, b, g) }, { check: on, grave: at })];
  return true;
}
/* where to take somebody hurt: the hospital if there is one near enough, then home, then any house */
function casBed(w, v) {
  const near = l => l.slice().sort((a, b) => Math.hypot(a.x - v.x, a.y - v.y) - Math.hypot(b.x - v.x, b.y - v.y))[0], hosp = near(w.of('hospital').filter(b => !b.fire && Math.hypot(b.x - v.x, b.y - v.y) < 45));
  if (hosp) return hosp; const own = v.home != null && w.buildings.get(v.home); return own && !own.fire ? own : near(w.houses().filter(b => !b.fire)) || near(w.of('store'));
}
/* the heap is open: whoever is still alive comes out, whoever is not can be carried away */
function casOpen(w, e, v) {
  e.dig = 0; const out = casTrappedIn(w, e); for (const o of out) casFreed(w, o); let dead = 0; for (const b of casOf(w).bodies) if (b.e === e.hid) { delete b.e; dead++; const p = { x: b.x, y: b.y, abort() { } }; calAshore(w, p); b.x = p.x; b.y = p.y }
  if (!out.length) return; const nm = out.map(o => o.name), list = nm.length > 1 ? nm.slice(0, -1).join(', ') + ' and ' + nm[nm.length - 1] : nm[0]; v.mood = Math.min(100, v.mood + 12); v.story(`Helped dig ${list} out of the wreckage.`);
  for (const o of w.vills) if (out.some(x => x.partner === o.id || x.kids.includes(o.id) || x.parentIds.includes(o.id))) o.mood = Math.min(100, o.mood + 15);
  w.emit('event', `${list} ${out.length > 1 ? 'are' : 'is'} pulled alive from the wreckage.`, { kind: 'rescued', at: { x: e.x, y: e.y } });
}
/* those who loved them come to the grave */
function casRites(w, b, g) { const at = casSpot(w, g); for (const o of w.vills) if (b.kin && b.kin.includes(o.id)) o.grave = { x: at.x, y: at.y, t: w.tick + CFG.TPD * 4 } }
function casVisit(w, v) {
  const G = v.grave; if (!G) return false; if (G.t < w.tick || casDown(v)) { v.grave = null; return false } if (calHash(v.id, w.day) > 0.6 || G.d === w.day) return false; G.d = w.day; v.jobKind = 'mourn';
  v.steps = [go((x, y) => Math.hypot(x + 0.5 - G.x, y + 0.5 - G.y) <= 2.2, null, 'Walking to the graveyard', { maxCost: 260 }), work(90, 'Remembering at the grave', () => { v.mood = Math.min(100, v.mood + 5) })]; return true;
}
/* a job that fell through: put down whoever was being carried */
function casEndJob(w, v) {
  if (v.digs) { v.digs.diggers = Math.max(0, (v.digs.diggers || 0) - 1); v.digs = null }
  if (v.bear) { const o = casWho(w, v.bear); if (o && o.hurt && o.hurt.by === v.id) o.hurt.by = 0; if (w.cas) for (const b of w.cas.bodies) if (b.by === v.id) { b.by = 0; b.skip = w.tick + 60 } v.bear = 0 }
}
/* every tick: a carried body moves with its bearer */
function casTick(w) {
  const C = w.cas; if (!C || !C.bodies.length) return;
  for (const b of C.bodies) if (b.by) { const c = casWho(w, b.by); if (!c || !c.alive || c.bear !== b.id) b.by = 0; else if (c.cur && c.cur.litter) { b.x = c.x; b.y = c.y } }
  if (C.bodies.some(b => !b.alive)) for (const b of C.bodies.filter(b => !b.alive)) { C.bodies.splice(C.bodies.indexOf(b), 1); casGrave(w, b, true); w.emit('event', `Wolves have carried off the body of ${b.n}. An empty grave is marked in the graveyard.`, { kind: 'bodytaken', at: { x: b.x | 0, y: b.y | 0 } }) }
}
/* what a hungry wolf or bear may find: a body lying outside at night with nobody near */
function casPrey(w, a) {
  const C = w.cas; if (!C || !w.isNight()) return null;
  for (const b of C.bodies) if (!b.by && b.e == null && w.tick - b.t > 250 && Math.hypot(b.x - a.x, b.y - a.y) < 14 && !w.bldAdj[(b.y | 0) * CFG.W + (b.x | 0)] && !w.vills.some(v => !v.sleeping && Math.hypot(v.x - b.x, v.y - b.y) < 6)) return b;
  return null;
}
/* each morning: nobody is left lying for ever, and lost ground loses its graves */
function casDay(w) {
  const C = w.cas; if (!C) return;
  const none = !C.yards.length && C.noYard > w.day;       // no ground at all on a full island: laid to rest without a grave
  for (const b of C.bodies.slice()) if (!b.by && w.tick - b.t > CFG.TPD * (none ? 0.5 : CAS.stale)) { if (b.e != null && w.cal && (w.cal.wrecks || []).some(e => e.hid === b.e)) continue; C.bodies.splice(C.bodies.indexOf(b), 1); casGrave(w, b, true) }
}
