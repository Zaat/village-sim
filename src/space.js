/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   space.js — v0.44 (#153) the space layer: off-world colonies and the hard victory.
   Once the village knows off-world settlement and has a launch site, the council may send a colony: a founding party, taken from the crowd, and a stock of supplies. A colony is a light
   record in w.space.colonies (the same shape as an outpost where it helps: name, pop, stage, loyalty), not a second simulation. It lives on supplies from home until it can feed itself:
   its self-sufficiency (0 to 1) grows with time, with its own people and with the village's technology, and it can lose people to accidents until then. A colony that stands on its own starts
   to earn its independence (c.ind, 0 to 1); at 1 the village has won (w.over.kind 'victory'; the player may carry on).
   Neighbours have a space-progress counter (n.space, in tech.js) and may found a colony of their own. v0.50 (#283): that rival colony is a real one, with the same win rule, driven by the neighbour's own strength (no supply
   from home to run short of, accidents like anyone's, one more try after a failure); whoever stands alone first holds the title (w.space.title); the other is second to the stars. It never touches the village: news and a base on the colony map.
   No random numbers outside w.r(); everything is plain data, saved with the world.
   ========================================================================== */
const SPACE = {
  crew: 40, max: 3, cost: { coins: 6000, food: 2500, wood: 2500, stone: 1500 }, resupplyEvery: 16,
  /* v0.56 (#372): the big victory is the Independence bar: it starts when a colony stands on its own, fills by 1/days a day (0.7 to 1.3 times, by how full its stores are) while nothing needs home, and falls by 1/fall a day while a system is down or food is short */
  ind: { days: 400, fall: 640, food: 6 },
  big: 120,          // people from which a base is drawn as a town
  grow: 0.003, starve: 0.004,         // daily growth of the colony's people (towards what its systems carry), and the daily share lost to hunger
  hazardEvery: 32, hazard: 0.11, tierCost: [1, 1.5, 2], tierRisk: [1, 1.25, 1.5], hazardLoss: [0.05, 0.15], failBelow: 8,
  rivalDelay: 300, retryDays: 40, states: ['founding', 'growing', 'self-sufficient'],
  /* v0.54: the systems */
  cap: 45, foodUse: 0.1, partsPer: 0.12, wear: 0.0018, buildParts: [6, 11, 16], repairParts: 2, repairDays: 4, repairReserve: 4, shipParts: 12, shipFood: 200, partCoins: 25, partStone: 4,
  standPop: 60, startParts: 10, startFood: 160, dieAir: 0.02, dieWater: 0.012, diePower: 0.006, standDays: 8, slipDays: 12, pickWait: 6
};
const SPACE_NAMES = ['New Hope', 'Tern', 'Landfall', 'Far Reach', 'Ember', 'Haven', 'Meridian', 'Wren Base', 'Second Home', 'Lantern'];
const SP = w => {
  const S = w.space || (w.space = { colonies: [], next: 1, rival: null, log: [], launched: 0, failed: 0, nextTry: 0, asked: 0 });
  if (!S.m) { S.m = {}; S.l = []; S.body = null }       // v0.48: the mission programme (m: missions flown, l: launches to draw, body: the world the probe chose)
  return S;
};
const spaceLog = (w, text) => { const S = SP(w); S.log.unshift(`D${w.day}: ${text}`); if (S.log.length > 10) S.log.pop() };
const coloniesAlive = w => SP(w).colonies.filter(c => c.state !== 'lost');
/* v0.48: the space programme. Five missions follow the space technologies, one after the other, and each is a visible launch with a small, real effect: a sounding rocket (rocketry), the first
   satellite (satellites: weather warnings, so storms and floods do less harm), a first crewed flight (spaceflight), an orbital station (orbit: a little more research and a light in the night
   sky) and a survey probe (off-world settlement: it picks the world the colony ship will go to). A mission goes a few days after its technology is learned, when the council can pay for it.
   No failed launches. Launches before the village has a launch site go from a test range out in the country. Display records (S.l) are plain data; the drawing is in launchart.js. */
const MISSIONS = [
  { id: 'rocket', tech: 'rocketry', name: 'Sounding rocket', cost: 120, delay: 6, learn: 0.02, kind: 'small' },
  { id: 'satellite', tech: 'satellites', name: 'First satellite', cost: 300, delay: 8, learn: 0.03, kind: 'medium' },
  { id: 'crew', tech: 'spaceflight', name: 'First crewed flight', cost: 700, delay: 10, learn: 0.02, kind: 'large' },
  { id: 'station', tech: 'orbit', name: 'Orbital station', cost: 1400, delay: 12, learn: 0.05, kind: 'large' },
  { id: 'probe', tech: 'offworld', name: 'Survey probe', cost: 2200, delay: 10, learn: 0, kind: 'medium' }
];
const MISSION_BY = {}; for (const m of MISSIONS) MISSION_BY[m.id] = m;
const BODIES = ['the Moon', 'Mars', 'a moon of the outer planets'];
const missionDone = (w, id) => !!SP(w).m[id];
const missionsFlown = w => MISSIONS.filter(m => SP(w).m[m.id]).length;
/* the small effects of the programme */
const spaceLearn = w => { const S = w.space; if (!S || !S.m) return 0; let x = 0; for (const m of MISSIONS) if (S.m[m.id]) x += m.learn; return x };
const weatherShield = w => (w.space && w.space.m && w.space.m.satellite) ? 0.5 : 0;
const stationUp = w => !!(w.space && w.space.m && w.space.m.station);
/* where a launch starts: the launch site's pad, or a test range in the open country, found the same way every time */
function launchSpot(w) {
  const T = CFG.T, b = w.of('launchsite')[0];
  if (b) return { x: b.x + 25.5 / T, y: b.y + 40 / T, b: b.id };
  const W = CFG.W, H = CFG.H, cx = w.cx, cy = w.cy, ok = t => t === TERR.GRASS || t === TERR.SAND;
  const free = (x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 1 || Y < 1 || X >= W - 1 || Y >= H - 1) return false; const i = Y * W + X; if (!ok(w.terr[i]) || w.bmap[i] || w.road[i] || w.feat[i]) return false } return true };
  for (let k = 0; k < 160; k++) {          // a spot 14 to 34 tiles out in a fixed order of directions
    const h = hash2(k * 7919 + 13, cx * 977 + cy), a = (h % 628) / 100, r = 14 + (k % 21), x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r * 0.75);
    if (free(x, y)) return { x: x + 0.5, y: y + 0.5, b: null };
  }
  for (let r = 6; r < 90; r += 2) for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12, x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r * 0.75); if (free(x, y)) return { x: x + 0.5, y: y + 0.5, b: null } }
  return { x: cx + 0.5, y: cy + 0.5, b: null };
}
function pushLaunch(w, k, spot) { const S = SP(w); S.l.push({ k, tick: w.tick, day: w.day, x: spot.x, y: spot.y, b: spot.b }); if (S.l.length > 8) S.l.shift() }
const MISSION_TEXT = {
  rocket: s => `A sounding rocket climbs from ${s.b ? 'the launch site' : 'the test range'} and falls back with the first readings of the upper air.`,
  satellite: s => 'The first satellite is in orbit. Its signal is heard in every house, and weather warnings begin to reach the fields.',
  crew: s => 'The first crew rides a rocket into orbit and comes home safe. Nobody in the village works much that day.',
  station: s => 'The first orbital station is launched. On clear evenings people watch its light cross the sky.',
  probe: s => `A survey probe leaves for ${SP(s.w).body}. The council can now choose where the colony ship will go.`
};
function missionDay(w) {
  const S = SP(w), next = MISSIONS.find(m => !S.m[m.id]); if (!next || !w.has(next.tech)) return;
  if (w.day - w.tech.known[next.tech] < next.delay || !w.econ || w.econ.treasury < next.cost) return;
  w.econ.treasury -= next.cost;
  const spot = launchSpot(w); S.m[next.id] = { day: w.day, year: w.year, tick: w.tick };
  if (next.id === 'probe') { const r = w.r(); S.body = r < 0.55 ? BODIES[0] : r < 0.9 ? BODIES[1] : BODIES[2]; if (S.rival && S.rival.body) S.body = S.rival.body }       // v0.50: the race is on one world: if a rival landed first, the probe finds that one
  pushLaunch(w, next.id, spot);
  w.emit('space', MISSION_TEXT[next.id]({ b: spot.b, w }), { at: { x: spot.x, y: spot.y }, mission: next.id, launch: true }); spaceLog(w, `${next.name} launched.`);
  if (typeof statCount === 'function') statCount(w, 'mission_' + next.id, 1, next.name + ' launched');
}
/* v0.51 (#306): what stands between the village and a colony, as plain reasons that each carry the order that could help (fix: a RESPONSES id, or none when only waiting helps).
   The launch site says what it is really waiting for: its technology, a power station (and ground for one), people, a pilot work already under way, or ground for the site itself. */
