/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   colonylife.js — v0.57 (#377, #374, #373): the people and rovers of a colony, and what each of them is doing.
   Everybody has a round of stops (a door, the pad, the panels, a find) and walks between them on a grid that knows what stands where, so nobody walks through a building; tubes are crossed
   only at the plates. Where someone is follows from the colony's clock alone. Display only: the simulation knows how many people live there, not who they are.
   ========================================================================== */
const CL = { G: 8, WALK: 17, DRIVE: 30, MAX: 14 };
const COL_BANDS = { sci: '#b07ae0', farm: '#5fb75a', water: '#3f8fd0', tech: '#e8873a', med: '#e05a5a', power: '#f0c94a' };
const COL_SKIN = ['#f0cfa8', '#e0b48a', '#c8935f', '#a8714a', '#7a4f33'], COL_HAIR = ['#3d2b1f', '#1f1a18', '#8a5a2a', '#c98a4a', '#b9bdc2'];
/* the work of the visible people: [job, colour band, the kinds of building on the round, a life goal, what they think about] */
const COL_JOBS = [
  ['Geologist', 'sci', ['find', 'shop', 'dome'], 'To make the next great find', ['These rocks are older than any village.', 'I want a closer look at that ridge.']],
  ['Greenhouse keeper', 'farm', ['food', 'dome', 'food'], 'To grow an apple tree here', ['The seedlings like it here.', 'Fresh greens tonight!']],
  ['Engineer', 'tech', ['shop', 'air', 'pad'], 'To build something that lasts', ['That seal needs another look.', 'Everything hums the way it should.']],
  ['Water technician', 'water', ['water', 'find', 'water'], 'To never see a tank run dry', ['Clean and cold, straight from the ice.', 'One more filter to change.']],
  ['Loader', 'tech', ['pad', 'shop', 'food'], 'To fly a ship of their own', ['Who packed this crate?', 'It weighs less than it did at home.']],
  ['Electrician', 'power', ['solar', 'solar', 'shop'], 'To light up the whole colony', ['Dust on the panels again.', 'The lights will stay on tonight.']],
  ['Doctor', 'med', ['dome', 'dome', 'air'], 'To see the first child here grow up', ['Everyone needs more sleep.', 'No one is ill today. Good.']]
];
const COL_AT = { dome: 'Visiting a habitat', food: 'Working at the greenhouse', shop: 'Working at the workshop', air: 'Checking the air plant', water: 'Checking the water plant', pad: 'Working at the landing pad', solar: 'Cleaning the panels', reactor: 'Checking the reactor', find: 'Working at a find' };
const COL_TO = { dome: 'Walking to a habitat', food: 'Walking to the greenhouse', shop: 'Walking to the workshop', air: 'Walking to the air plant', water: 'Walking to the water plant', pad: 'Walking to the landing pad', solar: 'Walking to the panels', reactor: 'Walking to the reactor', find: 'Walking to a find' };
const COL_WHERE = { dome: 'Habitat', food: 'Greenhouse', shop: 'Workshop', air: 'Air plant', water: 'Water plant', pad: 'Landing pad', solar: 'Solar array', reactor: 'Fission reactor', find: 'Find' };

function colLife(w, c, M, PL) {
  const T = COL.T, G = CL.G, W = Math.floor(COL.W * T / G), H = Math.floor(COL.H * T / G), base = M.lev[M.spot.y * COL.W + M.spot.x];
  const land = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = Math.floor((y + 0.5) * G / T) * COL.W + Math.floor((x + 0.5) * G / T), t = M.ter[i]; if ((t !== T_PLAIN && t !== T_CRATER) || Math.abs(M.lev[i] - base) > 1) land[y * W + x] = 1 }
  /* a plate in the middle of every stretch of tube between two joints */
  const plates = PL.streets.filter(s => Math.abs(s[3] - s[1]) > Math.abs(s[2] - s[0]) || Math.round(Math.min(s[0], s[2]) / COL_PLAN.sx) % 2 === 0).map(s => ({ x: Math.round((s[0] + s[2]) / 2), y: Math.round((s[1] + s[3]) / 2), v: Math.abs(s[3] - s[1]) > Math.abs(s[2] - s[0]) }));
  const make = (mx, up, dn) => {
    const g = land.slice(), box = (x0, y0, x1, y1, v) => { for (let y = Math.max(0, Math.ceil(y0 / G - 0.5)); y <= Math.min(H - 1, Math.floor(y1 / G - 0.5)); y++) for (let x = Math.max(0, Math.ceil(x0 / G - 0.5)); x <= Math.min(W - 1, Math.floor(x1 / G - 0.5)); x++) if (v || !land[y * W + x]) g[y * W + x] = v };
    for (const t of PL.tubes) { const n = Math.ceil(Math.hypot(t[2] - t[0], t[3] - t[1]) / 6); for (let i = 0; i <= n; i++) { const x = t[0] + (t[2] - t[0]) * i / n, y = t[1] + (t[3] - t[1]) * i / n; box(x - 9, y - 9, x + 9, y + 12, 1) } }
    for (const b of PL.items) { const f = colFine.FITX[b.k] || 0, q = colFine.FITW[b.k] || [-30, 30], r = (b.r || 18) - 18; box(b.x + f + q[0] - r - mx, b.y - 34 - r - up, b.x + f + q[1] + r + mx, b.y + 7 + dn, 1) }
    for (const j of PL.joints) box(j.x - 13 - mx, j.y - 13 - up, j.x + 13 + mx, j.y + 15 + dn, 1);
    for (const f of PL.fields) box(f.x - 30 - mx, f.y - 24 - up, f.x + 30 + mx, f.y + 18 + dn, 1);
    const P = PL.pad; box(P.x - 34 - mx, P.y - 19 - up, P.x + 34 + mx, P.y + 20 + dn, 1); box(P.x + 36 - mx, P.y - 6 - up, P.x + 82 + mx, P.y + 44 + dn, 1);
    const h = mx > 8 ? 14 : 6; for (const p of plates) p.v ? box(p.x - 26, p.y - h, p.x + 26, p.y + h, 0) : box(p.x - h, p.y - 30 - up, p.x + h, p.y + 34 + dn, 0);       // the way over a tube stays open, wider for wheels
    return g;
  };
  const foot = make(3, 0, 0), wheel = make(16, 0, 18);
  const near = (g, x, y) => { const cx = clamp(Math.floor(x / G), 0, W - 1), cy = clamp(Math.floor(y / G), 0, H - 1); if (!g[cy * W + cx]) return cy * W + cx; for (let r = 1; r < 14; r++) { let best = -1, bd = 1e9; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const X = cx + dx, Y = cy + dy; if (X < 0 || Y < 0 || X >= W || Y >= H || g[Y * W + X]) continue; const d = dx * dx + dy * dy - (dy > 0 ? 0.5 : 0); if (d < bd) { bd = d; best = Y * W + X } } if (best >= 0) return best } return -1 };
  const clear = (g, a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4); for (let i = 0; i <= n; i++) { const x = Math.floor((a[0] + (b[0] - a[0]) * i / n) / G), y = Math.floor((a[1] + (b[1] - a[1]) * i / n) / G); if (g[y * W + x]) return false } return true };
  /* shortest way on the grid (an A* with a bucket queue), then pulled straight where nothing is in the way */
  const cost = new Float32Array(W * H), from = new Int32Array(W * H), shut = new Uint8Array(W * H);
  const way = (g, a, b) => {
    const s = near(g, a[0], a[1]), e = near(g, b[0], b[1]); if (s < 0 || e < 0) return null; const mid = i => [(i % W + 0.5) * G, (Math.floor(i / W) + 0.5) * G]; if (s === e) return [mid(s), mid(e)];
    cost.fill(1e9); from.fill(-1); shut.fill(0); const ex = e % W, ey = Math.floor(e / W), h = i => Math.hypot(i % W - ex, Math.floor(i / W) - ey), Q = [], put = (i, f) => { const k = Math.floor(f); (Q[k] || (Q[k] = [])).push(i) }; cost[s] = 0; put(s, h(s));
    let done = false; for (let k = 0; k < Q.length && !done; k++) { const q = Q[k]; if (!q) continue; while (q.length) { const i = q.pop(); if (shut[i]) continue; shut[i] = 1; if (i === e) { done = true; break } const x = i % W, y = Math.floor(i / W), ci = cost[i];
      for (let d = 0; d < 8; d++) { const dx = [1, -1, 0, 0, 1, 1, -1, -1][d], dy = [0, 0, 1, -1, 1, -1, 1, -1][d], X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const j = Y * W + X; if (shut[j] || g[j] || (d > 3 && (g[y * W + X] || g[Y * W + x]))) continue; const v = ci + (d > 3 ? 1.414 : 1); if (v < cost[j] - 1e-6) { cost[j] = v; from[j] = i; put(j, Math.max(k, v + h(j))) } } } }
    if (!done) return null; const p = []; for (let i = e; i >= 0; i = from[i]) p.push(mid(i)); p.reverse();
    const out = [p[0]]; let i = 0; while (i < p.length - 1) { let j = Math.min(p.length - 1, i + 60); while (j > i + 1 && !clear(g, p[i], p[j])) j--; out.push(p[j]); i = j } return out;
  };
  /* where one stands to work at a thing */
  const stops = { dome: [], food: [], shop: [], air: [], water: [], solar: [], reactor: [], pad: [[PL.pad.x + 28, PL.pad.y + 30], [PL.pad.x - 26, PL.pad.y + 28], [PL.pad.x + 58, PL.pad.y + 54]], find: [] };
  for (const b of PL.items) if (!b.site) stops[b.k].push([b.x + (b.front ? 22 : 4), b.y + 17]); for (const f of PL.fields) if (!f.site) stops[f.k].push([f.x - 8, f.y + 27]);
  for (const d of c.disc || []) { const s = M.sites[d.i]; if (s && Math.hypot(s.x - M.spot.x, (s.y - M.spot.y) * 1.3) < 34) stops.find.push([(s.x + 0.5) * T - 18, (s.y + 0.5) * T + 14]) }
  const round = (g, list, speed, pause) => {        // [x0, y0, x1, y1, start, end, leg] in seconds; the way back to the first stop closes it
    const seg = []; let t = 0; for (let i = 0; i < list.length; i++) { const a = list[i], b = list[(i + 1) % list.length], p = way(g, a.p, b.p); if (!p) return null; for (let k = 1; k < p.length; k++) { const l = Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]); if (l < 0.5) continue; seg.push({ a: p[k - 1], b: p[k], t0: t, t1: t += l / speed, to: b.k, from: a.k }) }
      const e = p[p.length - 1]; seg.push({ a: e, b: e, t0: t, t1: t += pause(i), to: b.k, at: true }) } return { seg, total: t } };
  const people = [], n = Math.min(CL.MAX, Math.floor(c.pop / 8)), domes = PL.items.filter(b => b.k === 'dome' && !b.site).length;
  for (let i = 0; i < n; i++) {
    const h = hash2(i * 77 + 13, c.id * 131 + (w.seed | 0)) >>> 0, J = COL_JOBS[i % COL_JOBS.length], sex = h & 1 ? 'f' : 'm', first = sex === 'f' ? NAMES_F : NAMES_M;
    const list = []; J[2].concat(['dome']).forEach((k, q) => { const s = stops[k].length ? k : 'dome', l = stops[s]; if (!l.length) return; const b = l[(h >>> (q * 3 + 2)) % l.length], p = [b[0] + (i % 3 - 1) * 13, b[1] + (i % 2) * 5]; if (list.length && list[list.length - 1].p[0] === p[0] && list[list.length - 1].p[1] === p[1]) return; list.push({ k: s, p }) });
    const r = list.length > 1 ? round(foot, list, CL.WALK, q => 4 + (h >>> (q * 4)) % 9) : null; if (!r) continue;
    people.push({ col: 'person', i, name: first[(h >>> 4) % first.length] + ' ' + SURNAMES[(h >>> 12) % SURNAMES.length], age: 24 + (h >>> 7) % 34, job: J[0], band: COL_BANDS[J[1]], goal: J[3], thoughts: J[4], home: 1 + (h >>> 9) % Math.max(1, domes), skin: COL_SKIN[(h >>> 5) % COL_SKIN.length], hair: COL_HAIR[(h >>> 15) % COL_HAIR.length], r, off: (h >>> 3) % 997 });
  }
  const rovers = [], wk = c.sys ? c.sys.work.lv : c.pop >= 50 ? 1 : 0;
  if (wk > 0) {
    const sh = PL.items.find(b => b.k === 'shop' && !b.site), at = sh ? [sh.x, sh.y + 26] : [PL.pad.x - 60, PL.pad.y + 30];
    let tight = null; const drive = (list, pause) => round(wheel, list, CL.DRIVE, pause) || round(tight || (tight = make(5, 0, 6)), list, CL.DRIVE, pause) || round(foot, list, CL.DRIVE, pause);       // wide berth where there is room, closer where a tube corridor is tight
    const a = sh ? drive([{ k: 'pad', p: [PL.pad.x + 20, PL.pad.y + 62] }, { k: 'shop', p: at }], () => 7) : null; if (a) rovers.push({ col: 'rover', i: 0, name: 'Cargo rover', r: a, off: 0, load: { shop: '#cfe9f8', pad: null }, note: 'Carries crates and ice between the landing pad and the workshop.' });
    const f = stops.find[0] ? drive([{ k: 'shop', p: at }, { k: 'find', p: stops.find[0] }], () => 10) : null; if (f) rovers.push({ col: 'rover', i: 1, name: 'Survey rover', r: f, off: 40, load: { find: null, shop: '#b6bec8' }, note: 'Drives out to the finds and brings samples and metal home.' });
  }
  const used = plates.filter(p => people.concat(rovers).some(q => q.r.seg.some(s => !s.at && colSegHits(s, p))));
  return { people, rovers, plates: used, tracks: rovers.map(q => q.r.seg.filter(s => !s.at).map(s => [s.a, s.b])) };
}
const colSegHits = (s, p) => { const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1], L = dx * dx + dy * dy || 1, t = clamp(((p.x - s.a[0]) * dx + (p.y - s.a[1]) * dy) / L, 0, 1); return Math.hypot(p.x - s.a[0] - t * dx, p.y - s.a[1] - t * dy) < 12 };
/* where a person or rover is at this moment of the colony's clock (ms) */
function colWhere(q, now) {
  const R0 = q.r, t = (now / 1000 + q.off) % R0.total; let lo = 0, hi = R0.seg.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (R0.seg[m].t1 <= t) lo = m + 1; else hi = m } const s = R0.seg[lo], f = s.at ? 0 : (t - s.t0) / (s.t1 - s.t0);
  let dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1]; if (s.at && lo) { const p = R0.seg[lo - 1]; dx = p.b[0] - p.a[0]; dy = p.b[1] - p.a[1] }
  return { x: s.a[0] + (s.at ? 0 : dx * f), y: s.a[1] + (s.at ? 0 : dy * f), dx, dy, at: !!s.at, to: s.to, from: s.from };
}
const colDoing = (q, now) => { const p = colWhere(q, now); return i18n(q.col === 'rover' ? (p.at ? 'Stopped: {place}' : 'Driving to: {place}') : p.at ? COL_AT[p.to] : COL_TO[p.to], { place: i18n(COL_WHERE[p.to]) }) };
/* draws everything that moves, back to front, and remembers where it was for the pointer */
function colMovers(g, c, BL, now, lost, sel) {
  const F = colFine, L = BL.life, items = [], at = R.colAt = []; if (lost || !L) return;
  for (const q of L.rovers) { const p = colWhere(q, now); at.push({ q, x: p.x, y: p.y - 12, r: 22 }); const cargo = p.at ? null : q.load[p.to]; items.push({ y: p.y, f: () => { if (sel === q) colRing(g, p.x, p.y, 26, 8); Math.abs(p.dy) > Math.abs(p.dx) * 1.6 ? F.roverFront(g, p.x, p.y) : F.roverSide(g, p.x, p.y, { dir: p.dx < 0 ? -1 : 1, cargo }) } }) }
  for (const q of L.people) { const p = colWhere(q, now), carry = p.at ? null : p.from === 'pad' ? '#e8873a' : p.from === 'food' ? '#8fc45a' : p.from === 'find' ? '#cfe9f8' : null; at.push({ q, x: p.x, y: p.y - 11, r: 12 });
    items.push({ y: p.y, f: () => { if (sel === q) colRing(g, p.x, p.y, 10, 4); F.colonist(g, p.x, p.y, { dir: p.dx < 0 ? -1 : 1, step: p.at ? 0 : (now / 200 + q.i | 0) % 2, band: q.band, skin: q.skin, hair: q.hair, carry }) } }) }
  // the ship from home comes down onto the pad, is unloaded and lifts off again, for as long as supplies still come
  if (c.state !== 'self-sufficient' && BL.P) { const ph = (now / 1000 + c.id * 11) % 70; let off = null, fl = 0;
    if (ph < 6) { off = (1 - Math.sin(ph / 6 * Math.PI / 2)) * 300; fl = ph < 5 } else if (ph < 50) off = 0; else if (ph < 56) { off = (1 - Math.cos((ph - 50) / 6 * Math.PI / 2)) * 300; fl = ph > 51 }
    if (off != null) { const x = Math.round(BL.P[0] * COL_AP), y0 = Math.round(BL.P[1] * COL_AP + 2), y = Math.round(y0 - off); items.push({ y: y0, f: () => { F.lander(g, x, y); if (fl) { const len = 12 + (now / 70 % 3 | 0) * 4; g.fillStyle = (now / 90 | 0) % 2 ? '#ffd36a' : '#ff9a3a'; g.fillRect(x - 4, y - 2, 8, len); g.fillStyle = '#fff6cf'; g.fillRect(x - 2, y - 2, 4, len - 6) } } }) } }
  items.sort((p, q) => p.y - q.y); for (const it of items) it.f();
}
function colRing(g, x, y, rx, ry) { g.strokeStyle = '#ffffff'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(Math.round(x), Math.round(y), rx, ry, 0, 0, 6.3); g.stroke() }

