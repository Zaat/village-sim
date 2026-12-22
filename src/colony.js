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
/* each world's look: flat zones (a base colour and a speckle colour each), a warm light and a cool shadow, the colours of its cliffs and small things. label, day and night tints and the lamp colour are as before. */
const COL_LOOK = {
  mars: { label: 'Mars', day: [255, 178, 98, 0.06], night: 0.74, glow: '255,196,120', hi: '#f6c28c', lo: '#5e2f45', cliff: ['#8f3f34', '#a8523b', '#6e3240'], boulder: '#7a3f3c', pebble: ['#93503f', '#e8b27e', '#6d3a45'], dune: '#f0b77c',
    zones: { plain: ['#c46b41', '#b35d3a'], dust: ['#e0a066', '#d18c58'], basalt: ['#7c4d55', '#6c424c'], floor: ['#a0503a', '#8e4436'], canyon: ['#a0503a', '#8e4436'], mesa: ['#d27f4c', '#c06e43'], rim: ['#e39a63', '#d0864f'] } },
  moon: { label: 'the Moon', day: [255, 255, 255, 0], night: 0.84, glow: '255,236,190', hi: '#e9e7e0', lo: '#3e4052', cliff: ['#5d5d68', '#6e6e78', '#4b4c5a'], boulder: '#5d5e6a', pebble: ['#77767e', '#d2d1cc', '#4f5060'], dune: '#c9c8c8',
    zones: { plain: ['#9d9ca2', '#8f8e95'], dust: ['#b9b8bc', '#abaab0'], basalt: ['#5f6170', '#565866'], floor: ['#7d7c84', '#706f78'], canyon: ['#7d7c84', '#706f78'], mesa: ['#aaa9ae', '#9c9ba2'], rim: ['#cbcac9', '#bdbcbc'] } },
  ice: { label: 'an outer ice moon', day: [150, 190, 255, 0.04], night: 0.76, glow: '190,225,255', hi: '#ffffff', lo: '#5b7fae', cliff: ['#7ea3cc', '#96b8d8', '#6789b8'], boulder: '#87a9c8', pebble: ['#9fbdd6', '#ffffff', '#7b9cc2'], dune: '#ffffff', accent: '#b5553f',
    zones: { plain: ['#d3e6f2', '#c3dbeb'], dust: ['#eef7fc', '#e1effa'], basalt: ['#a3c3dc', '#93b6d2'], floor: ['#b2cfe3', '#a2c4dc'], canyon: ['#b2cfe3', '#a2c4dc'], mesa: ['#e6f1f8', '#d5e7f2'], rim: ['#f5fbfe', '#e6f1f8'] } }
};
/* the base, lit like its world: an outline in a dark local tone, the world's own shadow colour, glass that reflects its sky, light bounced up from its ground */
const COL_BASE = {
  mars: { out: '#3b2230', sh: 'rgba(94,47,69,.5)', wall: '#efe3d4', wallS: '#bba3a0', roof: '#c9b3a8', roofS: '#9c8484', glassT: '#f3cfa1', glassB: '#86a2b0', glassS: '#5d7489', greenT: '#c9e6a2', greenB: '#6f9d55', bounce: '#e0a066', dust: '#c46b41', tube: '#d9cbbf', tubeS: '#a8928d' },
  moon: { out: '#2b2d3a', sh: 'rgba(62,64,82,.55)', wall: '#eceef2', wallS: '#a9adb8', roof: '#c2c6cf', roofS: '#8d919c', glassT: '#6f7d93', glassB: '#2e3646', glassS: '#1f2532', greenT: '#bfe3a8', greenB: '#5e9152', bounce: '#c9c9cc', dust: '#9d9ca2', tube: '#d4d7de', tubeS: '#9a9eaa' },
  ice: { out: '#33496a', sh: 'rgba(91,127,174,.45)', wall: '#f4f8fb', wallS: '#b4c6d8', roof: '#cdd9e5', roofS: '#97aec5', glassT: '#d7ecff', glassB: '#7fa7cf', glassS: '#5b80ab', greenT: '#c3e8b0', greenB: '#64a065', bounce: '#ffffff', dust: '#c3dbeb', tube: '#e1e9f1', tubeS: '#a3b9ce' }
};
const COL_STAGE_COL = [{ wall: '#e4e6e8', roof: '#b8bcc2', lit: '255,176,96' }, { wall: '#e8efee', roof: '#9ec9c6', lit: '255,206,130' }, { wall: '#eaf3e8', roof: '#8fd18b', lit: '255,226,160' }, { wall: '#f4efe0', roof: '#e8c46a', lit: '255,236,190' }];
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
function colonyStage(c) { return c.state === 'lost' ? 0 : c.pop >= SPACE.win.pop ? 3 : c.suff >= 1 ? 2 : c.suff >= 0.34 ? 1 : 0 }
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
  c.disc.push({ i, k: s.k, day: w.day, year: w.year });
  const text = s.k === 'ice' ? `${c.name}'s survey finds ${ice ? 'a deep vein of clean ice' : 'a rich ice deposit'}: water for the colony, and a quicker road to feeding itself.` : s.k === 'cave' ? `${c.name}'s rovers find ${ice ? 'a vast ice cavern' : 'an intact lava tube'}: shelter from radiation and shocks, and fewer accidents.` : s.k === 'metal' ? `${c.name} maps metal-rich ground near the base: more can be made on the spot, so fewer supply ships are needed.` : `${c.name}'s survey finds something that should not be there: a worked structure, older than anything on any world. Nobody can say what it is.`;
  w.emit(s.k === 'relic' ? 'space' : 'expedition', text, { cid: c.id, find: s.k, i }); spaceLog(w, `${nm} found at ${c.name}.`);
}
/* the small effects of finds (read by colonyDay) */
const colFx = (c, k) => (c.disc || []).some(d => d.k === k);


/* ---------- drawing ----------
   Everything is pixel art: the ground and the base are drawn on a canvas half the size of the map (one art pixel is two map pixels) and scaled up with hard edges, so the base, the rocks and the terrain share one pixel size, like the village. */
const COL_AP = 2;                                                    // map pixels per art pixel
const colPR = (q, x, y, w, h, c) => { q.fillStyle = c; q.fillRect(Math.round(x), Math.round(y), w, h) };
function colShade(hex, f) { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); return `rgb(${c.map(v => clamp(Math.round(v * f), 0, 255)).join(',')})` }
function colPxLine(q, x0, y0, x1, y1, w, col) { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))); for (let i = 0; i <= n; i++) { const t = n ? i / n : 0; colPR(q, x0 + (x1 - x0) * t - w / 2, y0 + (y1 - y0) * t - w / 2, w, w, col) } }

