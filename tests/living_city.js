// v0.59 The living city: fields leave by need, offices by demand, shops, farmsteads, room for services, the nature reserve, jobs for the whole town, save round trip
const { loadSim, loadCheckpoint } = require('./lib'); const S = loadSim('CFG,serializeWorld,deserializeWorld,LIVE,liveState,fieldsLeave,fieldsNeeded,fieldsSpare,farmsWanted,officesDay,officeDemand,officeDesks,isOffice,desksIn,bedsOf,homeBeds,landValueDay,homesPlenty,emptyHomeGoes,steadSpot,steadShare,steadFx,fieldMean,reserveDay,reserveOf,inReserve,gatherReach,placeBuilding,townFields,JOB_FIELDS,busStops,svcWanted,SERVICES,svcName,clearables,renewState,houseDue,FEAT,isAbandoned,grownUps,planServices');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
const w = loadCheckpoint(S, 'late_y105'); S.landValueDay(w); const N0 = w.of('farm').length, day = n => { w.tick += 1200 * n };
// fields
ok(S.fieldsSpare(w) > 80, 'the late city has far more fields than it needs: ' + N0 + ' for ' + S.fieldsNeeded(w));
while (w.season === 1) day(8); for (const f of w.of('farm')) f.state = 0; w.bps = w.bps.filter(b => b.type !== 'farm'); const st = S.liveState(w), food = w.stock.food;
w.stock.food = w.pop; st.next = 0; S.fieldsLeave(w); ok(w.of('farm').length === N0, 'no field is given up in a lean year'); w.stock.food = food;
const tall = w.of('house').filter(h => (h.style || 0) >= 5), near = () => w.of('farm').filter(f => tall.some(h => Math.hypot(h.x - f.x, h.y - f.y) < 6)).length, n0 = near();
st.next = 0; S.fieldsLeave(w); const n1 = w.of('farm').length; ok(n1 < N0 && n1 >= S.fieldsNeeded(w), 'fields are given up, never below the need: ' + N0 + ' to ' + n1); ok(n0 - near() >= (N0 - n1) * 0.7, 'the ones among the towers go first');
for (let i = 0; i < 60; i++) { st.next = 0; S.fieldsLeave(w) } ok(w.of('farm').length >= S.fieldsNeeded(w), 'however often it is asked, the reserve stays: ' + w.of('farm').length);
{ const f = w.of('farm')[0]; f.state = 1; const id = f.id; for (let i = 0; i < 20; i++) { st.next = 0; S.fieldsLeave(w) } ok(w.buildings.has(id), 'a standing crop is not ploughed under'); f.state = 0 }
// offices
const D = S.officeDemand(w); ok(D > 100 && D < S.grownUps(w) * 0.3, 'an information age city wants desks: ' + D); const beds0 = w.beds(), homes0 = w.houses().length;
for (let i = 0; i < 40; i++) { st.nextOff = 0; S.officesDay(w) } const off = w.of('house').filter(S.isOffice); ok(off.length >= 2 && S.officeDesks(w) >= D - 40 && S.officeDesks(w) <= D * 1.6 + 60, 'towers become offices until the demand is met: ' + off.length + ', ' + S.officeDesks(w));
ok(off.every(b => S.bedsOf(b) === 0 && S.homeBeds(b) > 0 && !b.occ.length && !S.isAbandoned(b)), 'an office sleeps nobody and is not an empty home'); ok(w.beds() < beds0 && w.houses().length === homes0 - off.length, 'offices are not counted among the homes'); ok(w.beds() >= w.pop * S.LIVE.bedsKeep * 0.95, 'the people keep enough beds');
{ const L = S.deserializeWorld(JSON.parse(JSON.stringify(S.serializeWorld(w)))); ok(L.of('house').filter(S.isOffice).length === off.length && L.beds() === w.beds(), 'a save keeps the offices') }
{ const known = w.tech.known; w.tech.known = {}; ok(S.officeDemand(w) === 0, 'no desks before the telegraph'); for (let i = 0; i < 40; i++) { st.nextOff = 0; S.officesDay(w) } ok(w.of('house').filter(S.isOffice).length <= 1, 'without demand they become homes again'); w.tech.known = known }
// homes
ok(S.homesPlenty(w), 'the city has far more beds than people'); { const h = w.houses().find(h => !h.occ.length && (h.style || 0) < 5 && !h.cabin && !h.heritage) || w.houses().find(h => !h.occ.length); const s0 = h.style; h.style = 2; st.nextHome = 0; ok(S.emptyHomeGoes(w, h) && !w.buildings.has(h.id), 'a worn low house nobody lives in is pulled down'); void s0 }
// who may be cleared
{ const c = S.clearables(w, false), hs = [...c.keys()].map(id => w.buildings.get(id)).filter(b => b.type === 'house'); ok(hs.every(b => S.houseDue(w, b)), 'for a shop or a school only worn-out homes may go: ' + hs.length); const u = S.clearables(w, true); let lo = 99; for (const [id, v] of u) { const b = w.buildings.get(id); if (b.type === 'house' && !S.houseDue(w, b)) lo = Math.min(lo, v) } ok(lo >= 9, 'a healthy home is the last choice even for a power station: ' + lo) }
// shops and services find room
{ const w2 = loadCheckpoint(S, 'late_y105'); for (let i = 0; i < 1200 * 26; i++) w2.step(); const n = t => w2.of(t).length + w2.bps.filter(b => b.type === t).length; ok(n('shops') >= 8, 'shops open in a full city: ' + n('shops')); ok(n('shops') <= S.SERVICES.shops.max, 'never more than the limit'); ok(w2.dbg.total === 0, 'no errors ' + [...w2.dbg.errors.values()].map(e => e.msg));
  const T = S.townFields(w2), sum = Object.values(T).reduce((a, b) => a + b, 0); ok(S.JOB_FIELDS.every(f => T[f] >= 0) && sum > 1000 && sum < S.grownUps(w2) * 1.05, 'the jobs add up to the working people: ' + sum + ' of ' + S.grownUps(w2)); ok(T['Shops and offices'] > T['Land'], 'more people sell and write than plough: ' + T['Shops and offices'] + ', ' + T['Land']); ok(S.busStops(w2).length >= 3, 'a bus line has stops') }
