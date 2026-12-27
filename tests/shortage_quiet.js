// v0.53 (#344): a shortage is a concern only when something that matters waits and a fix can work; metal from merchants and scrap
const fs = require('fs'), vm = require('vm'), path = require('path');
const code=require('./lib').HEAD+require('./lib').SRC.map(f => fs.readFileSync(path.join(__dirname, '..', 'src', f + '.js'), 'utf8')).join('\n') + '\n;Object.assign(globalThis,{World,CFG,CN,concernsDay,makeBp,SHORT,EN,dealPreview,renewFinished,matOf,matQty});';
const ctx = { console: { log() { }, error() { } }, Buffer, performance }; vm.createContext(ctx); vm.runInContext(code, ctx);
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m) } };
require('./lib').oldPace(ctx.CFG); const w = new ctx.World(41, { map: 'island' }); for (let d = 0; d < 45; d++) for (let t = 0; t < 1200; t++) w.step();
const C = ctx.CN(w), E = ctx.EN(w), say = []; const sayOrig = w.say; w.say = function (t, ...r) { say.push(String(t)); return sayOrig.call(this, t, ...r) };
w.tech.known.ironwork = true; E.iron.left = 400; w.stock.metal = 0; for (const b of w.bps.slice()) b.alive = false;
const days = n => { for (let i = 0; i < n; i++) ctx.concernsDay(w) }, metalCard = () => C.list.find(c => c.key === 'metal');
// 1. a home upgrade that waits for metal is not a concern
{ const h0 = w.houses()[0], bp = ctx.makeBp(w, 'upgrade', h0.x, h0.y, { target: h0.id, toStyle: 8, renew: true, fromStyle: 7 }); bp.alive = true; bp.cost = { wood: 0, stone: 0 }; days(ctx.SHORT.days + 3);
  ok(!metalCard(), 'a waiting upgrade does not raise a metal concern'); ok(ctx.CN(w).short.metal === 0, 'and the counter stays at zero'); bp.alive = false }
// 2. a new tower block waiting for metal is, while ore is left
const tower = ctx.makeBp(w, 'house', w.cx + 6, w.cy + 6); tower.alive = true; tower.style = 7; tower.toStyle = 7; tower.cost = { wood: 0, stone: 0 }; tower.have = {};
ok(ctx.matQty('house', 7) > 0, 'a high-rise needs metal: ' + ctx.matQty('house', 7));
days(ctx.SHORT.days + 1); ok(metalCard(), 'a new building waiting for metal raises the concern while ore is left');
// 3. the card closes the day nothing is waiting
tower.alive = false; days(1); ok(C.short.metal === 0, 'the counter drops to zero the day nothing waits'); days(3); ok(!metalCard(), 'and the card closes with the usual three days of grace');
// 4. with no ore left it is a notice, once, not a concern
tower.alive = true; E.iron.left = 0; say.length = 0; days(ctx.SHORT.days + 2);
ok(!metalCard(), 'no concern when no ore is left'); ok(say.filter(t => /no ore left/.test(t)).length === 1, 'one notice says so: ' + say.length);
days(10); ok(say.filter(t => /no ore left/.test(t)).length === 1, 'and not again within 40 days');
// 5. merchants bring metal while buildings wait for it
{ const E2 = w.econ; if (!E2) ok(false, 'econ missing'); else { w.has = id => id === 'ironwork' || id === 'trade' || w.tech.known[id]; const d = ctx.dealPreview(w, 'full', { cap: 60, name: 'x', sea: false }); ok(d.buy.metal > 0 && d.buy.metal <= 20, 'the deal offers to buy metal: ' + JSON.stringify(d.buy)); const d2 = ctx.dealPreview(w, 'sell', { cap: 60, name: 'x', sea: false }); ok(!d2.buy.metal && !d2.sell.metal, 'never in a sell-only deal and never sold') } }
// 6. scrap from a pulled-down tower
{ tower.alive = false; const b = [...w.buildings.values()].find(x => x.type === 'house'); w.stock.metal = 0; ctx.renewFinished(w, b, { toStyle: 8, fromStyle: 7 }); ok(w.stock.metal > 0, 'a rebuilt high-rise gives scrap back: ' + w.stock.metal); w.stock.metal = 0; ctx.renewFinished(w, b, { toStyle: 3, fromStyle: 2 }); ok(w.stock.metal === 0, 'a stone house gives none') }
console.log(`shortage_quiet: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
