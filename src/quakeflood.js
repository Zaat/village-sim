/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   quakeflood.js — v0.58 the earthquake and the flood, and what every great disaster has in common afterwards (#359, #262):
   the concern while it lasts, one order for each kind, the sum at the end, a day of mourning, and help from friendly neighbours.
   It runs inside calamity.js (same clock, same saved dice, same wreckage and rebuilding). Drawing is in quakefloodart.js.
   ========================================================================== */
const CAL_WHY = { tornado: 'was killed by a tornado', meteor: 'was killed by a meteor strike', quake: 'was killed by an earthquake', flood: 'drowned in the flood' };
const CAL_TALE = { tornado: 'Was hurt in the tornado.', meteor: 'Was hurt when the meteor struck.', quake: 'Was hurt in the earthquake.', flood: 'Was hurt in the flood.' };
const CAL_NAME = { tornado: 'the tornado', meteor: 'the meteor', quake: 'the earthquake', flood: 'the flood' };
const calOrder = (w, id) => ((w.concerns && w.concerns.orders[id]) || 0) > w.day;

/* ----- the earthquake: no warning but a low rumble for a second and a half, then the full blow at once. The shock runs out from the middle; the old, the worn and the tall suffer most ----- */
function quakeSetup(w, c, p) { const run = Math.round(130 + 130 * c.s); Object.assign(c, { x: p.x, y: p.y, r: 9 + 14 * c.s, t1: c.t0 + 32, t2: c.t0 + 32 + run, t3: c.t0 + 32 + run + 260 });
  quakeInside(w, c);
}
function quakeInside(w, c) {
  c.inb = []; for (const v of w.vills) { if (v.boat || v.ride || casDown(v) || (!v.sleeping && calHash(v.id, c.t0 + 9) > 0.4)) continue; const x = v.x | 0, y = v.y | 0, i = y * CFG.W + x; if (!w.bldAdj[i]) continue; for (const j of [i - CFG.W, i - 1, i + 1, i + CFG.W]) if (w.bmap[j] && w.buildings.get(w.bmap[j]).type !== 'farm') { c.inb.push([v.id, w.bmap[j]]); break } }       // who was indoors when it began
}
function quakeStrike(w, c) {
  const q = (w.tick - c.t1) / (c.t2 - c.t1), reach = c.r * Math.min(1, q * 1.25);
  for (const b of [...w.buildings.values()]) {
    if (b.type === 'campfire' || b.type === 'farm' || c.hit.includes(b.id)) continue; const d = rectDist(b, c.x, c.y); if (d > reach) continue;
    c.hit.push(b.id); ensureStats(w, b); const u = calHash(b.id, c.t0), tall = b.type === 'house' && (b.style || 0) >= 6, hard = (0.4 + 0.95 * c.s) * Math.pow(1 - d / c.r, 0.6);
    if (!calDamage(w, c, b, b.maxHp * hard * (0.25 + 1.15 * u) * (tall ? 1.3 : 1)) && calHash(b.id, c.t0 + 1) < 0.05 * (0.5 + c.s)) igniteFire(w, b, 'quake');       // a lamp or a hearth falls over
  }
}
/* the next day the ground moves once more, less */
function quakeEcho(w) {
  const E = w.cal.echo; if (!E || w.tick < E.at) return; delete w.cal.echo; w.cal.shook = { x: E.x, y: E.y, t: w.tick, r: E.r }; let n = 0;
  for (const b of [...w.buildings.values()]) { if (b.type === 'campfire' || b.type === 'farm') continue; const d = rectDist(b, E.x, E.y), u = calHash(b.id, E.at); if (d > E.r || u > 0.3) continue; ensureStats(w, b); b.hp = Math.max(b.maxHp * 0.15, b.hp - b.maxHp * 0.25 * (1 - d / E.r)); if (b.hp < b.maxHp * 0.75) { calMark(w, { k: 'torn', b: b.id, t: w.tick, day: w.day, by: 'quake' }); n++ } }
  for (const v of w.vills) if (v.sleeping && !casDown(v) && Math.hypot(v.x - E.x, v.y - E.y) < E.r) v.abort(0);
  w.emit('event', `A smaller aftershock shakes the village.${n ? ` ${n} more building${n === 1 ? ' needs' : 's need'} repairs.` : ''}`, { kind: 'aftershock', at: { x: E.x | 0, y: E.y | 0 } });
}

/* ----- the flood: the water nearest the village climbs over the low ground, stays a day or two, and goes ----- */
const FLD = new WeakMap();       // the tiles under water as a map, worked out once from the saved list
const fldLow = c => { let m = FLD.get(c); if (!m) FLD.set(c, m = new Map(c.low)); return m };
const fldAt = c => c.t2 + Math.round(CFG.TPD * (0.9 + 0.8 * c.s));       // when it starts to fall
function fldLevel(w, c, tick = w.tick) {
  const ease = q => { q = Math.max(0, Math.min(1, q)); return q * q * (3 - 2 * q) }, top = fldAt(c);
  return tick < c.t1 ? 0 : tick < top ? 0.26 * ease((tick - c.t1) / 34) + 0.74 * ease((tick - c.t1) / (c.t2 - c.t1)) : 1 - ease((tick - top) / (c.t3 - top));
}
const fldWet = (w, i) => { const c = w.cal && w.cal.cur; if (!c || c.k !== 'flood' || w.tick < c.t1) return false; const d = fldLow(c).get(i); return d != null && d <= fldLevel(w, c) * c.D };
/* the thunderstorm over it: when and where lightning strikes; the great bolt falls at the very moment the banks give way */
const BOLT = new WeakMap();
function fldBolts(c) {
  let B = BOLT.get(c); if (B) return B; B = [{ t: c.t1, x: c.x, y: c.y, big: 1, id: 0 }]; let t = c.t0 + 50, n = 1;
  while (t < c.t2 + 260) { const a = calHash(c.id, n + 60) * 6.283, d = c.r * (0.35 + 0.75 * calHash(c.id, n + 90)); if (Math.abs(t - c.t1) > 45) B.push({ t: Math.round(t), x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d * 0.8, big: 0, far: calHash(c.id, n + 30) < 0.45 ? 1 : 0, id: n }); t += 70 + 130 * calHash(c.id, n); n++ }
  B.sort((p, q) => p.t - q.t); BOLT.set(c, B); return B;
}
/* the nearest water to a point, within reach */
function fldWater(w, x, y, reach) {
  const { W, H } = CFG; let best = null, bd = reach; const x0 = Math.max(1, Math.floor(x - reach)), x1 = Math.min(W - 2, Math.ceil(x + reach)), y0 = Math.max(1, Math.floor(y - reach)), y1 = Math.min(H - 2, Math.ceil(y + reach));
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) { if (!calWater(w.terr[ty * W + tx])) continue; const d = Math.hypot(tx + 0.5 - x, ty + 0.5 - y); if (d < bd) { bd = d; best = { x: tx + 0.5, y: ty + 0.5 } } }
  return best;
}
/* a wavy edge that is the same after a reload */
function fldRough(w, x, y) { const h = (a, b) => calHash(a * 131 + b, w.seed & 0xffff), X = x / 5, Y = y / 5, i = Math.floor(X), j = Math.floor(Y), f = X - i, g = Y - j; return (h(i, j) * (1 - f) + h(i + 1, j) * f) * (1 - g) + (h(i, j + 1) * (1 - f) + h(i + 1, j + 1) * f) * g }
function floodSetup(w, c, p) {
  const src = fldWater(w, p.x, p.y, 26); if (!src) return false; const { W, H } = CFG, R = 13 + 15 * c.s, D = 2.5 + 5 * c.s, dist = new Map(), Q = [];
  for (let y = Math.max(2, Math.floor(src.y - R)); y <= Math.min(H - 3, src.y + R); y++) for (let x = Math.max(2, Math.floor(src.x - R)); x <= Math.min(W - 3, src.x + R); x++) if (calWater(w.terr[y * W + x]) && Math.hypot(x + 0.5 - src.x, y + 0.5 - src.y) <= R) { dist.set(y * W + x, 0); Q.push(y * W + x) }
  for (let q = 0; q < Q.length; q++) {
    const i = Q[q], d = dist.get(i); for (const j of [i - 1, i + 1, i - W, i + W]) {
      if (dist.has(j)) continue; const t = w.terr[j], x = j % W, y = (j / W) | 0; if (x < 2 || y < 2 || x > W - 3 || y > H - 3 || t === TERR.ROCK || t === TERR.PEAK || calWater(t)) continue;       // rock stands above it
      const far = Math.hypot(x + 0.5 - src.x, y + 0.5 - src.y) / R; if (far > 1.05) continue; if (d + 1 > D * (0.35 + 1.1 * fldRough(w, x, y)) * (1 - 0.55 * far * far)) continue; dist.set(j, d + 1); Q.push(j);
    }
  }
  c.low = [...dist].filter(e => e[1] > 0).sort((a, b) => a[1] - b[1] || a[0] - b[0]); if (c.low.length < 14) return false;
  c.D = c.low[c.low.length - 1][1]; c.wi = 0; c.sh = typeof weatherShield === 'function' ? weatherShield(w) : 0; const t2 = c.t0 + 300 + Math.round(320 + 260 * c.s); Object.assign(c, { x: src.x, y: src.y, r: R, t1: c.t0 + 300, t2 }); c.t3 = fldAt(c) + 700; return true;
}
function floodStrike(w, c) {
  const up = fldLevel(w, c) * c.D, W = CFG.W, new_ = [], high = calOrder(w, 'd_high'); while (c.wi < c.low.length && c.low[c.wi][1] <= up) new_.push(c.low[c.wi++]);
  for (const [i, d] of new_) {
    const deep = 1 - (d - 1) / c.D, id = w.bmap[i], b = id && w.buildings.get(id); if (b && !c.hit.includes(b.id)) {
      c.hit.push(b.id); if (b.fire) b.fire = null; if (b.type === 'farm') { if (b.state === 1 || b.g > 0) c.tally.fields++; b.state = 0; b.g = 0; b.fert = Math.min(1.05, (b.fert ?? 1) + 0.25); continue }       // the silt it leaves is good for the soil
      if (b.type === 'campfire' || b.type === 'dock' || b.stilt || w.deck[i]) continue; ensureStats(w, b);
      if (b.type === 'store' || b.type === 'granary') { const lost = Math.round(w.stock.food * (0.12 + 0.3 * c.s) * deep / Math.max(1, w.of('store').length) * (high ? 0.4 : 1) * (1 - c.sh)); w.stock.food -= lost; c.tally.spoiled = (c.tally.spoiled || 0) + lost }
      calDamage(w, c, b, b.maxHp * (0.1 + 0.62 * c.s) * (0.35 + 0.9 * deep) * (0.55 + 0.9 * calHash(b.id, c.t0)) * ((b.style || 0) >= 2 ? 0.75 : 1.15));
    }
  }
  for (const v of w.vills.slice()) {       // whoever the water reaches runs; now and then somebody is swept off their feet
    if (!v.alive || v.boat || v.ride || casDown(v)) continue; const d = fldLow(c).get((v.y | 0) * W + (v.x | 0)); if (d == null || d > up) continue;
    if (!c.seen.includes(v.id)) { c.seen.push(v.id); const u = calHash(v.id, c.t0), k = (0.4 + c.s) * (1 - (d - 1) / c.D) * (high ? 0.4 : calKnows(w, 'flood') ? 0.7 : 1) * (1 - 0.2 * lesson(w, 'flood')); if (u < 0.05 * k) { calKill(w, c, v); continue } if (u < 0.3 * k) calHurt(w, c, v, 40); if (v.alive && !casDown(v)) v.abort(0) }
  }
}
/* the nearest spot that is dry, or, when the ground shakes, with no wall beside it; null: stay where you are */
function calRefuge(w, v, c) {
  const { W, H } = CFG, low = c.k === 'flood' ? fldLow(c) : null, vx = v.x | 0, vy = v.y | 0, ok = i => w.walkable(i) && (low ? !low.has(i) && !calWater(w.terr[i]) : !w.bldAdj[i] && !w.bmap[i]); if (ok(vy * W + vx)) return null;
  for (let r = 1; r < 26; r++) { let best = null, bd = 1e9; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx += Math.abs(dy) === r ? 1 : 2 * r) { const x = vx + dx, y = vy + dy; if (x < 2 || y < 2 || x > W - 3 || y > H - 3 || !ok(y * W + x)) continue; const d = Math.hypot(dx, dy) + calHash(v.id, y * W + x) * 2; if (d < bd) { bd = d; best = { x, y, w: 1, h: 1 } } } if (best) { const to = (x, y) => x === best.x && y === best.y; to.rect = best; return to } }
  return null;
}
/* a house nobody can reach with dry feet */
function fldCut(w, b) { for (let y = b.y - 1; y <= b.y + b.h; y++) for (let x = b.x - 1; x <= b.x + b.w; x++) { const i = y * CFG.W + x; if (w.bldAdj[i] && w.walkable(i) && !w.under[i]) return false } return true }
const calDry = (w, v) => !fldLow(w.cal.cur).has((v.y | 0) * CFG.W + (v.x | 0));