/* the ground: zones of flat colour, then height (one system for every drop), then clusters of pebbles, cracks and ripples */
function colonyBuildTerrain(w, c) {
  const M = colonyMap(w, c), K = COL_LOOK[M.key], F = M.F, ns = F.ns, { W, H } = COL, TA = COL.T / COL_AP, PW = W * TA, PH = H * TA, BK = 2, tpb = BK / TA, BW = Math.ceil(PW / BK) + 2, BH = Math.ceil(PH / BK) + 2;
  const cv = document.createElement('canvas'); cv.width = PW; cv.height = PH; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  const zone = new Array(BW * BH), lev = new Int8Array(BW * BH), at = (x, y) => (x < 0 || y < 0 || x >= BW || y >= BH) ? -1 : y * BW + x;
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
    const tx = (x - 1) * tpb, ty = (y - 1) * tpb, wp = 0.06 * (colFbm(tx * 0.9, ty * 0.9, ns + 77, 2) - 0.5), [l, z] = colLand(F, tx, ty, wp); zone[y * BW + x] = z || colZoneAt(M.key, ns, tx, ty, wp); lev[y * BW + x] = l;
  }
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
    const i = y * BW + x, z = zone[i], [c0, c1] = K.zones[z], X = (x - 1) * BK, Y = (y - 1) * BK, tx = x * tpb, ty = y * tpb;
    g.fillStyle = colFbm(tx / 2.2, ty / 2.2, ns + 13, 2) > 0.55 ? c1 : c0; g.fillRect(X, Y, BK, BK);
    if (lev[i] < 0) { g.fillStyle = K.lo; g.globalAlpha = 0.12 * -lev[i]; g.fillRect(X, Y, BK, BK); g.globalAlpha = 1 }
    if (lev[i] > 1) { g.fillStyle = K.hi; g.globalAlpha = 0.07 * (lev[i] - 1); g.fillRect(X, Y, BK, BK); g.globalAlpha = 1 }
    const up = at(x, y - 1), dn = at(x, y + 1);
    if (up >= 0 && zone[up] !== z && lev[up] === lev[i]) { g.fillStyle = K.hi; g.globalAlpha = 0.3; g.fillRect(X, Y, BK, 1); g.globalAlpha = 1 }
    if (dn >= 0 && zone[dn] !== z && lev[dn] === lev[i]) { g.fillStyle = K.lo; g.globalAlpha = 0.2; g.fillRect(X, Y + BK - 1, BK, 1); g.globalAlpha = 1 }
  }
  // every drop, whatever made it: a lit top edge, a banded face as tall as the drop, a soft shadow at its foot
  const FH = 7 * BK / 2;
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
    const i = y * BW + x, X = (x - 1) * BK, Y = (y - 1) * BK, up = at(x, y - 1), lf = at(x - 1, y), rt = at(x + 1, y);
    if (up >= 0 && lev[up] < lev[i]) { g.fillStyle = K.hi; g.globalAlpha = 0.45; g.fillRect(X, Y, BK, 1); g.globalAlpha = 1 }
    if (lf >= 0 && lev[lf] < lev[i]) { g.fillStyle = K.hi; g.globalAlpha = 0.3; g.fillRect(X, Y, 1, BK); g.globalAlpha = 1 }
    if (rt >= 0 && lev[rt] < lev[i]) { g.fillStyle = K.lo; g.globalAlpha = 0.3; g.fillRect(X + BK - 1, Y, 1, BK); g.globalAlpha = 1 }
    const dn = at(x, y + 1); if (dn >= 0 && lev[dn] < lev[i]) {
      const drop = lev[i] - lev[dn], fh = FH * drop; g.fillStyle = K.hi; g.globalAlpha = 0.45; g.fillRect(X, Y + BK - 1, BK, 1); g.globalAlpha = 1;
      for (let s = 0; s < 3 * drop; s++) { g.fillStyle = K.cliff[s % 3]; g.fillRect(X, Y + BK + s * fh / (3 * drop), BK, Math.ceil(fh / (3 * drop))) }
      g.fillStyle = K.lo; g.globalAlpha = 0.25; g.fillRect(X, Y + BK + fh, BK, BK); g.globalAlpha = 1
    }
  }
  // pebbles, cracks and dune ripples, in clusters
  for (let n = 0; n < 4000; n++) {
    const tx = colHash(n, 11, ns) * W, ty = colHash(n, 12, ns) * H; if (colFbm(tx / 4, ty / 4, ns + 21, 2) < 0.55) continue; const i = at(Math.floor(tx / tpb) + 1, Math.floor(ty / tpb) + 1); if (i < 0 || lev[i] !== 0) continue;
    const X = Math.round(tx * TA), Y = Math.round(ty * TA), r = colHash(n, 13, ns);
    if (r < 0.65) { g.fillStyle = K.pebble[2]; g.fillRect(X + 1, Y + 1, 2, 1); g.fillStyle = K.pebble[0]; g.fillRect(X, Y, 2, 2); g.fillStyle = K.pebble[1]; g.fillRect(X, Y, 1, 1) }
    else if (r < 0.8) { g.fillStyle = K.lo; g.globalAlpha = 0.35; g.fillRect(X, Y, 2, 1); g.fillRect(X + 2, Y + 1, 2, 1); g.globalAlpha = 1 }
    else if (zone[i] === 'dust' && M.key !== 'moon') { g.strokeStyle = K.dune; g.globalAlpha = 0.5; g.lineWidth = 1; g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X + 3, Y - 2, X + 6, Y); g.stroke(); g.globalAlpha = 1 }
  }
  // a world's own signature: rays round the Moon's bright crater, reddish cracks across the ice, rover tracks to the nearest find
  const P = (tx, ty) => [tx * TA, ty * TA];
  if (M.key === 'moon') for (const cr of M.craters) if (cr.sig) colRays(g, ...P(cr.x, cr.y), cr.r * TA * 0.5, 14, ns);
  if (M.key === 'ice') colLineae(g, PW, PH, ns, K, M.anchors, TA);
  for (const ge of M.geysers) { const [x, y] = P(ge.x, ge.y); g.fillStyle = 'rgba(70,110,140,.55)'; g.beginPath(); g.ellipse(x, y, 4, 2, 0, 0, 6.3); g.fill(); g.fillStyle = 'rgba(245,252,255,.7)'; g.fillRect(Math.round(x) - 2, Math.round(y), 4, 1) }
  if (M.rover) { g.strokeStyle = 'rgba(70,40,50,.4)'; g.lineWidth = 1; g.setLineDash([1, 1]); for (const o of [-1, 1]) { g.beginPath(); M.rover.forEach((p, k) => { const [x, y] = P(p.x, p.y); k ? g.lineTo(x + o, y - o) : g.moveTo(x + o, y - o) }); g.stroke() } g.setLineDash([]) }
  // small things on open ground: boulders, spires, dunes, ice spikes; each from the scatter's own stream, clear of the bases, the craters and the finds
  const sq = mulberry32(hash2(ns, 4321)), put = [], limit = M.key === 'mars' ? 56 : 40;
  for (let n = 0; n < 2400 && put.length < limit; n++) {
    const tx = Math.floor(sq() * W), ty = Math.floor(sq() * H), r = sq(), i = ty * W + tx; if (M.terPre[i] !== T_PLAIN || M.lev[i] !== 0) continue;       // terPre: the ground before the volcano, so the scatter stays exactly where it was
    if (!M.anchors.every(a => Math.hypot((tx + 0.5 - a.x) / (a.rx + 1), (ty + 0.5 - a.y) / (a.ry + 1)) >= 1) || M.craters.some(cr => Math.hypot(tx + 0.5 - cr.x, ty + 0.5 - cr.y) < cr.r * 1.4)) continue;
    if (M.sites.some(s => Math.hypot(tx - s.x, ty - s.y) < 3) || put.some(p => Math.hypot(p[0] - tx, p[1] - ty) < 3.5)) continue; put.push([tx, ty]);
    const [x, y] = P(tx + 0.5, ty + 0.5), z = COL_ZN[M.zn[i]];
    if (M.key === 'mars') { if (z === 'dust' && r < 0.6) colDune(g, x, y, TA * (0.9 + r), '#e2a874'); else if (r < 0.55) colBoulders(g, x, y, TA * 0.5, K.boulder, n); else colSpire(g, x, y, TA * (1.1 + r * 0.8), '#a5552f', '#c97848') }
    else if (M.key === 'moon') colBoulders(g, x, y, TA * (0.35 + r * 0.3), r < 0.5 ? '#6f6f6f' : '#8a8a8a', n);
    else if (r < 0.5) { colSpike(g, x, y, TA * 1.1); colSpike(g, x + TA * 0.4, y + 2, TA * 0.75); colSpike(g, x - TA * 0.35, y + 3, TA * 0.6) } else colBoulders(g, x, y, TA * 0.45, K.boulder, n);
  }
  for (const cr of M.craters) for (let k = 0; k < 3; k++) colBoulders(g, ...P(cr.x + (colHash(k, Math.round(cr.x * 3), ns) - 0.5) * cr.r * 0.9, cr.y + (colHash(k, Math.round(cr.y * 3), ns + 1) - 0.5) * cr.r * 0.5), 3, K.boulder, Math.round(cr.x * 3) + k);
  if (M.volcano) colVolcano(g, M, K, TA, ns);
  return cv;
}
/* v0.55 (#305): the volcano, a broad shield with smooth flanks and a caldera, lit from the upper left like everything else. Pixel art on the terrain canvas: stacked scanline ellipses, no cliff faces. */
function colEll(g, cx, cy, rx, ry, col, a) { g.fillStyle = col; if (a !== undefined) g.globalAlpha = a; for (let dy = -Math.floor(ry); dy <= Math.floor(ry); dy++) { const half = rx * Math.sqrt(Math.max(0, 1 - (dy / ry) * (dy / ry))); g.fillRect(Math.round(cx - half), Math.round(cy + dy), Math.max(1, Math.round(2 * half)), 1) } g.globalAlpha = 1 }
function colVolcano(g, M, K, TA, ns) {
  const V = M.volcano, cx = (V.x + 0.5) * TA, cy = (V.y + 0.5) * TA, rx = V.rx * TA, ry = V.ry * TA, bands = ['#74382c', '#82422f', '#904d35', '#9e593b', '#ac6642', '#b97449'], N = bands.length;
  colEll(g, cx + rx * 0.1, cy + ry * 0.16, rx * 1.04, ry * 1.0, '#000', 0.24);                                                  // the shadow on the ground
  for (let k = 0; k < N; k++) { const f = 1 - k * 0.15; colEll(g, cx, cy - ry * 0.34 * (k / (N - 1)), rx * f, ry * f * 0.95, bands[k]) }          // the flanks, one gentle band over the next
  for (let k = 1; k < N; k++) { const f = 1 - k * 0.15; colEll(g, cx - rx * 0.07, cy - ry * 0.34 * (k / (N - 1)) - ry * 0.04, rx * f * 0.8, ry * f * 0.72, '#ffd9b0', 0.07); colEll(g, cx + rx * 0.12, cy - ry * 0.34 * (k / (N - 1)) + ry * 0.06, rx * f * 0.7, ry * f * 0.66, '#2a0d08', 0.09) }
  for (let n = 0; n < 16; n++) { const a = colHash(n, 5, ns) * 6.283, r0 = 0.3 + colHash(n, 6, ns) * 0.2, r1 = r0 + 0.25 + colHash(n, 7, ns) * 0.3, sx = Math.cos(a), sy = Math.sin(a); g.strokeStyle = '#2a0d08'; g.globalAlpha = 0.14; g.lineWidth = 1; g.beginPath(); g.moveTo(cx + sx * rx * r0, cy - ry * 0.34 + sy * ry * r0 * 0.8); g.lineTo(cx + sx * rx * r1, cy - ry * 0.34 + sy * ry * r1 * 0.8); g.stroke(); g.globalAlpha = 1 }          // old lava channels running down
  const sy = cy - ry * 0.36;
  colEll(g, cx, sy, rx * 0.3, ry * 0.2, '#c98258'); colEll(g, cx, sy + 1, rx * 0.24, ry * 0.155, '#3e1a12'); colEll(g, cx, sy - 1, rx * 0.22, ry * 0.1, '#241008');   // the lit rim, the dark caldera and its shadowed far wall
  colEll(g, cx - rx * 0.14, sy - ry * 0.08, rx * 0.08, ry * 0.04, '#e8a878', 0.7);
}
function colBoulders(g, x, y, s, col, seed) { for (let k = 0; k < 3 + (seed % 3); k++) { const bx = x + (colHash(k, seed, 1) - 0.5) * s * 2.2, by = y + (colHash(k, seed, 2) - 0.5) * s, r = s * (0.35 + colHash(k, seed, 3) * 0.4);
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(bx + r * 0.4, by + r * 0.55, r, r * 0.45, 0, 0, 6.3); g.fill(); g.fillStyle = col; g.strokeStyle = 'rgba(30,15,10,.55)'; g.lineWidth = 1; g.beginPath(); g.ellipse(bx, by, r, r * 0.78, 0, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.ellipse(bx - r * 0.3, by - r * 0.3, r * 0.4, r * 0.25, 0, 0, 6.3); g.fill() } }
function colSpire(g, x, y, h, col, cl) { g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x + h * 0.35, y + 2, h * 0.5, h * 0.14, 0, 0, 6.3); g.fill(); g.fillStyle = col; g.strokeStyle = 'rgba(30,15,10,.55)'; g.beginPath(); g.moveTo(x - h * 0.22, y); g.lineTo(x - h * 0.08, y - h); g.lineTo(x + h * 0.1, y - h * 0.92); g.lineTo(x + h * 0.24, y); g.closePath(); g.fill(); g.stroke(); g.fillStyle = cl; g.fillRect(x - h * 0.08, y - h * 0.55, h * 0.3, 2); g.fillRect(x - h * 0.16, y - h * 0.25, h * 0.38, 2) }
function colDune(g, x, y, s, col) { g.fillStyle = 'rgba(0,0,0,.14)'; g.beginPath(); g.ellipse(x + 2, y + s * 0.25, s, s * 0.32, 0, 0, Math.PI); g.fill(); g.fillStyle = col; g.beginPath(); g.moveTo(x - s, y); g.quadraticCurveTo(x, y - s * 0.75, x + s, y); g.quadraticCurveTo(x, y - s * 0.25, x - s, y); g.fill(); g.strokeStyle = 'rgba(255,240,210,.45)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - s * 0.8, y - s * 0.08); g.quadraticCurveTo(x, y - s * 0.62, x + s * 0.8, y - s * 0.08); g.stroke() }
function colSpike(g, x, y, h) { g.fillStyle = 'rgba(40,80,110,.25)'; g.fillRect(x, y, h * 0.5, 2); g.fillStyle = '#eef7fc'; g.strokeStyle = 'rgba(60,100,130,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - h * 0.15, y); g.lineTo(x, y - h); g.lineTo(x + h * 0.15, y); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#a9cbe0'; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + h * 0.15, y); g.lineTo(x + h * 0.02, y); g.closePath(); g.fill() }
function colRays(g, x, y, r, n, seed) { g.save(); for (let k = 0; k < n; k++) { const a = k / n * 6.28 + colHash(k, 5, seed) * 0.4, len = r * (2.2 + colHash(k, 6, seed) * 2.5); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 3 + colHash(k, 7, seed) * 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke() } g.restore() }
function colLineae(g, PW, PH, seed, K, anchors, TA) {
  g.save(); g.beginPath(); g.rect(0, 0, PW, PH); for (const a of anchors) g.ellipse(a.x * TA, a.y * TA, a.rx * TA, a.ry * TA, 0, 0, 6.3); g.clip('evenodd');
  for (let k = 0; k < 4; k++) { let x = colHash(k, 1, seed) * PW, y = k % 2 ? 0 : PH, a = (k % 2 ? 1.2 : -1.6) + colHash(k, 2, seed) * 0.8; const pts = [];
    for (let i = 0; i < 60; i++) { pts.push([x, y]); a += (colVn(i / 6, k, seed) - 0.5) * 0.25; x += Math.cos(a) * 14; y += Math.sin(a) * 14 }
    for (const [lw, cl] of [[3, 'rgba(255,255,255,.5)'], [1, K.accent]]) { g.strokeStyle = cl; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); pts.forEach(([px, py], i) => i ? g.lineTo(px, py) : g.moveTo(px, py)); g.stroke() } }
  g.restore();
}

