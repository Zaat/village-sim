'use strict';
/* v0.52 (#230): the stilt quarter. When the dry ground is full, homes may stand on shallow water with plank walks between them. The terrain tiles themselves never change. */
const { loadSim, loadCheckpoint } = require('./lib');
const S = loadSim('deserializeWorld,serializeWorld,CFG,TERR,placeSpare,spareSite,stiltCost,terraceCost');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m) } };
const w = loadCheckpoint(S, 'lake765_y7'); w.tech.known.seatrade = true;
w.stock.wood = 300; w.stock.stone = 100;
const terr0 = Uint8Array.from(w.terr), homes0 = w.houses().length;
let made = 0, first = null;
for (let k = 0; k < 8; k++) {
  const st = S.spareSite(w, 'stilt'); if (!st) break; const bp = S.placeSpare(w); if (!bp) break; made++; first = first || bp;
  ok((bp.stilt || bp.terrace) && (bp.stilt ? bp.cost.wood > S.CFG.COST.house.wood : bp.cost.stone > S.CFG.COST.house.stone), 'a spare-ground home costs more');
  for (let dy = 0; dy < bp.h; dy++) for (let dx = 0; dx < bp.w; dx++) ok(w.terr[(bp.y + dy) * S.CFG.W + bp.x + dx] === (bp.stilt ? S.TERR.SHALLOW : S.TERR.ROCK), 'stands on water or rock');
  w.complete(bp);
}
ok(made >= 3, 'the quarter grows by plank walks, not just along the shore: ' + made);
ok(w.houses().length === homes0 + made && w.houses().filter(h => h.stilt).length === made, 'homes are built and marked');
let decks = 0; for (let i = 0; i < w.deck.length; i++) if (w.deck[i]) { decks++; ok(w.terr[i] === S.TERR.SHALLOW && w.walkable(i), 'a plank tile is walkable water') }
ok(decks >= made * 2, 'plank walks exist: ' + decks);
ok(terr0.every((v, i) => w.terr[i] === v), 'the terrain tiles are unchanged');
const r = S.deserializeWorld(JSON.parse(JSON.stringify(S.serializeWorld(w))));
ok(r.deck.reduce((a, b) => a + b, 0) === decks && r.houses().filter(h => h.stilt).length === made, 'saved and loaded again');
/* terraces: homes cut into bare rock, away from the quarry; the foundation returns some stone */
{ const v = loadCheckpoint(S, 'def777_d110'); v.tech.known.masonry = true; v.stock.wood = 400; v.stock.stone = 200; const s0 = v.stock.stone; let n = 0;
  for (let k = 0; k < 5; k++) { const c = S.spareSite(v, 'terrace'); if (!c) break; const bp = S.placeSpare(v); if (!bp || !bp.terrace) break; n++;
    ok(bp.cost.stone === S.CFG.COST.house.stone + 5, 'a terrace needs extra stone');
    for (let dy = 0; dy < bp.h; dy++) for (let dx = 0; dx < bp.w; dx++) ok(v.terr[(bp.y + dy) * S.CFG.W + bp.x + dx] === S.TERR.ROCK, 'a terrace stands on rock');
    ok(!v.of('minecamp').some(q => Math.hypot(q.x - bp.x, q.y - bp.y) < 10), 'never on the quarry rock');
    const st = v.stock.stone; v.complete(bp); ok(v.stock.stone === st + 3 || v.stock.stone === v.capOf('stone'), 'the foundation returns some stone') }
  ok(n >= 2, 'terraces: ' + n); }
console.log(fails ? fails + ' failed' : 'stilt quarter ok (' + made + ' homes, ' + decks + ' plank tiles)'); process.exit(fails ? 1 : 0);
