'use strict';
/* v0.50 (#222): the colony's map is a pure function of seed, body and colony number; it has a landing spot, finds and room to grow; finds come over time and have small effects */
const { loadSim, loadCheckpoint } = require('./lib');
const S = loadSim('World,CFG,TECHS,SPACE,SP,COL,colonyGen,T_CRATER,colonyMap,colonyLayout,colonyStage,colonyDiscoverDay,colFx,colBodyKey,foundColony,colonyDay,spaceDay,serializeWorld,deserializeWorld,T_PLAIN');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m) } };
ok(S.colBodyKey('the Moon') === 'moon' && S.colBodyKey('Mars') === 'mars' && S.colBodyKey('a moon of the outer planets') === 'ice' && S.colBodyKey(null) === 'moon', 'body names map to the three looks');
for (const key of ['mars', 'moon', 'ice']) for (const seed of [1, 305494358, 831177131, 77]) {
  const a = S.colonyGen(seed, key, 1), b = S.colonyGen(seed, key, 1), c2 = S.colonyGen(seed, key, 2);
  ok(Buffer.from(a.ter).equals(Buffer.from(b.ter)) && JSON.stringify(a.sites) === JSON.stringify(b.sites) && JSON.stringify(a.slots) === JSON.stringify(b.slots), key + ' ' + seed + ': same inputs, same map');
  ok(!Buffer.from(a.ter).equals(Buffer.from(c2.ter)), key + ' ' + seed + ': another colony, another map');
  ok(a.ter[a.spot.y * S.COL.W + a.spot.x] === 0, key + ' ' + seed + ': the landing spot is open ground');
  ok(a.sites.length === 5 && ['ice', 'cave', 'metal', 'relic'].every(k => a.sites.some(s => s.k === k)), key + ' ' + seed + ': every find has a place (' + a.sites.map(s => s.k).join() + ')');
  ok(a.slots.length === 72 && a.slots.every(s => s.x >= 3 && s.y >= 3 && s.x < S.COL.W - 3 && s.y < S.COL.H - 3), key + ' ' + seed + ': room for 72 structures');
  const open = a.slots.filter((s, i) => i === 0 || a.ter[s.y * S.COL.W + s.x] === 0).length; ok(open >= 60, key + ' ' + seed + ': slots stand on open ground: ' + open);
}
/* v0.50 (#304) the new look's rules: every find and both bases can be reached on foot, the bases stand on open ground, the canyon has narrow natural crossings, and each landmark has its own place from the seed */
{ const { W, H } = S.COL, reach = M => { const seen = new Uint8Array(W * H), q = [M.spot.y * W + M.spot.x]; seen[q[0]] = 1; for (let i = 0; i < q.length; i++) { const p = q[i], x = p % W, y = (p / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx; if (!seen[j] && (M.ter[j] === 0 || M.ter[j] === S.T_CRATER)) { seen[j] = 1; q.push(j) } } } return seen };
  let t0 = Date.now(), n = 0, fl = 0;
  for (const key of ['mars', 'moon', 'ice']) for (const seed of [1, 5, 77, 9, 123456, 305494358, 831177131, 99999]) for (const id of [1, 2, 3]) {
    const M = S.colonyGen(seed, key, id), seen = reach(M); n++; const tag = key + ' ' + seed + '/' + id;
    ok(M.sites.every(s => seen[s.y * W + s.x]), tag + ': every find can be reached on foot'); ok(seen[M.rivalSpot.y * W + M.rivalSpot.x], tag + ': so can the rival\'s base');
    for (const [nm, p] of [['the landing spot', M.spot], ['the rival\'s spot', M.rivalSpot]]) { let clear = true; for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (M.ter[(p.y + y) * W + p.x + x] !== 0) clear = false; ok(clear, tag + ': ' + nm + ' is open ground') }
    ok(Math.hypot(M.spot.x - M.rivalSpot.x, M.spot.y - M.rivalSpot.y) >= 28, tag + ': the two bases are far apart');
    if (M.canyon) { ok(M.canyon.gaps.length >= 3, tag + ': the canyon has crossings'); const C = M.canyon; for (const g of C.gaps) { const x = Math.floor(g); if (x < 1 || x > W - 2) continue; const cy = C.y0 + 3 * Math.sin((x + 0.5) / 7 + C.p1) + 2 * Math.sin((x + 0.5) / 3.1 + C.p2); for (let y = 0; y < H; y++) if (Math.abs(y + 0.5 - cy) <= 2.6 && M.ter[y * W + x] !== 0) { fl++; break } } }
    if (key === 'mars') { const V = M.volcano; ok(!!V, tag + ': Mars has its volcano'); if (V) { let inside = 0, wrong = 0, moved = 0; for (let i = 0; i < W * H; i++) { const x = i % W, y = (i / W) | 0, d = Math.hypot((x + 0.5 - V.x) / V.rx, (y + 0.5 - V.y) / V.ry); if (d <= 1) { inside++; if (M.ter[i] !== 2 || M.terPre[i] !== 0) wrong++ } else if (M.ter[i] !== M.terPre[i]) moved++ } ok(inside > 40 && wrong === 0 && moved === 0, tag + ': the volcano covers open ground only and changes nothing outside itself (' + inside + ' tiles)'); ok(M.slots.every(s => Math.hypot((s.x + 0.5 - V.x) / V.rx, (s.y + 0.5 - V.y) / V.ry) > 1) && M.sites.every(s => Math.hypot((s.x + 0.5 - V.x) / V.rx, (s.y + 0.5 - V.y) / V.ry) > 1), tag + ': no find or build slot stands on the volcano') } } else ok(!M.volcano, tag + ': only Mars has a volcano');
    if (key === 'mars') ok(M.craters.length >= 4 && M.craters.every(c => c.r >= 1.5), tag + ': craters are there'); if (key === 'moon') ok(M.craters.some(c => c.sig), tag + ': the Moon has its bright crater'); if (key === 'ice') ok(M.geysers.length >= 2, tag + ': the ice moon has geysers');
  }
  ok(fl === 0, 'every canyon crossing is open ground across the whole canyon: ' + fl + ' blocked'); const ms = (Date.now() - t0) / n; ok(ms < 400, 'a map takes well under 0.4 s to make: ' + ms.toFixed(0) + ' ms');
  /* landmarks keep their places: this pins today's maps, so a change that reshuffles them (for example by putting a new kind of landmark before the old ones in a shared sequence) fails here and has to be deliberate */
  const h32 = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return (h >>> 0).toString(16) };
  const pin = (key, seed, id) => { const M = S.colonyGen(seed, key, id); return h32(JSON.stringify([M.craters.map(c => [c.x.toFixed(2), c.y.toFixed(2), c.r.toFixed(2)]), M.sites, M.rivalSpot, M.canyon ? M.canyon.gaps.map(g => g.toFixed(2)) : 0])) };
  const GOLD = {"mars":"bf883d05","moon":"e3ce309a","ice":"994d6921"}; for (const [k, sd, id] of [['mars', 777, 1], ['moon', 777, 1], ['ice', 777, 1]]) ok(pin(k, sd, id) === GOLD[k], 'the ' + k + ' map of seed 777 is unchanged: ' + pin(k, sd, id));
}
/* the layout follows the record and never shrinks with it: bigger records, more structures */
{ const mk = (pop, suff, peak, disc) => ({ pop, peak, suff, state: suff >= 1 ? 'self-sufficient' : 'growing', disc: disc || [] }), L = S.colonyLayout;
  ok(L(mk(40, 0, 40)).hubs === 1 && L(mk(40, 0, 40)).domes >= 2, 'a young base: one hub, a few domes'); ok(L(mk(130, 1, 130)).hubs >= 3 && L(mk(130, 1, 130)).domes > L(mk(40, 0, 40)).domes && L(mk(130, 1, 130)).green > 0, 'a big base has more of everything, and greenhouses');
  ok(L(mk(20, 0.5, 130)).hubs === L(mk(130, 0.5, 130)).hubs, 'a colony that lost people keeps what it built'); ok(L(mk(50, 0.4, 50, [{ k: 'metal' }])).rig === true, 'a metal find shows a rig');
  ok(S.colonyStage(mk(40, 0, 40)) === 0 && S.colonyStage(mk(60, 0.5, 60)) === 1 && S.colonyStage(mk(80, 1, 80)) === 2 && S.colonyStage(mk(130, 1, 130)) === 3 && S.colonyStage({ pop: 0, state: 'lost', suff: 0 }) === 0, 'the colour scheme follows the stage'); }