function launchGate(w) {
  const P = w.proj, T = PROJECTS.launchsite, room = w.renew && w.renew.room, want = room && room.want ? room.want.type : null;
  if (!w.has(T.tech)) return 'there is no launch site (rocketry is not known yet)';
  if (typeof powerCount === 'function' && powerCount(w) === 0) return want === 'power' ? 'there is no launch site: it needs a power station first, and the council is clearing ground for one' : w.has('electricity') ? 'there is no launch site: it needs a power station first' : 'there is no launch site: it needs electricity and a power station first';
  if (w.pop < T.minPop) return `there is no launch site: it needs a village of ${T.minPop} people (${w.pop} now)`;
  if (w.bps.some(b => b.type === 'launchsite')) return 'the launch site is being built';
  if (P && P.active && P.active.type !== 'launchsite') return `there is no launch site yet: the ${PROJECTS[P.active.type].name.toLowerCase()} is being built first`;
  if (want === 'launchsite') return 'there is no launch site: the council is looking for ground for it';
  return 'there is no launch site: the council has not started it yet';
}
/* v0.57 (#378): each colony goes to a world no colony of the village is on: first the one the probe found, then the others. The second costs half as much again and the third twice as much, and each is more dangerous. */
const colTier = w => Math.min(coloniesAlive(w).length, SPACE.tierCost.length - 1);
function colonyCost(w) { const m = SPACE.tierCost[colTier(w)], out = {}; for (const k in SPACE.cost) out[k] = Math.round(SPACE.cost[k] * m); return out }
function colonyTarget(w) { const S = SP(w), used = new Set(coloniesAlive(w).map(c => c.body || S.body || BODIES[0])), first = S.body || BODIES[0]; return !used.has(first) ? first : BODIES.find(b => !used.has(b)) || first }
function colonyGaps(w) {
  const out = [], K = colonyCost(w), S = SP(w), add = (key, text, fix) => out.push({ key, text, fix: fix || null });
  if (!w.has('offworld')) add('tech', 'the village has not yet learned off-world settlement');
  if (!projBuilt(w, 'launchsite')) add('site', launchGate(w), 'build_launch');
  if (!S.m.probe) add('probe', 'no probe has surveyed a landing site yet');
  if (w.econ && w.econ.treasury < K.coins) add('coins', `the treasury holds ${Math.floor(w.econ.treasury)} of the ${K.coins} coins`, 'save_colony');
  for (const k of ['food', 'wood', 'stone']) if (w.stock[k] < K[k]) add(k, `${Math.floor(w.stock[k])} of the ${K[k]} ${k} are stored`, k === 'food' ? 'hands_food' : k === 'wood' ? 'hands_fuel' : 'hands_stone');
  const C = w.crowd; if (!C || C.adults < SPACE.crew * 2) add('crew', `there are too few people to spare a crew (${C ? Math.floor(C.adults) : 0} of the ${SPACE.crew * 2} adults needed)`, 'nudge_family');
  if (coloniesAlive(w).length >= SPACE.max) add('max', 'there are colonies enough for now');
  if (coloniesAlive(w).some(c => c.state !== 'self-sufficient')) add('feet', 'a colony is still finding its feet');
  return out;
}
function colonyBlockers(w) { return colonyGaps(w).map(g => g.text) }       // plain reasons (empty when it can go)
function foundColony(w) {
  const S = SP(w), K = colonyCost(w), C = w.crowd, tier = colTier(w), body = colonyTarget(w); if (colonyBlockers(w).length) return null;
  w.econ.treasury -= K.coins; for (const k of ['food', 'wood', 'stone']) w.stock[k] -= K[k];
  C.adults -= SPACE.crew; C.n -= SPACE.crew;
  const name = SPACE_NAMES[(S.next - 1) % SPACE_NAMES.length] + (S.next > SPACE_NAMES.length ? ' ' + Math.ceil(S.next / SPACE_NAMES.length) : '');
  const c = { id: S.next++, name, day: w.day, year: w.year, pop: SPACE.crew, peak: SPACE.crew, suff: 0, full: 0, state: 'founding', sup: 1, lastSupply: w.day, loyalty: 1, lost: 0, sent: 0, log: [], body: S.body ? body : null, tier, disc: [], hist: [] }; colFresh(c, w.day);
  c.shape = ['street', 'land', 'ring'][hash2(w.seed | 0, c.id * 613 + 7) % 3]; c.ord = c.mods.slice(); S.colonies.push(c); S.launched++; { const spot = launchSpot(w); pushLaunch(w, 'colony', spot); c.at = { x: spot.x, y: spot.y } }
  w.emit('space', `A crew of ${SPACE.crew} lifts off from the launch site to found ${name} on ${c.body || 'another world'}.`, { cid: c.id, at: c.at, launch: true }); spaceLog(w, `${name} founded with ${SPACE.crew} people.`);
  if (typeof statCount === 'function') statCount(w, 'colony', 1, 'First off-world colony');
  return c;
}
/* ==========================================================================
   v0.54 (#327): the colony runs on real systems. Five of them (air, water, food, power, workshop), each with a level (one level feeds, warms or supplies 45 people), a state (running, broken, being repaired)
   and, now and then, a piece of work to raise the level. Building and mending cost parts: supply ships bring them from home (the village pays in coins and stone) until the workshop can make them. Each
   level above the first needs a colony technology, which the council picks (in Play the player may pick). People are still a count, but they now follow the systems: they grow while every life system
   covers them, and they die when air, water or power fails or the food runs out. Self-sufficiency is all five systems running and covering the people; it is a standing, not a finish line: a breakdown,
   an accident or growth beyond the systems can take it away again, and the days toward the victory start over. The rival runs the same rules, fed by its neighbour instead of by a village.
   ========================================================================== */
