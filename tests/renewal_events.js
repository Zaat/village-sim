// v0.41 A city that keeps changing: homes due by age and condition are rebuilt (look and age renewed), a worn quarter is redeveloped through the design ledger, workshops leave the dearest ground, empty homes are reclaimed in decline, save round trip, determinism
const { loadSim, loadCheckpoint } = require('./lib'); const S = loadSim('World,CFG,serializeWorld,deserializeWorld,RENEW,renewState,renewDay,renewText,houseDue,houseWear,wearMap,districtsView,designState,designScore,designDay,designDecide,projectCtx,projectChoices,applyProject,commission,styleNow,autoOn,playSet,playOf,lvAt,landValueDay,placeBuilding');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
const CP = process.argv[2] || 'cont351_y26', days = (w, n) => { for (let i = 0; i < 1200 * n; i++) w.step() };
const fresh = () => { const w = loadCheckpoint(S, CP); w.stock.wood = 800; w.stock.stone = 800; w.stock.food = w.pop * 20; return w };
// --- age and condition decide what is due
const w = fresh(); const hs = w.houses(); const h0 = hs.find(h => !h.heritage && !h.cabin); ok(!!h0, 'a house to test');
h0.built = w.day - 1; h0.hp = h0.maxHp; ok(!S.houseDue(w, h0), 'a new sound home is not due');
h0.built = w.day - 2 * S.RENEW.life[h0.style || 0]; ok(S.houseDue(w, h0), 'a home far past its life is due');
h0.built = w.day - 1; h0.hp = h0.maxHp * 0.3; ok(S.houseDue(w, h0), 'a badly worn home is due whatever its age'); h0.hp = h0.maxHp; h0.heritage = true; h0.built = w.day - 999; ok(!S.houseDue(w, h0), 'a heritage home is kept'); h0.heritage = false;
// --- a due home is rebuilt: the plan is on the board, then the home starts its life again
const w2 = fresh(); const R2 = S.renewState(w2); const t = w2.houses().filter(h => !h.heritage && !h.cabin).slice(0, 3); for (const h of t) { h.built = w2.day - 3 * S.RENEW.life[h.style || 0]; h.hp = h.maxHp * 0.5 }
R2.next = 0; w2.day % 2 && (w2.tick += 1200); const n0 = R2.n.rebuilt; S.renewDay(w2); ok(R2.n.rebuilt === n0 + 1 && w2.bps.some(b => b.type === 'upgrade' && b.renew), 'a rebuild is planned: ' + R2.n.rebuilt);
const bp = w2.bps.find(b => b.renew), target = w2.buildings.get(bp.target), builtOld = target.built; ok(bp.fromStyle === (target.style || 0) && bp.toStyle >= bp.fromStyle, 'a rebuild never goes down in style');
const A = w2.houses().length; days(w2, 6); ok(w2.houses().length >= A, 'a rebuild never loses a home');
const done = !w2.bps.some(b => b.id === bp.id); if (done) { const nb = w2.buildings.get(bp.target); ok(nb.built > builtOld && nb.renewed === 1, 'a rebuilt home starts again: built day ' + nb.built) } else console.log('note: rebuild still under way after 6 days');
// --- a quarter in redevelopment goes first, through the design ledger
const w3 = fresh(); const D = S.designState(w3); if (!D.style) { D.style = 'grid'; D.since = w3.day; D.pop0 = w3.pop } S.designScore(w3); const V = S.districtsView(w3); const d = V.list.find(x => x.homes >= 8); ok(!!d, 'a district to test');
for (const h of w3.houses()) if (Math.floor(h.x / 16) === d.gx && Math.floor(h.y / 16) === d.gy && !h.heritage && !h.cabin) { h.built = w3.day - 3 * S.RENEW.life[h.style || 0]; h.hp = h.maxHp * 0.45 } w3._wear = null;
const wm0 = S.wearMap(w3).get(d.key); ok(wm0 && wm0.due >= S.RENEW.quarterMin && wm0.share > 0.5, 'the worn quarter shows: ' + JSON.stringify(wm0));
const cx = S.projectCtx(w3, d); ok(cx.red && cx.red.due >= 3, 'redevelopment is on offer'); ok(S.projectChoices(w3, d, cx).some(o => o.id === 'redevelop'), 'the choice is listed');
const b0 = D.beauty[d.key]; S.designScore(w3); ok(D.beauty[d.key] <= (b0 === undefined ? 100 : b0), 'worn homes drag the beauty score down');
const r = S.applyProject(w3, d, 'redevelop', cx, () => {}); ok(r && r.kind === 'redevelop' && S.renewState(w3).q[d.key].left >= 3, 'the project is started and the quarter marked'); const R3 = S.renewState(w3);
const r0 = R3.n.rebuilt; for (let i = 0; i < 60 && S.renewState(w3).q[d.key]; i++) { R3.next = 0; w3.stock.wood = 800; w3.stock.stone = 800; w3.stock.food = w3.pop * 20; S.renewDay(w3); for (const b of w3.bps.filter(b => b.renew)) w3.complete(b); w3.tick += 2400 } S.renewDay(w3);
ok(R3.n.rebuilt - r0 >= 3, 'the quarter is rebuilt home by home: ' + (R3.n.rebuilt - r0)); ok(!R3.q[d.key] && R3.n.quarters >= 1, 'the quarter is marked finished'); ok(S.renewText(w3).includes('rebuilt'), 'the card says what was done');
// --- the design plan is looked at again after many years
const w4 = fresh(); const D4 = S.designState(w4); D4.style = 'organic'; D4.since = w4.day - 400; D4.pop0 = w4.pop; D4.next = 0; D4.looked = 0; const dec0 = w4.gov.decisions.length; S.designDay(w4);
ok(w4.gov.decisions.length > dec0 || D4.next > w4.day, 'the council looks again at an old plan');
// --- rezoning: a workshop in the dearest ground is moved out, the old one only goes when the new one stands
const w5 = fresh(); const R5 = S.renewState(w5); const ws = w5.of('workshop'); ok(ws.length >= 1, 'the town has a workshop'); S.landValueDay(w5); const lv0 = S.lvAt, vmax = w5.city.vmax, dearB = ws[0];
S.lvAt = (w, x, y) => (x === dearB.x && y === dearB.y) ? vmax * 0.9 : vmax * 0.2; R5.next = 0; R5.nextMove = 0; w5.stock.wood = 900; w5.day % 2 && (w5.tick += 1200); S.renewDay(w5);
ok(R5.moves.length === 1 && w5.bps.some(b => b.id === R5.moves[0].bp), 'a move is planned: a new workshop is marked on cheaper ground'); ok(w5.buildings.has(dearB.id), 'the old workshop stays until the new one stands');
if (R5.moves.length) { const m = R5.moves[0]; w5.complete(w5.bps.find(b => b.id === m.bp)); R5.next = 0; w5.tick += 2400; S.renewDay(w5); ok(!w5.buildings.has(dearB.id) && R5.n.moved === 1 && R5.moves.length === 0, 'the old workshop is taken down once the new one stands') }
S.lvAt = lv0;
// --- v0.45 (#195): a field in the dear middle of a grown town is given up for one at the edge (never in a lean year, never with fewer than four fields)
{ const w7 = fresh(), R7 = S.renewState(w7), fs = w7.of('farm'); ok(fs.length >= S.RENEW.farmMin, 'the town has fields: ' + fs.length); S.landValueDay(w7); const lv1 = S.lvAt, vmax7 = w7.city.vmax, dearF = fs[0];
  S.lvAt = (w, x, y) => (x === dearF.x && y === dearF.y) ? vmax7 * 0.9 : vmax7 * 0.2; w7.stock.food = 1; R7.next = 0; R7.nextMove = 0; w7.stock.wood = 900; w7.day % 2 && (w7.tick += 1200); S.renewDay(w7); ok(R7.moves.length === 0, 'no field moves in a lean year');
  w7.stock.food = w7.pop * 20; R7.next = 0; R7.nextMove = 0; w7.tick += 2400; S.renewDay(w7); const mv = R7.moves.find(m => m.type === 'farm'); ok(!!mv && w7.bps.some(b => b.id === mv.bp), 'a move is planned: a new field is marked on cheaper ground'); ok(w7.buildings.has(dearF.id), 'the old field stays until the new one stands');
  if (mv) { w7.complete(w7.bps.find(b => b.id === mv.bp)); R7.next = 0; w7.tick += 2400; S.renewDay(w7); ok(!w7.buildings.has(dearF.id), 'the old field is taken down once the new one stands') } S.lvAt = lv1 }
