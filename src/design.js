/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   design.js — City design, first version (v0.40).
   A town is laid out by many small choices, and in the real world those
   choices were often made by one authority with a plan: a Roman camp's grid,
   a medieval town that simply grew, a bastide built around its square, a
   baroque star of avenues, a garden city of greens. Here the council
   COMMISSIONS a layout style from a small library, every district gets a
   beauty score, and a ledger of projects (squares, remodelling, heritage
   homes) is decided through the council like any other matter.
   Left for later: transport, ageing looks beyond the palettes, and rebuilding
   a culture's whole look.
   ========================================================================== */
const DESIGN = { first: 80, every: 4, projEvery: 24, rethink: 3, ledgerMax: 20, squareRadius: 9, squareReach: 24, pendMax: 3, pendMaxFast: 1, fast: 30, expire: 60, avenueMin: 6, avenueMax: 26, replan: 320, replanPop: 150 };
const DESIGN_KINDS = { square: 'Squares', remodel: 'Remodelled homes', heritage: 'Heritage homes', avenue: 'Straightened roads', monument: 'The monument', redevelop: 'Rebuilt quarters' };
/* the library: real town-plan families as data. compact shifts layoutBias; w weights what each style counts as beautiful */
const DESIGN_STYLES = {
  organic: { name: 'Grown town', real: 'a medieval town that simply grew', blurb: 'Lanes follow the old paths. Cheap and quick; charming in small doses, muddled when large.', compact: -0.12, need: 0, w: { uniform: -6, square: 14, shore: 8, green: 4 } },
  grid: { name: 'Gridded town', real: 'a Roman camp or a Greek colony', blurb: 'Straight streets and equal plots. Easy to build and to defend; beautiful when the homes match.', compact: 0.10, need: 0, w: { uniform: 14, square: 8, shore: 4, green: 0 } },
  bastide: { name: 'Square-centred town', real: 'a bastide of southern France', blurb: 'Everything faces one market square with covered walks. Compact and safe; the square matters most.', compact: 0.20, need: 0, w: { uniform: 6, square: 22, shore: 2, green: 0 } },
  radial: { name: 'Radial avenues', real: 'a baroque city of avenues and vistas', blurb: 'Avenues meet at monuments. Grand once the village can afford brick and stone.', compact: 0.10, need: 3, w: { uniform: 10, square: 16, shore: 6, green: 4 } },
  garden: { name: 'Garden town', real: 'a garden city of greens and low homes', blurb: 'Low density, lawns and gardens around a common. Loved by its people; it needs room.', compact: -0.22, need: 4, w: { uniform: 4, square: 10, shore: 6, green: 16 } },
};
const designState = w => { const D = w.design || (w.design = { style: null, since: 0, pop0: 0, next: 0, nextProj: 0, beauty: {}, avg: 0, ledger: [], seq: 0 }); if (!D.rules) { D.rules = { square: false, remodel: false, heritage: false, avenue: false, monument: false, redevelop: false }; D.ave = {} } if (!('redevelop' in D.rules)) D.rules.redevelop = false; return D };
const designStyle = w => { const s = w.design && w.design.style; return s ? DESIGN_STYLES[s] || null : null };
/* the council's lean on layoutBias (city.js adds this) */
const designCompact = w => { const s = designStyle(w); return s ? s.compact : 0 };

function designFit(w, id) {       // how well a style suits this village now: the rules' own pick when the council cannot decide
  const pop = w.pop, ph = (w.settings && w.settings.philosophy) || 'balanced', threat = typeof threatLevel === 'function' ? Math.min(1, threatLevel(w)) : 0, A = w.rx ? Math.min(1, w.rx.A || 0) : 0.3, top = styleNow(w);
  if (id === 'organic') return 1 + (A < 0.3 ? 0.5 : 0) - (pop > 250 ? 0.4 : 0);
  if (id === 'grid') return 1 + (ph === 'practical' ? 0.5 : 0) + A * 0.6 + (pop > 150 ? 0.3 : 0);
  if (id === 'bastide') return 0.7 + threat * 1.6 + (ph === 'mercantile' ? 0.8 : 0) + (ph === 'martial' ? 0.4 : 0);
  if (id === 'radial') return 0.4 + (pop > 300 ? 0.8 : 0) + A * 0.8 + (ph === 'martial' ? 0.5 : 0);
  if (id === 'garden') return 0.3 + (pop > 400 ? 0.9 : 0) + (A < 0.4 ? 0.4 : 0) + (ph === 'practical' ? -0.3 : 0.2) + (top >= 5 ? 0.3 : 0);
  return 0;
}
const designOptions = w => Object.keys(DESIGN_STYLES).filter(id => styleNow(w) >= DESIGN_STYLES[id].need);

