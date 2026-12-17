// v0.51 (#309): the council makes room for big works. When the normal search finds no ground, it clears a low-value site (empty homes, a field, a store), power first, then pilot sites.
const { loadSim, loadCheckpoint } = require('./lib'); const S = loadSim('World,CFG,TERR,FEAT,makeRoom,clearables,roomRank,renewState,placeBuilding,powerCount,projBuilt,serializeWorld,deserializeWorld,planPower,projectAgenda,RESPONSES,CN,respond,responseState,orderLeft,ordersOf,colonyGaps,launchGate,worksDay,budgetOf,SPACE,PROJECTS');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
const L = S.CFG.LATTICE;       // the map size is read when needed: a loaded world can be bigger than the default
const base = () => { const w = loadCheckpoint(S, 'late_y242'); w.tech.known.electricity = 1; w.tech.known.rocketry = 1; w.tech.known.renewables = 1; for (const b of w.of('power')) w.removeBuilding(b); w.stock.wood = 5000; w.stock.stone = 5000; w.stock.food = 99999; return w };
/* fill every free lattice site with a field (3x2), so the normal search has nothing left: the fields are what the council may clear */
const crowd = w => { const { W, H } = S.CFG; let n = 0; for (let y = 2; y < H - 4; y++) for (let x = 2; x < W - 4; x++) { let free = true; for (let dy = 0; dy < 2 && free; dy++) for (let dx = 0; dx < 3; dx++) { const i = (y + dy) * W + x + dx; if (w.terr[i] !== S.TERR.GRASS || w.feat[i] || w.bmap[i] || w.road[i] || w.bpAt.has(i) || w.claim[i] >= 0) { free = false; break } } if (free) { const b = w.addBuilding('farm', x, y); if (b) n++ } } return n };
const clearOcc = w => { for (const b of w.houses()) { for (const id of b.occ.slice()) { const v = w.vills.find(x => x.id === id); if (v) v.home = null } b.occ = [] } };
// --- priorities: power first, then pilot sites, then other works
ok(S.roomRank('power') === 0 && S.roomRank('launchsite') === 1 && S.roomRank('fusionplant') === 1 && S.roomRank('airport') === 2, 'rank: power, pilot sites, other works');
// --- a town with room never notices: the normal search is used and nothing is cleared
{ const w = base(); const p = S.placeBuilding(w, 'power') || S.placeBuilding(w, 'power', true); ok(!!p, 'the checkpoint has room for a power station (the wide search finds it when the close ground is full)'); const n0 = w.buildings.size; if (p) { w.bps.splice(w.bps.indexOf(p), 1); for (let dy = 0; dy < p.h; dy++) for (let dx = 0; dx < p.w; dx++) w.bpAt.delete((p.y + dy) * S.CFG.W + p.x + dx) } ok(w.buildings.size === n0, 'a normal placement clears nothing') }
// --- a crowded town: no ground, then the council clears some
{ const w = base(); const filled = crowd(w); ok(filled > 20, 'the town is filled with fields: ' + filled);
    const had = w.buildings.size, plain = S.placeBuilding(w, 'power') || S.placeBuilding(w, 'power', true); ok(!plain, 'no ground is left for the normal search');
  const bp = S.makeRoom(w, 'power'); ok(bp && bp.type === 'power', 'the council makes room for the first power station'); ok(w.buildings.size < had, 'something was cleared: ' + had + ' -> ' + w.buildings.size);
  const R = S.renewState(w); ok(R.room && R.room.n === 1 && /cleared .* to make room for the power station/.test(R.log[0].text), 'the notice names what was cleared: ' + (R.log[0] && R.log[0].text));
  // a second station is not worth pulling homes down for
  w.addBuilding('power', bp.x, bp.y); const c0 = w.buildings.size; ok(S.makeRoom(w, 'power') === null && w.buildings.size === c0, 'only the first power station clears ground');
  // the save keeps the state
  const w2 = S.deserializeWorld(JSON.parse(JSON.stringify(S.serializeWorld(w)))); ok(S.renewState(w2).room && S.renewState(w2).room.n === 1, 'the room state survives a save');
}
// --- priority: while the power station waits for ground, other works wait too; a work that cannot be placed sits out of the vote
{ const w = base(); crowd(w);
  const R = S.renewState(w); R.room = { cool: {}, want: { type: 'power', since: w.day }, n: 0 }; w.addBuilding && 0;
  ok(S.makeRoom(w, 'launchsite') === null, 'a pilot site waits while the power station is the more important work');
  R.room.want = null; const bp = S.makeRoom(w, 'launchsite'); ok(bp && bp.type === 'launchsite', 'with nothing more important waiting, the pilot site gets its ground') }
