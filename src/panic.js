/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   panic.js — v0.58 how people take a disaster (#359). Nobody reacts like their neighbour: one freezes, one runs in circles, one runs for the family first,
   a brave one runs towards it, others stand well back and stare, and people huddle together. Afterwards they are shaken for a while: they look for each other,
   stand before the ruins, sit down in shock. It holds for every kind, and in a small way for a single burning house.
   All of it is made of ordinary steps (villager.js) and picked from fixed numbers per person, so it is the same after a reload.
   Flood water is here too: w.under marks the tiles under water, and nobody walks into it except those who go to fetch the hurt.
   ========================================================================== */
const fearU = (v, id, n) => calHash(v.id * 17 + n * 5, id * 131 + 7);

/* ----- the water: a map of wet tiles, kept up to date every ten ticks while a flood is on, null otherwise (not saved: worked out from the clock) ----- */
function fldSync(w) {
  const c = w.cal && w.cal.cur; if (!c || c.k !== 'flood' || w.tick < c.t1) { w.under = null; return }
  const at = c.t1 + Math.floor((w.tick - c.t1) / 10) * 10, up = fldLevel(w, c, at) * c.D; let M = w.under; if (!M) M = w.under = new Uint8Array(CFG.W * CFG.H); for (const [i, d] of c.low) M[i] = d <= up ? 1 : 0;
}
const fldDark = (w, b) => !!(w.under && w.under[Math.min(CFG.H - 1, b.y + b.h) * CFG.W + b.x + (b.w >> 1)]);       // water at the door: nobody has a lamp on
const isWet = (w, x, y) => !!(w.under && w.under[(y | 0) * CFG.W + (x | 0)]);

/* ----- small building blocks ----- */
const fearOk = (w, i) => { if (!w.walkable(i) || (w.under && w.under[i])) return false; const c = w.cal && w.cal.cur; return !(c && c.k === 'flood' && calShelterNow(w) && fldLow(c).has(i)) };       // never towards ground the water will reach
const exactly = (x, y) => { const f = (a, b) => a === x && b === y; f.rect = { x, y, w: 1, h: 1 }; return f };
/* a few short dashes round the spot they are on */
function fearHops(w, v, n, r, label, id, k0) {
  const out = [], W = CFG.W; let px = v.x | 0, py = v.y | 0; const ox = px, oy = py;
  for (let k = 0; k < n; k++) for (let g = 0; g < 5; g++) { const a = fearU(v, id, k0 + k * 11 + g) * 6.283, d = r * (0.45 + 0.55 * fearU(v, id, k0 + 50 + k * 11 + g)), x = Math.round(ox + Math.cos(a) * d), y = Math.round(oy + Math.sin(a) * d); if (x < 2 || y < 2 || x > W - 3 || y > CFG.H - 3 || (Math.abs(x - px) + Math.abs(y - py) < 2) || !fearOk(w, y * W + x)) continue; out.push(go(exactly(x, y), null, label, { maxCost: r * 5, fear: 'run' })); px = x; py = y; break }
  return out;
}
/* somebody of their own, near enough to run to */
function fearKin(w, v, reach) {
  let best = null, bd = reach; const ids = v.isChild() ? v.parentIds : [...v.kids, v.partner, ...v.parentIds];
  for (const id of ids) { if (id == null) continue; const o = casWho(w, id); if (!o || !o.alive || o.boat || o.ride || o.sleeping || casDown(o) || isWet(w, o.x, o.y)) continue; const d = Math.hypot(o.x - v.x, o.y - v.y) - (o.isChild() ? 6 : 0); if (d < bd) { bd = d; best = o } }
  return best;
}
const fearTo = (w, o, label) => go((x, y) => Math.abs(x + 0.5 - o.x) + Math.abs(y + 0.5 - o.y) <= 1.9, null, label, { maxCost: 60, check: () => o.alive, fear: 'run' });
/* a common spot for everybody around: people drift together */
function fearHuddle(w, v, id, ticks, label, until) {
  const W = CFG.W, cx = ((v.x / 9) | 0) * 9 + 4, cy = ((v.y / 9) | 0) * 9 + 4; let at = null;
  for (let r = 0; r < 6 && !at; r++) for (let dy = -r; dy <= r && !at; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const x = cx + dx, y = cy + dy, i = y * W + x; if (x > 2 && y > 2 && x < W - 3 && y < CFG.H - 3 && fearOk(w, i) && !w.bldAdj[i]) { at = { x, y }; break } }
  if (!at) return null; const near = (x, y) => Math.hypot(x - at.x, y - at.y) <= 1.5; near.rect = { x: at.x - 1, y: at.y - 1, w: 3, h: 3 };
  return [go(near, null, 'Running to the others', { maxCost: 60, fear: 'run' }), work(ticks, label, () => { v.social = Math.min(100, v.social + 12) }, { until, fear: 'huddle', onTick: () => { v.dir = at.x + 0.5 >= v.x ? 1 : -1 } })];
}
const fearFace = (v, c) => () => { const x = c.k === 'tornado' && c.x0 != null ? (c.x0 + c.x1) / 2 : c.x; v.dir = x >= v.x ? 1 : -1 };

/* ----- while it is coming and while it strikes ----- */
function calPanic(w, v, c) {
  v.jobKind = 'shelter'; const F = v.fear && v.fear.id === c.id ? v.fear : (v.fear = { id: c.id, n: 0, m: 0 }), n = F.n++, u = fearU(v, c.id, n), left = c.t1 - w.tick, open = c.k === 'quake' || c.k === 'flood', until = () => !calShelterNow(w), P = []; if (n === 0 && v.id % 8 === 0) v.emote = '!'; else if (v.emote === '!') v.emote = null;       // only the first fright shows it
  const to = open ? calRefuge(w, v, c) : null, wet = isWet(w, v.x, v.y);
  /* the first moments: not everybody does the sensible thing. Skipped when there is no time for it, and in the water */
  if (n === 0 && !wet && (open || left > 130)) {
    const kin = fearKin(w, v, open ? 26 : Math.min(18, left / 14));
    if (kin && (u < 0.34 || (kin.isChild() && u < 0.7) || (v.isChild() && u < 0.8))) P.push(fearTo(w, kin, `Running to ${kin.name}`), work(12, `Holding on to ${kin.name}`, null, { fear: 'huddle' }));
    else if (u < 0.5) P.push(work(20 + Math.round(45 * fearU(v, c.id, 91)), 'Frozen with fear', null, { fear: 'freeze', onTick: fearFace(v, c) }));
    else if (u < 0.72) P.push(...fearHops(w, v, 3, 3.5, 'Running in panic', c.id, 100));
    else if (u < 0.86 && v.trait.brave > 0.45 && !v.isChild() && Math.hypot(v.x - c.x, v.y - c.y) > c.r + 5) P.push(go((x, y) => Math.hypot(x + 0.5 - c.x, y + 0.5 - c.y) <= Math.max(c.r + 4, Math.hypot(v.x - c.x, v.y - c.y) - 9), null, 'Running to see what is happening', { maxCost: 26, fear: 'run' }), work(24, 'Staring', null, { fear: 'watch', onTick: fearFace(v, c) }));
  }
  if (!open) {
    const goal = c.k === 'meteor' ? (x, y, i) => w.bldAdj[i] === 1 && Math.hypot(x + 0.5 - c.x, y + 0.5 - c.y) > c.r + 4 : (x, y, i) => w.bldAdj[i] === 1;
    v.steps = [...P, go(goal, null, 'Running for shelter', { maxCost: 220, fear: 'run' }), work(Math.max(20, c.t2 - w.tick), 'Taking shelter', null, { shelter: true, until, onTick: () => { if (F.in == null) F.in = w.tick } })]; return;
  }
  if (to) { v.steps = [...P, go(calRefuge(w, v, c), null, c.k === 'quake' ? 'Running into the open' : 'Running to high ground', { maxCost: 120, fear: 'run' })]; return }
  /* on safe ground: never still for long */
  const q = c.k === 'quake', t = 36 + Math.round(50 * fearU(v, c.id, n + 40)); let S = P;
  if (u < 0.3) S = S.concat(work(t, q ? 'Crouching in the open' : 'Watching the water rise', null, { until, fear: q ? 'cower' : 'watch', onTick: fearFace(v, c) }));
  else if (u < 0.56) S = S.concat(fearHops(w, v, 2, q ? 4 : 3, q ? 'Running in panic' : 'Running up and down', c.id, n * 13), work(10, 'Looking round', null, { fear: 'freeze' }));
  else if (u < 0.82) S = S.concat(fearHuddle(w, v, c.id, t + 30, 'Holding on to each other', until) || work(t, 'Holding on', null, { until, fear: 'cower' }));
  else { const k = fearKin(w, v, 30); S = k ? S.concat(fearTo(w, k, `Running to ${k.name}`), work(30, `Holding on to ${k.name}`, null, { until, fear: 'huddle' })) : S.concat(work(24, 'Shouting for the others', null, { until, fear: 'wave' }), ...fearHops(w, v, 1, 4, 'Running in panic', c.id, n * 13)) }
  v.steps = S;
}
/* does this one take part? In a flood those on high ground near the water do; those further off carry on, looking over their shoulder */
function calAfraid(w, v) { const c = w.cal.cur; if (c.k !== 'flood' || !calDry(w, v) || isWet(w, v.x, v.y)) return true; return Math.hypot(v.x - c.x, v.y - c.y) < c.r + 6 && fearU(v, c.id, 77) < 0.8 }

/* ----- the first hours afterwards: two or three such moments each, then life goes on. Whoever digs, carries or fights a fire is already busy ----- */
function calShaken(w, v) {
  const L = w.cal && w.cal.last, F = v.fear; if (!L || !F || F.id !== L.id || w.tick - L.at > 800 || F.m >= 2 + (v.id % 2) || v.hunger < 25) return false;
  const u = fearU(v, L.id, 200 + F.m), first = F.m === 0; F.m++; v.jobKind = 'shaken'; const t = 60 + Math.round(90 * fearU(v, L.id, 230 + F.m)), kin = fearKin(w, v, 45), child = v.isChild();
  if (kin && (child || u < 0.38)) { v.steps = [fearTo(w, kin, first ? `Looking for ${kin.name}` : `Going to ${kin.name}`), work(t, child ? `Crying in ${kin.name}'s arms` : `Holding ${kin.name}`, () => { v.mood = Math.min(100, v.mood + 4); if (kin.alive) kin.mood = Math.min(100, kin.mood + 3) }, { fear: 'huddle' })]; return true }
  const e = (w.cal.wrecks || []).filter(e => Math.hypot(e.x - v.x, e.y - v.y) < 34).sort((a, b) => Math.hypot(a.x - v.x, a.y - v.y) - Math.hypot(b.x - v.x, b.y - v.y) || a.hid - b.hid)[0];
  if (e && u < 0.6) { v.steps = [go(w.goalRect(e), null, 'Running to the ruins', { maxCost: 80, fear: first ? 'run' : undefined }), work(t, 'Staring at the ruins', null, { fear: 'watch', onTick: () => { v.dir = e.x + e.w / 2 >= v.x ? 1 : -1 } })]; return true }
  if (u < 0.8) { const S = fearHuddle(w, v, L.id, t, 'Holding on to each other'); if (S) { v.steps = S; return true } }
  v.steps = u < 0.9 ? [work(t, 'Sitting in shock', null, { fear: 'cower' })] : [...fearHops(w, v, 2, 5, 'Calling out names', L.id, 300 + F.m), work(20, 'Calling out names', null, { fear: 'wave' })]; return true;
}
/* a single house on fire: those beside it who do not carry water jump back and stare */
function fireFright(w, v) {
  if (w.tick - (v.fright ?? -9999) < 900) return false; let b = null, bd = 8; for (const f of burningOf(w)) { const d = rectDist(f, v.x, v.y); if (d < bd) { bd = d; b = f } } if (!b) return false; v.fright = w.tick; v.jobKind = 'shaken'; const u = fearU(v, b.id, 1), cx = b.x + b.w / 2, cy = b.y + b.h / 2, face = () => { v.dir = cx >= v.x ? 1 : -1 };
  const back = go((x, y) => { const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); return d >= 5.5 && d < 11 }, null, 'Running from the fire', { maxCost: 40, fear: 'run' }); if (v.id % 3 === 0) v.emote = '!';
  v.steps = [...(u < 0.3 ? fearHops(w, v, 2, 3, 'Running in panic', b.id, 20) : []), back, work(70 + Math.round(80 * u), u < 0.5 ? 'Shouting "Fire!"' : 'Watching the fire', null, { fear: u < 0.5 ? 'wave' : 'watch', onTick: face, until: () => !b.fire })]; return true;
}
