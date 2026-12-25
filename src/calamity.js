/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   calamity.js — v0.58 the rare great disasters: tornado and meteor (#359).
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
  const C = { rs: (w.seed ^ 0x7047A4D0) | 0, next: 0, cur: null, n: 0, marks: [], lv: {} };
  C.next = Math.max(w.day, CAL_FIRST * CAL_DPY()) + Math.round(calR(C) * 16 * CAL_DPY());
  return C;
}
const CAL = w => w.cal || (w.cal = initCal(w));
/* 'warn', 'strike', 'after' or null */
function calPhase(w) { const c = w.cal && w.cal.cur; return !c || w.tick < c.t0 ? null : w.tick < c.t1 ? 'warn' : w.tick < c.t2 ? 'strike' : 'after' }
const calShelterNow = w => { const p = calPhase(w); return p === 'warn' || p === 'strike' };

const calOld = (w, m) => m.k !== 'crater' && w.day - m.day > (m.k === 'track' ? 40 : m.k === 'torn' ? 12 : 3);
/* once a new day */
function calamityDay(w) {
  if (w.day < CAL_FIRST * CAL_DPY()) return;
  const C = CAL(w); if (C.marks.some(m => calOld(w, m))) C.marks = C.marks.filter(m => !calOld(w, m));
  if (C.cur || w.day < C.next) return;
  const g = CAL_GAP[w.settings.hardship == null ? 1 : w.settings.hardship] || CAL_GAP[1];
  C.next = w.day + Math.round((12 + calR(C) * 10) * CAL_DPY() * g[0]);
  if (!w.settings.disasters || w.pop < 12) return;
  startCalamity(w, calR(C) < 0.25 ? 'meteor' : 'tornado');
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
/* opts: { x, y } to aim it (the launch button), otherwise it picks its own place */
function startCalamity(w, kind, opts = {}) {
  const C = CAL(w); if (C.cur) return false;
  const aim = opts.x != null ? { x: opts.x, y: opts.y } : null;
  const c = { k: kind, id: ++C.n, t0: w.tick + 1, hit: [], seen: [], tally: { dead: 0, homes: 0, stores: 0, other: 0, fields: 0, trees: 0, roofs: 0 }, mine: !!aim, pop0: w.pop };
  if (kind === 'tornado') {
    const hs = w.houses(); let p = aim;
    if (!p) p = hs.length && calR(C) < 0.75 ? (h => ({ x: h.x + h.w / 2, y: h.y + h.h / 2 }))(hs[(calR(C) * hs.length) | 0]) : calSpot(w, C, 4, 18);
    const a = calR(C) * 6.2832, L = 40, dx = Math.cos(a), dy = Math.sin(a), lim = (v, n) => Math.max(3, Math.min(n - 4, v));
    Object.assign(c, {
      x: p.x, y: p.y, r: 1.7 + calR(C) * 1.1, ph: calR(C) * 6.2832,
      x0: lim(p.x - dx * L / 2, CFG.W), y0: lim(p.y - dy * L / 2, CFG.H), x1: lim(p.x + dx * L / 2, CFG.W), y1: lim(p.y + dy * L / 2, CFG.H),
      t1: c.t0 + 240, t2: c.t0 + 240 + 330, t3: c.t0 + 240 + 330 + 180
    });
  } else {
    const p = aim || calSpot(w, C, 6, 22), sat = typeof weatherShield === 'function' && weatherShield(w) > 0, warn = sat ? 2 * CFG.TPD : 420;
    Object.assign(c, { x: p.x, y: p.y, r: 3.4 + calR(C) * 1.2, t1: c.t0 + warn, t2: c.t0 + warn + 70, t3: c.t0 + warn + 70 + 800, sat });
  }
  C.cur = c;
  if (c.sat) { c.called = false; w.emit('event', 'Satellites have spotted a meteor heading for the island. It will strike in about two days.', { kind: 'meteorseen', at: { x: c.x | 0, y: c.y | 0 } }) }
  else calAlarm(w, c);
  return true;
}
/* the sky tells everyone: people drop what they are doing and run for cover */
function calAlarm(w, c) {
  c.called = true;
  const at = { x: c.x | 0, y: c.y | 0 };
  w.emit('event', c.k === 'tornado' ? 'The sky turns dark and a funnel cloud is forming. People run for shelter.' : 'A bright light is growing in the sky. A meteor is coming, and people flee from where it will fall.', { kind: c.k, start: true, at });
  for (const v of w.vills) if (v.alive && (!v.sleeping || c.k === 'meteor') && !v.boat && !v.ride && v.jobKind !== 'expedition') v.abort(0);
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
  if (w.tick < c.t0) return;
  if (!c.called && w.tick >= c.t1 - 420) calAlarm(w, c);
  if (c.k === 'tornado') {
    if (w.tick >= c.t1 && w.tick < c.t2 && (w.tick - c.t1) % 3 === 0) tornadoStrike(w, c, (w.tick - c.t1) / (c.t2 - c.t1));
  } else if (w.tick === c.t2) meteorStrike(w, c);
  if (c.k === 'tornado' && w.tick === c.t1) calMark(w, { k: 'track', x0: c.x0, y0: c.y0, x1: c.x1, y1: c.y1, x: c.x, y: c.y, r: c.r, ph: c.ph, t: c.t1, t2: c.t2, day: w.day, seed: c.id });
  if (w.tick === c.t2 + 1) calReport(w, c);
  if (w.tick >= c.t3) C.cur = null;
}

/* ----- harm ----- */
function calKill(w, c, v) {
  if (!v.alive) return; c.tally.dead++;
  w.kill(v, c.k === 'tornado' ? 'was killed by a tornado' : 'was killed by a meteor strike');
}
function calHurt(w, c, v, amt) {
  if (!v.alive) return; v.health -= amt; v.mood = Math.max(0, v.mood - 15);
  if (v.health <= 0) return calKill(w, c, v);
  v.story(c.k === 'tornado' ? 'Was hurt in the tornado.' : 'Was hurt when the meteor struck.');
}
const calSheltered = v => !!((v.cur && v.cur.shelter) || v.sleeping);
/* damage one building, counting what it cost if it falls */
function calDamage(w, c, b, amt) {
  if (b.type === 'campfire') return false;
  const beds = b.type === 'house' ? bedsOf(b) : 0, box = { x: b.x, y: b.y, w: b.w, h: b.h }, type = b.type;
  const near = w.vills.filter(v => v.alive && calSheltered(v) && w.nearRect(v.x | 0, v.y | 0, box));
  if (!damageBuilding(w, b, amt, c.k)) { c.tally.roofs++; calMark(w, { k: 'torn', b: b.id, t: w.tick, day: w.day, by: c.k }); return false }
  if (beds) { c.tally.homes++; c.lostBeds = (c.lostBeds || 0) + beds }
  else if (type === 'store' || type === 'granary') {
    c.tally.stores++; const part = 0.4 / (1 + w.of('store').length);
    w.stock.food -= Math.round(w.stock.food * part); w.stock.wood -= Math.round(w.stock.wood * part);
  } else c.tally.other++;
  if (c.k === 'tornado') for (const list of [w.scars, w.rubble]) { const e = list && list[list.length - 1]; if (e && e.x === box.x && e.y === box.y) e.k = 'wind' }       // drawn blown down, not burnt
  for (const v of near) if (calHash(v.id, c.t0 + 5) < 0.08) calKill(w, c, v); else calHurt(w, c, v, 18);
  return true;
}
const rectDist = (b, x, y) => Math.hypot(Math.max(b.x - x, 0, x - (b.x + b.w)), Math.max(b.y - y, 0, y - (b.y + b.h)));
/* trees, bushes and (for a meteor) rocks within r of a point */
function calClear(w, x, y, r, part, stones, c) {
  const { W, H } = CFG;
  for (let ty = Math.max(0, Math.floor(y - r)); ty <= Math.min(H - 1, Math.floor(y + r)); ty++) for (let tx = Math.max(0, Math.floor(x - r)); tx <= Math.min(W - 1, Math.floor(x + r)); tx++) {
    const i = ty * W + tx, f = w.feat[i]; if (!f || (f === FEAT.STONE && !stones) || Math.hypot(tx + 0.5 - x, ty + 0.5 - y) > r || calHash(i, c.t0) >= part) continue;
    if (f === FEAT.OAK || f === FEAT.PINE) c.tally.trees++;
    w.clearTile(i);
  }
}
function tornadoStrike(w, c, p) {
  const at = tornadoAt(c, p), r = c.r;
  for (const b of [...w.buildings.values()]) {
    if (rectDist(b, at.x, at.y) > r * 0.8 || c.hit.includes(b.id) || b.type === 'campfire') continue;
    c.hit.push(b.id); ensureStats(w, b);
    if (b.type === 'farm') { if (b.state === 1 || b.g > 0) c.tally.fields++; b.state = 0; b.g = 0; continue }
    const stone = (b.style || 0) >= 2, u = calHash(b.id, c.t0);
    calDamage(w, c, b, baseHp(b) * (stone ? 0.08 + 0.25 * u : 0.7 + 0.8 * u));
  }
  calClear(w, at.x, at.y, r, 0.7, false, c);
  for (const v of w.vills.slice()) {
    if (!v.alive || v.boat || v.ride || Math.hypot(v.x - at.x, v.y - at.y) > r || c.seen.includes(v.id) || calSheltered(v)) continue;
    c.seen.push(v.id);
    if (calHash(v.id, c.t0) < 0.3) calKill(w, c, v); else calHurt(w, c, v, 30);
  }
  for (const a of w.animals) if (a.alive && Math.hypot(a.x - at.x, a.y - at.y) <= r && calHash((a.x * 37 + a.y * 101) | 0, c.t0) < 0.7) a.alive = false;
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
    if (d <= r) calKill(w, c, v); else if (d <= r + 3 && !calSheltered(v)) { if (calHash(v.id, c.t0) < 0.25) calKill(w, c, v); else calHurt(w, c, v, 35) }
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
  calMark(w, { k: 'crater', x: cx, y: cy, r, t: w.tick, day: w.day, wet: water > tiles.length * 0.3 }); c.water = water;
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

/* what it cost, in one line */
function calReport(w, c) {
  const t = c.tally, C = w.crowd;
  if (C && C.n && c.lostBeds) calCrowdLoss(w, c, Math.min(C.n, Math.round(C.n * Math.min(1, c.lostBeds / Math.max(1, w.beds() + c.lostBeds)) * 0.06)));
  const parts = [];
  const n = (k, one, many) => { if (k) parts.push(`${k} ${k === 1 ? one : many}`) };
  n(t.homes, 'home', 'homes'); n(t.stores, 'storehouse', 'storehouses'); n(t.other, 'other building', 'other buildings'); n(t.fields, 'field', 'fields'); n(t.trees, 'tree', 'trees');
  const lost = parts.length ? parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0] : '';
  const torn = t.roofs ? ` ${t.roofs} ${t.roofs === 1 ? 'building was' : 'buildings were'} damaged and will need repairs.` : '';
  const dead = t.dead ? `${t.dead} ${t.dead === 1 ? 'person' : 'people'} died` : 'Nobody died';
  const head = c.k === 'tornado' ? 'The tornado has passed.' : c.wet ? 'The meteor fell into the sea and sent a wave ashore.' : c.water > 6 ? 'The meteor struck, and water has filled the hole it left.' : 'The meteor struck and left a smoking crater' + (c.iron ? ' with iron in it.' : '.');
  w.emit('event', `${head} ${dead}${lost ? `; ${lost} ${t.homes + t.stores + t.other + t.fields + t.trees === 1 ? 'was' : 'were'} lost` : ''}.${torn}`, { kind: 'disasterend', of: c.k, dead: t.dead, homes: t.homes, stores: t.stores, at: { x: c.x | 0, y: c.y | 0 } });
  learn(w, 'storm', 0.2);
}
/* the townspeople not shown one by one take their share of the loss */
function calCrowdLoss(w, c, n) {
  const C = w.crowd; if (!n) return;
  const k = Math.min(C.kids, Math.round(n * 0.2)), e = Math.min(C.elders, Math.round(n * 0.2)), a = Math.min(C.adults, n - k - e), dead = k + e + a;
  C.kids -= k; C.elders -= e; C.adults -= a; C.n = C.kids + C.adults + C.elders; C.died += dead; w.deaths += dead; c.tally.dead += dead;
  noteFlow(w, 'died', dead); statCount(w, 'died', dead);
  const why = c.k === 'tornado' ? 'was killed by a tornado' : 'was killed by a meteor strike', Y = (w.dyr[w.year] = w.dyr[w.year] || {});
  w.causes[why] = (w.causes[why] || 0) + dead; Y.disaster = (Y.disaster || 0) + dead; Y.adult = (Y.adult || 0) + a; Y.child = (Y.child || 0) + k; Y.elder = (Y.elder || 0) + e;
}
