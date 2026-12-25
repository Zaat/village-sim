// v0.58 (#250): which restore points are kept and offered, and the village name that goes with a save
const L = require('./lib'); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
const S = L.loadSim('World,CFG,serializeWorld,deserializeWorld,RW,rwId,rwDrop,rwOffer,rwKind');
const ids = n => Array.from({ length: n }, (_, i) => S.rwId('v', 'y', 1 + i * 32));
ok(S.rwDrop(ids(10), 1 + 9 * 32).length === 0, 'ten years are all kept');
ok(JSON.stringify(S.rwDrop(ids(12), 1 + 11 * 32)) === JSON.stringify(ids(2)), 'the oldest two of twelve go');
ok(S.rwDrop(ids(8).concat('rw:v:skip', 'rw:v:back'), 1 + 3 * 32).length === 4, 'the future that was left goes; skip and back are not yearly points');
ok(S.rwKind('rw:v:skip') === 'skip' && S.rwKind(S.rwId('a-b', 'y', 40)) === 'y', 'kinds');
const r = (kind, day) => ({ kind, meta: { day } });
const off = S.rwOffer([r('y', 1), r('y', 65), r('y', 33), r('y', 97), r('skip', 90), r('back', 97)], 70).map(q => q.kind + q.meta.day).join();
ok(off === 'y65,y33,y1,back97', 'offered: past years newest first, a skip point only if past, where you were always: ' + off);
const w = new S.World(777, {}); w.uid = 'abc'; for (let t = 0; t < 2400; t++) w.step();
const u = S.deserializeWorld(JSON.parse(JSON.stringify(S.serializeWorld(w)))); ok(u.uid === 'abc', 'a save keeps the village name: ' + u.uid);
const n = new S.World(777, {}); ok(!('uid' in JSON.parse(JSON.stringify(S.serializeWorld(n)))), 'a world no page named carries none');
console.log(fail ? 'FAILED ' + fail : 'rewind passed'); process.exit(fail ? 1 : 0);
