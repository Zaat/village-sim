/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   colony.js — v0.50 (#222) the second world: the map of the colony.
   The colony is still the light record in w.space.colonies (space.js). This file gives it a place: a map made from the seed, the body the probe chose and the colony's number, so a save
   barely grows (only the discoveries found so far live in the record: c.disc). Terrain (craters, mountains, canyons, ice), four hidden finds (ice, a lava tube, metal-rich ground, a
   relic) and the slots where hubs, domes and tubes appear are all pure functions of those three numbers. What stands on the map follows the record (people, self-sufficiency, state).
   Drawing is display only: no random numbers outside colonyGen and colonyDiscoverDay (which uses w.r(), once, in the daily step, and only while a colony exists).
   ========================================================================== */
const COL = { W: 96, H: 64, T: 16, dayChance: 0.045, firstDay: 10 };
const colBodyKey = n => /moon of|outer/i.test(n || '') ? 'ice' : /mars/i.test(n || '') ? 'mars' : 'moon';
const COL_SITE_NAMES = { ice: 'Ice deposit', cave: 'Lava tube', metal: 'Metal-rich ground', relic: 'Unexplained relic' };
const COL_SITE_NAMES_ICE = { ice: 'Deep ice vein', cave: 'Ice cavern', metal: 'Metal-rich ground', relic: 'Unexplained relic' };
const T_PLAIN = 0, T_ROCK = 1, T_PEAK = 2, T_CRATER = 3, T_RIM = 4, T_CANYON = 5, T_ICE = 6, T_CRACK = 7;
const COL_ZN = ['plain', 'dust', 'basalt', 'mesa', 'rim', 'floor', 'canyon'];
const colBody = (w, c) => colBodyKey(c && c.body || (w.space && w.space.body));

/* ---------- small helpers: noise from integer hashes, so the same numbers give the same ground on every machine ---------- */
const colHash = (x, y, s) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1013904223)) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296 };
const colSm = t => t * t * (3 - 2 * t);
function colVn(x, y, s) { const xi = Math.floor(x), yi = Math.floor(y), xf = colSm(x - xi), yf = colSm(y - yi), a = colHash(xi, yi, s), b = colHash(xi + 1, yi, s), c = colHash(xi, yi + 1, s), d = colHash(xi + 1, yi + 1, s); return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf }
function colFbm(x, y, s, o) { let v = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { v += a * colVn(x * f, y * f, s + i * 17); n += a; a *= 0.5; f *= 2.03 } return v / n }
const colMix = (a, b, t) => a + (b - a) * t;
const colCanyonY = (C, x) => C.y0 + 3 * Math.sin(x / 7 + C.p1) + 2 * Math.sin(x / 3.1 + C.p2);
/* the colour of a zone at a point, before height is added */
function colZoneAt(key, ns, tx, ty, w) { const n = colFbm(tx / 14, ty / 14, ns, 3) + w; return key === 'moon' ? (n < 0.45 ? 'basalt' : n > 0.62 ? 'dust' : 'plain') : (n > 0.6 ? 'dust' : n < 0.38 ? 'basalt' : 'plain') }

/* ---------- the one height system ----------
   Every place has an integer level: 1 raised (mesas, crater rims), 0 ground, -1 sunk (crater floors, canyon floors), -2 canyon depths. Anywhere a higher level meets a lower one, the drawing adds the same lit edge,
   banded cliff face and soft shadow. F is the list of landmarks; each was placed from its own seed, so adding another kind later moves none of them. Returns [level, zone or null]. */
