// v0.51 (#295): the quarters. Old Town, Inner ring, Row houses, Suburbs, Farmland, The Works, The Harbour: read from land value and what stands there; they steer where homes, fields, works and the new places (park, office block, stadium) go
const L = require('./lib'); const S = L.loadSim('World,CFG,deserializeWorld,districtsBuild,districtsView,DIST,QUARTERS,quarterKind,valueClass,landValueDay,cityState,lvAt,plentyOf,lotRelLimit,lotYard,siteStyle,styleNow,farmScore,svcScore,SERVICES,SVC_TYPES,placeBuilding,placeFunnel,hash2,layoutBias,bedsOf,HOUSE_STYLES,WORKS_TYPES,HARBOUR_TYPES,worksNear,workshopScore,powerScore,makeBp,designCompact');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m) } };
const fresh = n => { const w = L.loadCheckpoint(S, n); S.cityState(w).lvDay = -99; S.landValueDay(w); return w };
// 1. the names and colours are all there
ok(['old', 'inner', 'row', 'sub', 'farm', 'works', 'harbour'].every(k => S.QUARTERS[k] && S.QUARTERS[k].name && S.QUARTERS[k].rgb.length === 3), 'seven quarters with a name and a colour');
ok(S.QUARTERS.old.name === 'Old Town' && S.QUARTERS.inner.name === 'Inner ring' && S.QUARTERS.row.name === 'Row houses' && S.QUARTERS.sub.name === 'Suburbs' && S.QUARTERS.works.name === 'The Works' && S.QUARTERS.harbour.name === 'The Harbour' && S.QUARTERS.farm.name === 'Farmland', 'the approved names');
// 2. a big town reads into quarters, every district named, no two alike, the people add up
{ const w = fresh('late_y105'), D = S.districtsBuild(w), names = D.list.concat(D.others).map(d => d.name);
  ok(['old', 'inner'].every(k => D.kinds[k] >= 1) && D.kinds.farm >= 1, 'a city has an Old Town, an Inner ring and farmland: ' + JSON.stringify(D.kinds));
  ok(new Set(names).size === names.length, 'every district has a name of its own'); ok(D.list.reduce((a, d) => a + d.pop, 0) === D.total && D.total === w.pop, 'the people still add up');
  const old = D.list.filter(d => d.q === 'old'), far = D.list.filter(d => d.q === 'sub'); const mean = a => a.reduce((s, d) => s + d.dist, 0) / (a.length || 1);
  const bigOld = D.quarters.filter(q => q.q === 'old').sort((a, b) => b.pop - a.pop)[0]; ok(bigOld && Math.hypot(bigOld.x - w.cx, bigOld.y - w.cy) < 30, 'the biggest Old Town lies near the middle (' + (bigOld && Math.round(Math.hypot(bigOld.x - w.cx, bigOld.y - w.cy))) + ' tiles out)'); ok(D.quarters.length >= 4 && D.quarters.every(q => q.name && q.n >= 1), 'each quarter is named once for the overlay');
  ok(D.list.filter(d => d.q === 'old').every(d => d.homes > 0), 'Old Town has homes'); ok(D.others.every(d => ['farm', 'works', 'harbour'].includes(d.q)), 'places without homes are farmland, works or harbour only'); }
// 3. a small village has no quarters yet
{ const w = fresh('def12_y6'), D = S.districtsBuild(w); ok(w.pop < 120 && D.list.every(d => d.q === 'village' || d.q === 'farm' || d.q === 'works' || d.q === 'harbour'), 'a village of ' + w.pop + ' is just The village: ' + JSON.stringify(D.kinds)); }
// 4. the same world reads the same twice (no dice)
{ const w = fresh('a12h0_y24'), a = S.districtsBuild(w), b = S.districtsBuild(w); ok(JSON.stringify(a.list.map(d => [d.key, d.name, d.q])) === JSON.stringify(b.list.map(d => [d.key, d.name, d.q])), 'quarters are deterministic'); }
// 5. fields keep out of the dear ground; works go to cheaper ground, side by side
{ const w = fresh('late_y105'), C = w.city; let dear = null, cheap = null; const { W, H } = S.CFG;
  for (let y = 8; y < H - 8 && !(dear && cheap); y += 4) for (let x = 8; x < W - 8; x += 4) { const v = S.lvAt(w, x, y); if (v < 0) continue; const k = S.valueClass(w, v); if (k === 2 && !dear) dear = { x, y }; if (k === 0 && v > 5 && !cheap) cheap = { x, y } }
  ok(dear && cheap, 'the city has dear and cheap ground');
  const d1 = Math.hypot(dear.x - w.cx, dear.y - w.cy), d2 = Math.hypot(cheap.x - w.cx, cheap.y - w.cy);
  const fd = S.farmScore(w, dear.x, dear.y, 20, w.pop) - S.farmScore(w, cheap.x, cheap.y, 20, w.pop); ok(fd > 30, 'a field costs far more in Old Town than outside it (' + Math.round(fd) + ' points)');
  const wd = S.workshopScore(w, dear.x, dear.y, 11) - S.workshopScore(w, cheap.x, cheap.y, 11); ok(wd > 0, 'works prefer cheaper ground (' + Math.round(wd * 10) / 10 + ')'); }
