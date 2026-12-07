'use strict';
/* v0.45 (#209): a uranium seam burned in the stations once fission is known; electronics made from metal and power, used by the data centre */
const { loadSim, loadCheckpoint } = require('./lib');
const S = loadSim('World,CFG,EN,ENERGY,energyDay,powerCount,depositInfo,depositText,energyText,serializeWorld,deserializeWorld,projBuilt');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m) } };
const w = loadCheckpoint(S, 'late_y105'); const r0 = w.rng.s;
const E = S.EN(w); ok(E.uranium && E.uranium.total > 50 && E.uranium.left === E.uranium.total, 'a uranium seam exists: ' + JSON.stringify(E.uranium)); ok(w.rng.s === r0, 'making the seam draws no random numbers');
const w2 = loadCheckpoint(S, 'late_y105'); ok(S.EN(w2).uranium.total === E.uranium.total, 'the same world gets the same seam');
ok(!S.depositInfo(w).some(d => d.id === 'uranium') || w.has('fission'), 'uranium is not listed before fission is known');
// fission + stations: the stations burn uranium and the seam shrinks
w.tech.known.fission = true; w.tech.known.transistors = true; w.tech.known.electricity = 1; delete w.tech.known.renewables; delete w.tech.known.fusion; { const spots = []; for (let y = 3; y < 100 && spots.length < 2; y += 6) for (let x = 3; x < 150 && spots.length < 2; x += 9) if (!w.bmap[y * S.CFG.W + x]) spots.push([x, y]); for (const [x, y] of spots) w.addBuilding('power', x, y) } E.coal.stock = 0; E.oil.stock = 0; E.gas.stock = 0; const n = S.powerCount(w); ok(n > 0, 'the late world has power stations: ' + n);
w.stock.metal = 100; const l0 = E.uranium.left; let fu = 0, chips0 = E.chips.stock;
for (let d = 0; d < 60; d++) { w.tick += 1200; S.energyDay(w); fu = Math.max(fu, E.fu || 0) }
ok(E.uranium.left < l0, 'uranium was dug: ' + l0 + ' -> ' + E.uranium.left); ok(fu > 0.5, 'the stations ran mostly on uranium: ' + fu.toFixed(2));
ok(E.chips.made > 0, 'electronics were made from metal: ' + E.chips.made.toFixed(1)); ok(S.depositInfo(w).some(d => d.id === 'uranium'), 'uranium is listed once fission is known');
ok(/nuclear/.test(S.energyText(w)) || fu < 0.05, 'the energy line says so');
// when the seam is dry the other fuels carry on
E.uranium.left = 0; E.uranium.stock = 0; E.coal.stock = 500; w.tick += 1200; S.energyDay(w); ok(E.sup > 0.5, 'without uranium the stations still run on coal and the rest: ' + E.sup.toFixed(2));
// an old save gets the seam the first time it is asked for, and saves keep it
const back = S.deserializeWorld(JSON.parse(JSON.stringify(S.serializeWorld(w)))); ok(S.EN(back).uranium && S.EN(back).chips, 'a save keeps the seam and the electronics store');
console.log(fails ? 'FAILED ' + fails : 'uranium passed'); process.exit(fails ? 1 : 0);