function colLand(F, tx, ty, w, forTile) {
  let l = 0, z = null;
  if (F.mesa) { let pen = 0; for (const a of F.anchors) pen = Math.max(pen, clamp((1.15 - Math.hypot((tx - a.x) / a.rx, (ty - a.y) / a.ry)) / 0.5, 0, 1)); if (colFbm(tx / 16 + 4, ty / 16, F.ns + 9, 2) + w * 0.8 - 0.5 * pen > 0.66) { l = 1; z = 'mesa' } }
  for (const c of F.craters) {
    const dx = tx - c.x, dy = (ty - c.y) * 1.12, d0 = Math.hypot(dx, dy) / c.r; if (d0 > 1.5) continue; const d = d0 + 0.07 * (colFbm(tx / 1.6, ty / 1.6, F.ns + 61, 2) - 0.5); if (d > 1.35) continue;
    let low = 0; if (c.br != null) { let da = Math.abs(Math.atan2(dy, dx) - c.br); if (da > Math.PI) da = 2 * Math.PI - da; low = clamp(1 - da / 0.75, 0, 1) }       // 1 at the low point of the rim: the way in
    const rimW = 0.36 * (1 - low * low * (3 - 2 * low)), floorR = 0.86 - 0.06 * low;
    if (d < floorR) { l = low > 0.55 && d > 0.5 - 0.15 * low ? 0 : -1; z = 'floor' } else if (d < floorR + rimW) { l = 1; z = 'rim' } else if (low > 0 && d < 1.22) { l = 0; z = null } else if (l > 0 && z === 'mesa') { l = 0; z = null }
  }
  if (F.canyon) {
    const C = F.canyon, dd = Math.abs(ty - colCanyonY(C, tx)); let gap = false; if (forTile) for (const g of C.gaps) if (tx >= g - 0.5 && tx <= g + 0.5) gap = true;       // a tile in a natural crossing is open
    if (!gap) for (const [x0, x1] of C.pieces) { if (tx < x0 - 0.5 || tx > x1 + 0.5) continue;
      const taper = Math.min(1, Math.sqrt(Math.max(0, Math.min((tx - x0 + 0.5) / 1.2, (x1 + 0.5 - tx) / 1.2)))), wd = 2.1 * taper;
      if (dd < wd) { l = dd < wd * 0.55 ? -2 : -1; z = 'canyon' } else if (dd < wd + 1.2 && l > 0) { l = 0; z = null } }
    if (l > 0 && z === 'mesa' && dd < 3.3) for (const [x0, x1] of C.pieces) if (tx > x0 - 1.8 && tx < x1 + 1.8) { l = 0; z = null; break }       // no mesa in or beside a crossing
  }
  return [l, z];
}
/* the walkable kind of a tile, read from the same height system the drawing uses */
function colTileKind(F, x, y) {
  const [l, z] = colLand(F, x + 0.5, y + 0.5, 0, true);
  if (z === 'canyon') return [T_CANYON, l, 6]; if (z === 'floor') return [T_CRATER, l, 5]; if (z === 'rim') return [T_RIM, l, 4]; if (l > 0) return [T_ROCK, l, 3];
  return [T_PLAIN, l, { plain: 0, dust: 1, basalt: 2 }[colZoneAt(F.key, F.ns, x + 0.5, y + 0.5, 0)]];
}