/* ----- beauty: a score 0..100 per district, from what is built and how it sits ----- */
function nearType(w, type, x, y, r) { const r2 = r * r; for (const b of w.buildings.values()) if (b.type === type) { const dx = b.x - x, dy = b.y - y; if (dx * dx + dy * dy <= r2) return true } return false }
/* v0.44 (#221): is there already a square (built or planned) within reach of this district? The beauty bonus keeps its short radius, but a square is
   placed up to about 24 tiles from the district's centre (placeNear tries sites around it), so the question "does this district have one" must use that
   reach and count squares still on the plan; before, a square placed at a side site never counted and each district kept booking another beside it. */
function squareCovered(w, d) { return nearType(w, 'plaza', d.cx, d.cy, DESIGN.squareReach) || (w.bps || []).some(b => b.type === 'plaza' && Math.hypot(b.x - d.cx, b.y - d.cy) <= DESIGN.squareReach) }
function districtBeauty(w, d, st) {
  const H = Math.max(1, d.homes), avg = d.tiers.reduce((a, n, i) => a + n * i, 0) / H, uni = Math.max(...d.tiers) / H, S = st ? st.w : DESIGN_STYLES.organic.w;
  let v = 22 + Math.min(30, avg * 6) + S.uniform * uni;
  if (nearType(w, 'plaza', d.cx, d.cy, DESIGN.squareRadius)) v += S.square; else if (nearType(w, 'market', d.cx, d.cy, DESIGN.squareRadius)) v += S.square * 0.4;
  const x = Math.round(d.cx), y = Math.round(d.cy); if (waterAt(w, x + 7, y) || waterAt(w, x - 7, y) || waterAt(w, x, y + 7) || waterAt(w, x, y - 7)) v += S.shore;
  let bad = 0; for (const b of w.buildings.values()) { const n = typeof NUISANCE !== 'undefined' && NUISANCE[b.type]; if (!n) continue; const dx = b.x - d.cx, dy = b.y - d.cy; if (dx * dx + dy * dy < 64) bad += n }
  v -= Math.min(24, bad * 0.5);
  let heri = 0; for (const h of w.houses()) if (h.heritage && Math.abs(h.x - d.cx) < 9 && Math.abs(h.y - d.cy) < 9) heri++; v += Math.min(10, heri * 3);
  if (nearType(w, 'monument', d.cx, d.cy, 12)) v += 8; { const D = w.design; if (D && D.ave && D.ave[d.key]) v += Math.min(8, 4 * D.ave[d.key]) }       // v0.41: a monument and straightened roads
  { const wm = typeof wearMap === 'function' ? wearMap(w).get(d.key) : null; if (wm) v -= Math.min(12, 16 * wm.share) }       // v0.41: worn homes drag a quarter down
  v += S.green * Math.max(0, 1 - d.density / 6);       // open ground reads as green only for the styles that value it
  return Math.max(0, Math.min(100, Math.round(v)));
}
function designScore(w) {
  const D = designState(w), view = districtsView(w), st = designStyle(w); let sum = 0, n = 0; D.beauty = {};
  for (const d of view.list) { const b = districtBeauty(w, d, st); D.beauty[d.key] = b; sum += b * d.pop; n += d.pop }
  D.avg = n ? Math.round(sum / n) : 0; return D;
}