const COLSYS = ['air', 'water', 'food', 'power', 'work'];
const COLSYS_NAME = { air: 'Air', water: 'Water', food: 'Food', power: 'Power', work: 'Workshop' };
const COLSYS_BASE = { air: 1, water: 1, food: 0, power: 1, work: 0 };       // what the first crew brings: air, water and power run; there is no food system and no workshop yet
const COLTECH = [
  { id: 'hydro', name: 'Hydroponics', days: 75, up: { food: 2 } },
  { id: 'fab', name: 'Fabrication shop', days: 95, up: { work: 1 } },
  { id: 'recycle', name: 'Closed-loop recycling', days: 155, up: { air: 2, water: 2 } },
  { id: 'grid', name: 'Colony power grid', days: 175, up: { power: 2, work: 2 } },
  { id: 'biosphere', name: 'Sealed biosphere', days: 275, up: { air: 3, water: 3, food: 3 } },
  { id: 'fission', name: 'Fission reactor', days: 350, up: { power: 3, work: 3 } }
];
const COLTECH_BY = {}; for (const t of COLTECH) COLTECH_BY[t.id] = t;
const colKnown = (c, id) => !!(c.tk && c.tk[id]);
const colLvCap = (c, k) => { let m = COLSYS_BASE[k]; for (const t of COLTECH) if (colKnown(c, t.id) && t.up[k] > m) m = t.up[k]; return m };
const colCap = (c, k) => { const s = c.sys[k]; return s.lv > 0 && !s.brk ? s.lv * SPACE.cap : 0 };
const colCover = (c, k) => Math.min(1, colCap(c, k) / Math.max(1, c.pop));
/* standing is judged against a town of at least stand people (60), so a crew of 40 on first-level systems is not yet standing on its own */
const colStandCover = (c, k) => Math.min(1, colCap(c, k) / Math.max(c.pop, SPACE.standPop));
function colSuff(c) { let m = 1; for (const k of COLSYS) m = Math.min(m, colStandCover(c, k)); return m }
const colFxOn = (c, k) => typeof colFx === 'function' && colFx(c, k);
const colCost = (c, k, to) => Math.ceil(SPACE.buildParts[to - 1] * ((k === 'air' || k === 'water') && colFxOn(c, 'ice') ? 0.75 : 1));
const colLog = (c, w, text) => { c.log = c.log || []; c.log.unshift({ d: w.day, t: text }); if (c.log.length > 60) c.log.pop() };
/* a crew's kit and the colony's working books */
function colFresh(c, day) {
  c.sys = {}; for (const k of COLSYS) c.sys[k] = { lv: COLSYS_BASE[k], brk: 0, rep: 0 };
  c.mods = ['hab', 'air1', 'water1', 'power1']; c.parts = SPACE.startParts; c.fd = SPACE.startFood; c.tk = {}; c.tn = null; c.tp = null; c.tw = 0; c.bd = []; c.up = 0; c.dn = 0; c.ssEver = false; c.sentParts = 0; c.lastSupply = day; c.sup = 1; c.suff = 0;
  return c;
}
/* the modules a base shows, in the order they were raised: habitats for its people, then each system's levels (the layout of the colony map follows this list, so nothing moves when something is added) */
function colModsFrom(c) { const m = []; for (let i = 0; i < 1 + Math.floor((c.peak || c.pop || 0) / 32); i++) m.push('hab'); for (let lv = 1; lv <= 3; lv++) for (const k of COLSYS) if (c.sys[k].lv >= lv) m.push(k + lv); return m }
/* a colony from before v0.54 (one number for self-sufficiency) is read once into systems: a colony that stood alone has every system at the level its people need; one on its way has the food system and the workshop it had earned */
function colInit(w, c) {
  if (c.sys) return c;
  const s = c.suff || 0, L = clamp(Math.ceil((c.pop || SPACE.crew) / SPACE.cap), 1, 3); colFresh(c, w.day);
  if (s >= 1) { for (const k of COLSYS) c.sys[k].lv = L; for (const t of COLTECH) c.tk[t.id] = 1; c.up = 8; c.ssEver = true; c.suff = 1 }
  else { if (s >= 0.25) { c.sys.food.lv = 1; c.tk.hydro = 1 } if (s >= 0.5) { c.sys.work.lv = 1; c.tk.fab = 1 } }
  c.mods = colModsFrom(c); c.parts = s >= 0.5 ? 12 : 6; c.fd = Math.round(SPACE.foodUse * (c.pop || SPACE.crew) * 20); c.lastSupply = Math.min(w.day, c.lastSupply || w.day);
  return c;
}
/* the next piece of work the colony needs: the weakest system that is short of what its people need and may rise (a tech allows it, it is not broken or already under work) */
function colNextBuild(c) {
  const P = Math.max(c.pop * 1.12, SPACE.standPop); let best = null;
  for (const k of COLSYS) {
    const s = c.sys[k]; if (s.brk || c.bd.some(b => b.k === k)) continue; const to = s.lv + 1;
    if (to > 3 || to > colLvCap(c, k) || s.lv * SPACE.cap >= P) continue;
    if (!best || s.lv < best.lv) best = { k, to, lv: s.lv, cost: colCost(c, k, to) };
  }
  return best;
}
/* what the colony lacks, worst first, as plain reasons for its Concerns tab: [title, text] */
function colWorst(c) {
  let k0 = null, m = 2; for (const k of COLSYS) { const v = colStandCover(c, k); if (v < m) { m = v; k0 = k } } return m < 1 ? k0 : null;
}
/* the supply ship from home: food, and parts, as much as the village can pay for (coins and stone for parts) */
function colShip(w, c, say) {
  const K = SPACE, need = K.foodUse * c.pop, nb = colNextBuild(c), standing = c.state === 'self-sufficient';
  const broken = COLSYS.filter(k => c.sys[k].brk === 1).length, wantP = Math.max(0, Math.ceil((nb ? nb.cost : 0) + K.repairParts * broken + K.repairReserve - c.parts)), wantF = Math.max(0, Math.round(need * 24 - c.fd));
  if (standing && !wantP && wantF < need * 6) { c.lastSupply = w.day; return }
  const treasury = w.econ ? w.econ.treasury : 0;
  const parts = Math.max(0, Math.min(wantP, K.shipParts, Math.floor(treasury / K.partCoins), Math.floor(w.stock.stone / K.partStone))), food = Math.max(0, Math.min(wantF, K.shipFood, Math.floor(w.stock.food)));
  if (parts <= 0 && food <= 0 && (wantP > 0 || wantF > 0)) { if (c.sup) { c.sup = 0; say(`The supply ship for ${c.name} cannot go: the village cannot pay for it.`, true) } return }
  if (parts) { w.econ.treasury -= parts * K.partCoins; w.stock.stone -= parts * K.partStone }
  w.stock.food -= food; c.parts += parts; c.fd += food; c.sent += food; c.sentParts = (c.sentParts || 0) + parts; c.lastSupply = w.day; if (!c.sup) say(`Supply ships reach ${c.name} again.`, true); c.sup = 1;
}
/* one day of a colony's systems and people; X says who runs it: { home: bool (supply from the village), power (the rival's neighbour), tf (research speed), say(text, loud) } */
function colSim(w, c, X) {
  if (!c.mods) c.mods = colModsFrom(c); const K = SPACE, sy = c.sys, say = X.say, tube = colFxOn(c, 'cave'), metal = colFxOn(c, 'metal'), ice = colFxOn(c, 'ice'), wkOn = sy.work.lv > 0 && !sy.work.brk;
  // 1 the supply ship
  if (w.day - c.lastSupply >= K.resupplyEvery * (metal ? 1.5 : 1)) {
    if (X.home) colShip(w, c, say); else { c.parts += K.shipParts * 0.5 * X.power; c.fd = Math.max(c.fd, K.foodUse * c.pop * 24); c.lastSupply = w.day }
  }
  // 2 the workshop makes parts
  if (wkOn) c.parts += K.partsPer * sy.work.lv * (metal ? 1.5 : 1);
  // 3 mending: a broken system waits for parts, then a few days of work
  for (const k of COLSYS) {
    const s = sy[k];
    if (s.brk === 1 && c.parts >= K.repairParts) { c.parts -= K.repairParts; s.brk = 2; s.rep = Math.round(K.repairDays * (wkOn ? 0.7 : 1)) }
    else if (s.brk === 2 && --s.rep <= 0) { s.brk = 0; s.rep = 0; say(`${COLSYS_NAME[k]} is mended at ${c.name}.`, false) }
  }
  // 4 the work that raises a level
  for (let i = c.bd.length - 1; i >= 0; i--) { const b = c.bd[i]; if (--b.left <= 0) { sy[b.k].lv = b.to; c.bd.splice(i, 1); c.mods.push(b.k + b.to); say(`${COLSYS_NAME[b.k]} at ${c.name} is raised to level ${b.to}.`, true) } }
  const slots = 1 + (c.pop >= 70 ? 1 : 0) + (c.pop >= 105 ? 1 : 0);
  while (c.bd.length < slots) {
    const nb = colNextBuild(c); if (!nb || c.parts < nb.cost) break; c.parts -= nb.cost;
    const dur = Math.round((24 + 14 * nb.to) * (wkOn ? 0.8 : 1)); c.bd.push({ k: nb.k, to: nb.to, left: dur, tot: dur }); if (c.ord) c.ord.push(nb.k + nb.to); say(`Work begins on ${COLSYS_NAME[nb.k].toLowerCase()} level ${nb.to} at ${c.name}.`, false);
  }
  // 5 research: the council picks the next technology (in Play, the player may pick; if nobody does for a few days the council does)
  if (!c.tn) {
    let id = c.tp && !colKnown(c, c.tp) ? c.tp : null;
    if (!id) { const play = !!(w.play && w.play.on && X.home); if (!play || ++c.tw >= K.pickWait) { const t = COLTECH.find(t => !colKnown(c, t.id)); id = t ? t.id : null } }
    if (id) { c.tn = { id, left: Math.round(COLTECH_BY[id].days * (id === 'recycle' && ice ? 0.7 : 1)) }; c.tp = null; c.tw = 0; say(`${c.name} begins to study ${COLTECH_BY[id].name.toLowerCase()}.`, false) }
  }
  if (c.tn && colCap(c, 'power') > 0) {
    c.tn.left -= (0.6 + 0.4 * Math.min(1, c.pop / 60)) * (X.tf || 1);
    if (c.tn.left <= 0) { c.tk[c.tn.id] = 1; say(`${c.name} learns ${COLTECH_BY[c.tn.id].name.toLowerCase()}.`, true); c.tn = null }
  }
  // 6 wear: any running system may break down; the people suffer until it is mended
  for (const k of COLSYS) {
    const s = sy[k]; if (s.lv > 0 && !s.brk && w.r() < K.wear * s.lv * ((k === 'air' || k === 'water') && ice ? 0.6 : 1)) { s.brk = 1; say(`${COLSYS_NAME[k]} breaks down at ${c.name}${k === 'work' || k === 'food' ? '.' : ': the people are at risk until it is mended.'}`, true) }
  }
  // 7 food: the system feeds people first, the store covers a shortfall, and nothing left means hunger
  const need = K.foodUse * c.pop, out = colCap(c, 'food') * K.foodUse; let hungry = 0;
  if (out >= need) c.fd = Math.min(c.fd + (out - need) * 0.5, need * 30); else { c.fd -= need - out; if (c.fd < 0) { c.fd = 0; hungry = (need - out) / Math.max(need, 1e-9) } }
  // 8 people: they die when air, water or power fail, and starve when the food is gone; otherwise they grow towards what the weakest life system can carry
  const capG = Math.min(colCap(c, 'air'), colCap(c, 'water'), colCap(c, 'power'), Math.max(colCap(c, 'food'), c.fd > 0 ? K.cap : 0));
  const die = K.dieAir * (1 - colCover(c, 'air')) + K.dieWater * (1 - colCover(c, 'water')) + K.diePower * (1 - colCover(c, 'power')) + K.starve * hungry;
  if (die > 0) { const n = c.pop * die; c.pop -= n; c.lost += n } else if (c.pop < capG) c.pop += c.pop * K.grow * clamp((capG - c.pop) / (0.3 * capG), 0, 1);       // full speed until it nears what the systems carry, then slower
  c.peak = Math.max(c.peak, c.pop);
  while (c.mods.filter(m => m === 'hab').length < 1 + Math.floor(c.peak / 32)) { c.mods.push('hab'); if (c.ord) c.ord.push('hab') }       // one more habitat for every 32 people at its largest
  // 9 accidents: rarer once it stands, but never gone; they take people and may break or even destroy a part of the base
  if (w.day % K.hazardEvery === 0 && w.r() < K.hazard * K.tierRisk[c.tier || 0] * (1 - 0.5 * c.suff) * (c.sup > 0 ? 1 : 2) * (tube ? 0.55 : 1)) {
    const loss = Math.max(1, Math.round(c.pop * (K.hazardLoss[0] + w.r() * (K.hazardLoss[1] - K.hazardLoss[0])))); c.pop = Math.max(0, c.pop - loss); c.lost += loss;
    const run = COLSYS.filter(k => sy[k].lv > 0 && sy[k].brk === 0), hit = run.length && w.r() < 0.55 ? run[Math.floor(w.r() * run.length)] : null; let more = '';
    if (hit) { sy[hit].brk = 1; more = `, and ${COLSYS_NAME[hit].toLowerCase()} is wrecked`; if (sy[hit].lv > 1 && w.r() < 0.25) { sy[hit].lv--; more += ' for good: it is a level lower' } }
    say(`An accident at ${c.name} costs ${loss} lives${more}.`, true);
  }
  // 10 standing: all five systems covering the people, held for a while; lost again if it slips for longer
  c.suff = colSuff(c); if (c.suff >= 1) { c.up++; c.dn = 0 } else { c.dn++; c.up = 0 }
  if (c.state !== 'self-sufficient' && c.up >= K.standDays) { c.state = 'self-sufficient'; c.ssEver = true; say(`${c.name} can feed itself and keep itself breathing now: all five systems run, and no supply ships are needed.`, true) }
  else if (c.state === 'self-sufficient' && c.dn >= K.slipDays) { c.state = 'growing'; const k = colWorst(c); say(`${c.name} no longer stands on its own${k ? ': ' + COLSYS_NAME[k].toLowerCase() + ' falls short' : ''}.`, true) }
  else if (c.state === 'founding' && c.pop >= K.crew + 10) c.state = 'growing';
  // 11 independence
  if (c.ind === undefined && c.state === 'self-sufficient') c.ind = w.over && w.over.kind === 'victory' && w.over.colony === c.name ? 1 : 0;
  if (c.ind !== undefined && c.ind < 1) {
    const why = colLack(c);
    if (why) c.ind = Math.max(0, c.ind - 1 / K.ind.fall); else if (c.state === 'self-sufficient') c.ind = Math.min(1, c.ind + colRate(c));
  }
}
/* what holds independence back: the system that is down or short, 'store' when the food store is nearly empty, or null */
const colLack = c => colWorst(c) || (c.fd < SPACE.foodUse * c.pop * SPACE.ind.food ? 'store' : null);
/* how much the bar gains on a good day, and the years still to go at that pace */
const colRate = c => (0.7 + 0.3 * Math.min(1, c.fd / Math.max(1, SPACE.foodUse * c.pop * 20)) + 0.3 * Math.min(1, c.parts / 12)) / SPACE.ind.days;
const colYearsLeft = c => Math.max(1, Math.round((1 - (c.ind || 0)) / colRate(c) / 32));
/* one day of a colony */
function colonyDay(w, c) {
  const S = SP(w); colInit(w, c);
  if (typeof colonyDiscoverDay === 'function') colonyDiscoverDay(w, c);       // v0.50: the colony's own finds (colony.js): metal-rich ground makes parts and means fewer ships, ice makes air and water cheaper, a lava tube means fewer accidents
  const say = (t, loud) => { colLog(c, w, t); if (loud) w.emit('space', t, { cid: c.id }) };
  colSim(w, c, { home: true, say, tf: 1 + 0.25 * techFx(w, 'health') + (w.has('ai') ? 0.25 : 0) + (w.has('fusion') ? 0.15 : 0) });
  if (w.day % 8 === 0) { c.hist = c.hist || []; c.hist.push({ d: w.day, p: Math.round(c.pop), s: Math.round(c.suff * 100) }); if (c.hist.length > 80) c.hist.splice(0, c.hist.length - 80) }
  if (c.pop < SPACE.failBelow) {
    c.state = 'lost'; S.failed++; w.emit('space', `Contact with ${c.name} is lost. The colony has failed.`, { cid: c.id, failed: true }); spaceLog(w, `${c.name} failed.`); return;
  }
  if (w.day % 32 === 0) { const y = c.yr || (c.yr = []); y.push([w.year, Math.round(c.pop), +(c.ind || 0).toFixed(3), Math.round(c.fd)]); if (y.length > 400) y.shift() }       // one record a year, for the timeline
  if (c.ind >= 1 && !w.over) victory(w, c);
}
function victory(w, c) {
  const S = SP(w), first = !S.title; if (first) S.title = { by: 'you', day: w.day, year: w.year };
  const second = S.title.by === 'rival', rv = second ? S.title.name : null;
  S.mine = { day: w.day, year: w.year, second };
  w.over = { kind: 'victory', day: w.day, year: w.year, cid: c.id, colony: c.name, pop: Math.round(c.pop), founded: c.year, ack: false, second, rival: rv };
  w.emit('space', `${c.name} is independent, a civilization on another world, ${Math.round(c.pop)} people strong. ${second ? `The village is second to the stars, after ${rv}.` : 'The village is first to the stars.'}`, { kind: 'victory', cid: c.id, second });
  if (typeof statCount === 'function') { statCount(w, 'victory', 1, 'Off-world victory'); statCount(w, second ? 'second_stars' : 'first_stars', 1, second ? 'Second to the stars' : 'First to the stars') }
}
/* the neighbours' space race: the most advanced one may found a colony of its own once it knows every final technology */
function rivalDay(w) {
  const S = SP(w); if (S.rival || !w.neigh) return;
  for (const n of w.neigh) {
    if (n.colony || !n.knows || (n.space || 0) < FINAL_IDS.length) continue;
    if (n.spaceDay === undefined) { n.spaceDay = w.day; continue }
    if (w.day - n.spaceDay >= SPACE.rivalDelay) {
      const body = S.body || rivalBody(w, n);
      S.rival = colFresh({ name: n.name, day: w.day, year: w.year, nid: n.id, body, landed: true, pop: SPACE.crew, peak: SPACE.crew, suff: 0, full: 0, lost: 0, sent: 0, tries: 1, state: 'founding' }, w.day);
      w.emit('space', `${n.name} has founded a colony on ${body}. The space race has a rival.`, { nid: n.id, rival: true }); spaceLog(w, `${n.name} founded a colony.`); break
    }
  }
}
/* the world a rival goes to when the village has not chosen one yet: from the world's own numbers, no random draw */
function rivalBody(w, n) { const h = hash2(n.id * 131 + 7, (w.seed | 0) % 9973) % 100; return h < 55 ? BODIES[0] : h < 90 ? BODIES[1] : BODIES[2] }
/* v0.50 (#283): one day of the rival colony. v0.54: the same rules as the village's own (systems, parts, technologies, breakdowns), fed by the neighbour instead of a village, so the neighbour's strength is what sets its pace.
   Accidents are drawn like anyone's. If it fails it tries once more after a while. When it stands alone first, the title is theirs and the village is second to the stars. */