/* ---------- the map: a pure function of (seed, body, colony number). Each landmark has its own random stream, named for it, so none depends on another's numbers. ---------- */
function colonyGen(seed, key, id) {
  const { W, H } = COL, base = hash2(seed | 0, hash2(key.charCodeAt(0) * 977 + key.length, id * 131 + 7)), ns = base & 0x7fff;
  const st = tag => { let h = 7; for (let i = 0; i < tag.length; i++) h = (Math.imul(h, 31) + tag.charCodeAt(i)) | 0; return mulberry32(hash2(base, h)) };
  // the rival's place: the corner whose ground has the fewest mesas, so its base stands on open plain, not in a bay (the mesa field is a pure function of the seed; no other landmark is consulted)
  const spot = { x: W >> 1, y: H >> 1 }, rq = st('rival'), corners = [[W - 18, H - 16], [18, H - 16], [W - 18, 16], [18, 16]], mesaIn = c => { let n = 0; for (let y = -7; y <= 7; y++) for (let x = -9; x <= 9; x++) if (colFbm((c[0] + x) / 16 + 4, (c[1] + y) / 16, ns + 9, 2) > 0.6) n++; return key === 'moon' ? 0 : n };
  let rcn = corners[0], rbest = 1e9; for (const c of corners) { const sc = mesaIn(c) + rq() * 0.5; if (sc < rbest) { rbest = sc; rcn = c } }
  const rivalSpot = { x: rcn[0] + Math.round((rq() - 0.5) * 4), y: rcn[1] + Math.round((rq() - 0.5) * 4) };
  const anchors = [{ x: spot.x, y: spot.y, rx: 17, ry: 13 }, { x: rivalSpot.x, y: rivalSpot.y, rx: 9, ry: 7 }];       // ground kept clear for the village's base and the rival's
  const outside = (x, y, m) => anchors.every(a => Math.hypot((x - a.x) / (a.rx + m), (y - a.y) / (a.ry + m)) >= 1);
  // the canyon (Mars): pieces with narrow natural crossings between them, on the side away from the rival
  let canyon = null;
  if (key === 'mars') { const q = st('canyon'), north = rivalSpot.y > H / 2; canyon = { y0: (north ? 11 : 53) + Math.round(q() * 2), p1: q() * 6.283, p2: q() * 6.283, pieces: [], gaps: [] };
    let x = -3 - q() * 4; while (x < W + 3) { const len = 13 + q() * 14, g = 1.6 + q() * 0.4; canyon.pieces.push([x, x + len]); canyon.gaps.push(x + len + g / 2); x += len + g } }
  // craters: radius ranges per body; each from its own stream, clear of the bases, the canyon and the craters before it
  const spec = key === 'mars' ? [[4.2, 5.8], [2.8, 4.2], [2.8, 4.2], [1.8, 2.8], [2, 3.2]] : key === 'moon' ? [[5.8, 7], [3.2, 5], [3, 4.5], [2, 3.2], [2, 3.2], [1.5, 2.4], [1.5, 2.4], [1.5, 2.4], [1.2, 2]] : [[2.8, 3.6], [2, 2.8]], craters = [];
  spec.forEach(([r0, r1], k) => {
    const q = st('crater' + k), r = r0 + q() * (r1 - r0); let got = null;
    for (let t = 0; t < 60 && !got; t++) {
      const x = r + 3 + q() * (W - 2 * r - 6), y = r + 3 + q() * (H - 2 * r - 6), b = q() * 6.283; if (!outside(x, y, r * 1.35)) continue;
      if (canyon) { let bad = false; for (let u = x - r; u <= x + r; u += 2) if (Math.abs(y - colCanyonY(canyon, u)) < r + 4.4) bad = true; if (bad) continue }
      if (craters.some(c => Math.hypot(x - c.x, y - c.y) < (r + c.r) * 0.95)) continue; got = { x, y, r, br: r >= 2.8 ? b : null, sig: k === 0 && key === 'moon' };
    }
    if (got) craters.push(got);
  });
  const F = { key, ns, mesa: key !== 'moon', craters, canyon, anchors };
  const ter = new Uint8Array(W * H), lev = new Int8Array(W * H), zn = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const [t, l, z] = colTileKind(F, x, y), i = y * W + x; ter[i] = t; lev[i] = l; zn[i] = z }
  const open = t => t === T_PLAIN || t === T_CRATER;
  // the way into each crater is always open on the tile map: a line from the middle out through the low point of the rim
  for (const c of craters) if (c.br != null) for (let s = 0; s <= c.r * 1.6; s += 0.4) { const x = Math.floor(c.x + Math.cos(c.br) * s), y = Math.floor(c.y + Math.sin(c.br) / 1.12 * s); if (x < 0 || y < 0 || x >= W || y >= H) continue; const i = y * W + x; if (ter[i] === T_RIM || ter[i] === T_ROCK) { ter[i] = T_PLAIN; lev[i] = 0; zn[i] = 0 } }
  // what the village's people can reach on foot from the landing spot (the finds must lie there)
  const reach = new Uint8Array(W * H), bq = [spot.y * W + spot.x]; reach[bq[0]] = 1;
  for (let i = 0; i < bq.length; i++) { const p = bq[i], x = p % W, y = (p / W) | 0; for (const [dx, dy] of NB) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx; if (!reach[j] && open(ter[j])) { reach[j] = 1; bq.push(j) } } }
  // the four finds (five places): each from its own stream; ice on a crater floor when the world has one
  const want = [['ice', 'crater', 14], ['cave', 'plain', 12], ['metal', 'plain', 14], ['relic', 'plain', 26], ['ice', 'crater', 20]], sites = [], breached = craters.filter(c => c.br != null);
  want.forEach(([k, how, d], i) => {
    const q = st('find' + i); let got = null;
    for (let t = 0; t < 700 && !got; t++) {
      let x, y; if (how === 'crater' && breached.length && t < 500) { const c = breached[Math.floor(q() * breached.length)]; x = Math.floor(c.x + (q() - 0.5) * c.r * 0.5); y = Math.floor(c.y + (q() - 0.5) * c.r * 0.4) } else { x = 4 + Math.floor(q() * (W - 8)); y = 4 + Math.floor(q() * (H - 8)) }
      const tk = ter[y * W + x]; if (!reach[y * W + x]) continue; if (how === 'crater' && t < 500 && breached.length ? tk !== T_CRATER : tk !== T_PLAIN) continue;
      if (!outside(x + 0.5, y + 0.5, 1) || Math.hypot(x - spot.x, y - spot.y) < Math.max(10, d - t / 25) || sites.some(s => Math.hypot(x - s.x, y - s.y) < Math.max(6, 9 - t / 60))) continue;
      if (k === 'cave' && t < 250) { let wall = false; for (const [dx, dy] of NB) { const u = ter[(y + dy) * W + x + dx]; if (u === T_ROCK || u === T_RIM || u === T_CANYON) wall = true } if (!wall) continue }       // at the foot of a cliff, if the map has one
      got = { k, x, y };
    }
    if (!got) { for (let y = 4; y < H - 4 && !got; y++) for (let x = 4; x < W - 4 && !got; x++) if (ter[y * W + x] === T_PLAIN && reach[y * W + x] && outside(x + 0.5, y + 0.5, 1) && !sites.some(s => Math.hypot(x - s.x, y - s.y) < 6)) got = { k, x, y } }       // last resort: any open ground
    if (!got) got = { k, x: 4 + i * 3, y: 4 };
    sites.push(got);
  });
  // slots for what the colony builds, in the order it builds them: a fixed spiral round the landing spot, so a bigger colony never moves what stood already
  const sq = st('slots'), slots = [{ x: spot.x, y: spot.y }];
  for (let i = 1; i < 72; i++) {
    for (let tries = 0; tries < 40; tries++) {
      const a = i * 2.39996 + sq() * 0.9, rad = 3.1 + Math.sqrt(i) * 1.85 + sq() * 0.8 + tries * 0.12, x = Math.round(spot.x + Math.cos(a) * rad), y = Math.round(spot.y + Math.sin(a) * rad * 0.8);
      if (x < 3 || y < 3 || x >= W - 3 || y >= H - 3 || ter[y * W + x] !== T_PLAIN) continue; if (slots.some(s => Math.hypot(s.x - x, s.y - y) < 2.8)) continue;
      if (sites.some(s => Math.hypot(s.x - x, s.y - y) < 2.5)) continue; slots.push({ x, y }); break;
    }
    if (slots.length <= i) slots.push(slots[slots.length - 1]);
  }
  // geysers on the ice moon: little vents on open ground, clear of the bases
  const geysers = []; if (key === 'ice') { const q = st('geyser'); for (let k = 0; k < 3; k++) for (let t = 0; t < 40; t++) { const x = 6 + Math.floor(q() * (W - 12)), y = 6 + Math.floor(q() * (H - 12)); if (ter[y * W + x] === T_PLAIN && outside(x + 0.5, y + 0.5, 3) && sites.every(s => Math.hypot(x - s.x, y - s.y) > 4) && geysers.every(g => Math.hypot(x - g.x, y - g.y) > 14)) { geysers.push({ x: x + 0.5, y: y + 0.5 }); break } } }
  // the rover's road: from the base to the metal find (or the next one), through a crossing if a canyon is in the way
  let rover = null; const walkSeg = (a, b) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 2); for (let i = 0; i <= n; i++) { const x = Math.floor(a.x + (b.x - a.x) * i / n), y = Math.floor(a.y + (b.y - a.y) * i / n); if (!open(ter[y * W + x])) return false } return true };
  for (const si of [2, 1, 0, 3, 4]) {
    if (rover) break; const s = { x: sites[si].x + 0.5, y: sites[si].y + 0.5 }, a = { x: spot.x + 0.5, y: spot.y + 0.5 };
    if (walkSeg(a, s)) { rover = [a, s]; break }
    if (canyon) for (const g of canyon.gaps) { const sa = Math.sign(a.y - colCanyonY(canyon, g)) || 1, p1 = { x: g, y: colCanyonY(canyon, g) + sa * 4.5 }, p2 = { x: g, y: colCanyonY(canyon, g) - sa * 4.5 }; if (walkSeg(a, p1) && walkSeg(p1, p2) && walkSeg(p2, s)) { rover = [a, p1, p2, s]; break } }
  }
  // v0.55 (#305): the volcano, Mars's signature landmark. It is placed LAST, from its own stream, on open ground clear of everything above (bases, finds, build slots, the rover's road), and only if every find
  // and both bases can still be reached on foot with it there. Nothing above reads it, so no other landmark moves; terPre keeps the ground as it was, for the scatter of small things, so those stay put too.
  const terPre = Uint8Array.from(ter); let volcano = null;
  if (key === 'mars') {
    const q = st('volcano'), segs = rover ? rover.slice(1).map((p, i) => [rover[i], p]) : [];
    const dSeg = (px, py, a, b) => { const vx = b.x - a.x, vy = b.y - a.y, L2 = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((px - a.x) * vx + (py - a.y) * vy) / L2)); return Math.hypot(px - (a.x + t * vx), py - (a.y + t * vy)) };
    const flood = tr => { const seen = new Uint8Array(W * H), fq = [spot.y * W + spot.x]; seen[fq[0]] = 1; for (let i = 0; i < fq.length; i++) { const p = fq[i], x = p % W, y = (p / W) | 0; for (const [dx, dy] of NB) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx; if (!seen[j] && open(tr[j])) { seen[j] = 1; fq.push(j) } } } return seen };
    const before = flood(ter);
    for (let t = 0; t < 200 && !volcano; t++) {
      const r = 4.6 + q() * 1.4 - (t > 100 ? 0.9 : 0), ry = r * 0.82, x = Math.round(r + 4 + q() * (W - 2 * r - 8)), y = Math.round(ry + 4 + q() * (H - 2 * ry - 8)), ell = (tx, ty, m) => Math.hypot((tx + 0.5 - x) / (r + m), (ty + 0.5 - y) / (ry + m));
      if (!outside(x, y, r + 2) || sites.some(s => Math.hypot(s.x + 0.5 - x, s.y + 0.5 - y) < r + 2.5) || slots.some(s => Math.hypot(s.x + 0.5 - x, s.y + 0.5 - y) < r + 1.8) || segs.some(sg => dSeg(x, y, sg[0], sg[1]) < r + 1.5)) continue;
      let clean = true; for (let ty = Math.floor(y - ry - 2); ty <= Math.ceil(y + ry + 2) && clean; ty++) for (let tx = Math.floor(x - r - 2); tx <= Math.ceil(x + r + 2); tx++) { if (tx < 0 || ty < 0 || tx >= W || ty >= H) { clean = false; break } if (ell(tx, ty, 1.2) <= 1 && (ter[ty * W + tx] !== T_PLAIN || lev[ty * W + tx] !== 0)) { clean = false; break } }
      if (!clean) continue;
      const tr = Uint8Array.from(ter); for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) if (ell(tx, ty, 0) <= 1) tr[ty * W + tx] = T_PEAK;
      const after = flood(tr); if (!sites.every(s => after[s.y * W + s.x] || !before[s.y * W + s.x]) || (before[rivalSpot.y * W + rivalSpot.x] && !after[rivalSpot.y * W + rivalSpot.x])) continue;
      volcano = { x, y, rx: r, ry }; ter.set(tr);
    }
  }
  return { ter, terPre, lev, zn, craters, canyon, sites, spot, slots, key, rivalSpot, F, geysers, rover, anchors, volcano };
}
const _colMaps = [];       // v0.54: the last three maps are kept, so two colonies (the village's and a second) do not rebuild a map every day
function colonyMap(w, c) { const key = colBody(w, c), id = c.id, k = (w.seed | 0) + ':' + key + ':' + id; let e = _colMaps.find(x => x.k === k); if (!e) { e = { k, m: colonyGen(w.seed | 0, key, id) }; _colMaps.unshift(e); if (_colMaps.length > 3) _colMaps.pop() } return e.m }