/* ----- the commission: the council picks a layout style ----- */
function commission(w, why) {
  const D = designState(w), ids = designOptions(w), cur = D.style;
  const ranked = ids.map(id => ({ id, f: designFit(w, id) + (id === cur ? 0.35 : 0) })).sort((a, b) => b.f - a.f || (a.id < b.id ? -1 : 1)), def = ranked[0].id;
  const options = ids.map(id => ({ id, text: `${DESIGN_STYLES[id].name}, like ${DESIGN_STYLES[id].real}. ${DESIGN_STYLES[id].blurb}` })); if (cur) options.push({ id: 'keep', text: `Keep the ${DESIGN_STYLES[cur].name.toLowerCase()} the village already follows` });
  D.next = w.day + 9999;       // set again when the council has answered
  ask(w, { kind: 'design', topic: `${why} The council can commission a plan for how the town grows from here. Each plan leans the new streets and homes differently, and each has its own idea of what is beautiful.`, options, default: cur ? 'keep' : def,
    apply: (id, sp, reason, src) => {
      D.next = w.day + 30;
      if (id === 'keep' || !DESIGN_STYLES[id]) { D.pop0 = w.pop; D.looked = w.day; recordDecision(w, `to keep following the ${cur ? DESIGN_STYLES[cur].name.toLowerCase() : 'old ways'}.`, sp, src); return }
      D.style = id; D.since = w.day; D.pop0 = w.pop; D.nextProj = w.day + 6;
      recordDecision(w, `to lay out the town as a ${DESIGN_STYLES[id].name.toLowerCase()}, after ${DESIGN_STYLES[id].real}.`, sp, src); w.emit('design', `The council commissions a plan: the town will grow as a ${DESIGN_STYLES[id].name.toLowerCase()}.`, { id });
    } });
}

