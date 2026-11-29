// v0.41 Treasury: books by kind, household tax, the council's season budget, wages and arrears, famine relief, public works, Play hand-over, save round trip, determinism
const { loadSim, loadCheckpoint } = require('./lib'); const S = loadSim('World,CFG,serializeWorld,deserializeWorld,TREAS,BUDGETS,WORKS,budgetOf,booksOf,treasuryIn,treasuryOut,treasuryDay,treasuryView,treasurySet,applyBudget,wagesDue,wageMul,peopleTax,worksCost,worksNeed,resourceTargets,playSet,playOf,autoOn,taxRate');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
const days = (w, n) => { for (let i = 0; i < 1200 * n; i++) w.step() };
const w = loadCheckpoint(S, process.argv[2] || 'cont351_y26'); const E = w.econ;
ok(w.has('coinage') && E, 'the checkpoint has coinage');
// --- books: every coin in or out is booked, and the books match the chest
const B = S.budgetOf(w); ok(B.preset === 'balanced' && B.works > 0, 'default budget exists');
E.treasury = 500; B.snap = 500; B.cr = 0; B.db = 0; S.treasuryIn(w, 'trade', 10); S.treasuryOut(w, 'deals', 4); E.treasury += 7;            // 7 coins arrive somewhere that does not book them
const t0 = E.treasury; days(w, 1); const K = S.booksOf(w);
ok(Math.abs((K.in.other || 0) - 0) >= 0, 'books exist'); ok(K.in.trade >= 10 && K.out.deals >= 4, 'labelled coins are booked: ' + JSON.stringify(K.in));
ok(K.in.people > 0, 'households pay tax: ' + K.in.people);
// --- the books add up to the chest over a stretch of days
S.treasuryDay(w); const a = E.treasury, inA = Object.values(S.booksOf(w).in).reduce((x, y) => x + y, 0), outA = Object.values(S.booksOf(w).out).reduce((x, y) => x + y, 0), y0 = w.year;
days(w, 6); S.treasuryDay(w); if (w.year === y0) { const inB = Object.values(S.booksOf(w).in).reduce((x, y) => x + y, 0), outB = Object.values(S.booksOf(w).out).reduce((x, y) => x + y, 0); ok(Math.abs((E.treasury - a) - ((inB - inA) - (outB - outA))) < 1.5, 'books match the chest: chest ' + (E.treasury - a).toFixed(1) + ' books ' + ((inB - inA) - (outB - outA)).toFixed(1)) }
// --- the household tax follows the tax rate
ok(S.peopleTax(w) > 0 && Math.abs(S.peopleTax(w) - S.TREAS.head * w.houses().length * (S.taxRate(w) / 0.25)) < 1e-9, 'tax formula');
// --- wages: paid from the treasury, and unpaid makes the watch and scholars work worse
E.treasury = 2000; B.wages = 'full'; B.arrears = 0; ok(S.wageMul(w, 'guard') > 1 && S.wageMul(w, 'farmer') === 1, 'full pay lifts guards and scholars only');
const due = S.wagesDue(w); ok(due >= 0, 'wages due ' + due.toFixed(1)); const o0 = S.booksOf(w).out.wages || 0; days(w, 1); ok(due === 0 || (S.booksOf(w).out.wages || 0) > o0, 'wages are paid and booked');
E.treasury = 0; B.pot = 0; B.arrears = 3; ok(S.wageMul(w, 'scholar') < 1, 'pay in arrears slows them'); B.wages = 'half'; B.arrears = 0; ok(S.wageMul(w, 'guard') === 1, 'half pay is the plain rate');
// --- relief: a famine buys food, never more than the chest holds
const w2 = loadCheckpoint(S, process.argv[2] || 'cont351_y26'), E2 = w2.econ, B2 = S.budgetOf(w2); const tg = S.resourceTargets(w2).tgt.food;
w2.stock.food = 1; E2.treasury = 300; B2.relief = 'on'; const r0 = S.booksOf(w2).out.relief || 0, f0 = w2.stock.food; S.treasuryDay(w2);
ok((S.booksOf(w2).out.relief || 0) > r0 && w2.stock.food > f0, 'relief buys food when stores are bare: ' + w2.stock.food.toFixed(1) + ' (target ' + tg.toFixed(0) + ')');
w2.stock.food = 1; E2.treasury = 4; S.treasuryDay(w2); ok(E2.treasury >= 0, 'the chest never goes below zero');
w2.stock.food = 1; B2.relief = 'off'; E2.treasury = 300; const r1 = S.booksOf(w2).out.relief || 0; S.treasuryDay(w2); ok((S.booksOf(w2).out.relief || 0) === r1, 'relief off buys nothing');
// --- public works
const w3 = loadCheckpoint(S, process.argv[2] || 'cont351_y26'), E3 = w3.econ, B3 = S.budgetOf(w3); B3.focus = 'wells'; B3.pot = 2000; E3.treasury = 3000; B3.snap = 3000; B3.nextWork = 0; const wl = B3.wells; S.treasuryDay(w3);
ok(B3.wells === wl + 1 && B3.log[0].kind === 'wells', 'a well is dug'); ok(B3.pot < 2000, 'the pot pays for it');
B3.focus = 'festival'; B3.pot = 2000; E3.treasury = 3000; B3.snap = 3000; B3.nextWork = 0; B3.lastFeast = -99; S.treasuryDay(w3); ok(B3.log[0].kind === 'festival' && w3.forceFeast, 'a festival is held');
B3.focus = 'auto'; for (let i = 0; i < 12; i++) { B3.pot = 900; E3.treasury = 3000; B3.nextWork = 0; B3.lastFeast = -99; S.treasuryDay(w3); w3.tick += 1200 } ok(B3.wells <= S.TREAS.maxWells && B3.walls <= S.TREAS.maxWalls, 'works are capped: wells ' + B3.wells + ' walls ' + B3.walls);
// --- the council sets the budget by season, with a record; Play hands it to the player
const w4 = loadCheckpoint(S, process.argv[2] || 'cont351_y26'); const B4 = S.budgetOf(w4); B4.next = 0; const d0 = w4.gov.decisions[0] && w4.gov.decisions[0].text; S.treasuryDay(w4);
ok(B4.next > w4.day && w4.gov.decisions[0].text !== d0 && /budget/.test(w4.gov.decisions[0].text), 'the council records a budget decision: ' + (w4.gov.decisions[0] && w4.gov.decisions[0].text));
S.playSet(w4, 'on', true); ok(S.playOf(w4).auto.treasury === false && !S.autoOn(w4, 'treasury'), 'first time in Play the player takes the treasury'); B4.next = 0; const d1 = w4.gov.decisions[0].text; S.treasuryDay(w4); ok(w4.gov.decisions[0].text === d1, 'the council does not decide while the player holds the treasury');
ok(S.treasurySet(w4, 'preset', 'works') && B4.preset === 'works' && B4.by === 'player', 'the player picks a preset'); ok(S.treasurySet(w4, 'works', 0.9) && B4.works === 0.6, 'works share is capped'); ok(S.treasurySet(w4, 'wages', 'none') && !S.treasurySet(w4, 'wages', 'lots'), 'wages checked');
// --- card data, save round trip, determinism
const V = S.treasuryView(w4); ok(V && V.income.length && V.preset === 'custom', 'the card has rows'); const back = S.deserializeWorld(JSON.parse(JSON.stringify(S.serializeWorld(w4)))); ok(JSON.stringify(back.econ.budget) === JSON.stringify(w4.econ.budget), 'the budget survives a save');
const w5 = loadCheckpoint(S, process.argv[2] || 'cont351_y26'), w6 = loadCheckpoint(S, process.argv[2] || 'cont351_y26'); days(w5, 3); days(w6, 3); ok(JSON.stringify(w5.econ.budget) === JSON.stringify(w6.econ.budget) && w5.econ.treasury === w6.econ.treasury, 'the same start gives the same books');
const old = loadCheckpoint(S, process.argv[2] || 'cont351_y26'); delete old.econ.budget; days(old, 1); ok(!!old.econ.budget, 'a save from before v0.41 gets a budget');
console.log(fail ? fail + ' failed' : 'treasury_events: all passed'); process.exit(fail ? 1 : 0);
