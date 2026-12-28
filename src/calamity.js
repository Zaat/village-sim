/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   calamity.js — v0.58 the rare great disasters: tornado and meteor here, earthquake and flood in quakeflood.js (#359).
   Only with Disasters switched on, never in the first three years, about one
   in fifteen to twenty years. Each runs in three parts, timed by the village
   clock: a warning (people take shelter), the strike, and the dust settling.
   They roll their own dice, saved with the village, so a world without one
   plays out exactly as before. Drawing is in calamityart.js.
   ========================================================================== */
const CAL_DPY = () => CFG.DPS * 4;
const CAL_FIRST = 3;                                              // years of peace at the start
const CAL_GAP = [[1.5, 1.5], [1, 1], [0.85, 0.85], [0.7, 0.7]];  // by difficulty: easy, normal, hard, harshest
function calR(C) {
  C.rs = (C.rs + 0x6D2B79F5) | 0; let t = C.rs;
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
/* a fixed yes/no for one tile or one person, the same before and after a reload */
const calHash = (a, b) => { let h = Math.imul(a ^ 0x27D4EB2D, 0x9E3779B1) ^ Math.imul(b + 11, 0x85EBCA6B); h = Math.imul(h ^ (h >>> 15), 0x45D9F3B); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 };
function initCal(w) {
  const C = { rs: (w.seed ^ 0x7047A4D0) | 0, next: 0, cur: null, n: 0, marks: [], lv: {}, wrecks: [] };
  C.next = Math.max(w.day, CAL_FIRST * CAL_DPY()) + Math.round(calR(C) * 16 * CAL_DPY());
  return C;
}
const CAL = w => w.cal || (w.cal = initCal(w));
/* 'warn', 'strike', 'after' or null */
function calPhase(w) { const c = w.cal && w.cal.cur; return !c ? null : w.tick < c.t0 ? (c.pre && c.called ? 'warn' : null) : w.tick < c.t1 ? 'warn' : w.tick < c.t2 ? 'strike' : 'after' }
const calShelterNow = w => { const p = calPhase(w); return p === 'warn' || p === 'strike' };

const calOld = (w, m) => m.k !== 'crater' && w.day - m.day > (m.k === 'track' || m.k === 'crack' ? 40 : m.k === 'torn' ? 128 : 3);
/* once a new day */
function calamityDay(w) {
  if (w.day < CAL_FIRST * CAL_DPY()) return;
  const C = CAL(w); if (C.marks.some(m => calOld(w, m))) C.marks = C.marks.filter(m => !calOld(w, m));
  calMendDay(w);
  if (C.cur || w.day < C.next) return;
  const g = CAL_GAP[w.settings.hardship == null ? 1 : w.settings.hardship] || CAL_GAP[1];
  C.next = w.day + Math.round((12 + calR(C) * 10) * CAL_DPY() * g[0]);
  if (!w.settings.disasters || w.pop < 12) return;
  const u = calR(C), k = u < 0.2 ? 'meteor' : u < 0.52 ? 'tornado' : u < 0.76 ? 'quake' : 'flood';
  if (!startCalamity(w, k) && k === 'flood') startCalamity(w, 'tornado');       // nowhere near water
}

/* a spot on land near the village, for the target of a disaster */
function calSpot(w, C, near, far) {
  const { W, H } = CFG;
  for (let k = 0; k < 40; k++) {
    const a = calR(C) * 6.2832, d = near + calR(C) * (far - near), x = Math.round(w.cx + Math.cos(a) * d), y = Math.round(w.cy + Math.sin(a) * d);
    if (x > 6 && y > 6 && x < W - 7 && y < H - 7 && w.terr[y * W + x] > TERR.SHALLOW) return { x: x + 0.5, y: y + 0.5 };
  }
  return { x: w.cx + 0.5, y: w.cy + 0.5 };
}
/* opts: { x, y } to aim it (the launch button), otherwise it picks its own place; s, 0 to 1, is how strong it is. Weak ones are common, the worst are rare. */
function startCalamity(w, kind, opts = {}) {
  const C = CAL(w); if (C.cur) return false;
  const aim = opts.x != null ? { x: opts.x, y: opts.y } : null;
  const s = opts.s != null ? opts.s : Math.pow(calR(C), 1.4), c = { k: kind, s, id: ++C.n, t0: w.tick + 1, hit: [], seen: [], tally: { dead: 0, homes: 0, stores: 0, other: 0, fields: 0, trees: 0, roofs: 0 }, mine: !!aim, pop0: w.pop };
  if (kind === 'tornado') {
    const hs = w.houses(); let p = aim;
    if (!p) p = hs.length && calR(C) < 0.75 ? (h => ({ x: h.x + h.w / 2, y: h.y + h.h / 2 }))(hs[(calR(C) * hs.length) | 0]) : calSpot(w, C, 4, 18);
    const a = calR(C) * 6.2832, L = 24 + 32 * s, run = Math.round(210 + 250 * s), dx = Math.cos(a), dy = Math.sin(a), lim = (v, n) => Math.max(3, Math.min(n - 4, v));
    Object.assign(c, {
      x: p.x, y: p.y, r: 1.3 + 2.7 * s, wk: 1, ph: calR(C) * 6.2832,
      x0: lim(p.x - dx * L / 2, CFG.W), y0: lim(p.y - dy * L / 2, CFG.H), x1: lim(p.x + dx * L / 2, CFG.W), y1: lim(p.y + dy * L / 2, CFG.H),
      t1: c.t0 + 240, t2: c.t0 + 240 + run, t3: c.t0 + 240 + run + 180
    });
  } else if (kind === 'quake') quakeSetup(w, c, aim || calSpot(w, C, 1, 13));
  else if (kind === 'flood') { if (!floodSetup(w, c, aim || { x: w.cx, y: w.cy })) return false }
  else {
    const p = aim || calSpot(w, C, 6, 22), sat = typeof weatherShield === 'function' && weatherShield(w) > 0, warn = sat ? 2 * CFG.TPD : 420;
    Object.assign(c, { x: p.x, y: p.y, r: 2.5 + 2.7 * s, t1: c.t0 + warn, t2: c.t0 + warn + 70, t3: c.t0 + warn + 70 + 800, sat });
  }
  C.days = (C.days || []).filter(d => w.day - d < 40 * CAL_DPY()); c.again = C.days.some(d => w.day - d < 10 * CAL_DPY()) || C.days.length >= 2; C.days.push(w.day);       // the second in ten years, or the third in forty: the music knows
  /* v0.59: with Civil defence the sirens sound before it is even seen. Before an earthquake the animals run first, and nobody knows why. */
  const early = w.has('civildefence') && !c.sat ? 200 : 0;
  if (kind === 'meteor') { c.t1 += early * 1.5; c.t2 += early * 1.5; c.t3 += early * 1.5 }
  else if (early && kind !== 'quake') { c.pre = early; calLater(c, early) }
  else if (kind === 'quake' && !aim) { c.omen = 1; calLater(c, 90) }
  C.cur = c; C.since = w.day; if (kind === 'flood') CUL(w).floods++;
  if (c.sat) { c.called = false; w.emit('event', 'Satellites have spotted a meteor heading for the island. It will strike in about two days.', { kind: 'meteorseen', at: { x: c.x | 0, y: c.y | 0 } }) }
  else if (c.omen) c.called = false;
  else calAlarm(w, c);
  return true;
}
const calLater = (c, n) => { for (const k of ['t0', 't1', 't2', 't3']) c[k] += n };
/* the sky tells everyone: people drop what they are doing and run for cover */
function calAlarm(w, c) {
  c.called = true; if (c.omen) quakeInside(w, c); for (const v of w.vills) v.th = null;       // whatever they were chatting about is forgotten
  const at = { x: c.x | 0, y: c.y | 0 };
  w.emit('event', c.pre ? `The sirens sound. ${c.k === 'flood' ? 'The water will rise' : 'A tornado is coming'}, and people have a little time to get to safety.` : c.k === 'quake' ? (c.s > 0.7 ? 'The ground heaves and roars. A great earthquake shakes the village.' : c.s < 0.33 ? 'The ground trembles. A small earthquake shakes the village.' : 'The ground shakes. An earthquake has struck the village.') : c.k === 'flood' ? (c.s > 0.7 ? 'The water is rising fast. A great flood is coming over the low ground.' : 'The water is rising over its banks. People leave the low ground.') : c.k === 'tornado' ? (c.s < 0.33 ? 'The sky darkens and a small funnel cloud is forming. People run for shelter.' : c.s > 0.7 ? 'The sky turns black and a huge funnel cloud is forming. People run for their lives.' : 'The sky turns dark and a funnel cloud is forming. People run for shelter.') : 'A bright light is growing in the sky. A meteor is coming, and people flee from where it will fall.', { kind: c.k, start: true, at });
  for (const v of w.vills) if (v.alive && !casDown(v) && (!v.sleeping || c.k !== 'tornado' || w.has('civildefence')) && !v.boat && !v.ride && v.jobKind !== 'expedition') v.abort(0);
}
/* where the funnel is, p from 0 (touches down) to 1 (lifts) */
function tornadoAt(c, p) {
  const x = c.x0 + (c.x1 - c.x0) * p, y = c.y0 + (c.y1 - c.y0) * p, L = Math.hypot(c.x1 - c.x0, c.y1 - c.y0) || 1;
  const o = (Math.sin(p * 9 + c.ph) - Math.sin(c.ph + 4.5) * Math.sin(p * 3.1416)) * 1.3 * Math.sin(p * 3.1416);
  return { x: x - (c.y1 - c.y0) / L * o, y: y + (c.x1 - c.x0) / L * o };
}

/* every tick while one is under way */
function calamityTick(w) {
  const C = w.cal, c = C.cur; if (!c) return;
  if (c.k === 'flood' && (!w.under || w.tick % 10 === c.t1 % 10)) fldSync(w);
  if (w.tick < c.t0) return;
  if (!c.called && w.tick >= c.t1 - 420) calAlarm(w, c);
  if (c.k === 'tornado') {
    if (w.tick === c.t1) calMark(w, { k: 'track', x0: c.x0, y0: c.y0, x1: c.x1, y1: c.y1, x: c.x, y: c.y, r: c.r, ph: c.ph, t: c.t1, t2: c.t2, day: w.day, seed: c.id, logs: [] });
    if (w.tick >= c.t1 && w.tick < c.t2 && (w.tick - c.t1) % 3 === 0) tornadoStrike(w, c, (w.tick - c.t1) / (c.t2 - c.t1));
  } else if (c.k === 'quake') { if (w.tick >= c.t1 && w.tick < c.t2 && (w.tick - c.t1) % 4 === 0) quakeStrike(w, c); if (w.tick === c.t2) { C.echo = { at: c.t2 + 700 + Math.round(500 * calHash(c.id, w.seed & 0xffff)), x: c.x, y: c.y, r: c.r * 0.8 }; calMark(w, { k: 'crack', x: c.x, y: c.y, r: c.r, t: c.t1, day: w.day, seed: c.id }) } }
  else if (c.k === 'flood') { if (w.tick >= c.t1 && w.tick <= c.t2 && (w.tick - c.t1) % 10 === 0) floodStrike(w, c) }
  else if (w.tick === c.t2) meteorStrike(w, c);
  if (w.tick === c.t2 + 1) { (C.knew = C.knew || {})[c.k] = w.day; C.last = { at: w.tick, t0: c.t0, k: c.k, s: c.s, id: c.id, x: c.x, y: c.y, day: w.day, mine: c.mine, t: c.tally }; calReport(w, c); let up = 0; for (const e of (C.wrecks || [])) if (e.dig > 0) for (const v of w.vills) if (up < 16 && v.sleeping && v.isAdult() && !casDown(v) && Math.hypot(v.x - e.x, v.y - e.y) < 14) { up++; v.abort(0) } }       // cries for help wake the neighbours
  if (w.tick >= c.t3) { C.cur = null; w.under = null }
}

/* ----- harm ----- */
function calKill(w, c, v) {
  if (!v.alive) return; c.tally.dead++;
  w.kill(v, CAL_WHY[c.k]);
}
function calHurt(w, c, v, amt) {
  if (!v.alive) return; v.health -= amt; v.mood = Math.max(0, v.mood - 15);
  if (v.health <= 0) return calKill(w, c, v);
  if (v.health < 42 && !v.hurt && !v.trap) { const hp = v.health; casHurt(w, v, c.k); v.health = Math.max(12, hp * 0.6); c.tally.hurt = (c.tally.hurt || 0) + 1 }
  v.story(CAL_TALE[c.k]);
}
const calSheltered = v => !!((v.cur && v.cur.shelter) || v.sleeping);
/* v0.59 (#435): how likely it is to be killed or buried when the building falls depends on the circumstances, and nothing else. 1 is somebody who is taken by surprise.
   Awake and inside in time: under a beam or a table, away from the windows. Asleep: caught in bed, unless the sirens woke them. A village that has lived through the same thing
   in the last twenty years knows what to do, and so does one with Civil defence, which has shelters too. The order "Take shelter" makes everybody do it well. */
const CAL_FIRM = 0.72, CAL_HASTY = 1.2;
const calKnows = (w, k) => w.has('civildefence') || (w.cal && w.cal.knew && w.cal.knew[k] != null && w.day - w.cal.knew[k] < 20 * CAL_DPY());
/* v0.60 (#443): 1 is the risk disasters always had, and it is the middle: circumstances raise it (asleep, inside too late, a weak old house, very young or old)
   as well as lower it (inside in time, solid walls, having been through one). Civil defence makes it clearly smaller. b: the building somebody is in, when it matters */
function calBrace(w, c, v, b) {
  const F = v.fear, long = F && F.id === c.id && F.in != null ? w.tick - F.in : 0, know = calKnows(w, c.k);
  let f = v.sleeping ? 1.45 : c.k === 'quake' ? (know ? 0.9 : 1.1) : long >= 90 ? 0.7 : long >= 25 ? 0.95 : 1.3;
  if (know && !v.sleeping && c.k !== 'quake') f *= 0.85; if (w.has('civildefence')) f *= 0.45; if (v.isChild() || v.isElder()) f *= 1.15;
  if (b && (b.type === 'house' || b.type === 'store')) { const st = b.style || 0; f *= b.firm ? 0.75 : st <= 1 ? 1.15 : st >= 3 ? 0.85 : 1 }
  if (LESSONS[c.k]) f *= 1 - 0.2 * lesson(w, c.k);
  return calOrder(w, 'd_shelter') ? Math.min(f * 0.8, 0.55) : f;
}
/* damage one building, counting what it cost if it falls */
function calDamage(w, c, b, amt) {
  if (b.type === 'campfire') return false;
  const beds = b.type === 'house' ? bedsOf(b) : 0, box = { x: b.x, y: b.y, w: b.w, h: b.h }, type = b.type;
  const near = w.vills.filter(v => v.alive && !casDown(v) && (c.k === 'quake' ? c.inb.some(e => e[0] === v.id && e[1] === b.id) : calSheltered(v) && w.nearRect(v.x | 0, v.y | 0, box))), cnt = w.of(type).length;
  if (b.firm) amt *= b.firm === 2 ? CAL_HASTY : CAL_FIRM;       // v0.59: rebuilt stronger after an earlier disaster
  if (!damageBuilding(w, b, amt, c.k)) { if ((c.k === 'quake' && b.hp > b.maxHp * 0.6) || (c.k === 'flood' && b.hp > b.maxHp * 0.75)) return false;       // cracks in the plaster: seen to with the ordinary upkeep
    c.tally.roofs++; calMark(w, { k: 'torn', b: b.id, t: w.tick, day: w.day, by: c.k }); return false }
  if (beds) { c.tally.homes++; c.lostBeds = (c.lostBeds || 0) + beds }
  else if (type === 'store' || type === 'granary') {
    c.tally.stores++; const part = 0.4 / (1 + w.of('store').length);
    w.stock.food -= Math.round(w.stock.food * part); w.stock.wood -= Math.round(w.stock.wood * part);
  } else c.tally.other++;
  const e = calWreck(w, c, box, type, b, cnt);
  /* of those inside, a few are killed at once, some are buried alive, the rest get out with cuts and bruises (casualties.js) */
  for (const v of near) { const brace = calBrace(w, c, v, b), u = calHash(v.id, c.t0 + 5); if (u < 0.05 * brace) calKill(w, c, v); else if (u < 0.45 * brace) { casTrap(w, v, e, c.k); if (v.trap) c.tally.trapped = (c.tally.trapped || 0) + 1 } else calHurt(w, c, v, 18) }
  return true;
}
/* a fallen building leaves a heap of wreckage: nothing can be built there until people have cleared it away */
function calWreck(w, c, box, type, b, cnt) {
  const C = w.cal; C.had = C.had || {}; C.had[type] = Math.max(C.had[type] || 0, cnt); const same = e => e.x === box.x && e.y === box.y; w.scars = w.scars.filter(e => !same(e)); if (w.rubble) w.rubble = w.rubble.filter(e => !same(e));
  const n = Math.max(6, Math.round(box.w * box.h * ((b.style || 0) >= 2 ? 1.9 : 1.3))), e = { wreck: true, ...box, t: type, by: c.k, n, left: n, day: w.day, tk: w.tick, hid: (C.hid = (C.hid || 0) + 1) };
  if (b.style) e.st = b.style; e.bid = b.id; if (b.dir) e.dir = b.dir; if (b.stilt) e.stilt = true; if (type === 'house') e.tent = calTentSpot(w, e); (C.wrecks || (C.wrecks = [])).push(e); calHold(w, e, true); return e;
}
/* a family that lost its home camps close by until it is rebuilt */
function calTentSpot(w, e) {
  const { W, H } = CFG, used = [...(w.cal.wrecks || []), ...(w.cal.redo || [])].map(o => o.tent), near = [];
  for (let y = Math.max(2, e.y - 6); y < Math.min(H - 2, e.y + e.h + 6); y++) for (let x = Math.max(2, e.x - 6); x < Math.min(W - 2, e.x + e.w + 6); x++) { const i = y * W + x; if (w.terr[i] <= TERR.SHALLOW || w.bmap[i] || w.bpAt.has(i) || w.road[i] || w.feat[i] || used.includes(i) || calIn(e, x, y)) continue; near.push([rectDist(e, x + 0.5, y + 0.5), i]) }
  near.sort((p, q) => p[0] - q[0] || p[1] - q[1]); return near.length ? near[0][1] : -1;
}
const calIn = (e, x, y) => x >= e.x && y >= e.y && x < e.x + e.w && y < e.y + e.h;
function calHold(w, e, on) {
  for (let dy = 0; dy < e.h; dy++) for (let dx = 0; dx < e.w; dx++) { const i = (e.y + dy) * CFG.W + e.x + dx; if (on) { if (!w.bpAt.has(i) && !w.bmap[i]) w.bpAt.set(i, e) } else if (w.bpAt.get(i) === e) w.bpAt.delete(i) }
}
function calCleared(w, e, salvage) {
  const C = w.cal, k = C.wrecks.indexOf(e); if (k < 0) return; C.wrecks.splice(k, 1); calHold(w, e, false);
  for (const v of casTrappedIn(w, e)) casFreed(w, v); if (w.cas) for (const b of w.cas.bodies) if (b.e === e.hid) delete b.e;
  if (!salvage) return; w.stock.wood += Math.round(e.n / 2);
  (C.redo || (C.redo = [])).push({ t: e.t, x: e.x, y: e.y, w: e.w, h: e.h, day: w.day, ...(e.dir ? { dir: e.dir } : {}), ...(e.stilt ? { stilt: true } : {}), ...(e.tent != null ? { tent: e.tent } : {}) });
  if (!C.wrecks.length) w.emit('event', 'The last of the wreckage has been cleared away. Now the village can rebuild what fell.', { kind: 'cleared', at: { x: e.x, y: e.y } });
}
/* Recovery takes as long as there is damage. Only a few gangs can be spared from the fields and workshops, one for every thirty-five grown people,
   so a lost roof is a matter of days and a flattened quarter a matter of seasons. The first day goes to the hurt and the dead, and what a meteor burnt must cool for three. First the homes, then the rest. */
const calGangs = w => Math.max(1, Math.round(w.vills.filter(v => v.isAdult()).length / 35)) * (calOrder(w, 'd_quick') ? 2 : 1);
const calHomeFirst = (a, b) => (b.t === 'house') - (a.t === 'house') || a.day - b.day || a.y - b.y || a.x - b.x;
const calTornOf = w => w.cal ? w.cal.marks.filter(m => m.k === 'torn').map(m => w.buildings.get(m.b)).filter(b => b && b.hp < b.maxHp * 0.95) : [];
/* what an able villager does first after a disaster: torn roofs, then the wreckage */
function calAfterwork(w, v) {
  const C = w.cal; if (!C || (C.cur && calShelterNow(w)) || (!(C.wrecks || []).length && !C.marks.some(m => m.k === 'torn'))) return false;
  if (!v.isAdult() || v.boat || v.energy < 25 || ((v.id & 1) && v.role !== 'builder')) return false;
  const G = calGangs(w), far = b => Math.abs(v.x - b.x) + Math.abs(v.y - b.y);
  const torn = calTornOf(w).sort((a, b) => (b.type === 'house') - (a.type === 'house') || a.id - b.id).slice(0, G + 1).filter(b => !b.fire && !(b.repairer && b.repairer !== v.id && w.vills.some(x => x.id === b.repairer))).sort((a, b) => far(a) - far(b))[0];
  if (torn && far(torn) < 70 && v.planRepair(torn)) return true;
  const heap = (C.wrecks || []).slice().sort(calHomeFirst).slice(0, G).filter(e => !(e.dig > 0) && w.day - e.day >= (e.by === 'meteor' ? 3 : 1) && (e.hands || 0) < 2 && far(e) < 70).sort((a, b) => far(a) - far(b))[0]; if (!heap) return false;
  heap.hands = (heap.hands || 0) + 1; v.wreck = heap; v.jobKind = 'build'; const on = () => w.cal.wrecks.includes(heap);
  v.steps = [go(w.goalRect(heap), null, 'To the wreckage', { maxCost: 140, check: on }), work(v.wt(w.has('engines') ? 150 : 240, 'build'), 'Clearing the wreckage', () => { if (on()) v.gain('build') }, { check: on }),
    go((x, y, i) => w.nearStock(x, y, i), null, 'Carting rubble away', { maxCost: 140 }), work(12, 'Sorting what can be saved', () => { if (on() && --heap.left <= 0) calCleared(w, heap, true) })];
  return true;
}
const CAL_KEEP = new Set(['house', 'store', 'market', 'plaza', 'tavern', 'workshop']);
function calWaiting(w, type) { const C = w.cal; return !!C && (!!C.redo || (C.wrecks || []).length > 0) && (CAL_KEEP.has(type) || !!SERVICES[type]) && ((C.wrecks || []).some(e => e.t === type) || (C.redo || []).some(e => e.t === type)) }
/* v0.59: the order "Rebuild stronger": a quarter more wood, half as much again of stone (and some stone in everything), and half as long again to build */
function calStrongSite(bp) { if (!bp.strong) return; if (bp.strong === 2) { bp.cost = { wood: Math.ceil(bp.cost.wood * 1.4), stone: bp.cost.stone }; bp.time = Math.round(bp.time * 0.55); return }       /* v0.60, bp.strong 2: "Homes back fast": light timber, up in half the time, weaker in the next disaster */ bp.cost = { wood: Math.ceil(bp.cost.wood * 1.25), stone: Math.ceil(bp.cost.stone * 1.5) + 3 }; bp.time = Math.round(bp.time * 1.5) }
const calToRebuild = w => w.cal ? (w.cal.wrecks || []).length + (w.cal.redo || []).filter(e => !e.bp).length : 0;
/* once the ground is clear the same buildings go up again, a few at a time and as wood and stone allow */
function calRebuild(w) {
  const C = w.cal; if (!C.redo) return; const strong = calOrder(w, 'd_strong'), busy = () => w.bps.filter(b => b.redo && b.alive).length, quick = !strong && calOrder(w, 'd_quick'), G = quick ? Math.min(8, calGangs(w)) : Math.min(strong ? 2 : 3, calGangs(w));
  for (const e of C.redo.slice().sort(calHomeFirst)) {
    const drop = () => C.redo.splice(C.redo.indexOf(e), 1), up = w.buildings.get(w.bmap[e.y * CFG.W + e.x]);
    if (e.bp) { if (!w.bps.some(b => b.redo === e.bp)) { if (up) drop(); else e.bp = 0 } continue }
    if (up || w.day - e.day > 96 || !CFG.SIZE[e.t] || CFG.SIZE[e.t][0] !== e.w || CFG.SIZE[e.t][1] !== e.h || w.of(e.t).length + w.bps.filter(b => b.type === e.t).length >= ((C.had || {})[e.t] || 0)) { drop(); continue }
    if (busy() >= G) continue; let ok = true;
    for (let dy = 0; dy < e.h; dy++) for (let dx = 0; dx < e.w; dx++) { const i = (e.y + dy) * CFG.W + e.x + dx; if (w.bmap[i] || w.bpAt.has(i) || (calWater(w.terr[i]) && !e.stilt)) ok = false }
    if (!ok) { drop(); continue }
    for (let dy = 0; dy < e.h; dy++) for (let dx = 0; dx < e.w; dx++) { const i = (e.y + dy) * CFG.W + e.x + dx; if (w.feat[i]) w.clearTile(i); w.road[i] = 0 }
    e.bp = (C.nbp = (C.nbp || 0) + 1); const bp = makeBp(w, e.t, e.x, e.y, { redo: e.bp, ...(strong ? { strong: true } : quick ? { strong: 2 } : {}), ...(e.dir ? { dir: e.dir } : {}), ...(e.stilt ? { stilt: true } : {}) }); calStrongSite(bp); bp.time = Math.round(bp.time * 2.5);
  }
  if (!C.redo.length && !(C.wrecks || []).length && !C.marks.some(m => m.k === 'torn')) {
    delete C.redo; delete C.had; if (w.concerns) for (const o of ['d_strong', 'd_quick']) if (w.concerns.orders[o]) w.concerns.orders[o] = 0; const d = w.day - (C.since || w.day);
    w.emit('event', `Everything that fell has been rebuilt, ${d} days after the disaster.`, { kind: 'rebuilt', at: { x: w.cx, y: w.cy } });
  }
}
/* people run for water and throw it on a burning building, whatever started it (#262). Up to seven to a fire; the crowd and the fire brigade help on top (services.js). */
function planFireFight(w, v) {
  const fires = burningOf(w); if (!fires.length) return false;
  const all = calOrder(w, 'd_fire'); let b = null, bd = all ? 90 : 34; for (const f of fires) { const n = w.vills.filter(o => o !== v && o.fireB === f.id).length; if (n >= (all ? 14 : 7)) continue; const d = Math.hypot(v.x - f.x, v.y - f.y) + n * 1.5; if (d < bd) { bd = d; b = f } }
  if (!b) return false;
  const W = CFG.W, wet = (x, y, i) => calWater(w.terr[i + 1]) || calWater(w.terr[i - 1]) || calWater(w.terr[i + W]) || calWater(w.terr[i - W]), on = () => w.buildings.has(b.id) && !!b.fire;
  v.fireB = b.id; v.jobKind = 'firefight'; if (v.id % 4 === 0) v.emote = '!';
  v.steps = [go((x, y, i) => w.storeAdj[i] === 1 || wet(x, y, i), null, 'Running for water', { maxCost: all ? 140 : 60, check: on }), work(8, 'Filling a bucket', null, { check: on }),
    go(w.goalRect(b), null, 'Running to the fire', { maxCost: all ? 160 : 90, check: on, pail: true }), work(16, 'Throwing water on the fire', () => { if (on()) { b.fire.wet = (b.fire.wet || 0) + 1; v.energy -= 2 } }, { check: on, splash: { x: b.x + b.w / 2, y: b.y + b.h * 0.6 } })];
  return true;
}
/* every day: old heaps nobody could reach sink into ordinary rubble, mended roofs stop showing, and the council looks at a flooded crater */
function calMendDay(w) {
  const C = w.cal; if (!C) return;
  for (const e of (C.wrecks || []).slice()) if (w.day - e.day > 128) { calCleared(w, e, false); if (w.rubble) w.rubble.push({ x: e.x, y: e.y, w: e.w, h: e.h, d: w.day, t: e.t }) }
  for (const v of w.vills) v.fireB = v.jobKind === 'firefight' ? v.fireB : 0;
  if (C.marks.some(m => m.k === 'torn')) C.marks = C.marks.filter(m => { if (m.k !== 'torn') return true; const b = w.buildings.get(m.b); return b && b.hp < b.maxHp * 0.95 });
  calRebuild(w); calAfterDay(w);
  for (const m of C.marks) if (m.k === 'crater' && m.wet && !m.plan && w.day - m.day >= 4) calMarina(w, m);
}
/* a crater the sea has filled: a village that knows boats keeps the water as a harbour basin; otherwise it is left, and may be filled in when land runs short (terraform.js) */
function calMarina(w, m) {
  m.plan = 'left'; if (!w.has('boats') || w.pop < 20) return;
  const { W, H } = CFG, out = []; const docks = w.of('dock');
  for (let y = Math.floor(m.y - m.r - 3); y <= m.y + m.r + 3; y++) for (let x = Math.floor(m.x - m.r - 3); x <= m.x + m.r + 3; x++) {
    if (x < 9 || y < 9 || x >= W - 9 || y >= H - 9) continue; const i = y * W + x, t = w.terr[i];
    if ((t !== TERR.SAND && t !== TERR.GRASS && t !== TERR.ROCK) || w.feat[i] || w.bmap[i] || w.bpAt.has(i) || docks.some(d => Math.hypot(d.x - x, d.y - y) < 4)) continue;
    for (const [ux, uy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let n = 0, deep = 0; for (let k = 1; k <= 8; k++) { const q = w.terr[(y + uy * k) * W + x + ux * k]; if (!calWater(q)) break; n = k; if (q === TERR.DEEP) deep++ }
      if (n >= 5 && deep >= 2) out.push({ x, y, dir: [ux, uy], s: n + deep - Math.hypot(x - w.cx, y - w.cy) * 0.1 });
    }
  }
  out.sort((a, b) => b.s - a.s);
  for (const c of out.slice(0, 6)) if (w.search(w.cx - 1, w.cy, (x, y) => x === c.x && y === c.y, 160)) {
    w.road[c.y * W + c.x] = 0; makeBp(w, 'dock', c.x, c.y, { dir: c.dir, urgent: true }); m.plan = 'marina';
    w.emit('council', 'The council decides to keep the water where the meteor fell. A dock will turn the crater into a marina.', { at: { x: c.x, y: c.y } }); return;
  }
}
const rectDist = (b, x, y) => Math.hypot(Math.max(b.x - x, 0, x - (b.x + b.w)), Math.max(b.y - y, 0, y - (b.y + b.h)));
/* trees, bushes and (for a meteor) rocks within r of a point */
function calClear(w, x, y, r, part, stones, c) {
  const { W, H } = CFG;
  for (let ty = Math.max(0, Math.floor(y - r)); ty <= Math.min(H - 1, Math.floor(y + r)); ty++) for (let tx = Math.max(0, Math.floor(x - r)); tx <= Math.min(W - 1, Math.floor(x + r)); tx++) {
    const i = ty * W + tx, f = w.feat[i]; if (!f || (f === FEAT.STONE && !stones) || Math.hypot(tx + 0.5 - x, ty + 0.5 - y) > r || calHash(i, c.t0) >= part) continue;
    if (f === FEAT.OAK || f === FEAT.PINE) { c.tally.trees++; const m = c.k === 'tornado' && w.cal.marks.find(e => e.k === 'track' && e.seed === c.id); if (m && m.logs.length < 80) m.logs.push(i) }
    w.clearTile(i);
  }
}
/* how hard it hits: a small one lifts roofs off cabins, the worst brings down stone. Over water it slowly runs out of strength (c.wk). */
const tornadoPower = c => (0.42 + 0.95 * c.s) * c.wk;
function tornadoStrike(w, c, p) {
  const dp = 3 / (c.t2 - c.t1), at = tornadoAt(c, p), nx = tornadoAt(c, Math.min(1, p + dp)), sea = calWater(w.terr[(at.y | 0) * CFG.W + (at.x | 0)]), r = c.r * (0.6 + 0.4 * c.wk), pw = tornadoPower(c);
  if (sea) { c.wk = Math.max(0.3, c.wk * 0.985); c.sea = (c.sea || 0) + 3 }
  /* it breaks a thing when it has come as close as it will get, not when the edge of its path first touches it */
  const here = (d, d2) => d <= r && (d < 0.3 || d2 >= d);
  for (const b of [...w.buildings.values()]) {
    if (b.type === 'campfire' || c.hit.includes(b.id)) continue; const d = rectDist(b, at.x, at.y); if (!here(d, rectDist(b, nx.x, nx.y))) continue;
    c.hit.push(b.id); ensureStats(w, b);
    if (b.type === 'farm') { if (b.state === 1 || b.g > 0) c.tally.fields++; b.state = 0; b.g = 0; continue }
    const stone = (b.style || 0) >= 2, u = calHash(b.id, c.t0), core = d < r * 0.55;
    calDamage(w, c, b, b.maxHp * pw * (core ? (stone ? 0.8 + 0.8 * u : 1.1 + u) : stone ? 0.4 + 0.7 * u : 0.7 + 0.8 * u));
  }
  const bk = tornadoAt(c, Math.max(0, p - dp * 2)); calClear(w, bk.x, bk.y, r * 0.9, Math.min(0.95, 0.3 + 0.7 * pw), false, c);
  for (const v of w.vills.slice()) {
    if (!v.alive || v.boat || v.ride || c.seen.includes(v.id) || calSheltered(v) || !here(Math.hypot(v.x - at.x, v.y - at.y), Math.hypot(v.x - nx.x, v.y - nx.y))) continue;
    c.seen.push(v.id);
    if (calHash(v.id, c.t0) < 0.3 * pw) calKill(w, c, v); else calHurt(w, c, v, 30 * pw);
  }
  for (const b of w.boats) {       // boats caught out on the water are driven home, and not everyone comes back
    if (b.state !== 'out' || Math.hypot(b.x - at.x, b.y - at.y) > r + 0.5) continue; const v = w.vills.find(o => o.boat === b); if (!v || c.seen.includes(v.id)) continue;
    c.seen.push(v.id); c.tally.boats = (c.tally.boats || 0) + 1; if (calHash(v.id, c.t0) < 0.35 * pw) calKill(w, c, v); else { calHurt(w, c, v, 35 * pw); if (v.alive) v.abort(0) }
  }
  for (const a of w.animals) if (a.alive && Math.hypot(a.x - at.x, a.y - at.y) <= r && calHash((a.x * 37 + a.y * 101) | 0, c.t0) < 0.7 * pw) a.alive = false;
}

/* ----- the meteor ----- */
const calWater = t => t === TERR.DEEP || t === TERR.SHALLOW;
function meteorStrike(w, c) {
  const { W, H } = CFG, C = w.cal, cx = c.x, cy = c.y, r = c.r;
  c.wet = calWater(w.terr[(cy | 0) * W + (cx | 0)]);
  if (c.wet) {       // into the sea: a wave hits the quays and the low shore
    for (const b of [...w.buildings.values()]) { const d = rectDist(b, cx, cy), dock = b.type === 'dock'; if (d > (dock ? 14 : 8)) continue; ensureStats(w, b); calDamage(w, c, b, baseHp(b) * (dock ? 0.8 : 0.35) * (0.6 + 0.8 * calHash(b.id, c.t0))) }
    calMark(w, { k: 'splash', x: cx, y: cy, r, t: w.tick, day: w.day }); return;
  }
  for (const b of [...w.buildings.values()]) {
    if (b.type === 'campfire') continue;
    const d = rectDist(b, cx, cy); if (d > r + 3.5) continue;
    ensureStats(w, b); c.hit.push(b.id);
    if (d <= r * 0.95) calDamage(w, c, b, b.maxHp * 2);
    else if (!calDamage(w, c, b, baseHp(b) * (0.2 + 0.45 * calHash(b.id, c.t0))) && calHash(b.id, c.t0 + 1) < 0.4) igniteFire(w, b, 'meteor');
  }
  for (const v of w.vills.slice()) {
    if (!v.alive || v.boat) continue; const d = Math.hypot(v.x - cx, v.y - cy);
    if (d <= r) { v.lost = true; calKill(w, c, v) } else if (d <= r + 3 && !calSheltered(v)) { if (calHash(v.id, c.t0) < 0.25) calKill(w, c, v); else calHurt(w, c, v, 35) }
  }
  for (const a of w.animals) if (a.alive && Math.hypot(a.x - cx, a.y - cy) <= r + 3) a.alive = false;
  calClear(w, cx, cy, r + 0.5, 1, true, c); calClear(w, cx, cy, r + 3, 0.6, false, c);
  meteorLand(w, c);
}
/* the ground sinks one step where it is hit: a dry crater, then shallow water, then deep. By the coast the sea pours straight in. */
function meteorLand(w, c) {
  const { W, H } = CFG, C = w.cal, cx = c.x, cy = c.y, r = c.r, tiles = [];
  let coast = false;
  for (let y = Math.max(2, Math.floor(cy - r - 2)); y <= Math.min(H - 3, Math.ceil(cy + r + 2)); y++) for (let x = Math.max(2, Math.floor(cx - r - 2)); x <= Math.min(W - 3, Math.ceil(cx + r + 2)); x++) {
    const i = y * W + x, d = Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) * 1.15) + calHash(i, 3) * 0.45;
    if (d <= r + 1.8 && calWater(w.terr[i])) coast = true;
    if (d <= r) tiles.push({ i, d });
  }
  const by = new Map(), camp = i => { const b = w.bmap[i] && w.buildings.get(w.bmap[i]); return b && b.type === 'campfire' };
  for (const { i, d } of tiles) {
    const t = w.terr[i]; if (t === TERR.BRIDGE || t === TERR.FORD || w.deck[i] || camp(i)) continue;
    w.road[i] = 0;
    let lv = (C.lv[i] || (t === TERR.DEEP ? 3 : t === TERR.SHALLOW ? 2 : 0)) + 1;
    if (coast && d < r * 0.95) lv = Math.max(lv, d < r * 0.6 ? 3 : 2);
    lv = Math.min(3, lv); C.lv[i] = lv;
    const to = lv === 3 ? TERR.DEEP : lv === 2 ? TERR.SHALLOW : d > r * 0.86 ? null : TERR.ROCK;
    if (to == null || to === t) continue;
    (by.get(to) || by.set(to, []).get(to)).push(i);
  }
  /* building sites on lost ground are given up */
  const gone = new Set(tiles.map(e => e.i));
  for (const bp of w.bps.slice()) {
    let on = false; for (let dy = 0; dy < bp.h && !on; dy++) for (let dx = 0; dx < bp.w; dx++) if (gone.has((bp.y + dy) * W + bp.x + dx)) { on = true; break }
    if (!on || bp.type === 'upgrade') continue;
    bp.alive = false; w.bps.splice(w.bps.indexOf(bp), 1); for (let dy = 0; dy < bp.h; dy++) for (let dx = 0; dx < bp.w; dx++) w.bpAt.delete((bp.y + dy) * W + bp.x + dx);
  }
  const T = TR(w); let water = 0;
  for (const [to, list] of by) {
    for (const i of list) { w.terr[i] = to; w.fish[i] = 0 }
    T.done.push({ tiles: list, to, kind: 'meteor', day: w.day }); if (calWater(to)) water += list.length;
  }
  bridgeCaches(w);
  /* nothing is left standing, not even rubble, where the ground itself is gone */
  w.scars = w.scars.filter(e => rectDist(e, cx, cy) > r); if (w.rubble) w.rubble = w.rubble.filter(e => rectDist(e, cx, cy) > r);
  for (const e of (C.wrecks || []).slice()) if (Math.hypot(e.x + e.w / 2 - cx, e.y + e.h / 2 - cy) < r + 0.8) calCleared(w, e, false);
  calMark(w, { k: 'crater', x: cx, y: cy, r, t: w.tick, day: w.day, wet: water > tiles.length * 0.3 }); c.water = water;
  if (w.cas) for (const b of w.cas.bodies.slice()) if (Math.hypot(b.x - cx, b.y - cy) < r) { w.cas.bodies.splice(w.cas.bodies.indexOf(b), 1); casGrave(w, b, true) }
  for (const e of C.wrecks || []) if (e.tent != null && gone.has(e.tent)) { e.tent = -1; e.tent = calTentSpot(w, e) }       // nobody camps in the hole
  /* iron from the sky: a dry crater leaves ore to be worked */
  if (water < tiles.length * 0.3 && typeof EN === 'function') { const E = EN(w), q = Math.round(40 + r * 15); E.iron.left += q; E.iron.total += q; c.iron = q }
  /* anyone left standing in new water scrambles out */
  for (const v of w.vills) {
    if (v.boat || v.ride || w.walkable((v.y | 0) * W + (v.x | 0))) continue;
    if (calWater(w.terr[(v.y | 0) * W + (v.x | 0)])) calAshore(w, v);
  }
  for (const a of w.animals) if (a.alive && calWater(w.terr[(a.y | 0) * W + (a.x | 0)])) a.alive = false;
}
/* what is left to see: craters stay for good (the newest dozen), the rest heals */
function calMark(w, m) {
  const C = w.cal; C.marks.push(m); const old = C.marks.filter(e => e.k === 'crater');
  if (old.length > 12) C.marks.splice(C.marks.indexOf(old[0]), 1);
}
function calAshore(w, v) {
  const { W, H } = CFG;
  for (let r = 1; r < 14; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const x = (v.x | 0) + dx, y = (v.y | 0) + dy; if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || x < 1 || y < 1 || x >= W - 1 || y >= H - 1 || !w.walkable(y * W + x)) continue;
    v.x = x + 0.5; v.y = y + 0.5; v.abort(0); return;
  }
}