/* ----- the ledger: projects with a state ----- */
function ledgerAdd(w, kind, d, text, extra) { const D = designState(w), e = { id: ++D.seq, kind, day: w.day, dist: d.name, text, state: 'approved', ...(extra || {}) }; D.ledger.unshift(e); if (D.ledger.length > DESIGN.ledgerMax) D.ledger.pop(); return e }
function ledgerTick(w) {
  const D = designState(w);
  for (const e of D.ledger) {
    if (e.state === 'proposed') { if (w.day - e.day > DESIGN.expire) e.state = 'lapsed'; continue }
    if (e.state !== 'approved') continue;
    if (e.kind === 'monument') { if (projBuilt(w, 'monument')) { e.state = 'done'; e.done = w.day } else if (!w.bps.some(b => b.type === 'monument') && w.day - e.day > 3) e.state = 'lapsed'; continue }
    if (e.kind === 'redevelop') { const R = w.renew; if (!R || !R.q[e.dkey]) { e.state = 'done'; e.done = w.day } else if (w.day - e.day > RENEW.quarterDays + 10) e.state = 'lapsed'; continue }
    if (e.kind === 'avenue') { if (!e.bps.some(id => w.bps.some(b => b.id === id))) { e.state = 'done'; e.done = w.day; const D2 = designState(w); D2.ave[e.dkey] = (D2.ave[e.dkey] || 0) + 1 } else if (w.day - e.day > 120) e.state = 'lapsed'; continue }
    if (e.bp && !w.bps.some(b => b.id === e.bp)) { e.state = 'done'; e.done = w.day }       // the plan is gone from the board: the work was finished
    else if (e.kind === 'square' && e.plazas !== undefined && w.of('plaza').length > e.plazas) { e.state = 'done'; e.done = w.day }
    else if (w.day - e.day > 90) e.state = 'lapsed';       // never took shape: call it lapsed rather than carry it for ever
  }
}
function pickRemodel(w, d) {
  const top = styleNow(w); let best = null;
  for (const h of w.houses()) { if (h.heritage || w.bpAt.has(h.y * CFG.W + h.x) || (h.style || 0) >= top) continue; if (Math.floor(h.x / DIST.cell) !== d.gx || Math.floor(h.y / DIST.cell) !== d.gy) continue; if (!best || (h.style || 0) < (best.style || 0)) best = h }
  return best;
}
function pickHeritage(w, d) {
  let best = null; for (const h of w.houses()) { if (h.heritage || (h.built === undefined) || w.day - h.built < 60) continue; if (Math.floor(h.x / DIST.cell) !== d.gx || Math.floor(h.y / DIST.cell) !== d.gy) continue; if (!best || h.built < best.built) best = h }
  return best;
}
/* the straight road a district could be given toward the middle of town: the free tiles along the line, stopping at the first thing in the way */
function planAvenue(w, d) {
  const x0 = Math.round(d.cx), y0 = Math.round(d.cy), x1 = w.cx, y1 = w.cy, n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)), out = []; if (n < DESIGN.avenueMin) return out;
  const { W, H } = CFG; for (let k = 0; k <= Math.min(n, DESIGN.avenueMax); k++) {
    const x = Math.round(x0 + (x1 - x0) * k / n), y = Math.round(y0 + (y1 - y0) * k / n), i = y * W + x; if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) break;
    if (w.road[i]) continue; if ((w.terr[i] !== TERR.GRASS && w.terr[i] !== TERR.SAND) || w.feat[i] || w.bmap[i] || w.bpAt.has(i) || w.claim[i] >= 0) { if (out.length >= DESIGN.avenueMin) break; if (w.bmap[i] || w.terr[i] < TERR.SAND) break; continue }
    out.push([x, y]);
  }
  return out.length >= DESIGN.avenueMin ? out : [];
}
/* what can be done for a district right now (also used again when the player decides, because the town has moved on) */
function projectCtx(w, d) {
  const cool = designState(w).cool || {}, canSquare = !(cool.square > w.day) && d.pop >= 25 && !squareCovered(w, d) && w.stock.wood >= 20 && w.has('carpentry');
  const rem = w.stock.wood >= 16 && w.stock.stone >= 8 ? pickRemodel(w, d) : null, her = pickHeritage(w, d);
  const P = w.proj, mon = !!(!(cool.monument > w.day) && P && !P.active && P.cooldown <= 0 && projAvailable(w).includes('monument') && w.stock.wood >= PROJECTS.monument.cost.wood * 0.5 && w.stock.stone >= PROJECTS.monument.cost.stone * 0.35 && !nearType(w, 'monument', d.cx, d.cy, 14) && !w.bps.some(b => b.proj));
  const st = designStyle(w), ave = (!(cool.avenue > w.day) && st && (w.design.style === 'grid' || w.design.style === 'radial' || w.design.style === 'bastide') && d.pop >= 20 && w.stock.stone >= 12) ? planAvenue(w, d) : [];
  const wm = wearMap(w).get(d.key), R = w.renew, red = !(cool.redevelop > w.day) && wm && wm.due >= RENEW.quarterMin && !(R && R.q[d.key]) && w.stock.wood >= 24 && w.stock.stone >= 12 ? { due: wm.due, n: wm.n } : null;
  return { canSquare, rem, her, mon, ave, red };
}
function projectChoices(w, d, c) {
  const options = [];
  if (c.canSquare) options.push({ id: 'square', text: `Lay out a square in ${d.name}, so there is somewhere to meet and something to look at` });
  if (c.rem) options.push({ id: 'remodel', text: `Rebuild an old home in ${d.name} in the better style the village now knows` });
  if (c.her) options.push({ id: 'heritage', text: `Keep the oldest home in ${d.name} as it is, and look after it as part of the town's story` });
  if (c.red) options.push({ id: 'redevelop', text: `Rebuild the worn homes of ${d.name}, about ${Math.min(RENEW.quarterMax, c.red.due)} of its ${c.red.n}, one after another (some wood and stone each, and a few days out of their home for the people who live there)` });
  if (c.mon) options.push({ id: 'monument', text: `Raise the Monument in ${d.name}: ${PROJECTS.monument.cost.wood} firewood and ${PROJECTS.monument.cost.stone} stone, many days of work, and a steady lift in mood once it stands` });
  if (c.ave.length) options.push({ id: 'avenue', text: `Lay a straight road from ${d.name} toward the middle of town (${c.ave.length} tiles, a little stone) so it is easy to find your way and looks like a plan` });
  return options;
}
/* a site for a big building near a district's middle: the ground right there is often built over, so widen the search step by step, and take the town's own pick as the last resort */
function placeNear(w, type, d) {
  const x = Math.round(d.cx), y = Math.round(d.cy);
  for (const [dx, dy] of [[0, 0], [14, 0], [-14, 0], [0, 12], [0, -12], [14, 12], [-14, -12], [14, -12], [-14, 12]]) { const bp = placeBuilding(w, type, false, { x: x + dx, y: y + dy }); if (bp) return bp }
  return placeBuilding(w, type);
}
/* no site could be found: say so once, and do not offer that kind again for a while (v0.40 booked a square it could not place) */
function noRoom(w, id, d) { const D = designState(w); D.cool = D.cool || {}; D.cool[id] = w.day + 40; w.say(`There is no room for that in ${d.name} just now.`); return null }
/* do the chosen thing; returns true if something was started. who: 'council' words come from recordDecision, a player's choice is written to the log */
function applyProject(w, d, id, c, say) {
  if (id === 'square' && c.canSquare) { const pl = w.of('plaza').length, bp = placeNear(w, 'plaza', d); if (!bp) return noRoom(w, id, d); const e = ledgerAdd(w, 'square', d, `A square for ${d.name}`, { plazas: pl }); say(`to lay out a square in ${d.name}.`); return e }
  if (id === 'remodel' && c.rem && !w.bpAt.has(c.rem.y * CFG.W + c.rem.x)) { const bp = makeBp(w, 'upgrade', c.rem.x, c.rem.y, { target: c.rem.id, toStyle: (c.rem.style || 0) + 1 }); const e = ledgerAdd(w, 'remodel', d, `An old home rebuilt in ${d.name}`, { bp: bp.id }); say(`to rebuild an old home in ${d.name}.`); return e }
  if (id === 'heritage' && c.her) { c.her.heritage = true; const e = ledgerAdd(w, 'heritage', d, `The oldest home in ${d.name} kept as it is`, {}); w.sayAt(c.her, `The council marks an old home in ${d.name} to be kept as it is.`); say(`to keep the oldest home in ${d.name} as it is.`); return e }
  if (id === 'monument' && c.mon) { const bp = placeNear(w, 'monument', d); if (!bp) return noRoom(w, id, d); bp.maxWorkers = 6; bp.proj = true; const P = w.proj; P.waits = 0; P.active = { type: 'monument', since: w.day, backers: [], names: [], champ: '' }; const e = ledgerAdd(w, 'monument', d, `The Monument raised in ${d.name}`, { bp: bp.id }); w.emit('project', 'Work begins on the Monument.', { id: 'monument' }); say(`to raise the Monument in ${d.name}.`); return e }
  if (id === 'redevelop' && c.red) { const R = renewState(w); R.q[d.key] = { left: Math.min(RENEW.quarterMax, c.red.due), since: w.day, name: d.name }; const e = ledgerAdd(w, 'redevelop', d, `The worn homes of ${d.name} rebuilt, a few at a time`, { dkey: d.key }); say(`to rebuild the worn homes of ${d.name}, a few at a time.`); return e }
  if (id === 'avenue' && c.ave.length) { const ids = []; for (const [x, y] of c.ave) { if (w.bpAt.has(y * CFG.W + x)) continue; const bp = makeBp(w, 'road', x, y); if (bp) ids.push(bp.id) } if (!ids.length) return noRoom(w, id, d); const e = ledgerAdd(w, 'avenue', d, `A straight road laid from ${d.name} toward the centre`, { bps: ids, dkey: d.key }); say(`to lay a straight road from ${d.name} toward the middle of town.`); return e }
  return null;
}
function proposeProject(w) {
  const D = designState(w), view = districtsView(w), st = designStyle(w), play = !!(w.play && w.play.on);
  const cands = view.list.filter(d => d.pop >= 12 && D.beauty[d.key] !== undefined).sort((a, b) => D.beauty[a.key] - D.beauty[b.key] || a.key - b.key);
  const open = new Set(D.ledger.filter(e => e.state === 'approved' || e.state === 'proposed').map(e => e.dist)); const d = cands.find(c => !open.has(c.name)); if (!d) return false;
  const c = projectCtx(w, d), options = projectChoices(w, d, c); if (!options.length) return false;
  const b = D.beauty[d.key], def = c.canSquare ? 'square' : c.red && b < 60 ? 'redevelop' : c.rem && b < 45 ? 'remodel' : c.her ? 'heritage' : c.rem ? 'remodel' : c.ave.length ? 'avenue' : c.mon ? 'monument' : 'wait', topic = `${d.name} scores ${b} out of 100 for looks, the lowest of the town's districts that has a choice to make${st ? ` by the ideals of a ${st.name.toLowerCase()}` : ''}. What should be done about it?`;
  if (play) {       // the player decides: the proposal waits in the ledger with its choices; a rule can approve the default for them
    if (D.rules[def]) { applyProject(w, d, def, c, t => w.emit('design', `Approved by your rule: ${t}`, { kind: def })); return true }
    D.ledger.unshift({ id: ++D.seq, kind: 'proposal', day: w.day, dist: d.name, dkey: d.key, text: `${d.name}: ${b} out of 100 for looks`, state: 'proposed', options: options.map(o => ({ id: o.id, text: o.text })), def, topic }); if (D.ledger.length > DESIGN.ledgerMax) D.ledger.pop();
    w.emit('design', `A project for ${d.name} is waiting for your decision (Design, in the City card).`, { kind: 'proposal' }); return true;
  }
  options.push({ id: 'wait', text: `Leave ${d.name} for now` });
  ask(w, { kind: 'design', topic, options, default: def,
    apply: (id, sp, reason, src) => { if (!applyProject(w, d, id, c, t => recordDecision(w, t, sp, src))) recordDecision(w, `to leave ${d.name} for now.`, sp, src) } });
  return true;
}
/* the player answers a waiting proposal: choose one of its options (change), the default (approve) or nothing (reject) */
function designDecide(w, id, choice) {
  const D = designState(w), e = D.ledger.find(x => x.id === id && x.state === 'proposed'); if (!e) return false;
  if (choice === 'reject' || choice === 'wait') { e.state = 'rejected'; e.done = w.day; w.emit('design', `You turned down the project for ${e.dist}.`, { kind: 'rejected' }); return true }
  const d = districtsView(w).list.find(x => x.name === e.dist); if (!d || !e.options.some(o => o.id === choice)) { e.state = 'lapsed'; return false }
  const r = applyProject(w, d, choice, projectCtx(w, d), t => w.emit('design', `You approved ${t}`, { kind: choice }));
  if (!r) { e.state = 'lapsed'; w.say(`The project for ${e.dist} could not go ahead: things have changed since it was proposed.`); return false }
  e.state = 'taken'; e.took = choice; e.done = w.day; return true;
}
function designRule(w, kind, on) { const D = designState(w); if (!(kind in D.rules)) return false; D.rules[kind] = !!on; return true }

