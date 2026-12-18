// v0.53 (#317, #318): ferries and railways: planning, timetable, route-finding, riding, saves
const { loadSim, loadCheckpoint } = require('./lib'); const S = loadSim('World,CFG,TERR,hillDay,HILL,lkPlanFerry,lkPlanRail,lkIndex,lkState,lkNext,lkLeg,lkAt,lkBoard,lkRide,lkRouteLen,LKS,serializeWorld,deserializeWorld,placeBuilding,lkCost,lkLook,ferryLook,trainLook');
let fail = 0, pass = 0; const ok = (x, m) => { if (x) pass++; else { fail++; console.log('FAIL', m) } };
const w = loadCheckpoint(S, 'late_y105'), W = S.CFG.W; w.stock.wood = 900; w.stock.stone = 900;
// 1. a ferry is planned across real water, between two stretches of land
ok(S.lkPlanFerry(w), 'a crossing is found'); const F = S.LKS(w)[0]; ok(F && F.kind === 'ferry', 'it is a ferry');
const tile = i => ({ x: i % W, y: (i / W) | 0 }); ok(F.path[0] === F.a && F.path[F.path.length - 1] === F.b, 'the path runs from one landing to the other');
ok(F.path.slice(1, -1).every(i => w.terr[i] <= S.TERR.SHALLOW), 'every tile between the landings is water'); ok(w.terr[F.a] >= S.TERR.SAND && w.terr[F.b] >= S.TERR.SAND, 'both landings are on land');
ok(w.stock.wood < 900 && w.stock.stone < 900, 'it costs wood and stone');
// not open yet: no step for route-finding; open: a step each way
ok(!w._fx, 'a ferry still being built is not a step yet'); F.ready = w.day; S.lkIndex(w); ok(w._fx && w._fx.get(F.a)[0].to === F.b && w._fx.get(F.b)[0].to === F.a, 'open: one step each way');
ok(w._fx.get(F.a)[0].cost > 5 && w._fx.get(F.a)[0].cost < 120, 'the step costs a wait and a ride: ' + w._fx.get(F.a)[0].cost.toFixed(1));
// 2. the timetable: pure function of the tick
const leg = S.lkLeg(w, F), P = 2 * (leg + 80); let seenA = false, seenB = false, moves = 0; for (let t = 0; t < P; t += 5) { const s = S.lkState(w, F, t, 0); if (s.s === 0 && !s.moving) seenA = true; if (s.s === 1 && !s.moving) seenB = true; if (s.moving) moves++ }
ok(seenA && seenB && moves > 10, 'the boat docks at both ends and sails between');
for (const side of [0, 1]) { const dep = S.lkNext(w, F, side, 12345); const before = S.lkState(w, F, dep, 0), after = S.lkState(w, F, dep + 3, 0); ok(dep >= 12345 && dep - 12345 <= P, 'next departure is within one period'); ok(side === 0 ? after.moving === 1 && before.s < 0.02 : after.moving === -1 && before.s > 0.98, 'a boat leaves end ' + side + ' at that tick') }
ok(S.lkAt(F, 0).x === F.a % W + 0.5 && S.lkAt(F, 1).y === ((F.b / W) | 0) + 0.5, 'the end points are the landings');
// 3. route-finding takes the ferry when it saves a long walk
{ const a = tile(F.a), start = F.a, goal = F.b; w._nodes = 0; const b = tile(goal), p = w.search(a.x, a.y, (x, y) => x === b.x && y === b.y, 500); ok(p && p[p.length - 1] === goal && p.length <= 3, 'the path from landing A to landing B is one step: ' + (p ? p.length : 'none')); ok(S.lkRouteLen(w, p, start) > p.length + 3, 'a route over the ferry counts the ride in tiles: ' + (p ? S.lkRouteLen(w, p, start).toFixed(1) : '')) }
// 4. a villager waits, rides, and steps off on the far side
{ const v = w.vills.find(x => x.alive && x.age > 20); v.x = F.a % W + 0.5; v.y = ((F.a / W) | 0) + 0.5; v.path = [F.b]; v.cur = { type: 'go' }; const e = w._fx.get(F.a)[0]; S.lkBoard(v, e); ok(v.ride && /Waiting/.test(v.label), 'he waits at the landing'); const dep = v.ride.dep, dur = v.ride.dur;
  let seenWater = false; const steps = dep - w.tick + dur + 5; for (let t = 0; t < steps; t++) { w.tick++; S.lkRide(v); if (v.ride && w.tick > dep + 5 && !w.walkable(v.ty * W + v.tx)) seenWater = true; if (!v.ride) break }
  ok(seenWater, 'during the ride he is out on the water'); ok(!v.ride && Math.floor(v.x) === F.b % W && Math.floor(v.y) === ((F.b / W) | 0), 'and steps off at the far landing'); ok(v.path.length === 0, 'the step is used up') }