/* ---------- v0.57 (#373): click or tap anything in the colony to read about it. R.colPick holds what was chosen: a person or rover by number, a building by where it stands, a find by its index, the pad. ---------- */
function colPickAt(w, c, wx, wy) {
  const BL = R.colBase && R.colBase.day; if (!BL) return null; const M = colonyMap(w, c), T = COL.T;
  let best = null, bd = 1; for (const a of R.colAt || []) { const d = Math.hypot(wx - a.x, wy - a.y) / Math.max(a.r, 14 / R.cam.z); if (d < bd) { bd = d; best = { k: a.q.col, i: a.q.i } } } if (best) return best;
  for (const h of BL.hits) if (Math.abs(wx - h.x) < h.w / 2 && Math.abs(wy - h.y) < h.h / 2 + 4) return { k: 'mod', x: h.x, y: h.y };
  for (const d of c.disc || []) { const s = M.sites[d.i]; if (s && Math.hypot(wx - (s.x + 0.5) * T, wy - (s.y + 0.5) * T) < 18) return { k: 'find', i: d.i } }
  if (BL.P && Math.hypot(wx - BL.P[0] * COL_AP, wy - BL.P[1] * COL_AP) < 34) return { k: 'pad' };
  return null;
}
function colPicked(c) {
  const p = R.colPick, BL = R.colBase && R.colBase.day; if (!p || p.cid !== c.id || !BL) return null;
  if (p.k === 'person' || p.k === 'rover') { const q = BL.life && (p.k === 'person' ? BL.life.people : BL.life.rovers).find(q => q.i === p.i); return q ? Object.assign({ q }, p) : null }
  if (p.k === 'mod') { const h = BL.hits.find(h => h.x === p.x && h.y === p.y); return h ? Object.assign({ h }, p) : null }
  return p;
}
function colPick(w, c, wx, wy) { const p = colPickAt(w, c, wx, wy); R.colPick = p ? Object.assign({ cid: c.id }, p) : null; colHtml = ''; colPanelRender() }
const colRow = (k, v) => `<span>${escapeHtml(i18n(k))}</span><span>${escapeHtml(v)}</span>`;
function colPickCard(w, c) {
  const p = colPicked(c); if (!p) return ''; const card = (kind, name, side, body) => `<div class="card colpickcard"><button class="colx" data-colx title="${escapeHtml(i18n('Close'))}">✕</button><h3>${escapeHtml(i18n(kind))}</h3><div class="poprow"><b class="big">${escapeHtml(name)}</b><span class="hint">${escapeHtml(side || '')}</span></div>${body}</div>`, kv = rows => `<div class="colkv">${rows.join('')}</div>`, now = R.colT || 0;
  if (p.k === 'person') { const q = p.q; return card('Colonist', q.name, i18n('{n} years', { n: q.age }), `<div class="coljob"><i style="background:${q.band}"></i>${escapeHtml(i18n(q.job))}</div>` + kv([colRow('Doing', colDoing(q, now)), colRow('Lives in', i18n('Habitat {n}', { n: q.home })), colRow('Came from', villageName(w)), colRow('Life goal', i18n(q.goal)), colRow('Thinking', '“' + i18n(q.thoughts[(now / 9000 + q.i | 0) % q.thoughts.length]) + '”')])) }
  if (p.k === 'rover') return card('Rover', i18n(p.q.name), '', kv([colRow('Doing', colDoing(p.q, now))]) + `<div class="hint">${escapeHtml(i18n(p.q.note))}</div>`);
  if (p.k === 'mod') { const h = p.h, name = i18n(colArt.NAMES[h.k] || 'Module'), s = h.sys && c.sys ? c.sys[h.sys] : null, L = Math.ceil(Math.max(c.pop, SPACE.standPop) / SPACE.cap);
    const pic = `<canvas class="colpic" data-pic="${h.k}" width="96" height="72"></canvas>`;
    if (h.k === 'build') { const b = (c.bd || [])[0]; return card('Building', name, '', pic + (b ? kv([colRow('State', Math.round((1 - b.left / b.tot) * 100) + '%'), colRow('Carries', i18n(COLSYS_NAME[b.k]) + ' ' + i18n('level {n}', { n: b.to }))]) : '')) }
    const rows = s ? [colRow('State', i18n(s.brk ? 'broken' : s.lv >= L ? 'running' : 'short')), colRow('Carries', i18n('{n} of {m} people', { n: Math.min(Math.round(c.pop), s.lv * SPACE.cap), m: Math.round(c.pop) }))] : [colRow('Lives in', i18n('Home to some of the {n} colonists', { n: Math.round(c.pop) }))];
    return card('Building', name, s ? i18n('level {n}', { n: s.lv }) : '', pic + kv(rows)) }
  const M = colonyMap(w, c);
  if (p.k === 'find') { const s = M.sites[p.i], d = (c.disc || []).find(d => d.i === p.i); return s ? card('Find', colFindName(M, s), '', d && d.year ? kv([colRow('Found', 'Y' + d.year)]) : '') : '' }
  return card('Building', i18n('Landing pad'), '', `<div class="hint">${escapeHtml(i18n(c.state === 'self-sufficient' ? 'No supply ships are needed any more.' : 'Ships from home set down here with food and parts.'))}</div>`);
}
/* the picture on a building's card, drawn with the same brushes as the map */
function colPickPic(c) {
  const el = $('colBody').querySelector('canvas[data-pic]'); if (!el) return; const F = colFine, g = el.getContext('2d'), k = el.dataset.pic, kind = { habitat: 'dome', air: 'air', water: 'water', food: 'food', workshop: 'shop', power: 'solar', reactor: 'reactor', build: 'site' }[k] || 'dome';
  g.clearRect(0, 0, 96, 72); F.portrait(g, colBodyKey(colBody(world, c)), kind, 48, 46);
}
/* the ring round what is chosen (the movers draw their own), and what a chosen person is thinking */
/* a broken building smokes and blinks red, day and night */
function colTrouble(g, c, BL) {
  if (!c.sys) return; const now = R.colT || 0;
  for (const h of BL.hits) { const s = h.sys && c.sys[h.sys]; if (!s || !s.brk) continue; const top = h.y - h.h / 2;
    for (let k = 0; k < 5; k++) { const t = (now / 2600 + k / 5 + h.x * 0.013) % 1, r = 3 + t * 6; g.fillStyle = `rgba(60,62,74,${0.85 * (1 - t)})`; g.beginPath(); g.arc(h.x + 6 + Math.sin(t * 5 + k) * 4, top - t * 30, r, 0, 7); g.fill() }
    if ((now / 450 | 0) % 2) { g.fillStyle = 'rgba(255,74,60,.35)'; g.fillRect(h.x - 9, top - 1, 8, 8); g.fillStyle = '#ff4a3c'; g.fillRect(h.x - 7, top + 1, 4, 4) } }
}
function colMarks(g, c, BL) {
  colTrouble(g, c, BL);
  const p = colPicked(c); if (!p) return;
  if (p.k === 'mod') { g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.setLineDash([5, 4]); g.strokeRect(Math.round(p.h.x - p.h.w / 2) - 2, Math.round(p.h.y - p.h.h / 2) - 6, p.h.w + 4, p.h.h + 14); g.setLineDash([]) }
  if (p.k === 'pad') colRing(g, BL.P[0] * COL_AP, BL.P[1] * COL_AP, 36, 20);
  if (p.k === 'person') { const a = (R.colAt || []).find(a => a.q === p.q); if (!a) return; const t = '“' + i18n(p.q.thoughts[((R.colT || 0) / 9000 + p.q.i | 0) % p.q.thoughts.length]) + '”'; g.save(); g.translate(a.x, a.y - 20); g.scale(1 / R.cam.z, 1 / R.cam.z); g.font = '12px system-ui,sans-serif'; const bw = g.measureText(t).width + 14; g.fillStyle = 'rgba(255,255,255,.96)'; g.beginPath(); g.roundRect(-bw / 2, -26, bw, 22, 7); g.fill(); g.beginPath(); g.arc(0, 0, 2.4, 0, 7); g.fill(); g.fillStyle = '#1c222c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, -15); g.restore() }
}