/* ---------- the base as pixel sprites (v0.54, H45: grounded shadows, airlocks, a cartoon lander and rover, plain panels). pass: 'day' draws everything; 'lights' draws only what glows at night. ---------- */
const colArt = (function () {
  let MODE = 'body', SHC = null;
  const PR = (q, x, y, w, h, c) => { if ((c === SHC) === (MODE === 'sh')) colPR(q, x, y, w, h, c) };      // shadows draw in the first pass only, bodies in the second
  const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]], G = 7;
  function segD(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)); return Math.hypot(px - ax - t * dx, py - ay - t * dy) }
  function hubTree(M, n, TA, styleIn) {
    const sx = M.spot.x, sy = M.spot.y - 3, h0 = colHash(M.spot.x, M.spot.y, M.F.ns), style = styleIn || (h0 < 0.34 ? 'spine' : h0 < 0.67 ? 'cross' : 'cluster'), vert = !styleIn && colHash(3, 4, M.F.ns) < 0.35;
    const ice = M.sites.find(s => s.k === 'ice') || M.sites[0], fa = Math.atan2(ice.y - sy, ice.x - sx);
    const rough = (x, y) => { let r = 0; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const t = M.ter[(y + dy) * COL.W + x + dx]; if (t === undefined || t !== T_PLAIN) r++ } return r };
    const key = (a, b) => a + ',' + b, PAD = key(0, 1), hubs = [{ gx: 0, gy: 0, dep: 0 }], links = [], has = new Set([key(0, 0)]);
    const cand = []; for (let gy = -3; gy <= 3; gy++) for (let gx = -5; gx <= 5; gx++) { if (!gx && !gy) continue; const x = sx + gx * G, y = sy + gy * G; if (x < 5 || y < 5 || x >= COL.W - 5 || y >= COL.H - 5) continue; const r = rough(x, y); if (r > 6) continue;
      const a = Math.atan2(gy, gx), toward = Math.cos(a - fa), d = style === 'spine' ? (vert ? Math.abs(gy) + 8 * Math.abs(gx) : Math.abs(gx) + 8 * Math.abs(gy)) : style === 'cross' ? Math.abs(gx) + Math.abs(gy) + (gx && gy ? 1.5 : 0) : Math.hypot(gx, gy);
      cand.push({ gx, gy, d: d - 0.45 * toward + r * 0.5 + colHash(gx + 9, gy + 9, M.F.ns) * 0.2 }) }
    cand.sort((a, b) => a.d - b.d);
    while (hubs.length < n) { let got = null;
      for (const c of cand) { if (has.has(key(c.gx, c.gy)) || key(c.gx, c.gy) === PAD) continue; let best = null;
        for (const [dx, dy] of D8) { const px = c.gx - dx, py = c.gy - dy; if (!has.has(key(px, py))) continue;
          if (dx && dy && (links.some(l => (l.a.gx === c.gx && l.a.gy === py && l.b.gx === px && l.b.gy === c.gy) || (l.b.gx === c.gx && l.b.gy === py && l.a.gx === px && l.a.gy === c.gy)) || key(c.gx, py) === PAD || key(px, c.gy) === PAD)) continue;
          const par = hubs.find(q => q.gx === px && q.gy === py), sc = par.dep * (style === 'cluster' ? 1 : 0.3) + (dx && dy ? (style === 'cluster' ? -0.5 : 1.6) : 0); if (!best || sc < best.sc) best = { sc, par } }
        if (best) { got = { c, par: best.par }; break } }
      if (!got) break; const h = { gx: got.c.gx, gy: got.c.gy, dep: got.par.dep + 1 }; hubs.push(h); has.add(key(h.gx, h.gy)); links.push({ a: got.par, b: h }) }
    for (const h of hubs) { h.x = Math.round((sx + h.gx * G + 0.5) * TA); h.y = Math.round((sy + h.gy * G + 0.5) * TA); h.used = new Set() }
    for (const l of links) { const dx = Math.sign(l.b.gx - l.a.gx), dy = Math.sign(l.b.gy - l.a.gy); l.a.used.add(dx + ',' + dy); l.b.used.add(-dx + ',' + -dy) }
    hubs[0].used.add('0,1'); return { hubs, links, style, pad: [hubs[0].x, Math.round((sy + G + 1) * TA)] };
  }
  const SLOT = [[-1, 0, -29, 0], [1, 0, 29, 0], [0, -1, 0, -21], [0, 1, 0, 21], [-1, 1, -21, 21], [1, 1, 21, 21], [-1, -1, -21, -21], [1, -1, 21, -21]];
  const SC = { air: '#bfe6ff', water: '#3f8fd0', food: '#5fb75a', power: '#f0c94a', work: '#e8873a' };
  // every module stands on the ground line y + 5 (the same as its hub); shadows are short and fall one right, two down
  function hub(q, x, y, B, pass, S) { if (pass === 'lights') { for (let k = 0; k < 3; k++) colPR(q, x + 2 + k * 4, y + 4, 2, 2, `rgb(${S.lit})`); return }
    PR(q, x + 1, y + 2, 14, 8, B.sh); PR(q, x - 1, y - 1, 15, 10, B.out); PR(q, x, y, 9, 8, B.wall); PR(q, x + 9, y, 4, 8, B.wallS); PR(q, x, y, 9, 2, S.roof); PR(q, x + 9, y, 4, 2, colShade(S.roof, 0.8)); PR(q, x, y, 13, 1, 'rgba(255,255,255,.35)');
    for (let k = 0; k < 3; k++) PR(q, x + 2 + k * 4, y + 4, 2, 2, '#46515f'); PR(q, x, y + 7, 13, 1, B.bounce); PR(q, x + 6, y - 4, 1, 4, B.wallS) }
  function dome(q, cx, cy, r, green, B, pass, S) {
    if (pass === 'lights') { for (let dy = -r; dy <= 0; dy++) { const hw = Math.round(Math.sqrt(r * r - dy * dy)) - 1; if (hw >= 0) colPR(q, cx - hw, cy + dy - 1, hw * 2 + 1, 1, `rgba(${S.lit},.5)`) } return }
    for (let dy = -r + 2; dy <= 2; dy++) { const hw = Math.round(Math.sqrt(Math.max(0, r * r - (dy - 2) * (dy - 2)))); PR(q, cx - hw + 2, cy + dy, hw * 2 + 1, 1, B.sh) }
    for (let dy = -r - 1; dy <= 0; dy++) { const hw = Math.round(Math.sqrt((r + 1) * (r + 1) - dy * dy)); PR(q, cx - hw, cy + dy - 1, hw * 2 + 1, 1, B.out) }
    for (let dy = -r; dy <= 0; dy++) { const hw = Math.round(Math.sqrt(r * r - dy * dy)) - 1; if (hw < 0) continue; for (let x = -hw; x <= hw; x++) { const u = x / Math.max(1, hw), up = -dy / r, v = up * 0.9 - u * 0.8 + 0.2; PR(q, cx + x, cy + dy - 1, 1, 1, v > 0.55 ? (green ? B.greenT : B.glassT) : v > -0.25 ? (green ? B.greenB : B.glassB) : B.glassS) } }
    PR(q, cx - Math.round(r * 0.55), cy - Math.round(r * 0.7), 2, 1, '#ffffff'); const lw = Math.round(r * 1.2); PR(q, cx - r - 1, cy, lw, 2, B.wall); PR(q, cx - r - 1 + lw, cy, r * 2 + 3 - lw, 2, B.wallS); PR(q, cx - r - 1, cy + 1, r * 2 + 3, 1, B.bounce); PR(q, cx - r - 1, cy + 2, r * 2 + 3, 1, B.out) }
  function box(q, x, y, w, h, B, top) { PR(q, x + 1, y + 2, w, h, B.sh); PR(q, x - 1, y - 1, w + 2, h + 2, B.out); PR(q, x, y, w - 3, h, B.wall); PR(q, x + w - 3, y, 3, h, B.wallS); PR(q, x, y, w, 2, top || B.roof); PR(q, x, y, w, 1, 'rgba(255,255,255,.35)'); PR(q, x, y + h - 1, w, 1, B.bounce) }
  function band(q, x, y, w, col) { PR(q, x, y, w, 2, col) }
  function tank(q, x, y, h, B) { PR(q, x + 1, y + 2, 4, h, B.sh); PR(q, x - 1, y - 1, 6, h + 2, B.out); PR(q, x, y, 4, h, '#e6eef4'); PR(q, x + 3, y, 1, h, '#a9b6c2'); PR(q, x + 1, y, 1, h - 1, 'rgba(255,255,255,.55)'); PR(q, x, y, 4, 1, '#ffffff') }
  const SYS = {
    habitat: { w: 16, h: 11, fn: (q, x, y, B, pass, S) => dome(q, x, y + 3, 6, false, B, pass, S) },
    air: { w: 22, h: 14, fn: (q, x, y, B, pass, S) => { if (pass === 'lights') { colPR(q, x - 6, y + 1, 2, 2, `rgb(${S.lit})`); return } box(q, x - 10, y - 3, 12, 8, B); band(q, x - 10, y - 2, 12, SC.air); tank(q, x + 3, y - 6, 11, B); tank(q, x + 8, y - 4, 9, B); PR(q, x - 7, y - 7, 2, 4, B.wallS); PR(q, x - 6, y + 1, 2, 2, '#46515f') } },
    water: { w: 22, h: 14, fn: (q, x, y, B, pass, S) => { if (pass === 'lights') { colPR(q, x - 6, y + 1, 2, 2, `rgb(${S.lit})`); return } box(q, x - 10, y - 2, 10, 7, B); band(q, x - 10, y - 1, 10, SC.water);
      const R2 = (dy) => Math.round(5 * Math.sqrt(Math.max(0, 1 - dy * dy / 26))); for (let dy = -5; dy <= 4; dy++) PR(q, x + 6 - R2(dy) + 1, y + dy + 2, R2(dy) * 2 + 1, 1, B.sh); for (let dy = -6; dy <= 5; dy++) { const hw = R2(dy) + 1; PR(q, x + 6 - hw, y + dy - 1, hw * 2 + 1, 1, B.out) } for (let dy = -5; dy <= 4; dy++) PR(q, x + 6 - R2(dy), y + dy - 1, R2(dy) * 2 + 1, 1, dy < -1 ? '#a9d3ee' : '#5d97c4'); PR(q, x + 3, y - 5, 2, 1, '#fff'); PR(q, x - 8, y - 8, 1, 6, '#c8cdd2'); PR(q, x - 10, y - 8, 5, 1, '#c8cdd2') } },
    food: { w: 26, h: 12, fn: (q, x, y, B, pass, S) => { const w = 22, h = 9, x0 = x - 11, y0 = y - 4; if (pass === 'lights') { colPR(q, x0 + 2, y0 + 3, w - 4, 3, `rgba(${S.lit},.45)`); return } PR(q, x0 + 1, y0 + 2, w, h, B.sh); PR(q, x0 - 1, y0 - 1, w + 2, h + 2, B.out); PR(q, x0, y0 + 1, w, h - 1, B.greenB); PR(q, x0 + 1, y0, w - 2, 1, B.greenT); PR(q, x0, y0 + 1, w, 2, B.greenT); for (let k = 3; k < w; k += 4) PR(q, x0 + k, y0, 1, h, 'rgba(255,255,255,.35)'); for (let k = 2; k < w - 1; k += 2) PR(q, x0 + k, y0 + 5, 1, 2, '#3f7a3a'); PR(q, x0, y0 + h - 1, w, 1, B.wall) } },
    power: { w: 26, h: 14, fn: (q, x, y, B, pass) => { if (pass === 'lights') return; solar(q, x - 12, y - 6, B) } },
    reactor: { w: 16, h: 14, fn: (q, x, y, B, pass, S) => { if (pass === 'lights') { colPR(q, x - 4, y - 4, 9, 2, 'rgba(127,224,255,.9)'); return } for (let dy = -7; dy <= 5; dy++) { const hw = dy < -4 ? Math.round(6 * Math.sqrt(Math.max(0, 1 - (dy + 4) * (dy + 4) / 10))) : 6; PR(q, x - hw + 1, y + dy + 2, hw * 2 + 1, 1, B.sh); PR(q, x - hw - 1, y + dy - 1, hw * 2 + 3, 1, B.out) } for (let dy = -6; dy <= 4; dy++) { const hw = dy < -4 ? Math.round(5 * Math.sqrt(Math.max(0, 1 - (dy + 4) * (dy + 4) / 9))) : 5; PR(q, x - hw, y + dy, hw * 2 + 1, 1, dy < -3 ? B.roof : B.wall) } PR(q, x + 3, y - 3, 3, 8, B.wallS); PR(q, x - 5, y - 4, 11, 2, '#7fe0ff'); band(q, x - 5, y + 1, 11, SC.power); PR(q, x - 5, y + 4, 11, 1, B.bounce) } },
    workshop: { w: 28, h: 17, fn: (q, x, y, B, pass, S) => { const x0 = x - 11, y0 = y - 6; if (pass === 'lights') { colPR(q, x0 + 3, y0 + 6, 14, 1, `rgba(${S.lit},.8)`); return } box(q, x0, y0, 22, 11, B); for (let k = 0; k < 22; k++) { const a = Math.round(2.5 * Math.sin(Math.PI * k / 21)); PR(q, x0 + k, y0 - a, 1, a + 2, B.roof) } band(q, x0, y0 + 2, 22, SC.work); PR(q, x0 + 5, y0 + 5, 11, 6, '#4a5058'); for (let k = 0; k < 11; k += 2) PR(q, x0 + 5 + k, y0 + 5, 1, 1, '#e8c552'); PR(q, x0 + 22, y0 - 6, 1, 10, '#d6a34a'); PR(q, x0 + 16, y0 - 6, 8, 1, '#d6a34a') } },
  };
  function solar(q, x, y, B) {          // plain panels: dark blue cells, thin grid lines, a slightly lighter top row, on a light frame
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) { const px = x + c * 9, py = y + r * 7; PR(q, px + 1, py + 2, 8, 6, B.sh); PR(q, px - 1, py - 1, 10, 8, B.out); PR(q, px, py, 8, 6, '#c8cdd2'); PR(q, px + 1, py + 1, 6, 4, '#2d4a7a'); PR(q, px + 1, py + 1, 6, 1, '#3b5f96'); PR(q, px + 3, py + 1, 1, 4, '#223a62'); PR(q, px + 5, py + 1, 1, 4, '#223a62'); PR(q, px + 1, py + 3, 6, 1, '#223a62') } }
  function airlock(q, x, y, B) { PR(q, x - 2, y - 2, 5, 5, B.out); PR(q, x - 1, y - 1, 3, 3, B.wall); PR(q, x - 1, y - 1, 3, 1, B.roof); PR(q, x, y, 1, 2, '#46515f') }
  function build(q, x, y, B, prog) { const x0 = x - 11, y0 = y - 6, H = 11, hh = Math.max(1, Math.round(H * Math.min(1, prog * 1.3)));
    PR(q, x0 - 1, y0 + H - 1, 24, 2, '#55575c'); if (prog > 0.35) { const wy = y0 + H - Math.round(H * (prog - 0.35) / 0.65); PR(q, x0, wy, 19, y0 + H - wy, B.wall); PR(q, x0 + 19, wy, 3, y0 + H - wy, B.wallS) }
    for (let k = 0; k <= 22; k += 4) PR(q, x0 + k, y0 + H - hh, 1, hh, '#d6a34a'); for (let r = y0 + H - hh; r < y0 + H; r += 4) PR(q, x0, r, 23, 1, '#d6a34a');
    PR(q, x0 + 23, y0 - 8, 1, H + 8, '#d6a34a'); PR(q, x0 + 13, y0 - 8, 11, 1, '#f0cf7a'); PR(q, x0 + 14, y0 - 7, 1, 4, '#8d919c'); PR(q, x0 + 13, y0 - 3, 3, 2, '#e08a3a') }
  function pile(q, x, y, k, n, B) { const P = { crate: ['#e8873a', '#f3b06a', 4, 3], ice: ['#cfe9f8', '#8cc0e0', 3, 3], metal: ['#b6bec8', '#7d8794', 4, 2] }[k];
    for (let i = 0; i < n; i++) { const c = i % 3, r = Math.floor(i / 3), px = x + c * (P[2] + 1) + r, py = y - r * (P[3] + 1); if (r === 0) PR(q, px + 1, py + 2, P[2] + 1, P[3], B.sh); PR(q, px - 1, py - 1, P[2] + 2, P[3] + 2, B.out); PR(q, px, py, P[2], P[3], P[0]); PR(q, px, py, P[2], 1, P[1]) } }
  function person(q, x, y, carry, B) { PR(q, x + 1, y + 6, 3, 1, B.sh); PR(q, x - 1, y - 1, 5, 8, B.out); PR(q, x, y, 3, 2, '#f2f1ea'); PR(q, x + 1, y + 1, 1, 1, '#e8a33a'); PR(q, x, y + 2, 3, 3, '#e6e4dc'); PR(q, x - 1, y + 2, 1, 2, '#9aa0a8'); PR(q, x, y + 5, 1, 1, '#c8c6be'); PR(q, x + 2, y + 5, 1, 1, '#c8c6be'); if (carry) { PR(q, x + 2, y + 2, 4, 3, B.out); PR(q, x + 3, y + 2, 2, 2, carry) } }
  // a big, friendly cargo rover: four big wheels, a cab with a wide window, a loaded bed
  function rover(q, x, y, B, cargo) { PR(q, x, y + 9, 25, 2, B.sh);
    PR(q, x - 1, y - 1, 24, 8, B.out); PR(q, x, y, 22, 6, '#f2ede0'); PR(q, x, y, 22, 1, '#ffffff'); PR(q, x, y + 4, 22, 2, '#d9d2c0'); PR(q, x + 14, y - 5, 9, 6, B.out); PR(q, x + 15, y - 4, 7, 5, '#f2ede0'); PR(q, x + 17, y - 3, 5, 3, '#7fc2ec'); PR(q, x + 17, y - 3, 2, 1, '#ffffff'); PR(q, x + 15, y - 7, 1, 3, '#8d919c'); PR(q, x + 14, y - 8, 3, 1, '#e8873a');
    PR(q, x + 1, y + 2, 12, 1, '#e8873a'); if (cargo) for (let k = 0; k < 3; k++) { PR(q, x + 1 + k * 4, y - 4, 5, 5, B.out); PR(q, x + 2 + k * 4, y - 3, 3, 3, cargo) }
    for (const wx of [x - 1, x + 6, x + 12, x + 19]) { const wy = y + 3; PR(q, wx, wy, 5, 7, B.out); PR(q, wx - 1, wy + 1, 7, 5, B.out); PR(q, wx, wy + 1, 5, 5, '#3a3f48'); PR(q, wx + 1, wy, 3, 7, '#3a3f48'); PR(q, wx + 1, wy + 2, 3, 3, '#aab0b8'); PR(q, wx + 2, wy + 3, 1, 1, '#5a5f68'); PR(q, wx + 1, wy + 1, 2, 1, '#5a606a') } }
  // a chunky cartoon lander: rounded body, big round window, nose cone, splayed legs and an engine bell
  function lander(q, cx, cy, B) { const x = cx - 5, y = cy - 22; PR(q, x + 2, cy + 1, 14, 2, B.sh);
    PR(q, x - 4, y + 15, 3, 7, B.out); PR(q, x + 11, y + 15, 3, 7, B.out); PR(q, x - 3, y + 16, 1, 6, '#c8cdd2'); PR(q, x + 12, y + 16, 1, 6, '#c8cdd2'); PR(q, x - 5, y + 21, 4, 2, B.out); PR(q, x + 11, y + 21, 4, 2, B.out);
    PR(q, x + 2, y + 18, 6, 4, B.out); PR(q, x + 3, y + 18, 4, 3, '#6a6e78');
    PR(q, x - 1, y + 2, 12, 17, B.out); PR(q, x, y + 3, 10, 15, '#f4f2ea'); PR(q, x + 7, y + 3, 3, 15, '#cfd4da'); PR(q, x, y + 12, 10, 2, '#e8873a');
    PR(q, x + 1, y - 2, 8, 5, B.out); PR(q, x + 2, y - 1, 6, 4, '#e8873a'); PR(q, x + 3, y - 4, 4, 3, B.out); PR(q, x + 4, y - 3, 2, 2, '#f3b06a');
    PR(q, x + 2, y + 5, 6, 5, B.out); PR(q, x + 3, y + 6, 4, 3, '#7fc2ec'); PR(q, x + 3, y + 6, 2, 1, '#ffffff') }
  // a landing target: concrete disc, thick yellow ring, a bold cross, lights on the rim
  function pad(q, cx, cy, B, craft) {
    for (let dy = -7; dy <= 7; dy++) { const hw = Math.round(14 * Math.sqrt(1 - dy * dy / 49)); PR(q, cx - hw + 1, cy + dy + 2, hw * 2 + 1, 1, B.sh); PR(q, cx - hw - 1, cy + dy, hw * 2 + 3, 1, B.out) }
    for (let dy = -6; dy <= 6; dy++) { const hw = Math.round(13 * Math.sqrt(1 - dy * dy / 42)); PR(q, cx - hw, cy + dy, hw * 2 + 1, 1, dy < -2 ? '#74767c' : '#66686e') }
    for (let a = 0; a < 6.283; a += 0.05) { const rx = Math.cos(a), ry = Math.sin(a); PR(q, Math.round(cx + rx * 10), Math.round(cy + ry * 4.6), 1, 1, '#f0c94a'); PR(q, Math.round(cx + rx * 9), Math.round(cy + ry * 4.1), 1, 1, '#f0c94a') }
    PR(q, cx - 5, cy, 11, 1, '#f4f2ea'); PR(q, cx, cy - 2, 1, 5, '#f4f2ea'); PR(q, cx - 1, cy - 1, 3, 3, '#f4f2ea');
    for (const [dx, dy] of [[-13, 0], [13, 0], [0, -6], [0, 6], [-9, -4], [9, -4], [-9, 4], [9, 4]]) PR(q, cx + dx, cy + dy, 1, 1, '#ff6a5a');
    if (craft) lander(q, cx + 1, cy + 1, B) }
  function tubes(q, segs, B) { for (const [a, b] of segs) colPxLine(q, a[0] + 1, a[1] + 2, b[0] + 1, b[1] + 2, 3, B.sh) }
  function tubeBodies(q, segs, B) { for (const [a, b] of segs) { colPxLine(q, a[0], a[1], b[0], b[1], 3, B.out); colPxLine(q, a[0], a[1], b[0], b[1], 1, B.tubeS) } for (const [a, b] of segs) colPxLine(q, a[0], a[1] - 1, b[0], b[1] - 1, 1, B.tube) }
  function smoke(q, x, y) { const blob = (cx, cy, r, c) => { colPR(q, cx - r + 1, cy - r, r * 2 - 2, r * 2, c); colPR(q, cx - r, cy - r + 1, r * 2, r * 2 - 2, c) }; for (const [dx, dy, r] of [[0, 0, 2], [2, -5, 3], [0, -11, 4], [3, -18, 4]]) { blob(x + dx, y + dy, r + 1, 'rgba(40,40,46,.55)'); blob(x + dx, y + dy, r, 'rgba(96,96,104,.85)') } colPR(q, x - 1, y + 4, 3, 3, '#ff5a3a') }

  /* a plan for one base: hubs on a grid, joined by tubes, each carrying a few modules (placed on free slots round the hub, clear of tubes, the pad and each other); returns what to draw */
  const KIND = id => /^hab/.test(id) ? 'habitat' : /^air/.test(id) ? 'air' : /^water/.test(id) ? 'water' : /^food/.test(id) ? 'food' : id === 'power3' ? 'reactor' : /^power/.test(id) ? 'power' : /^work/.test(id) ? 'workshop' : /^build/.test(id) ? 'build' : 'habitat';
  const SYSKEY = { air: 'air', water: 'water', food: 'food', power: 'power', reactor: 'power', workshop: 'work' };
  const NAMES = { habitat: 'Habitat', air: 'Air plant', water: 'Water plant', food: 'Greenhouse', power: 'Solar array', reactor: 'Fission reactor', workshop: 'Workshop', build: 'Under construction' };
  function plan(Mx, ids, TA, withPad) {
    const nh = clamp(Math.ceil(ids.length / 3), 1, 9), T = hubTree(Mx, nh, TA, null), hubs = T.hubs, P = T.pad, placed = [], segs = [], out = [];
    for (const l of T.links) segs.push([[l.a.x, l.a.y], [l.b.x, l.b.y]]); if (withPad) segs.push([[hubs[0].x, hubs[0].y], [P[0], P[1] - 8]]);
    for (const h of hubs) h.free = SLOT.filter(s => !h.used.has(s[0] + ',' + s[1]));
    ids.forEach((id, i) => {
      const [k0, pg] = id.split(':'), k = KIND(k0), def = SYS[k] || { w: 28, h: 17 };
      for (let hi = Math.min(nh - 1, Math.floor(i / 3)); hi < nh; hi++) {
        const h = hubs[hi], s = h.free.find(s => { const x = h.x + s[2], y = h.y + s[3]; return T.links.every(l => segD(x, y, l.a.x, l.a.y, l.b.x, l.b.y) > 15) && (!withPad || (segD(x, y, hubs[0].x, hubs[0].y, P[0], P[1]) > 16 && Math.hypot(P[0] - x, P[1] - y) > 28)) && placed.every(p => Math.abs(p[0] - x) * 2 > p[2] + def.w + 6 || Math.abs(p[1] - y) * 2 > p[3] + def.h + 6) });
        if (!s) continue; h.free.splice(h.free.indexOf(s), 1); const mx = h.x + s[2], my = h.y + s[3]; placed.push([mx, my, def.w, def.h]);
        const ex = mx - Math.sign(s[2]) * Math.round(def.w / 2 - 1), ey = my - Math.sign(s[3]) * Math.round(def.h / 2 - 1) + (s[3] ? 0 : 1); segs.push([[h.x, h.y + 1], [ex, ey]]);
        out.push({ id: k0, k, def, mx, my, ex, ey, s, pg: +pg || 0 }); break;
      }
    });
    return { T, hubs, P, segs, mods: out };
  }
  /* the whole base on a map-sized pixel canvas. pass 'day' draws everything; 'lights' only what glows. o: { st, mods (ids), bds [{k,prog}], broken {sys: true}, stock {crate, ice, metal}, rival (record or null) } */
  function layer(w, c, M, o, pass) {
    const TA = COL.T / COL_AP, cv = document.createElement('canvas'); cv.width = COL.W * TA; cv.height = COL.H * TA; const q = cv.getContext('2d'); q.imageSmoothingEnabled = false;
    const B = COL_BASE[M.key], S = COL_STAGE_COL[o.st], lost = c.state === 'lost'; SHC = B.sh; MODE = 'body';
    const ids = o.mods.concat(o.bds.map(b => 'build:' + b.prog.toFixed(2))), PL = plan(M, ids, TA, true), hubs = PL.hubs, P = PL.P, items = [], domes = [], hubAt = [], hits = [], segs = PL.segs.slice();
    let shop = null;
    hubs.forEach(h => { hubAt.push([h.x, h.y]); items.push({ y: h.y + 5, fn: () => hub(q, h.x - 6, h.y - 4, B, pass, S) }) });
    const brokenDone = {};
    for (const m of PL.mods) {
      const { k, def, mx, my, ex, ey, s, id } = m; if (k === 'workshop' || k === 'build') shop = [mx, my];
      items.push({ y: my + 5, fn: () => k === 'build' ? (pass === 'day' && build(q, mx, my, B, m.pg)) : def.fn(q, mx, my, B, pass, S) }); if (k !== 'power') domes.push({ p: [mx, my + 2], r: 6, green: k === 'food' && !lost });
      if (pass === 'day') items.push({ y: ey + (s[3] < 0 ? 6 : s[3] > 0 ? -1 : 0.5), fn: () => airlock(q, ex, ey, B) });
      hits.push({ x: mx * COL_AP, y: my * COL_AP, w: def.w * COL_AP, h: def.h * COL_AP, k, sys: SYSKEY[k] || null, id });
      const sk = SYSKEY[k]; if (pass === 'day' && sk && o.broken[sk] && !brokenDone[sk] && !/^build/.test(id)) { brokenDone[sk] = 1; items.push({ y: my + 40, fn: () => smoke(q, mx - 2, my - 10) }) }
    }
    items.push({ y: P[1] + 6, fn: () => { if (pass === 'day') pad(q, P[0], P[1], B, false) } });
    if (pass === 'day') {
      const st = o.stock;
      items.push({ y: P[1] + 2, fn: () => { if (st.crate) pile(q, P[0] - 32, P[1] - 1, 'crate', st.crate, B); if (st.ice) pile(q, P[0] + 18, P[1] - 1, 'ice', st.ice, B) } });
      if (shop && st.metal) items.push({ y: shop[1] + 14, fn: () => pile(q, shop[0] - 12, shop[1] + 13, 'metal', st.metal, B) });
    }
    // the rival's base, on the same plan, in its own roof colour
    const rbs = []; let RV = null; const rv = o.rival;
    if (rv) {
      const BR = Object.assign({}, B, { wall: B.roof, wallS: B.roofS }), RS = COL_STAGE_COL[rv.state === 'self-sufficient' || rv.state === 'won' ? 2 : 1], nh = 1 + (rv.pop >= 70 ? 1 : 0) + (rv.pop >= 110 ? 1 : 0), nd = Math.min(4, Math.max(1, Math.floor((rv.pop - 20) / 25))), rids = []; for (let i = 0; i < nd; i++) rids.push('hab'); for (let i = 0; i < nh * 3 - nd && rids.length < nh * 3; i++) rids.push(['air', 'food', 'work'][i % 3] + '1');
      const rM = { spot: M.rivalSpot, sites: M.sites, ter: M.ter, F: M.F }, RP = plan(rM, rids.slice(0, nh * 3), TA, false); RV = RP;
      rbs.push(RP.hubs.map(h => [h.x, h.y]), RP.mods.map(m => [m.mx, m.my])); for (const sg of RP.segs) segs.push(sg);
      RP.hubs.forEach(h => items.push({ y: h.y + 5, fn: () => hub(q, h.x - 6, h.y - 4, BR, pass, RS) }));
      for (const m of RP.mods) items.push({ y: m.my + 5, fn: () => m.def.fn(q, m.mx, m.my, BR, pass, RS) });
      if (pass === 'day') { const hh = RP.hubs[0]; items.push({ y: hh.y - 4, fn: () => { PR(q, hh.x + 5, hh.y - 12, 1, 9, B.out); PR(q, hh.x + 6, hh.y - 12, 5, 3, '#d04545') } }) }
    }
    items.sort((a, b) => a.y - b.y);
    if (pass === 'day') { MODE = 'sh'; tubes(q, segs, B); for (const it of items) it.fn(); MODE = 'body'; tubeBodies(q, segs, B) }       // ground shadows first, then tubes, then the buildings
    for (const it of items) it.fn();
    return { cv, hubAt, dome: domes, rival: rbs[0] || [], hits, P, hubs: hubAt, shop, rivalHub: RV ? RV.hubs[0] : null };
  }
  /* the sprites that move: drawn once, then placed on the screen each frame */
  const sprCache = {};
  function sprite(key, w, h, fn, B) { const k = key + ':' + B.out + B.sh; if (sprCache[k]) return sprCache[k]; const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const q = cv.getContext('2d'); SHC = null; MODE = 'body'; fn(q, B); return sprCache[k] = cv }
  const sprites = {
    person: (B, carry) => sprite('p' + carry, 8, 12, (q, B) => person(q, 2, 2, carry || 0, B), B),
    rover: (B, cargo) => sprite('r' + cargo, 32, 20, (q, B) => rover(q, 3, 6, B, cargo || null), B),
    lander: B => sprite('l', 28, 34, (q, B) => lander(q, 13, 30, B), B)
  };
  return { layer, sprites, plan, KIND, NAMES };
})();