ok(S.svcName({ type: 'shops', era: 2 }) !== S.svcName({ type: 'shops', era: 10 }), 'shops have a name for each age');
// farmsteads
{ const p = S.steadSpot(w); ok(!!p, 'there is a block of fields for a farmstead'); const m0 = S.fieldMean(w); w._svcTarget = p; const bp = S.placeBuilding(w, 'farmstead', true); w._svcTarget = null; ok(!!bp, 'it finds a place among the fields'); if (bp) { w.complete(bp); ok(S.steadShare(w) > 0 && S.fieldMean(w) > m0, 'the fields around it give more') } }
// the reserve
{ w.tech.known.ecology = w.day; st.nextRes = 0; S.reserveDay(w); const Q = S.reserveOf(w); ok(!!Q, 'a reserve is set aside'); if (Q) { const R = S.gatherReach(w, 'wood'); ok(R.list.every(e => { const i = Array.isArray(e) ? e[1] : e; return !S.inReserve(w, i % S.CFG.W, (i / S.CFG.W) | 0) }), 'nobody fells there'); const L = S.deserializeWorld(JSON.parse(JSON.stringify(S.serializeWorld(w)))); ok(S.reserveOf(L) && S.reserveOf(L).name === Q.name, 'a save keeps the reserve') } }
// a small village is left alone
{ const v = loadCheckpoint(S, 'def777_d110'), a = v.of('farm').length; for (let i = 0; i < 9; i++) S.fieldsLeave(v); ok(v.of('farm').length === a && S.officeDemand(v) === 0 && !S.homesPlenty(v), 'a village keeps its fields and homes') }
console.log(fail ? 'FAILED ' + fail : 'living_city passed'); process.exit(fail ? 1 : 0);
