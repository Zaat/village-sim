// v0.53 (#343, #337): a firm gap between services of one kind, and the next one goes to the weakest quarter
const { loadSim } = require('./lib'); const c = loadSim('World,CFG,SERVICES,placeBuilding,svcTooClose,svcWeakest,SVC_GAP,uncoveredHomes,planServices');
let fail = 0, pass = 0; const ok = (x, m) => { if (x) pass++; else { fail++; console.log('FAIL', m) } };
// the target is the middle of the block holding the most people out of reach, not the middle of all of them
{ const mk = (x, y, n) => ({ x, y, occ: new Array(n).fill(0) });
  const unc = [mk(10, 10, 3), mk(12, 11, 3), mk(14, 12, 2), mk(11, 14, 3), mk(100, 100, 2), mk(104, 98, 1)];
  const t = c.svcWeakest(null, unc); ok(t.x < 20 && t.y < 20, 'target is in the big cluster: ' + JSON.stringify(t));
  const t2 = c.svcWeakest(null, [mk(30, 30, 2), mk(31, 30, 2), mk(80, 80, 2), mk(80, 81, 2)]); ok(t2.x < 40, 'a tie goes to the block with the lower key: ' + JSON.stringify(t2)) }
// five fire watches placed one after another keep their distance
{ const w = new c.World(321, { map: 'continent' }); for (let i = 0; i < 1200 * 8; i++) w.step();
  const gap = c.SERVICES.firestation.rad * c.SVC_GAP, got = [];
  for (let k = 0; k < 5; k++) {
    w.stock.wood = 999; w.stock.stone = 999; w._svcGap = k ? gap : 0; const bp = c.placeBuilding(w, 'firestation', true); w._svcGap = 0;
    if (!bp) break; got.push(bp); w.addBuilding('firestation', bp.x, bp.y);
  }
  ok(got.length >= 3, 'three or more sites found: ' + got.length);
  let min = 1e9; for (let i = 0; i < got.length; i++) for (let j = i + 1; j < got.length; j++) min = Math.min(min, Math.hypot(got[i].x - got[j].x, got[i].y - got[j].y));
  ok(got.length < 2 || min >= gap - 0.01, 'every pair is at least ' + gap.toFixed(1) + ' tiles apart: ' + min.toFixed(1));
  ok(c.svcTooClose(w, 'firestation', got[0].x + 3, got[0].y, gap) && !c.svcTooClose(w, 'firestation', 2, 2, gap), 'svcTooClose measures from existing ones');
  const e = [...w.dbg.errors.values()]; ok(e.length === 0, 'no faults: ' + e.map(x => x.where + ' ' + x.msg).join(';')) }
console.log(fail ? 'FAILED ' + fail : 'service_gap passed ' + pass); process.exit(fail ? 1 : 0);