const COL_FIND_SPR = {};
function colFindSprite(k) {
  if (COL_FIND_SPR[k]) return COL_FIND_SPR[k]; const c = document.createElement('canvas'); c.width = 16; c.height = 16; const q = c.getContext('2d');
  if (k === 'ice') { colPR(q, 2, 7, 12, 5, '#9fd3ee'); colPR(q, 4, 5, 8, 2, '#d6f1ff'); colPR(q, 5, 8, 3, 1, '#ffffff'); colPR(q, 10, 9, 2, 1, '#ffffff'); colPR(q, 2, 12, 12, 1, '#5c8fb3') }
  if (k === 'cave') { colPR(q, 2, 6, 12, 7, 'rgba(0,0,0,.25)'); colPR(q, 3, 7, 10, 5, '#170b0b'); colPR(q, 4, 6, 8, 1, '#3a2220'); colPR(q, 3, 12, 10, 1, 'rgba(255,255,255,.14)') }
  if (k === 'metal') for (let n = 0; n < 16; n++) { const a = Math.floor(colHash(n, 7, 3) * 12) + 1, b = Math.floor(colHash(n, 8, 3) * 8) + 5, w = 2 + (n % 2); colPR(q, a + 1, b + 1, w, 2, 'rgba(0,0,0,.3)'); colPR(q, a, b, w, 2, n % 3 ? '#3f434b' : '#8d96a3'); colPR(q, a, b, 1, 1, n % 4 === 0 ? '#fff3c8' : '#b8c0cc') }
  if (k === 'relic') { colPR(q, 6, 1, 4, 13, '#15171b'); colPR(q, 6, 1, 1, 13, '#8fffd6'); colPR(q, 7, 14, 8, 1, 'rgba(0,0,0,.35)') }
  return COL_FIND_SPR[k] = c;
}
/* what stands in the colony, from the record: the modules in the order they were built (c.mods), the work under way, what is broken, the piles that follow the stores */
const colMods = c => c.mods && c.mods.length ? c.mods : ['hab', 'air1', 'water1', 'power1'];
const COL_DAYLEN = { moon: 6, mars: 1.03, ice: 3 };         // village days in one day of the colony's world
function colBaseOpts(c, st, rsig, rv) {
  const bds = (c.bd || []).map(b => ({ k: b.k, prog: Math.round((1 - b.left / b.tot) * 10) / 10 })), broken = {}; if (c.sys) for (const k of COLSYS) if (c.sys[k].brk) broken[k] = 1;
  return { st, mods: colMods(c), bds, broken, stock: { crate: clamp(Math.round((c.parts || 0) / 3), 0, 9), ice: c.sys ? 2 + c.sys.water.lv * 2 : 3, metal: c.sys ? c.sys.work.lv * 3 : 0 }, rival: rsig ? rv : null };
}
const colBaseSig = (key, o) => key + o.mods.join() + o.bds.map(b => b.k + b.prog).join() + Object.keys(o.broken).join() + [o.stock.crate, o.stock.ice, o.stock.metal, o.st, o.rival ? [1 + (o.rival.pop >= 70) + (o.rival.pop >= 110), Math.max(1, Math.floor((o.rival.pop - 20) / 25)), o.rival.state].join() : ''].join();
function colBaseLayer(w, c, M, o, pass) { return colArt.layer(w, c, M, o, pass) }
/* the colony's own clock: it stops while the game is paused, so the people, the rovers and the landers hold still */
function colClock(now) { const paused = typeof speed !== 'undefined' && speed <= 0; if (R.colLast == null) R.colLast = now; if (!paused) R.colT = (R.colT || 0) + Math.min(100, Math.max(0, now - R.colLast)); R.colLast = now; return R.colT || 0 }
/* how far along a colony is, 0 to 1: levels raised and technologies learned (the same measure for the village's colony and the rival's, for the tip on a rival's base) */
const colProgress = c => c && c.sys ? (COLSYS.reduce((a, k) => a + c.sys[k].lv, 0) + Object.keys(c.tk || {}).length) / (15 + COLTECH.length) : (c && c.suff) || 0;
function colFindName(M, s) { return i18n((M.key === 'ice' ? COL_SITE_NAMES_ICE : COL_SITE_NAMES)[s.k]) }
/* what is under the pointer: a find that has been made, a module of the base, the landing pad, or the rival's base */
function colonyHit(w, c, wx, wy) {
  const M = colonyMap(w, c), T = COL.T; for (const dc of (c.disc || [])) { const s = M.sites[dc.i]; if (s && Math.hypot(wx - (s.x + 0.5) * T, wy - (s.y + 0.5) * T) < 18) return colFindName(M, s) }
  const rv = w.space && w.space.rival; if (rv && rv.landed && rv.pop > 0 && rv.state !== 'failed' && colBodyKey(rv.body) === M.key && Math.hypot(wx - (M.rivalSpot.x + 0.5) * T, wy - (M.rivalSpot.y + 0.5) * T) < 70) {
    const d = colProgress(rv) - colProgress(c), rel = d > 0.08 ? i18n('ahead of yours') : d < -0.08 ? i18n('behind yours') : i18n('about level with yours');
    return i18n('{name} (rival)', { name: rv.name }) + ' · ' + i18n('{n} people', { n: Math.round(rv.pop) }) + ' · ' + rel }
  const BL = R.colBase && R.colBase.day; if (BL) {
    for (const h of BL.hits) if (Math.abs(wx - h.x) < h.w / 2 && Math.abs(wy - h.y) < h.h / 2) {
      const nm = i18n(colArt.NAMES[h.k] || 'Module'), s = h.sys && c.sys ? c.sys[h.sys] : null, b = h.k === 'build' ? (c.bd || [])[Math.max(0, BL.hits.filter(q => q.k === 'build').indexOf(h))] : null;
      return b ? nm + ' · ' + COLSYS_NAME[b.k] + ' ' + i18n('level {n}', { n: b.to }) : s ? nm + ' · ' + i18n('level {n}', { n: s.lv }) + ' · ' + i18n(s.brk ? 'broken' : 'running') : nm }
    if (BL.P && Math.hypot(wx - BL.P[0] * COL_AP, wy - BL.P[1] * COL_AP) < 30 * COL_AP) return i18n('Landing pad');
  }
  return '';
}
/* the screen: terrain, the base as the record says it is, finds, people, then night and the colony's own lights */
function colonyRender(w, c, now) {
  now = colClock(now); const { W, H, T } = COL, g = R.g, cam = R.cam, z = cam.z, d = R.dpr, M = colonyMap(w, c), L = COL_LOOK[M.key], st = colonyStage(c), lost = c.state === 'lost', rv = w.space && w.space.rival, ly = colonyLayout(c), PX = COL_AP, B = COL_BASE[M.key];
  const key = (w.seed | 0) + ':' + M.key + ':' + c.id; if (R.colKey !== key) { R.colTerr = colonyBuildTerrain(w, c); R.colKey = key; R.colBase = null }
  const rsig = rv && rv.landed && rv.pop > 0 && rv.state !== 'failed' && colBodyKey(rv.body) === M.key ? 1 : 0, bo = colBaseOpts(c, st, rsig, rv), lsig = colBaseSig(key, bo) + (lost ? 'L' : '');
  if (!R.colBase || R.colBase.k !== lsig) R.colBase = { k: lsig, day: colBaseLayer(w, c, M, bo, 'day'), lights: colBaseLayer(w, c, M, bo, 'lights') };
  const BL = R.colBase.day, LL = R.colBase.lights.cv;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = M.key === 'ice' ? '#0e1a24' : '#07080a'; g.fillRect(0, 0, R.cv.width, R.cv.height);
  const tlx = cam.x - R.vw / (2 * z), tly = cam.y - R.vh / (2 * z); g.setTransform(z * d, 0, 0, z * d, -tlx * z * d, -tly * z * d); g.imageSmoothingEnabled = false; g.drawImage(R.colTerr, 0, 0, W * T, H * T);
  const t = ((w.tick / CFG.TPD) / (COL_DAYLEN[M.key] || 1) + c.id * 0.13) % 1; let dark = 0; if (t > 0.6 && t < 0.75) dark = (t - 0.6) / 0.15; else if (t >= 0.75 && t < 0.95) dark = 1; else if (t >= 0.95) dark = (1 - t) / 0.05;
  const litNow = dark > 0.15 && !lost, P = i => ({ x: (M.slots[i].x + 0.5) * T, y: (M.slots[i].y + 0.5) * T });
  g.drawImage(BL.cv, 0, 0, W * T, H * T);
  // finds already made
  (c.disc || []).forEach(dc => { const s = M.sites[dc.i]; if (s) { const sp = colFindSprite(s.k), pulse = s.k === 'relic' ? 0.4 + 0.3 * Math.sin(now / 500 + s.x) : 0; g.drawImage(sp, Math.round((s.x + 0.5) * T - 8 * PX), Math.round((s.y + 0.5) * T - 8 * PX), 16 * PX, 16 * PX); if (pulse) { g.fillStyle = `rgba(143,255,214,${pulse})`; g.fillRect(Math.round((s.x + 0.5) * T) - 6, Math.round((s.y + 0.5) * T) - 18, 2, 28) } } });
  // the beacons blink; the geysers breathe
  const bl = (now / 600 | 0) % 2 ? '#ff6a5a' : '#7a2a24'; for (const h of BL.hubAt) { g.fillStyle = bl; g.fillRect((h[0] - 0) * PX, (h[1] - 9) * PX, 2, 2) } 
  for (const ge of M.geysers) { const gx = ge.x * T, gy = ge.y * T; for (let k = 0; k < 9; k++) { const ph = (now / 1800 + k / 9) % 1, r = 3 + Math.round(ph * 4), yy = gy - 2 - ph * 46; const x0 = Math.round(gx + Math.sin(k * 1.7 + now / 900) * ph * 5 - r) & ~1, y0 = Math.round(yy) & ~1; const blob = (a, b, rr) => { g.fillRect(a + 2, b, rr * 2 - 4, rr * 2); g.fillRect(a, b + 2, rr * 2, rr * 2 - 4) }; g.fillStyle = `rgba(96,140,190,${0.45 * (1 - ph)})`; blob(x0 - 2, y0 - 2, r + 2); g.fillStyle = `rgba(250,253,255,${0.95 * (1 - ph * 0.6)})`; blob(x0, y0, r) } }
  // the long-range rover goes out along its tracks and comes back (once there is a workshop); a second one shuttles between the pad and the workshop
  const spr = colArt.sprites, wkLv = c.sys ? c.sys.work.lv : (c.pop >= 50 ? 1 : 0), draw = (cv, x, y, flip) => { const wd = cv.width * PX, ht = cv.height * PX, X = Math.round(x * PX / 2) * 2, Y = Math.round(y * PX / 2) * 2; if (flip) { g.save(); g.translate(X + wd, 0); g.scale(-1, 1); g.drawImage(cv, 0, Y, wd, ht); g.restore() } else g.drawImage(cv, X, Y, wd, ht) };
  if (!lost && M.rover && c.pop >= 20 && wkLv > 0) { let L0 = 0; const seg = []; for (let k = 1; k < M.rover.length; k++) { const a = M.rover[k - 1], b = M.rover[k], l = Math.hypot(b.x - a.x, b.y - a.y); seg.push([a, b, l]); L0 += l } const u = (now / 16000) % 2, f = (u > 1 ? 2 - u : u) * L0; let acc = 0, px = M.rover[0].x, py = M.rover[0].y, dx = 1; for (const [a, b, l] of seg) { dx = b.x - a.x; if (f <= acc + l) { const k = (f - acc) / l; px = a.x + (b.x - a.x) * k; py = a.y + (b.y - a.y) * k; break } acc += l; px = b.x; py = b.y } draw(spr.rover(B, u > 1 ? '#b6bec8' : 0), px * T / PX - 3, py * T / PX - 12, (u > 1) !== (dx < 0)) }
  if (!lost && BL.shop && wkLv > 0) { const a = BL.P, b = BL.shop, len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = (now / 1000 * 9 / len) % 2, f = u > 1 ? 2 - u : u; draw(spr.rover(B, u > 1 ? '#b6bec8' : '#cfe9f8'), a[0] + (b[0] - a[0]) * f - 14 + 20, a[1] + (b[1] - a[1]) * f + 4, (u > 1) !== (b[0] < a[0])) }
  // the lander: while ships still come from home it comes down onto the pad, is unloaded, and lifts off again
  if (!lost && c.state !== 'self-sufficient' && BL.P) { const ph = (now / 1000 + c.id * 11) % 70; let off = null, fl = 0; if (ph < 6) { off = (1 - Math.sin(ph / 6 * Math.PI / 2)) * 150; fl = ph < 5 ? 1 : 0 } else if (ph < 50) off = 0; else if (ph < 56) { off = (1 - Math.cos((ph - 50) / 6 * Math.PI / 2)) * 150; fl = ph > 51 ? 1 : 0 }
    if (off != null) { const lx = BL.P[0] + 1 - 13, ly0 = BL.P[1] + 1 - 30 - off; draw(spr.lander(B), lx, ly0); if (fl) { g.fillStyle = (now / 90 | 0) % 2 ? '#ffd36a' : '#ff9a3a'; g.fillRect(Math.round((lx + 13 - 2) * PX / 2) * 2, Math.round((ly0 + 31) * PX / 2) * 2, 4 * PX, (7 + (now / 70 % 3 | 0) * 2) * PX) } } }
  // people in suits go between the hubs, the pad and the workshop, some with crates, ice or metal
  if (!lost && BL.hubs.length) { const n = Math.min(12, Math.floor(c.pop / 9)), ends = BL.shop ? [BL.P, BL.shop] : [BL.P]; for (let i = 0; i < n; i++) { const a = BL.hubs[i % BL.hubs.length], b = i % 3 === 2 ? ends[ends.length - 1] : i % 3 === 1 ? BL.P : BL.hubs[(i + 1) % BL.hubs.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = (now / 1000 * 8 / len + i * 0.37) % 2, f = u > 1 ? 2 - u : u, carry = u <= 1 && i % 3 !== 0 ? (i % 3 === 1 ? '#e8873a' : '#b6bec8') : 0; draw(spr.person(B, carry), a[0] + (b[0] - a[0]) * f - 2, a[1] + (b[1] - a[1]) * f + 6) } }
  // the rival's name under its base
  if (rsig) { const rs = M.rivalSpot, rx = (rs.x + 0.5) * T, ry = (rs.y + 0.5) * T; g.font = '600 9px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillStyle = 'rgba(0,0,0,.45)'; const tt = i18n('{name} (rival)', { name: rv.name }), tw = g.measureText(tt).width; g.fillRect(rx - tw / 2 - 4, ry + 38, tw + 8, 13); g.fillStyle = '#f0b0a8'; g.fillText(tt, rx, ry + 40); g.textAlign = 'left' }
  // dust devils on Mars: a thin leaning column drifting across the plain
  if (M.key === 'mars') for (let i = 0; i < 3; i++) {
    const u = ((now / (26000 + i * 7000)) + i * 0.31) % 1, x = (u * (W + 8) - 4) * T, y = (((hash2(i + 9, (w.seed | 0) % 997) % 1000) / 1000) * 0.7 + 0.15 + 0.06 * Math.sin(now / 3000 + i)) * H * T;
    for (let k = 0; k < 9; k++) { const s = 1 + k * 0.55, o = Math.sin(now / 160 + k + i) * 2; g.fillStyle = `rgba(214,150,100,${0.22 - k * 0.018})`; g.fillRect(Math.round(x + o - s * 2 + k * 0.6) & ~1, Math.round(y - k * 4) & ~1, Math.round(s * 4) & ~1 || 2, 4) }
  }
  g.setTransform(d, 0, 0, d, 0, 0);
  const a = L.day; if (a[3] > 0 && dark < 1) { g.fillStyle = `rgba(${a[0]},${a[1]},${a[2]},${a[3] * (1 - dark)})`; g.fillRect(0, 0, R.vw, R.vh) }
  if (dark > 0) { g.fillStyle = `rgba(8,12,30,${0.7 * dark})`; g.fillRect(0, 0, R.vw, R.vh); const vg = g.createRadialGradient(R.vw / 2, R.vh / 2, Math.min(R.vw, R.vh) * 0.25, R.vw / 2, R.vh / 2, Math.max(R.vw, R.vh) * 0.75); vg.addColorStop(0, 'rgba(40,60,110,0)'); vg.addColorStop(1, `rgba(2,4,14,${0.35 * dark})`); g.fillStyle = vg; g.fillRect(0, 0, R.vw, R.vh); g.fillStyle = `rgba(110,140,200,${0.04 * dark})`; g.fillRect(0, 0, R.vw, R.vh) }       // a soft night over everything, a dark rim, a faint glow of the home planet
  if (dark > 0.05 && !lost) {
    g.setTransform(z * d, 0, 0, z * d, -tlx * z * d, -tly * z * d); g.globalAlpha = dark; g.drawImage(LL, 0, 0, W * T, H * T); g.globalAlpha = 1; g.setTransform(d, 0, 0, d, 0, 0);       // the windows and glass glow above the dark
    g.save(); g.globalCompositeOperation = 'lighter'; const S = COL_STAGE_COL[st], gl = (wx, wy, r, al) => { const sx = (wx - tlx) * z, sy = (wy - tly) * z, rr = r * z; if (!(Number.isFinite(sx) && Number.isFinite(sy)) || sx < -rr || sy < -rr || sx > R.vw + rr || sy > R.vh + rr) return; const gr = g.createRadialGradient(sx, sy, 0, sx, sy, rr); gr.addColorStop(0, `rgba(${S.lit},${al * 0.55 * dark})`); gr.addColorStop(0.35, `rgba(${S.lit},${al * 0.26 * dark})`); gr.addColorStop(0.7, `rgba(${S.lit},${al * 0.06 * dark})`); gr.addColorStop(1, `rgba(${S.lit},0)`); g.fillStyle = gr; g.fillRect(sx - rr, sy - rr, rr * 2, rr * 2) };
    for (const h of BL.hubAt) gl(h[0] * PX, h[1] * PX, 126, 0.42); for (const dm of BL.dome) gl(dm.p[0] * PX, dm.p[1] * PX - 6, (dm.green ? 40 : 32) * 2.1, dm.green ? 0.42 : 0.34); if (ly.rig) { const s = M.sites.find(q => q.k === 'metal'); if (s) gl((s.x + 0.5) * T + 18, (s.y + 0.5) * T + 10, 30, 0.3) }
    g.restore();
  }
  // the name, quietly, in a corner
  g.font = '600 12px system-ui,sans-serif'; g.textBaseline = 'top'; g.fillStyle = 'rgba(0,0,0,.45)'; const lbl = `${c.name} · ${L.label}${lost ? ' · contact lost' : ''}`; g.fillRect(8, 8, g.measureText(lbl).width + 12, 20); g.fillStyle = '#f1f1f1'; g.fillText(lbl, 14, 12);
}
function colonyMiniBase(w, c) {
  const M = colonyMap(w, c), K = COL_LOOK[M.key], cv = document.createElement('canvas'); cv.width = COL.W; cv.height = COL.H; const g = cv.getContext('2d');
  for (let y = 0; y < COL.H; y++) for (let x = 0; x < COL.W; x++) { const i = y * COL.W + x, l = M.lev[i]; g.fillStyle = K.zones[COL_ZN[M.zn[i]]][0]; g.fillRect(x, y, 1, 1); if (l !== 0) { g.fillStyle = l > 0 ? K.hi : K.lo; g.globalAlpha = l > 0 ? 0.25 : 0.35; g.fillRect(x, y, 1, 1); g.globalAlpha = 1 } }
  return cv;
}
function colonyDrawMini(w, c) {
  const m = R.mini; if (!m) return; const g = m.getContext('2d'); if (m.width !== COL.W || m.height !== COL.H) { m.width = COL.W; m.height = COL.H }
  const key = (w.seed | 0) + ':' + c.id + ':' + colBody(w, c); if (R.colMiniKey !== key) { R.colMini = colonyMiniBase(w, c); R.colMiniKey = key }
  g.drawImage(R.colMini, 0, 0); const M = colonyMap(w, c), ly = colonyLayout(c); g.fillStyle = '#fff'; g.fillRect(M.spot.x - 1, M.spot.y - 1, 3, 3);
  g.fillStyle = '#ffe24a'; const bm = R.colBase && R.colBase.day; if (bm) for (const h of bm.hubAt) g.fillRect(h[0] * COL_AP / COL.T - 1, h[1] * COL_AP / COL.T - 1, 2, 2); (c.disc || []).forEach(dc => { const s = M.sites[dc.i]; if (s) { g.fillStyle = '#6fb7e0'; g.fillRect(s.x - 1, s.y - 1, 2, 2) } });
  const cm = R.cam, T = COL.T; g.strokeStyle = '#fff'; g.lineWidth = 1; g.strokeRect((cm.x - R.vw / (2 * cm.z)) / T, (cm.y - R.vh / (2 * cm.z)) / T, R.vw / cm.z / T, R.vh / cm.z / T);
}