// 6. row houses where land is short; detached homes where it is plentiful
{ const w = fresh('late_y105'), C = w.city; w.tech.known.architecture = 1; let mid = null; const { W, H } = S.CFG;
  for (let y = 8; y < H - 8 && !mid; y += 4) for (let x = 8; x < W - 8; x += 4) { const v = S.lvAt(w, x, y); if (v > 0 && S.valueClass(w, v) === 0 && v / C.vmax >= 0.2 && v / C.vmax < 0.34) { mid = { x, y }; break } }
  C.plenty = 1; const roomy = S.siteStyle(w, mid.x, mid.y); C.plenty = 0; const tight = S.siteStyle(w, mid.x, mid.y);
  ok(tight >= 4 && tight >= roomy, 'where land is short the outer ground gets row houses (style ' + tight + ' against ' + roomy + ')'); ok(roomy <= 3, 'where land is plentiful the outer ground keeps detached homes (style ' + roomy + ')'); }
// 7. garden lots: a wider yard on cheap ground while land is plentiful, and the yards fill in when it is not
{ const w = fresh('late_y105'), C = w.city; C.plenty = 1; const lim = S.lotRelLimit(w); ok(lim > 0 && lim <= C.thInner + 1e-9, 'garden lots apply below the Inner ring value (' + Math.round(lim) + ' of ' + Math.round(C.thInner) + ')');
  C.plenty = 0; ok(S.lotRelLimit(w) === 0, 'no wider yards once land is short (the yards fill in)'); C.plenty = 0.4; ok(S.lotRelLimit(w) === 0, 'nor when it is only middling');
  const W = S.CFG.W; let free = null; for (let y = 10; y < S.CFG.H - 10 && !free; y += 3) for (let x = 10; x < W - 10; x += 3) { let clear = true; for (let dy = -3; dy < 5 && clear; dy++) for (let dx = -3; dx < 5; dx++) { const i = (y + dy) * W + x + dx; if (w.bmap[i] || w.bpAt.has(i)) { clear = false; break } } if (clear) { free = { x, y }; break } }
  if (free) { ok(S.lotYard(w, free.x, free.y, 2, 2), 'open ground has its yard'); const i = (free.y + 3) * W + free.x; w.bmap[i] = 1; ok(!S.lotYard(w, free.x, free.y, 2, 2), 'a neighbour two tiles away spoils the yard'); w.bmap[i] = 0 } }
// 8. the council's design taste nudges the lot size (a looser taste lets the yards reach further out)
{ const w = fresh('a12h0_y24'), C = w.city; C.plenty = 1; w.design = w.design || {}; w.design.style = 'garden'; const loose = S.lotRelLimit(w); w.design.style = 'grid'; const tight = S.lotRelLimit(w); ok(loose > tight && tight > 0, 'a garden-town design gives bigger yards than a gridded one (' + Math.round(loose) + ' against ' + Math.round(tight) + ')'); }
// 9. the layout turns compact with the age of the town
{ const w = fresh('a12h0_y24'); const y0 = w.year; const c1 = S.layoutBias(w).compact; w.tick += 1200 * 32 * 40; const c2 = S.layoutBias(w).compact; ok(c2 > c1, 'the older the town, the more it consolidates (' + c1.toFixed(2) + ' to ' + c2.toFixed(2) + ' at ' + w.year + ' years)'); }
// 10. the new places
for (const [t, tech, rad] of [['park', 'sanitation', 14], ['office', 'telegraph', 22], ['stadium', 'concrete', 26]]) ok(S.SERVICES[t] && S.SERVICES[t].tech === tech && S.SERVICES[t].rad === rad && S.SVC_TYPES.includes(t) && S.CFG.SIZE[t], t + ' is a service of the town');
{ const w = fresh('late_y105'); let dear = null, cheap = null; const { W, H } = S.CFG; for (let y = 8; y < H - 8 && !(dear && cheap); y += 4) for (let x = 8; x < W - 8; x += 4) { const v = S.lvAt(w, x, y); if (v < 0) continue; const k = S.valueClass(w, v); if (k === 2 && !dear) dear = { x, y }; if (k === 0 && v > 5 && !cheap) cheap = { x, y } }
  const sc = (t, p) => { w._svcTarget = null; return S.svcScore(w, t, p.x, p.y, 12) - 0 };       // same distance, different ground: the dice are small against the pull
  let off = 0, sta = 0; for (let i = 0; i < 40; i++) { off += sc('office', cheap) - sc('office', dear); sta += sc('stadium', dear) - sc('stadium', cheap) } ok(off / 40 > 5, 'an office block is pulled to Old Town ground (' + Math.round(off / 40) + ' points)'); ok(sta / 40 > 10, 'a stadium is pushed out to the outskirts (' + Math.round(sta / 40) + ' points)'); }
console.log(`quarters_events: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