/* a real colony: it picks up its body, finds things now and then, and keeps them in the save */
{ const w = loadCheckpoint(S, 'late_y105'), t = w.tech; for (const id of ['spaceflight', 'orbit', 'fusion', 'ai', 'offworld']) t.known[id] = 1; w.proj.done.launchsite = true; S.SP(w).m.probe = { day: 1, year: 1, tick: 1 }; S.SP(w).body = 'Mars'; w.econ.treasury = 20000; w.stock.food = 90000; w.stock.wood = 20000; w.stock.stone = 20000;
  const c = S.foundColony(w); ok(c && c.body === 'Mars', 'the colony records the world it went to'); let d = 0; while (!w.over && d++ < 3000 && c.state !== 'lost' && (c.disc || []).length < 5) { w.tick += 1200; S.spaceDay(w) }
  ok((c.disc || []).length >= 1, 'finds come: ' + (c.disc || []).length + ' in ' + d + ' days'); ok(new Set(c.disc.map(x => x.i)).size === c.disc.length, 'each find only once');
  const w2 = S.deserializeWorld(JSON.parse(JSON.stringify(S.serializeWorld(w)))), c2 = w2.space.colonies.find(x => x.id === c.id); ok(c2 && JSON.stringify(c2.disc) === JSON.stringify(c.disc) && c2.body === 'Mars', 'finds and body are saved');
  ok(S.colFx({ disc: [{ k: 'ice' }] }, 'ice') && !S.colFx({ disc: [] }, 'ice') && !S.colFx({}, 'cave'), 'effects read the record safely'); ok(JSON.stringify(c).length < 6000, 'the record stays small: ' + JSON.stringify(c).length + ' bytes'); }
console.log(fails ? fails + ' failed' : 'colony_map ok'); process.exit(fails ? 1 : 0);
