// v0.50 (#299) and v0.51 (#303): when the home island is full, the island colony goes to the best island: big and near beats small and near, the next one is tried if the best cannot be settled; no hard limit, only a practical floor of 60 tiles
const L = require('./lib'); const S = L.loadSim('World,CFG,deserializeWorld,siteRead,isleDay,isleHam,regionAt,homeRegion,cityState,placeFunnel,landRegions,islandWeight');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m) } };
ok(S.islandWeight(40) === 0 && S.islandWeight(59) === 0 && S.islandWeight(60) > 0 && S.islandWeight(197) > 0 && S.islandWeight(299) > 0, 'only the practical floor (60 tiles) rules an island out; a small island still counts, for little');
ok(S.islandWeight(1500) > S.islandWeight(500) && S.islandWeight(500) > S.islandWeight(300) && S.islandWeight(300) > S.islandWeight(100) && S.islandWeight(1e6) <= 1.5, 'a bigger island counts for more, up to a limit');
const mk = () => L.loadCheckpoint(S, 'a12h0_y24');
const outpostOn = (w, region, id) => { const R = S.landRegions(w), { W, H } = S.CFG; let best = null, bg = 0; for (let y = 4; y < H - 4; y += 3) for (let x = 4; x < W - 4; x += 3) { if (R.label[y * W + x] !== region) continue; const sr = S.siteRead(w, x, y); if (sr.grass > bg) { bg = sr.grass; best = { x, y } } }
  return best && bg >= 45 ? { id, name: 'Test ' + id, x: best.x, y: best.y, role: 'farm', mode: 'sea', state: 'active', pop: 12, loyalty: 0.7, day: w.day - 40, fate: '' } : null };
const ready = w => { const C = S.cityState(w); w.stock.wood = Math.max(w.stock.wood, 300); w.stock.food = Math.max(w.stock.food, w.pop + 300); w.noRoom = w.day; C.nextIsle = 0; return C };
{ const w = mk(), R = S.landRegions(w), home = S.homeRegion(w), regs = R.sizes.map((n, i) => [i, n]).filter(x => x[0] && x[0] !== home && x[1] >= 150).sort((a, b) => a[1] - b[1]);
  const islet = regs.find(x => x[1] < 300), big = regs[regs.length - 1]; ok(islet && big && big[1] >= 300, 'the map has an islet and a real island: ' + JSON.stringify(regs));
  const o1 = outpostOn(w, islet[0], 901), o2 = outpostOn(w, big[0], 902); ok(o1 && o2, 'an outpost on each');
  w.out.list.push(o1, o2);       // the islet outpost is first in the list: the old rule would take it
  const C = ready(w); S.isleDay(w); const h = C.hamlets.find(h => S.isleHam(w, h));
  ok(!!h && S.regionAt(w, h.x, h.y) === big[0], 'the colony goes to the big island, not the islet (region ' + (h && S.regionAt(w, h.x, h.y)) + ' of ' + big[0] + ')'); ok(o1.state === 'active', 'the islet outpost stays an outpost'); }
{ const w = mk(), R = S.landRegions(w), home = S.homeRegion(w), islet = R.sizes.map((n, i) => [i, n]).find(x => x[0] && x[0] !== home && x[1] >= 150 && x[1] < 300); const o = outpostOn(w, islet[0], 903); w.out.list.push(o);
  const C = ready(w); S.isleDay(w); ok(C.hamlets.some(h => S.isleHam(w, h)), 'with only a small island to go to, the colony still goes there (no hard limit)'); }
console.log(`isle_choice: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