/* ---------- what stands there, from the record ---------- */
function colonyStage(c) { return c.state === 'lost' ? 0 : c.pop >= SPACE.big ? 3 : c.suff >= 1 ? 2 : c.suff >= 0.34 ? 1 : 0 }
function colonyLayout(c) {
  const pk = Math.max(c.peak || c.pop, c.pop), hubs = clamp(1 + Math.floor(pk / 45), 1, 6), domes = clamp(Math.floor(pk / 9), 2, 30), solar = c.suff > 0.2 ? clamp(Math.floor(pk / 25) + 1, 1, 8) : 0,
    green = c.suff > 0.3 ? clamp(Math.floor(c.suff * 6), 1, 6) : 0, mast = c.suff > 0.5 || pk >= 90 ? 1 : 0, found = k => (c.disc || []).some(d => d.k === k);
  return { hubs, domes, solar, green, mast, rig: found('metal'), pad: true };
}
const colFound = (c, i) => (c.disc || []).some(d => d.i === i);

/* the finds, one at a time, now and then: the colony's own small luck (a few random numbers, only here) */
function colonyDiscoverDay(w, c) {
  if (c.state === 'lost' || w.day - c.day < COL.firstDay || c.pop < 12) return; c.disc = c.disc || [];
  const M = colonyMap(w, c); if (c.disc.length >= M.sites.length) return; if (w.day % 4 !== 0) return;
  if (w.r() >= COL.dayChance * (1 + 0.6 * c.suff)) return;
  const open = M.sites.map((s, i) => i).filter(i => !colFound(c, i)); if (!open.length) return; const i = open[Math.floor(w.r() * open.length)], s = M.sites[i], ice = M.key === 'ice', nm = (ice ? COL_SITE_NAMES_ICE : COL_SITE_NAMES)[s.k];
  c.disc.push(c.ord ? { i, k: s.k, day: w.day, year: w.year, at: c.ord.length } : { i, k: s.k, day: w.day, year: w.year });
  const text = s.k === 'ice' ? `${c.name}'s survey finds ${ice ? 'a deep vein of clean ice' : 'a rich ice deposit'}: water for the colony, and a quicker road to feeding itself.` : s.k === 'cave' ? `${c.name}'s rovers find ${ice ? 'a vast ice cavern' : 'an intact lava tube'}: shelter from radiation and shocks, and fewer accidents.` : s.k === 'metal' ? `${c.name} maps metal-rich ground near the base: more can be made on the spot, so fewer supply ships are needed.` : `${c.name}'s survey finds something that should not be there: a worked structure, older than anything on any world. Nobody can say what it is.`;
  w.emit(s.k === 'relic' ? 'space' : 'expedition', text, { cid: c.id, find: s.k, i }); spaceLog(w, `${nm} found at ${c.name}.`);
}
/* the small effects of finds (read by colonyDay) */
const colFx = (c, k) => (c.disc || []).some(d => d.k === k);