/* the day hook (city slot): score every few days, commission at the right size, then a project every few weeks */
function designDay(w) {
  if (w.pop < DESIGN.first && !(w.design && w.design.style)) return;
  const D = designState(w), play = !!(w.play && w.play.on); if (!play && !autoOn(w, 'build')) return;
  if (w.day % DESIGN.every === 0 || !D.avg) designScore(w);
  ledgerTick(w);
  if (w.day >= D.next && ((!D.style && w.pop >= DESIGN.first) || (D.style && w.pop >= D.pop0 * DESIGN.rethink && D.pop0 > 0) || (D.style && w.pop >= DESIGN.replanPop && w.day - Math.max(D.since, D.looked || 0) >= DESIGN.replan))) commission(w, D.style ? (w.pop >= D.pop0 * DESIGN.rethink ? `The town has grown to ${w.pop} people since the plan was drawn.` : `It is many years since the plan was drawn, and the town has changed around it.`) : `The village has grown to ${w.pop} people, and homes are going up wherever there is room.`);
  else if (D.style && w.day >= D.nextProj && D.next < w.day + 5000) {
    const fast = (w.spd || 0) >= DESIGN.fast, pending = D.ledger.filter(e => e.state === 'proposed').length;
    if (play && pending >= (fast ? DESIGN.pendMaxFast : DESIGN.pendMax)) { D.nextProj = w.day + 4; return }       // answered ones first: at fast speeds only one waits at a time
    D.nextProj = w.day + DESIGN.projEvery * (play && fast ? 2 : 1); proposeProject(w);
  }
}
/* one line for the City card */
function designText(w) {
  const D = w.design, st = designStyle(w); if (!D || !st) return '';
  return `The council follows a plan: a <b>${st.name.toLowerCase()}</b>, after ${st.real}. The town's looks score <b>${D.avg}</b> out of 100.`;
}