/* ----- started by hand (Play): a kind, a spot and a strength. A fire is an ordinary fire in the building nearest the spot. ----- */
const CAL_SIZES = { small: 0.15, medium: 0.5, large: 0.92 };
function launchCalamity(w, kind, x, y, size) {
  if (kind === 'fire') {
    const b = [...w.buildings.values()].filter(b => b.type !== 'campfire' && b.type !== 'farm' && b.type !== 'plaza' && b.type !== 'dock' && !b.fire).map(b => [rectDist(b, x, y), b]).filter(e => e[0] < 5).sort((p, q) => p[0] - q[0])[0];
    if (!b) return { ok: false, why: 'There is no building here to burn.' }; CAL(w).hand = w.day; igniteFire(w, b[1], 'hand'); if (size === 'large') { b[1].fire.lv = 2; for (const o of [...w.buildings.values()].filter(o => o !== b[1] && o.type === 'house' && !o.fire && rectDist(o, x, y) < 7).slice(0, 2)) igniteFire(w, o, 'hand') } else if (size === 'medium') b[1].fire.lv = 2;
    w.emit('event', `Fire! A ${buildingWord(b[1])} has caught fire.`, { kind: 'fire', at: b[1], bid: b[1].id, start: true, mine: true }); return { ok: true };
  }
  if (w.cal && w.cal.cur) return { ok: false, why: 'One disaster at a time. Wait until this one is over.' };
  if (kind === 'flood' && !fldWater(w, x, y, 26)) return { ok: false, why: 'There is no water near here to rise.' };
  return startCalamity(w, kind, { x, y, s: CAL_SIZES[size] ?? 0.5 }) ? { ok: true } : { ok: false, why: kind === 'flood' ? 'The ground here is too high to flood.' : 'That is not possible here.' };
}

