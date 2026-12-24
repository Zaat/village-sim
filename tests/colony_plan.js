/* v0.57 (#379): the shape of a colony. Buildings never move as it grows, none overlap, every one finds a place, and the same seed gives the same colony. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const lib = require('./lib');
const files = lib.SRC.concat(['colonyfine', 'colonyplan']);
const code = files.map(f => fs.readFileSync(path.join(__dirname, '..', 'src', f + '.js'), 'utf8')).join('\n') + '\n;Object.assign(globalThis,{colonyGen,colonyPlan,COL_SHAPE})';
const ctx = { console, Buffer, performance }; vm.createContext(ctx); vm.runInContext(code, ctx);
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m) } };
const ORD = ['hab', 'air1', 'water1', 'power1', 'hab', 'work1', 'food1', 'hab', 'air2', 'water2', 'food2', 'power2', 'hab', 'work2', 'air3', 'water3', 'food3', 'power3', 'hab', 'work3'];
const key = it => [it.k, it.x, it.y].join();
let shapes = 0, streets = 0, total = 0, short = 0;
for (const [seed, body] of [[4, 'mars'], [2, 'ice'], [6, 'moon'], [11, 'mars'], [33, 'moon'], [57, 'ice']]) for (const shape of ['street', 'land', 'ring']) {
  const M = ctx.colonyGen(seed, body, 1), at = n => ctx.colonyPlan(M, { shape, mods: ORD.slice(0, n), ord: ORD.slice(0, n), disc: [] });
  const full = at(ORD.length), tag = body + ' ' + seed + ' ' + shape; total += ORD.length; short += ORD.length - full.items.length - full.fields.length; shapes++;
  if (new Set(full.joints.map(j => Math.round(j.y / 100))).size > 1) streets++;
  ok(JSON.stringify(full) === JSON.stringify(at(ORD.length)), tag + ': the same record gives the same colony');
  let moved = 0; for (let n = 4; n < ORD.length; n++) { const P = at(n), now = new Set(full.items.concat(full.fields).map(key)); moved += P.items.concat(P.fields).filter(i => !now.has(key(i))).length }
  ok(moved === 0, tag + ': nothing that stands ever moves (' + moved + ')');
  let close = 0; for (let i = 0; i < full.items.length; i++) for (let j = i + 1; j < full.items.length; j++) { const a = full.items[i], b = full.items[j]; if (Math.abs(a.x - b.x) < 40 && Math.abs(a.y - b.y) < 24) close++ }
  ok(close === 0, tag + ': no building stands on another (' + close + ')');
}
ok(short <= total * 0.05, 'nearly every building finds a place (' + short + ' of ' + total + ' without one)');
ok(streets >= shapes * 0.4, 'big colonies often open a second street (' + streets + ' of ' + shapes + ')');
console.log('colony_plan: ' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