/* the thousands who are not followed one by one fare as the followed ones do */
const calCare = (w, c) => { let s = 0; for (const v of w.vills) s += calBrace(w, c, v); return w.vills.length ? s / w.vills.length : 1 };
/* what it cost, in one line */
function calReport(w, c) {
  const t = c.tally, C = w.crowd;
  if (C && C.n && c.lostBeds) calCrowdLoss(w, c, Math.min(C.n, Math.round(C.n * Math.min(1, c.lostBeds / Math.max(1, w.beds() + c.lostBeds)) * 0.08 * calCare(w, c))));
  const parts = [];
  const n = (k, one, many) => { if (k) parts.push(`${k} ${k === 1 ? one : many}`) };
  n(t.homes, 'home', 'homes'); n(t.stores, 'storehouse', 'storehouses'); n(t.other, 'other building', 'other buildings'); n(t.fields, 'field', 'fields'); n(t.trees, 'tree', 'trees');
  const under = w.vills.filter(v => v.trap).length, down = w.vills.filter(v => v.hurt).length;
  const people = (under ? ` ${under} ${under === 1 ? 'person is' : 'people are'} trapped under the wreckage.` : '') + (down ? ` ${down} ${down === 1 ? 'is' : 'are'} badly hurt.` : '');
  const spoiled = t.spoiled ? ` ${t.spoiled} food was spoiled.` : '';
  const boats = t.boats ? ` ${t.boats} ${t.boats === 1 ? 'boat was' : 'boats were'} caught out on the water.` : '';
  const lost = parts.length ? parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0] : '';
  const torn = t.roofs ? ` ${t.roofs} ${t.roofs === 1 ? 'building was' : 'buildings were'} damaged and will need repairs.` : '';
  const dead = t.dead ? `${t.dead} ${t.dead === 1 ? 'person' : 'people'} died` : 'Nobody died';
  const head = c.k === 'quake' ? (c.s > 0.7 ? 'The great earthquake is over.' : c.s < 0.33 ? 'The small earthquake is over.' : 'The earthquake is over.') : c.k === 'flood' ? 'The water has stopped rising, but the low ground is under it.' : c.k === 'tornado' ? (c.s < 0.33 ? 'The small tornado has passed.' : c.s > 0.7 ? 'The great tornado has passed.' : 'The tornado has passed.') : c.wet ? 'The meteor fell into the sea and sent a wave ashore.' : c.water > 6 ? 'The meteor struck, and water has filled the hole it left.' : 'The meteor struck and left a smoking crater' + (c.iron ? ' with iron in it.' : '.');
  w.emit('event', `${head} ${dead}${lost ? `; ${lost} ${t.homes + t.stores + t.other + t.fields + t.trees === 1 ? 'was' : 'were'} lost` : ''}.${people}${torn}${boats}${spoiled}`, { kind: 'disasterend', of: c.k, dead: t.dead, homes: t.homes, stores: t.stores, at: { x: c.x | 0, y: c.y | 0 } });
  learn(w, 'storm', 0.2); if (LESSONS[c.k] && (dead || t.homes || t.roofs)) learn(w, c.k, 0.22 + 0.04 * Math.min(6, t.dead));       // v0.60 (#397)
}
/* the townspeople not shown one by one take their share of the loss */
function calCrowdLoss(w, c, n) {
  const C = w.crowd; if (!n) return;
  const k = Math.min(C.kids, Math.round(n * 0.2)), e = Math.min(C.elders, Math.round(n * 0.2)), a = Math.min(C.adults, n - k - e), dead = k + e + a;
  C.kids -= k; C.elders -= e; C.adults -= a; C.n = C.kids + C.adults + C.elders; C.died += dead; w.deaths += dead; c.tally.dead += dead;
  noteFlow(w, 'died', dead); statCount(w, 'died', dead);
  const why = CAL_WHY[c.k], Y = (w.dyr[w.year] = w.dyr[w.year] || {});
  w.causes[why] = (w.causes[why] || 0) + dead; Y.disaster = (Y.disaster || 0) + dead; Y.adult = (Y.adult || 0) + a; Y.child = (Y.child || 0) + k; Y.elder = (Y.elder || 0) + e;
}