// 5. saves keep the links and rebuild the steps
{ const d = JSON.parse(JSON.stringify(S.serializeWorld(w))); ok(d.links && d.links.length === 1 && !d.links[0]._geo, 'the save holds the link without derived data'); const w2 = S.deserializeWorld(d); ok(S.LKS(w2).length === 1 && w2._fx && w2._fx.size === 2, 'a loaded game has the link and its steps'); ok(w2._lkT.has(F.a), 'and keeps the landing ground reserved') }
// 6. nothing is built on the landing
{ ok(w._lkT.has(F.a) && w._lkT.has(F.b), 'landing tiles are reserved') }
// 7. rail: stations, 45-degree turns, a tunnel record
{ for (const L of S.LKS(w)) L.ready = w.day; S.lkIndex(w); const had = S.LKS(w).length; const r = S.lkPlanRail(w); ok(r, 'a railway is planned'); if (r) { const R = S.LKS(w)[had]; ok(R.ends.every(e => e.dir[1] > 0), 'the track runs along the front (south) of both stations ' + JSON.stringify(R.ends.map(e => [e.x, e.y, e.dir])) + ' ' + R.a + ' ' + R.b); ok(R.kind === 'rail' && R.path.length > 20, 'with a long path: ' + R.path.length);
    let sharp = 0; for (let i = 2; i < R.path.length; i++) { const p0 = tile(R.path[i - 2]), p1 = tile(R.path[i - 1]), p2 = tile(R.path[i]); const a1 = Math.atan2(p1.y - p0.y, p1.x - p0.x), a2 = Math.atan2(p2.y - p1.y, p2.x - p1.x); let d = Math.abs(a2 - a1); if (d > Math.PI) d = 2 * Math.PI - d; if (d > Math.PI / 4 + 0.01) sharp++ }
    ok(sharp === 0, 'the track never turns more than 45 degrees at a time: ' + sharp); ok(R.path.every(i => w.terr[i] > S.TERR.SHALLOW), 'and keeps to land'); ok(R.ends.length === 2 && R.ends[0].w === 5, 'with two stations');
    R.ready = w.day; S.lkIndex(w); ok(S.lkCost(w, R) > 0 && S.lkLook(w, R) === S.trainLook(w), 'a train look by age: ' + S.lkLook(w, R)) } }
// 8. hill works: placed on hill ground, spaced, saved, and their ground kept free
{ const w3 = loadCheckpoint(S, 'late_y242'); for (let k = 0; k < 8; k++) { w3.tick += 19 * 1200; S.hillDay(w3) } const H = w3.hill && w3.hill.works || []; ok(H.length >= 2, 'hill works appear in a late city: ' + H.map(q => q.kind).join(','));
  ok(H.every(q => { for (let dy = 0; dy < q.h; dy++) for (let dx = 0; dx < q.w; dx++) { const t = w3.terr[(q.y + dy) * W + q.x + dx]; if (q.kind === 'reservoir' ? t > S.TERR.GRASS : t < S.TERR.ROCK) return false } return true }), 'on the right ground');
  ok(H.every(q => w3._lkT.has(q.y * W + q.x)), 'their ground is reserved');
  const d3 = JSON.parse(JSON.stringify(S.serializeWorld(w3))); const w4 = S.deserializeWorld(d3); ok(w4.hill && w4.hill.works.length === H.length && w4._lkT.has(H[0].y * W + H[0].x), 'saved and loaded');
  const w5 = loadCheckpoint(S, 'late_y242'); for (const k in S.HILL) S.HILL[k].pop = 1e9; for (let k = 0; k < 4; k++) { w5.tick += 19 * 1200; S.hillDay(w5) } ok(!w5.hill || w5.hill.works.length === 0, 'a small village has none') }
const e = [...w.dbg.errors.values()]; ok(e.length === 0, 'no faults: ' + e.map(x => x.where + ' ' + x.msg).join(';'));
console.log(fail ? 'FAILED ' + fail : 'links passed ' + pass); process.exit(fail ? 1 : 0);