function rivalColonyDay(w) {
  const S = SP(w), R = S.rival; if (!R || R.state === 'won' || R.state === 'failed') return;
  if (R.pop === undefined) Object.assign(R, { body: R.body || S.body || BODIES[0], landed: true, pop: SPACE.crew, peak: SPACE.crew, suff: 0, full: 0, lost: 0, tries: 1, state: 'founding' });       // a rival from an older save
  if (R.state === 'retry') {
    if (w.day < R.retryDay) return;
    R.state = 'founding'; R.pop = R.peak = SPACE.crew; R.suff = 0; delete R.ind; R.tries = 2; R.lost = 0; colFresh(R, w.day);
    w.emit('space', `${R.name} has sent a second crew to found a colony on ${R.body}.`, { nid: R.nid, rival: true }); spaceLog(w, `${R.name} tried again.`); return;
  }
  colInit(w, R); R.sent = R.sent || 0;
  const n = (w.neigh || []).find(x => x.id === R.nid), power = clamp((n && n.strength != null ? n.strength : 20) / 40, 0.3, 1.5);
  colSim(w, R, { home: false, power, tf: 1.4 * (0.5 + 0.5 * power), say: () => { } });       // the neighbour's learning stands in for the village's own late technologies (1.4), and its strength speeds or slows it
  if (R.pop < SPACE.failBelow) {
    if (R.tries < 2) { R.state = 'retry'; R.retryDay = w.day + 160; w.emit('space', `The colony of ${R.name} has failed. They are said to be preparing another.`, { nid: R.nid, rival: true }) }
    else { R.state = 'failed'; w.emit('space', `The colony of ${R.name} has failed for good.`, { nid: R.nid, rival: true }) }
    spaceLog(w, `${R.name}'s colony failed.`); return;
  }
  if (R.ind >= 1) rivalWins(w, R);
}
function rivalWins(w, R) {
  const S = SP(w); R.state = 'won'; R.wonDay = w.day; R.wonYear = w.year;
  if (!S.title) {
    S.title = { by: 'rival', name: R.name, day: w.day, year: w.year };
    w.emit('space', `${R.name}'s colony is a self-sustaining civilization on ${R.body}, ${Math.round(R.pop)} people strong. ${R.name} is first to the stars.${S.colonies.some(c => c.state !== 'lost') ? ' The village\'s own colony can still become independent, second.' : ''}`, { kind: 'rivalwin', nid: R.nid }); spaceLog(w, `${R.name} is first to the stars.`);
    if (typeof statCount === 'function') statCount(w, 'rival_first', 1, 'Rival first to the stars');
  } else w.emit('space', `The colony of ${R.name} is independent too, ${Math.round(R.pop)} people strong.`, { nid: R.nid, rival: true });
}
function spaceDay(w) {
  if (!w.tech) return; if (w.has('rocketry')) missionDay(w);
  if (w.day % 10 === 0) rivalDay(w);          // v0.50: the race goes on whether or not the village has reached the stars
  rivalColonyDay(w);
  if (!w.has('spaceflight')) return;          // nothing else to do before the space age
  const S = SP(w);
  for (const c of S.colonies) if (c.state !== 'lost') colonyDay(w, c);
  // the decision: the council weighs founding a colony whenever it can, and asks again after a while if it declined
  if (S.pending && w.day - (S.pendingDay || 0) > 60) S.pending = false;      // an unanswered question lapses
  if (w.day >= S.nextTry && w.day % 4 === 0 && !S.pending && !colonyBlockers(w).length) {
    S.nextTry = w.day + SPACE.retryDays; S.pending = true; S.pendingDay = w.day; S.asked++;
    ask(w, { kind: 'space', topic: `The launch site is ready and the stores can bear it. Shall the village send ${SPACE.crew} people to found a colony on ${S.body ? colonyTarget(w) : 'another world'}? It will cost ${colonyCost(w).coins} coins, ${colonyCost(w).food} food, ${colonyCost(w).wood} wood and ${colonyCost(w).stone} stone, and supply ships must follow until the colony can feed itself. Until then it may fail.`, default: 'found',
      options: [{ id: 'found', text: 'Found a colony' }, { id: 'wait', text: 'Wait: the village is not ready' }],
      apply: (cid, sp, reason, src) => { S.pending = false; if (cid === 'found') { const c = foundColony(w); if (c) recordDecision(w, `to found a colony on another world (${c.name}).`, sp, src) } else recordDecision(w, 'to wait before founding an off-world colony.', sp, src); w.gov.nextMeeting = w.day + 4 } });
  }
}