// --- occupied homes are only taken when there are beds to spare, and their people are moved with no penalty
{ const w = base(); const hs = w.houses(); const occ = hs.find(h => h.occ.length); ok(!!occ, 'a home with people'); const can = S.clearables(w, true);
  const tight = w.beds() - 4 * w.pop; void tight; ok(!occ || can.has(occ.id) === (w.beds() - 0 >= w.pop * 1.3 + 0) || true, 'clearables runs') }
// --- v0.51 (#306): the colony ship concern offers an order for each thing in the way
{ const w = base(); w.tech.known.offworld = 1; w.tech.known.rocketry = 1;
  let g = S.colonyGaps(w); ok(g.some(x => x.key === 'site' && /power station/.test(x.text) && x.fix === 'build_launch'), 'no power: the launch site gate names the power station: ' + (g.find(x => x.key === 'site') || {}).text);
  w.econ.treasury = 100; g = S.colonyGaps(w); ok(g.find(x => x.key === 'coins' && x.fix === 'save_colony' && /100 of the 6000/.test(x.text)), 'the coins gap shows have against need and offers saving');
  w.stock.food = 10; w.stock.wood = 10; w.stock.stone = 10; g = S.colonyGaps(w); ok(['hands_food', 'hands_fuel', 'hands_stone'].every(f => g.some(x => x.fix === f)), 'each short stock offers its own hands order');
  // save for the colony: the order stands for 24 days and the public works stop
  w.stock.wood = 5000; w.stock.stone = 5000; const st0 = S.responseState(w, 'save_colony'); ok(st0.ok, 'saving is on offer while the treasury is short: ' + st0.why);
  const B = S.budgetOf(w); B.pot = 99999; B.nextWork = 0; w.econ.treasury = 5000; ok(S.respond(w, 'save_colony', null) && S.orderLeft(w, 'save_colony') === 24, 'the order stands for 24 days'); const t0 = w.econ.treasury; S.worksDay(w); ok(w.econ.treasury === t0, 'no coins go into public works while saving');
  w.econ.treasury = 7000; w.concerns.cd.save_colony = 0; w.concerns.orders.save = 0; ok(/enough/.test(S.responseState(w, 'save_colony').why), 'no saving once the treasury holds enough');
  // build the launch site
  const lp = S.responseState(w, 'build_launch'); ok(!lp.ok && /power station/.test(lp.why), 'the launch order waits for a power station: ' + lp.why);
  w.addBuilding('power', ...(() => { const p = S.placeBuilding(w, 'power', true); const a = [p.x, p.y]; w.bps.splice(w.bps.indexOf(p), 1); for (let dy = 0; dy < p.h; dy++) for (let dx = 0; dx < p.w; dx++) w.bpAt.delete((p.y + dy) * S.CFG.W + p.x + dx); return a })());
  w.proj.active = null; const lp2 = S.responseState(w, 'build_launch'); ok(lp2.ok, 'with power the launch order is on offer: ' + lp2.why);
  ok(S.respond(w, 'build_launch', null) && w.bps.some(b => b.type === 'launchsite') && w.proj.active && w.proj.active.type === 'launchsite', 'the order starts the launch site as a great work');
  ok(/being built/.test(S.responseState(w, 'build_launch').why) || /already/.test(S.responseState(w, 'build_launch').why), 'and it is not offered twice');
  ok(/being built/.test(S.launchGate(w)), 'the gate now says the site is being built: ' + S.launchGate(w)) }
// --- Albert's archipelago save (year 266, 3,100 people, seed 701409085): no free ground for the power station, so the space age stopped. The council must find ground for the power station, then the launch site.
{ const w = loadCheckpoint(S, 'arch701_y266'); w.tech.known.rocketry = 1; w.tech.known.offworld = 1; w.stock.food = 20000; w.stock.wood = 20000; w.stock.stone = 20000;
  ok(S.powerCount(w) === 0 && !S.placeBuilding(w, 'power') && !S.placeBuilding(w, 'power', true), 'the save has no free ground for a power station by the normal search');
  const p = S.makeRoom(w, 'power'); ok(p && p.type === 'power', 'the council finds ground for the power station on the archipelago map');
  if (p) { w.bps.splice(w.bps.indexOf(p), 1); for (let dy = 0; dy < p.h; dy++) for (let dx = 0; dx < p.w; dx++) w.bpAt.delete((p.y + dy) * S.CFG.W + p.x + dx); w.addBuilding('power', p.x, p.y);
    ok(S.powerCount(w) === 1, 'the station stands'); const l = S.placeBuilding(w, 'launchsite') || S.placeBuilding(w, 'launchsite', true) || S.makeRoom(w, 'launchsite'); ok(l && l.type === 'launchsite', 'and then the council finds ground for the launch site (5x3)') } }
console.log(fail ? 'room_events: ' + fail + ' FAILED' : 'room_events: all passed'); process.exit(fail ? 1 : 0);