/* ----- the concern: one while it lasts, raised at once and gone soon after ----- */
const calTrapped = w => w.vills.filter(v => v.trap).length;
function calConcern(w) {
  const c = w.cal && w.cal.cur, live = c && c.called, ph = live ? calPhase(w) : null, fires = burningOf(w).length, under = calTrapped(w), fix = [];
  /* v0.60: when it is over and three or more buildings have to go up again, the concern stays: how to rebuild is the choice left to make */
  const L = w.cal && w.cal.last, left = calToRebuild(w), was = w.concerns && w.concerns.list.find(x => x.key === 'disaster'), redo = !live && !fires && !under && !!L && w.day - L.day < 64 && left >= (was ? 1 : 3);
  if (!live && !fires && !under && !redo) return null; const poor = w.vills.filter(v => !v.home).length, slim = w.stock.stone < left * 8;
  if (live && ph !== 'after') fix.push(c.k === 'flood' ? 'd_high' : c.k === 'quake' ? 'd_search' : 'd_shelter'); if (fires) fix.push('d_fire'); if (under && !fix.includes('d_search')) fix.push('d_search');
  if (calToRebuild(w) && ph !== 'warn' && ph !== 'strike') fix.push(...(poor > 4 || slim ? ['d_quick', 'd_strong'] : ['d_strong', 'd_quick']));       // the one that suits this village first
  if (redo) {
    const text = [`${left} building${left === 1 ? '' : 's'} down`, poor ? `${poor} without a home` : '', slim ? 'stone is short' : ''].filter(Boolean).join(' · '), at = (w.cal.wrecks || [])[0] || (w.cal.redo || [])[0];
    return { key: 'disaster', sev: 1, title: 'Rebuilding', text, why: 'Homes back fast: twice the hands and light timber, so people are home sooner, but it takes more wood and falls more easily next time. Rebuild stronger: more stone and slower, but it holds much better. With no order it all goes up as it was, at an ordinary pace.', fix, quiet: true, m: { v: Math.min(12, left), ok: 0, bad: 12 }, at: at ? { x: at.x, y: at.y } : null };
  }
  const title = live && ph === 'warn' ? { tornado: 'A tornado is coming', meteor: 'A meteor is coming', flood: 'The water is rising', quake: 'Earthquake' }[c.k] : live && ph === 'strike' ? { tornado: 'A tornado is in the village', meteor: 'A meteor is falling', flood: 'The village is flooding', quake: 'Earthquake' }[c.k] : under ? 'People are trapped' : fires ? 'Fire in the village' : { tornado: 'After the tornado', meteor: 'After the meteor', flood: 'The village is under water', quake: 'After the earthquake' }[c.k];
  const bits = []; if (under) bits.push(`${under} ${under === 1 ? 'person is' : 'people are'} trapped under the wreckage`); if (fires) bits.push(`${fires} building${fires === 1 ? ' is' : 's are'} on fire`); const down = w.vills.filter(v => v.hurt && !v.hurt.bed).length; if (down) bits.push(`${down} badly hurt ${down === 1 ? 'person waits' : 'people wait'} for help`);
  const text = bits.length ? bits.join(', ') + '.' : ph === 'warn' ? 'People are running for safety.' : ph === 'strike' ? 'Nothing can stop it now. People are taking cover.' : 'The worst is over. People are looking after each other.';
  const why = under ? 'Those under the rubble grow weaker by the hour. Neighbours dig them out by themselves; an order brings more hands from further away.' : fires ? 'Fire jumps to buildings close by. Neighbours carry water by themselves; an order brings many more.' : 'Rare and strong. Nobody can prevent it, but it matters where people are when it strikes.';
  const e = under ? w.cal.wrecks.find(e => e.dig > 0) : fires ? burningOf(w)[0] : null, n = under * 2 + fires + (live && ph !== 'after' ? 4 : 0);
  return { key: 'disaster', sev: under || fires > 1 || (live && ph !== 'after') ? 2 : 1, title, text: text[0].toUpperCase() + text.slice(1), why, fix, quiet: true, urgent: true, m: { v: n, ok: 0, bad: 12 }, at: e ? { x: e.x, y: e.y } : live ? { x: c.x | 0, y: c.y | 0 } : null };
}
/* looked at every second of village time while anything is going on; the daily round in concerns.js closes and records it */
function calWatch(w) {
  const C = w.concerns; if (!C) return; const f = calConcern(w), c = C.list.find(x => x.key === 'disaster'); if (f) concernPut(w, C, f); else if (c) c.miss = Math.max(c.miss, 2);
  const L = w.cal && w.cal.last, now = f && C.list.find(x => x.key === 'disaster'); if (now && ((w.cal && w.cal.cur && w.cal.cur.mine) || (L && L.mine && w.day - L.day < 8) || (w.cal && w.day - (w.cal.hand ?? -99) < 3))) now.mine = true;
  if (L && !L.told && !w.cal.cur && !calTrapped(w)) { L.told = 1; calSum(w, L) }
}