// --- decline and reclaim
const w6 = fresh(); const R6 = S.renewState(w6); R6.peak = Math.round(w6.pop * 1.8); const empty = w6.houses().filter(h => !h.occ.length && !h.heritage); for (const h of empty.slice(0, 12)) { R6.empty[h.id] = w6.day - 200; h.hp = h.maxHp * 0.3 }
w6.crowd.n = Math.round(w6.crowd.n * 0.45); const bedsBefore = w6.beds(), hb = w6.houses().length; for (let i = 0; i < 20; i++) { R6.next = 0; w6.day % 2 && (w6.tick += 1200); S.renewDay(w6); w6.tick += 2400 }
ok(w6.houses().length < hb && R6.n.reclaimed > 0, 'in decline the empty worn homes are pulled down: ' + R6.n.reclaimed); ok(w6.beds() >= w6.pop * S.RENEW.keepBeds - 1, 'never below the beds the people need');
const w7 = fresh(); const R7 = S.renewState(w7); R7.peak = w7.pop; for (const h of w7.houses().filter(h => !h.occ.length).slice(0, 5)) { R7.empty[h.id] = w7.day - 200; h.hp = h.maxHp * 0.3 } const hb7 = w7.houses().length; for (let i = 0; i < 10; i++) { R7.next = 0; w7.day % 2 && (w7.tick += 1200); S.renewDay(w7); w7.tick += 2400 } ok(R7.n.reclaimed === 0 && w7.houses().length >= hb7 - 0, 'a growing town reclaims nothing');
// --- save round trip, old saves, determinism
const back = S.deserializeWorld(JSON.parse(JSON.stringify(S.serializeWorld(w3)))); ok(JSON.stringify(back.renew) === JSON.stringify(w3.renew), 'renewal survives a save');
const w8 = fresh(); S.renewState(w8).next = 0; w8.day % 2 && (w8.tick += 1200); const bp8 = (() => { for (const h of w8.houses()) h.built = w8.day - 3 * S.RENEW.life[h.style || 0]; S.renewDay(w8); return w8.bps.find(b => b.renew) })(); if (bp8) { const b2 = S.deserializeWorld(JSON.parse(JSON.stringify(S.serializeWorld(w8)))); const q = b2.bps.find(b => b.renew); ok(q && q.fromStyle === bp8.fromStyle && q.toStyle === bp8.toStyle, 'a rebuild in progress survives a save') }
const old = loadCheckpoint(S, CP); delete old.renew; days(old, 3); ok(!!old.renew || old.pop < S.RENEW.minPop, 'a save from before v0.41 gets renewal state');
const a = loadCheckpoint(S, CP), c = loadCheckpoint(S, CP); days(a, 4); days(c, 4); ok(JSON.stringify(a.renew) === JSON.stringify(c.renew) && a.houses().length === c.houses().length, 'same renewal after the same days');
console.log(fail ? fail + ' failed' : 'renewal_events: all passed'); process.exit(fail ? 1 : 0);
