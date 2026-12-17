/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   space.js — v0.44 (#153) the space layer: off-world colonies and the hard victory.
   Once the village knows off-world settlement and has a launch site, the council may send a colony: a founding party, taken from the crowd, and a stock of supplies. A colony is a light
   record in w.space.colonies (the same shape as an outpost where it helps: name, pop, stage, loyalty), not a second simulation. It lives on supplies from home until it can feed itself:
   its self-sufficiency (0 to 1) grows with time, with its own people and with the village's technology, and it can lose people to accidents until then. A colony that reaches enough
   people with full self-sufficiency, and holds it for a while, is a self-sustaining off-world civilization: the village has won (w.over.kind 'victory'; the player may carry on).
   Neighbours have a space-progress counter (n.space, in tech.js) and may found a colony of their own. v0.50 (#283): that rival colony is a real one, with the same win rule, driven by the neighbour's own strength (no supply
   from home to run short of, accidents like anyone's, one more try after a failure); whoever stands alone first holds the title (w.space.title); the other is second to the stars. It never touches the village: news and a base on the colony map.
   No random numbers outside w.r(); everything is plain data, saved with the world.
   ========================================================================== */
const SPACE = {
  crew: 40, max: 3, cost: { coins: 6000, food: 2500, wood: 2500, stone: 1500 }, resupplyEvery: 16, supplyFood: 40, supplyFoodPer: 0.6,
  win: { pop: 120, days: 64 },        // people, and days spent fully self-sufficient
  grow: 0.0018, suff: 0.0016, starve: 0.004,         // daily growth of the colony's people, and of its self-sufficiency while supplied
  hazardEvery: 32, hazard: 0.07, hazardLoss: [0.15, 0.35], failBelow: 8,
  rivalDelay: 300, retryDays: 40, states: ['founding', 'growing', 'self-sufficient']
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
function colonyGaps(w) {
  const out = [], K = SPACE.cost, S = SP(w), add = (key, text, fix) => out.push({ key, text, fix: fix || null });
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
  const S = SP(w), K = SPACE.cost, C = w.crowd; if (colonyBlockers(w).length) return null;
  w.econ.treasury -= K.coins; for (const k of ['food', 'wood', 'stone']) w.stock[k] -= K[k];
  C.adults -= SPACE.crew; C.n -= SPACE.crew;
  const name = SPACE_NAMES[(S.next - 1) % SPACE_NAMES.length] + (S.next > SPACE_NAMES.length ? ' ' + Math.ceil(S.next / SPACE_NAMES.length) : '');
  const c = { id: S.next++, name, day: w.day, year: w.year, pop: SPACE.crew, peak: SPACE.crew, suff: 0, full: 0, state: 'founding', sup: 1, lastSupply: w.day, loyalty: 1, lost: 0, sent: 0, log: [], body: S.body || null, disc: [], hist: [] };
  S.colonies.push(c); S.launched++; { const spot = launchSpot(w); pushLaunch(w, 'colony', spot); c.at = { x: spot.x, y: spot.y } }
  w.emit('space', `A crew of ${SPACE.crew} lifts off from the launch site to found ${name} on ${S.body || 'another world'}.`, { cid: c.id, at: c.at, launch: true }); spaceLog(w, `${name} founded with ${SPACE.crew} people.`);
  if (typeof statCount === 'function') statCount(w, 'colony', 1, 'First off-world colony');
  return c;
}
/* one day of a colony */
function colonyDay(w, c) {
  const S = SP(w), metal = typeof colFx === 'function' && colFx(c, 'metal'), icy = typeof colFx === 'function' && colFx(c, 'ice'), tube = typeof colFx === 'function' && colFx(c, 'cave');
  // v0.50: the colony's own finds (colony.js): metal-rich ground means fewer supply ships, ice a quicker road to feeding itself, a lava tube fewer accidents
  if (typeof colonyDiscoverDay === 'function') colonyDiscoverDay(w, c);
  if (w.day % 8 === 0) { c.hist = c.hist || []; c.hist.push({ d: w.day, p: Math.round(c.pop), s: Math.round(c.suff * 100) }); if (c.hist.length > 80) c.hist.splice(0, c.hist.length - 80) }
  // resupply from home: food, and a little of everything, until the colony feeds itself
  if (c.suff < 1 && w.day - c.lastSupply >= SPACE.resupplyEvery * (metal ? 1.5 : 1)) {
    const need = Math.round((SPACE.supplyFood + SPACE.supplyFoodPer * c.pop) * (metal ? 0.8 : 1));
    if (w.stock.food >= need) { w.stock.food -= need; c.lastSupply = w.day; c.sent += need; c.sup = 1 } else c.sup = Math.max(0, c.sup - 0.34);
  }
  const fed = c.suff >= 1 ? 1 : c.sup > 0 ? 1 : 0.15, tf = 1 + 0.25 * techFx(w, 'health') + (w.has('ai') ? 0.25 : 0) + (w.has('fusion') ? 0.15 : 0);
  c.suff = Math.min(1, c.suff + SPACE.suff * fed * tf * (icy ? 1.25 : 1) * (0.6 + 0.4 * Math.min(1, c.pop / 60)));
  const g = fed < 1 ? -SPACE.starve : SPACE.grow * (0.4 + 0.6 * c.suff); c.pop += c.pop * g; c.peak = Math.max(c.peak, c.pop);       // no supply ships and not yet self-sufficient: the colony starves
  if (c.suff >= 1 && c.state !== 'self-sufficient') { c.state = 'self-sufficient'; w.emit('space', `${c.name} can feed itself now: no more supply ships are needed.`, { cid: c.id }); spaceLog(w, `${c.name} is self-sufficient.`) }
  else if (c.state === 'founding' && c.pop >= SPACE.crew + 10) c.state = 'growing';
  // accidents: until it stands alone a colony is fragile; losing people is part of the story
  if (w.day % SPACE.hazardEvery === 0 && c.suff < 1) {
    if (w.r() < SPACE.hazard * (1 - 0.6 * c.suff) * (c.sup > 0 ? 1 : 2.5) * (tube ? 0.55 : 1)) {
      const loss = Math.max(1, Math.round(c.pop * (SPACE.hazardLoss[0] + w.r() * (SPACE.hazardLoss[1] - SPACE.hazardLoss[0])))); c.pop = Math.max(0, c.pop - loss); c.lost += loss;
      w.emit('space', `An accident at ${c.name} costs ${loss} lives.`, { cid: c.id, loss }); spaceLog(w, `${loss} lost at ${c.name}.`);
    }
  }
  if (c.pop < SPACE.failBelow) {
    c.state = 'lost'; S.failed++; w.emit('space', `Contact with ${c.name} is lost. The colony has failed.`, { cid: c.id, failed: true }); spaceLog(w, `${c.name} failed.`); return;
  }
  // the victory: enough people, fully self-sufficient, for long enough
  if (c.suff >= 1 && c.pop >= SPACE.win.pop) { c.full = (c.full || 0) + 1; if (c.full >= SPACE.win.days && !w.over) victory(w, c) } else if (c.suff < 1) c.full = 0;
}
function victory(w, c) {
  const S = SP(w), first = !S.title; if (first) S.title = { by: 'you', day: w.day, year: w.year };
  const second = S.title.by === 'rival', rv = second ? S.title.name : null;
  S.mine = { day: w.day, year: w.year, second };
  w.over = { kind: 'victory', day: w.day, year: w.year, colony: c.name, pop: Math.round(c.pop), founded: c.year, ack: false, second, rival: rv };
  w.emit('space', `${c.name} is a self-sustaining civilization on another world, ${Math.round(c.pop)} people strong. ${second ? `The village is second to the stars, after ${rv}.` : 'The village is first to the stars.'}`, { kind: 'victory', cid: c.id, second });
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
      S.rival = { name: n.name, day: w.day, year: w.year, nid: n.id, body, landed: true, pop: SPACE.crew, peak: SPACE.crew, suff: 0, full: 0, lost: 0, tries: 1, state: 'founding' };
      w.emit('space', `${n.name} has founded a colony on ${body}. The space race has a rival.`, { nid: n.id, rival: true }); spaceLog(w, `${n.name} founded a colony.`); break
    }
  }
}
/* the world a rival goes to when the village has not chosen one yet: from the world's own numbers, no random draw */
function rivalBody(w, n) { const h = hash2(n.id * 131 + 7, (w.seed | 0) % 9973) % 100; return h < 55 ? BODIES[0] : h < 90 ? BODIES[1] : BODIES[2] }
/* v0.50 (#283): one day of the rival colony. Same growth and win rule as the village's own, fed by the neighbour (so it never runs short of supplies); the neighbour's strength is what sets its pace.
   Accidents are drawn like anyone's. If it fails it tries once more after a while. When it stands alone first, the title is theirs and the village is second to the stars. */
function rivalColonyDay(w) {
  const S = SP(w), R = S.rival; if (!R || R.state === 'won' || R.state === 'failed') return;
  if (R.pop === undefined) Object.assign(R, { body: R.body || S.body || BODIES[0], landed: true, pop: SPACE.crew, peak: SPACE.crew, suff: 0, full: 0, lost: 0, tries: 1, state: 'founding' });       // a rival from an older save
  if (R.state === 'retry') {
    if (w.day < R.retryDay) return;
    R.state = 'founding'; R.pop = R.peak = SPACE.crew; R.suff = 0; R.full = 0; R.tries = 2;
    w.emit('space', `${R.name} has sent a second crew to found a colony on ${R.body}.`, { nid: R.nid, rival: true }); spaceLog(w, `${R.name} tried again.`); return;
  }
  const n = (w.neigh || []).find(x => x.id === R.nid), power = clamp((n && n.strength != null ? n.strength : 20) / 40, 0.3, 1.5), tf = 1 + 0.45 * power;
  R.suff = Math.min(1, R.suff + SPACE.suff * tf * (0.6 + 0.4 * Math.min(1, R.pop / 60)));
  R.pop += R.pop * SPACE.grow * (0.4 + 0.6 * R.suff); R.peak = Math.max(R.peak, R.pop);
  if (R.suff >= 1 && R.state !== 'self-sufficient') R.state = 'self-sufficient'; else if (R.state === 'founding' && R.pop >= SPACE.crew + 10) R.state = 'growing';
  if (w.day % SPACE.hazardEvery === 0 && R.suff < 1 && w.r() < SPACE.hazard * (1 - 0.6 * R.suff)) {
    const loss = Math.max(1, Math.round(R.pop * (SPACE.hazardLoss[0] + w.r() * (SPACE.hazardLoss[1] - SPACE.hazardLoss[0])))); R.pop = Math.max(0, R.pop - loss); R.lost += loss;
  }
  if (R.pop < SPACE.failBelow) {
    if (R.tries < 2) { R.state = 'retry'; R.retryDay = w.day + 160; w.emit('space', `The colony of ${R.name} has failed. They are said to be preparing another.`, { nid: R.nid, rival: true }) }
    else { R.state = 'failed'; w.emit('space', `The colony of ${R.name} has failed for good.`, { nid: R.nid, rival: true }) }
    spaceLog(w, `${R.name}'s colony failed.`); return;
  }
  if (R.suff >= 1 && R.pop >= SPACE.win.pop) { R.full = (R.full || 0) + 1; if (R.full >= SPACE.win.days) rivalWins(w, R) } else if (R.suff < 1) R.full = 0;
}
function rivalWins(w, R) {
  const S = SP(w); R.state = 'won'; R.wonDay = w.day; R.wonYear = w.year;
  if (!S.title) {
    S.title = { by: 'rival', name: R.name, day: w.day, year: w.year };
    w.emit('space', `${R.name}'s colony is a self-sustaining civilization on ${R.body}, ${Math.round(R.pop)} people strong. ${R.name} is first to the stars.${S.colonies.some(c => c.state !== 'lost') ? ' The village\'s own colony can still stand alone, second.' : ''}`, { kind: 'rivalwin', nid: R.nid }); spaceLog(w, `${R.name} is first to the stars.`);
    if (typeof statCount === 'function') statCount(w, 'rival_first', 1, 'Rival first to the stars');
  } else w.emit('space', `The colony of ${R.name} now stands alone too, ${Math.round(R.pop)} people strong.`, { nid: R.nid, rival: true });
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
    ask(w, { kind: 'space', topic: `The launch site is ready and the stores can bear it. Shall the village send ${SPACE.crew} people to found a colony on another world? It will cost ${SPACE.cost.coins} coins, ${SPACE.cost.food} food, ${SPACE.cost.wood} wood and ${SPACE.cost.stone} stone, and supply ships must follow until the colony can feed itself. Until then it may fail.`, default: 'found',
      options: [{ id: 'found', text: 'Found a colony' }, { id: 'wait', text: 'Wait: the village is not ready' }],
      apply: (cid, sp, reason, src) => { S.pending = false; if (cid === 'found') { const c = foundColony(w); if (c) recordDecision(w, `to found a colony on another world (${c.name}).`, sp, src) } else recordDecision(w, 'to wait before founding an off-world colony.', sp, src); w.gov.nextMeeting = w.day + 4 } });
  }
}