/* ----- the end: what it cost in one short card, a day of mourning, and help from friends ----- */
function calSum(w, L) {
  const t = L.t, homes = t.homes, all = homes + t.stores + t.other, bits = [t.dead ? `${t.dead} ${t.dead === 1 ? 'person' : 'people'} died` : 'nobody died']; if (L.dug) bits.push(`${L.dug} ${L.dug === 1 ? 'was' : 'were'} pulled out alive`); if (homes) bits.push(`${homes} home${homes === 1 ? '' : 's'} lost`); if (t.stores) bits.push(`${t.stores} storehouse${t.stores === 1 ? '' : 's'} lost`);
  w.emit('event', `The village counts its losses after ${CAL_NAME[L.k]}: ${bits.join(', ')}.`, { kind: 'disastersum', of: L.k, dead: t.dead, saved: L.dug || 0, homes, stores: t.stores, other: t.other, s: L.s, redo: calToRebuild(w), at: { x: L.x | 0, y: L.y | 0 } });
  if (t.dead >= 3) L.mourn = w.day + 1; if (all >= 4) L.aid = w.day + 2;
}
function calAfterDay(w) {
  const L = w.cal && w.cal.last; if (!L) return;
  if (L.mourn && w.day >= L.mourn) {
    L.mourn = 0; const g = w.cas && w.cas.graves[w.cas.graves.length - 1], at = g && casSpot(w, g), who = w.vills.filter(v => v.isAdult() && !casDown(v)); for (const v of who) v.mood = Math.max(0, v.mood - 4);
    if (at) for (const v of who.filter(v => !v.grave).slice(0, 24)) v.grave = { x: at.x, y: at.y, t: w.tick + CFG.TPD * 2 };
    w.emit('event', `The village holds a day of mourning for those it lost in ${CAL_NAME[L.k]}.`, { kind: 'mourning', at: at ? { x: at.x | 0, y: at.y | 0 } : undefined });
  }
  if (L.aid && w.day >= L.aid) {
    L.aid = 0; const n = (w.neigh || []).filter(n => n.met && n.rel >= 30 && n.kind !== 'raiders').sort((a, b) => b.rel - a.rel)[0]; if (!n) return;
    const food = Math.min(Math.round(12 + Math.min(w.pop, 400) * 0.35), Math.max(0, Math.floor(w.capOf('food') - w.stock.food))), wood = Math.min(Math.round(14 + Math.min(w.pop, 400) * 0.3), Math.max(0, Math.floor(w.capOf('wood') - w.stock.wood))); if (food + wood < 6) return; w.stock.food += food; w.stock.wood += wood; n.rel = Math.min(100, n.rel + 3);
    w.emit('event', `${n.name} heard about ${CAL_NAME[L.k]} and sent help: ${food} food and ${wood} wood.`, { kind: 'aid', at: { x: w.cx, y: w.cy } });
  }
}
/* the orders, one for each kind of disaster (listed with the others in concerns.js) */
const calOrd = (id, label, blurb, text, dur, can) => ({ dur, label, cd: 1, blurb, can: w => calOrder(w, id) ? 'Already in force' : can ? can(w) : '', run: w => { CN(w).orders[id] = w.day + dur; for (const v of w.vills) if (v.isAdult() && !casDown(v) && !v.boat && !v.ride && !v.digs && !v.bear && !v.fireB && v.jobKind !== 'expedition' && v.jobKind !== 'voyage' && !(v.cur && v.cur.shelter)) v.abort(0); w.emit('council', text, {}) } });
Object.assign(RESPONSES, {
  d_fire: calOrd('d_fire', 'Everyone to the fire', 'For 2 days twice as many people carry water to each fire, from much further away.', 'The bell rings: everyone to the fire.', 2, w => burningOf(w).length ? '' : 'Nothing is burning'),
  d_shelter: calOrd('d_shelter', 'Take shelter', 'People take shelter by themselves; the bell makes sure that everybody does it well, also those who would be too late or do not know how. Fewer are killed or buried when a building falls. Lasts 2 days.', 'The bell rings: take shelter, and brace the doors.', 2),
  d_high: calOrd('d_high', 'Move to high ground', 'People carry what food they can and leave the low streets early: less food spoils and fewer are swept away. Lasts 3 days.', 'The bell rings: take what you can carry and move to high ground.', 3),
  d_strong: { dur: 96, label: 'Rebuild stronger', gist: 'slower, holds much better', cd: 1, blurb: 'What fell is built again with more stone and stronger beams. It costs more and takes half as long again, but the next disaster does much less harm to it. Lasts until all is rebuilt.',
    can: w => calOrder(w, 'd_strong') ? 'Already in force' : calOrder(w, 'd_quick') ? 'Homes are going up fast' : calToRebuild(w) ? '' : 'Nothing to rebuild', run: w => { CN(w).orders.d_strong = w.day + 96; w.emit('council', 'The council decides to rebuild what fell stronger than before.', {}) } },
  d_quick: { dur: 96, label: 'Homes back fast', gist: 'home sooner, weaker walls', cd: 1, blurb: 'Twice as many people clear and build, in light timber: people are home sooner. It takes more wood and hands from other work, and these buildings fall more easily next time. Lasts until all is rebuilt.',
    can: w => calOrder(w, 'd_quick') ? 'Already in force' : calOrder(w, 'd_strong') ? 'Being rebuilt stronger' : calToRebuild(w) ? '' : 'Nothing to rebuild', run: w => { CN(w).orders.d_quick = w.day + 96; w.emit('council', 'The council wants everybody home again soon: light timber, and all the hands there are.', {}) } },
  d_search: calOrd('d_search', 'Search the ruins', 'For 3 days more people dig at every fallen house, and they come from the whole village.', 'All hands to the ruins. There are people under there.', 3)
});
