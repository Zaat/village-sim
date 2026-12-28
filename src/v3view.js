/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
/* v3view.js: the 3D view itself. It copies what it needs from the running village, builds the land and the houses square by square,
   and draws them with the game's own time of day and season. It only reads the village: nothing here may write to it. */
'use strict';
(() => {
const { h2, U, landData, makeLand, makeMist, works, makeTraffic3, makeSky, lightMap, makeTown, plantSquare, makeFolk, makeBeasts, makeBoats, makeSkyLife, makeCars, smokeAndGlow } = V3D;
const SQ = 24, V3 = (x, y, z) => new THREE.Vector3(x, y, z), lerpC = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t))), clamp1 = v => Math.max(0, Math.min(1, v));
/* how much is drawn: sharpness (at most), shadow picture, people, grass and leaves, distances for simpler plants, sheets of mist, cars */
const DETAIL = { low: { ratio: 1, shadow: 1024, folk: 260, leaf: .5, grass: 0, swap: [9, 26], reach: .5, mist: 2, cars: 50 }, medium: { ratio: 1.5, shadow: 2048, folk: 620, leaf: .5, grass: 5, swap: [14, 40], reach: .7, mist: 3, cars: 100 }, high: { ratio: 2, shadow: 4096, folk: 1300, leaf: 1, grass: 10, swap: [24, 62], reach: 1, mist: 4, cars: 200 }, ultra: { ratio: 3, shadow: 4096, folk: 2400, leaf: 1, grass: 14, swap: [38, 95], reach: 1.4, mist: 6, cars: 260 } };
const STEPS = ['low', 'medium', 'high', 'ultra'], OWN = new Set(['shops', 'hospital', 'theatre', 'baths', 'firestation', 'police', 'fishmarket', 'distrhall', 'amusement', 'stadium', 'quay', 'farmstead', 'office', 'citadel', 'barracks', 'foundry', 'watchtower', 'power', 'airport', 'datacentre', 'fusionplant', 'aicentre', 'launchsite']);

/* a copy of what the picture needs, in the form the building code reads */
function snapshot(w) {
  const { W, H, T } = CFG, N = W * H, terr = Uint8Array.from(w.terr), road = Uint8Array.from(w.road), feat = Uint8Array.from(w.feat), ford = new Uint8Array(N), span = new Uint8Array(N), seen = w.fog && w.seen ? w.seen : new Uint8Array(N).fill(1);
  for (let i = 0; i < N; i++) { const t = terr[i]; if (t === TERR.FORD) { terr[i] = 1; ford[i] = 1; road[i] = 0 } else if (t === TERR.BRIDGE || (w.deck && w.deck[i] === 1 && t <= 1)) { terr[i] = 1; span[i] = 1; road[i] = 0 } }
  const city = transportLevel(w) >= 4, b = [], docks = new Map(); let needle = null;
  for (const q of w.buildings.values()) { const t = q.type; let st = q.style || 0; if (OWN.has(t)) st = q.era === undefined ? techEra(w) : q.era; else if (t === 'house' && q.use === 'office') st = Math.max(5, st);
    if (t === 'dock' && q.dir) docks.set(q.id, q.dir); b.push([t, q.x, q.y, q.w, q.h, st, q.id]); if (st >= 6 && t === 'house' && !needle) { const d = Math.hypot(q.x + q.w / 2 - w.cx, q.y + q.h / 2 - w.cy); if (d > 9 && d < 17) needle = [q.x, q.y] } }
  for (const p of w.bps || []) if (p.w && p.h && p.type !== 'road' && p.type !== 'farm' && p.type !== 'upgrade') b.push(['site', p.x, p.y, p.w, p.h, 0, -p.id, Math.round(3 * clamp1((p.prog || 0) / Math.max(1, p.time || 1))) / 3]);
  /* the villages of the neighbours and the outposts: a handful of houses round their middle */
  const taken = new Set(); for (const q of b) for (let y = q[2]; y < q[2] + q[4]; y++) for (let x = q[1]; x < q[1] + q[3]; x++) taken.add(y * W + x);
  const huts = (cx, cy, n, st, id) => { for (let k = 0; k < n * 2 && n > 0; k++) { const a = k * 2.4 + id, d = (22 + (k % 3) * 14) / T, x = Math.round(cx + Math.cos(a) * d * 1.25), y = Math.round(cy + Math.sin(a) * d); let ok = x > 2 && y > 2 && x < W - 4 && y < H - 4; for (const i of [0, 1]) for (const j of [0, 1]) { const c = (y + j) * W + x + i; if (ok && (terr[c] < 2 || taken.has(c))) ok = false } if (!ok) continue; for (const i of [0, 1]) for (const j of [0, 1]) { const c = (y + j) * W + x + i; taken.add(c); feat[c] = 0 } b.push(['house', x, y, 2, 2, st, -1]); n-- } };
  for (const n of w.neigh || []) if (n.found) huts(n.x + .5, n.y + .5, 4 + (n.pop > 20 ? 2 : n.pop > 14 ? 1 : 0), n.kind === 'scholars' ? 2 : 1, n.id); if (w.out) for (const o of w.out.list) if (o.state === 'active') huts(o.x + .5, o.y + .5, 3, 0, o.id);
  const dents = []; if (w.cal) for (const m of w.cal.marks || []) if (m.k === 'crater') dents.push({ x: m.x + .5, y: m.y + .5, rx: m.r, ry: m.r, lv: m.wet ? -.55 : .1, rim: .28 }); for (const q of (w.hill && w.hill.works) || []) if (q.kind !== 'mast') dents.push({ x: q.x + q.w / 2, y: q.y + q.h / 2, rx: q.w / 2, ry: q.h / 2, lv: q.kind === 'quarry' ? .12 : .3, flat: true });
  return { dents, warm: w.arch === 'archipelago' || w.arch === 'island', W, H, terr, road, feat, ford, span, seen, city, b, docks, needle, cx: w.cx, cy: w.cy, nav: w.has('navigation'), jets: w.has('jetliners'), drones: w.has('drones') || w.has('automation') };
}
const mixH = (h, v) => Math.imul(h ^ v, 16777619);
/* two short numbers that change when the land, or only the plants, have changed */
function marks(w) { let a = 7, b = 7; const { terr, road, feat, deck } = w; for (let i = 0; i < terr.length; i++) { a = mixH(a, terr[i] | road[i] << 4 | (deck ? deck[i] : 0) << 8); b = mixH(b, feat[i]) } for (const q of w.buildings.values()) { a = mixH(a, q.id); a = mixH(a, q.x << 10 | q.y); a = mixH(a, (q.style || 0) << 4 | (q.use ? 1 : 0)) } for (const p of w.bps || []) { a = mixH(a, p.id); a = mixH(a, Math.round(3 * clamp1((p.prog || 0) / Math.max(1, p.time || 1)))) } if (w.neigh) for (const n of w.neigh) a = mixH(a, n.found ? 1 : 2); if (w.out) a = mixH(a, w.out.list.length); if (w.cal) a = mixH(a, (w.cal.marks || []).length); if (w.hill) a = mixH(a, w.hill.works.length); return [mixH(a, transportLevel(w)), mixH(b, w.fog ? w.seenVer | 0 : 0)] }

/* the same for railways, works, graves, ruins and wreckage */
function marksW(w) { let a = techEra(w); if (w.cal && w.cal.marks.length) a = mixH(a, w.season + 4 * w.year); for (const l of w.links || []) a = mixH(a, l.id * 2 + (lkDone(w, l) ? 1 : 0)); if (w.hill) a = mixH(a, w.hill.works.length); if (w.cas) { a = mixH(a, w.cas.graves.length); a = mixH(a, w.cas.n || 0); a = mixH(a, w.cas.yards.length) } if (w.cal) for (const e of w.cal.wrecks || []) a = mixH(a, e.hid * 8 + Math.ceil(6 * e.left / Math.max(1, e.n))); if (w.cal) a = mixH(a, (w.cal.redo || []).length); a = mixH(a, (w.rubble || []).length); for (const e of w.scars || []) a = mixH(a, w.tick < e.until ? e.x : 0); return a }

/* Auto: one step up after a while of smooth pictures, one step down when they come late. A step that did not work out is not tried again, and when going down does not help at all
   the device holds its pictures back on purpose (30 a second to save power), so the old detail returns. fps: pictures a second in the last two seconds; returns the step to use, or null for no change */
const LADDER = [['low', .75], ['low', 1], ['medium', .8], ['medium', 1], ['high', .8], ['high', 1], ['ultra', .8], ['ultra', 1]];
function makeTuner(start, m0 = 1) {
  let at = LADDER.findIndex(l => l[0] === start && l[1] === m0), best = 0, good = 0, late = 0, wait = 1, top = LADDER.length - 1, up = false, from = null, held = false;
  const to = i => { at = i; good = late = 0; wait = 1; return LADDER[at] };
  return { at: () => LADDER[at], step(fps) {
    if (wait > 0) { wait--; return null } best = Math.max(best * .995, Math.min(144, fps));
    if (held ? fps < best * .75 : fps < 48 || fps < best * .72) {
      good = 0; if (++late < 2) return null; if (up) { top = at - 1; up = false }
      if (!from) from = { fps, at, n: 0 }; else if (fps < from.fps * 1.12 && ++from.n >= 2) { const i = from.at; held = true; best = fps; from = null; return to(i) }
      return at > 0 ? to(at - 1) : (late = 0, null)
    }
    late = 0; from = null; if (!held && at < top && fps > 52 && fps > Math.min(best * .88, 105)) { if (++good >= 3) { up = true; return to(at + 1) } } else good = Math.max(0, good - 1); if (good >= 2) up = false; return null
  } }
}

/* where boats lie at each dock: along both sides of a wooden pier, on the open side of a stone quay; never in the shallows */
function berthsOf(V, L) {
  const m = new Map(); for (const b of V.b) { if (b[0] !== 'dock') continue; const [, x, y] = b, id = b[6], sea = (a, e) => { let n = 0; for (let i = 1; i < 6; i++) if (L.at(L.terr, x + a * i, y + e * i) <= 1) n++; return n }; let d = [0, 1], best = -1; for (const q of [[0, 1], [-1, 0], [1, 0], [0, -1]]) { const n = sea(...q); if (n > best) { best = n; d = q } }
    const [a, e] = d, P = (t, s) => a ? [a > 0 ? x + t : x + 1 - t, y + .5 + s] : [x + .5 + s, e > 0 ? y + t : y + 1 - t], along = Math.atan2(-e, a), across = along + Math.PI / 2, quay = V.city && L.S && L.S.urban(x, y) > .5, deep = p => L.hAt(p[0], p[1]) < -.32, l = [];
    for (const [t, s, dir] of quay ? [[5.75, 1.15, across], [5.75, -1.15, across], [4.5, 2.75, along], [4.5, -2.75, along], [7, 0, across]] : [[2.6, .85, along], [2.6, -.85, along], [3.8, .85, along], [3.8, -.85, along], [5.3, 0, along], [6.4, .9, along]]) { const p = P(t, s); if (deep(p) && deep(P(t - .5, s)) && deep(P(t + .5, s))) l.push([p[0], p[1], dir]) }
    if (!l.length) for (let t = 6; t < 12 && !l.length; t += .5) { const p = P(t, 0); if (deep(p)) l.push([p[0], p[1], along]) } m.set(id, l) }
  return m;
}

function createView(canvas, hooks) {
  const small = Math.min(innerWidth, innerHeight) < 620, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ren = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); let auto = true, level = small ? 'medium' : 'high', q_ = DETAIL[level], ratio = 1;
  const sharp = () => { const dpr = devicePixelRatio || 1; ratio = Math.min(dpr, q_.ratio) };
  sharp();
  ren.setPixelRatio(ratio); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap; ren.shadowMap.autoUpdate = false; ren.toneMapping = THREE.ACESFilmicToneMapping;
  ren.setOpaqueSort((a, b) => a.renderOrder - b.renderOrder || a.z - b.z || a.id - b.id);
  const cam = new THREE.PerspectiveCamera(36, 1, .25, 2600), ctl = new THREE.MapControls(cam, canvas); Object.assign(ctl, { enableDamping: true, dampingFactor: .09, minDistance: 2.2, maxDistance: 230, maxPolarAngle: 1.5, zoomToCursor: true });
  const hemi = new THREE.HemisphereLight('#dcefff', '#7c8a5a', 1), sun = new THREE.DirectionalLight('#fff', 3), sky = makeSky(small), sunD = V3(0, 1, 0); let sm = q_.shadow; sun.castShadow = true; sun.shadow.mapSize.set(sm, sm); sun.shadow.bias = -.0005; sun.shadow.normalBias = .016;
  let S = null, clock = 20, hour = 9, snow = 0, shN = 0, vw = 0, vh = 0, last = null, fr = 0, ft = 0, grid = 0; const TAN = Math.tan(18 * Math.PI / 180);

  /* ---------- the scene of one village ---------- */
  function open(w) {
    close(); const s = new THREE.Scene(); s.fog = new THREE.Fog('#9cc4d8', 130, 560); s.add(hemi, sun, sun.target, sky.dome, sky.clouds, sky.rain, sky.snow); sky.rain.visible = false;
    S = { w, s, V: null, L: makeLand(CFG.W, CFG.H), sq: new Map(), queue: [], job: null, mark: [0, 0], next: 0, ready: false, agg: true, folk: makeFolk(2400), mist: makeMist(CFG.W, CFG.H), works: null, markW: null, traffic: makeTraffic3(), burnAt: 0, beasts: makeBeasts(260), boats: makeBoats(), sky: null, cars: null, glow: null, light: null, seen: null, houses: new Map() };
    s.add(S.L.ground, S.L.sea, S.L.floor, S.folk.m, S.beasts.m, S.boats.g, S.mist.g, S.traffic.g, mark); S.folk.cap = q_.folk; S.mist.sheets(q_.mist); U.uSize.value.set(CFG.W, CFG.H); sky.cu.mid.value.set(CFG.W / 2, CFG.H / 2); const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; U.uLight.value = t; U.uSeen.value = t; last = null;
  }
  const wipe = g => g.traverse(o => { if (o.isInstancedMesh) o.dispose(); else if (o.geometry) o.geometry.dispose() });
  function close() { if (!S) return; for (const q of S.sq.values()) { if (q.town) wipe(q.town.g); if (q.plants) { q.plants.drop(); wipe(q.plants.g) } } if (S.glow) wipe(S.glow.g); if (S.works) wipe(S.works.g); if (S.light) S.light.dispose(); if (S.seen) S.seen.dispose(); for (const m of S.L.ground.children) m.geometry.dispose(); S.s.clear(); S = null; ren.renderLists.dispose() }

  /* ---------- keeping up with the village ---------- */
  /* a wide, soft edge between the known and the unknown */
  function soften(m, W, H) { const t = new Uint16Array(m.length); for (let k = 0; k < 2; k++) { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let d = -2; d <= 2; d++) s += m[y * W + Math.max(0, Math.min(W - 1, x + d))]; t[y * W + x] = s } for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let d = -2; d <= 2; d++) s += t[Math.max(0, Math.min(H - 1, y + d)) * W + x]; m[y * W + x] = s / 25 } } }
  function* catchUp(w, land) {
    const V = snapshot(w); yield; let D = null; if (land) { D = yield* landData(V) } else { V.b = S.V.b; V.road = S.V.road }
    const L = S.L, first = !S.V; S.V = V; if (D) yield* L.set(D); yield; V.berths = berthsOf(V, L);
    { const { W, H } = V, m = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) m[i] = V.seen[i] ? 0 : 255; soften(m, W, H); if (!S.seen) { S.seen = new THREE.DataTexture(m, W, H, THREE.RedFormat); S.seen.magFilter = S.seen.minFilter = THREE.LinearFilter; S.seen.unpackAlignment = 1 } else S.seen.image.data.set(m); S.seen.needsUpdate = true; U.uSeen.value = S.seen }
    if (V.city && !S.cars) { S.cars = makeCars(L, q_.cars); S.s.add(S.cars.g) } else if (S.cars && D) { S.cars.g.visible = V.city; if (V.city) S.cars.set() }
    const kind = '' + V.drones; if (!S.sky || S.sky.kind !== kind) { if (S.sky) { S.s.remove(S.sky.g); wipe(S.sky.g) } S.sky = makeSkyLife(V, V); S.sky.kind = kind; S.s.add(S.sky.g) }
    /* which squares look different now */
    const by = new Map(); for (const b of V.b) { const k = (b[2] / SQ | 0) * 100 + (b[1] / SQ | 0), l = by.get(k); l ? l.push(b) : by.set(k, [b]) }
    for (let cy = 0; cy * SQ < V.H; cy++) { for (let cx = 0; cx * SQ < V.W; cx++) { const k = cy * 100 + cx, Q = [cx * SQ, cy * SQ, Math.min(V.W, (cx + 1) * SQ), Math.min(V.H, (cy + 1) * SQ)], list = by.get(k) || []; let a = 7, p = 7; for (const b of list) { for (const c of [b[1], b[2], b[3] << 8 | b[4], b[5], b[6], Math.round(b.base * 40), Math.round((b[7] || 0) * 9), b[0].length * 31 + b[0].charCodeAt(0)]) a = mixH(a, c) }
      const bits = V.city && L.S ? L.S.bits : null; for (let y = Q[1]; y < Q[3]; y++) for (let x = Q[0]; x < Q[2]; x++) { const i = y * V.W + x; a = mixH(a, V.road[i] | (bits ? bits[i] << 4 : 0) | V.span[i] << 12); p = mixH(p, V.feat[i] | V.terr[i] << 4 | (V.seen[i] ? 1 : 0) << 8); p = mixH(p, Math.round(L.hh[y * 2 * L.w2 + x * 2] * 25)) }
      p = mixH(p, a); let q = S.sq.get(k); if (!q) S.sq.set(k, q = { k, Q, a: 0, p: 0, town: null, plants: null, c: V3((Q[0] + Q[2]) / 2, 0, (Q[1] + Q[3]) / 2) }); q.list = list; if (q.a !== a || q.p !== p) { if (q.a !== a || !q.town) q.redo = true; q.a = a; q.p = p; if (!S.queue.includes(q)) S.queue.push(q) } else if (q.town) q.town.list = list } yield }
    if (first) S.queue.sort((a, b) => a.c.distanceTo(ctl.target) - b.c.distanceTo(ctl.target));
  }
  function redo(q) {
    if (q.redo) { const t = makeTown(S.V, S.L, q.list, q.Q); t.list = q.list; if (q.town) { S.s.remove(q.town.g); wipe(q.town.g) } q.town = t; S.s.add(t.g); roofs(q); t.g.traverse(o => { if (o.geometry) { o.geometry.computeBoundingSphere(); o.matrixAutoUpdate = !!o.userData.spin; o.updateMatrix() } }); q.redo = false; S.agg = true; S.queue.unshift(q); return }
    const p = plantSquare(S.V, S.L, q.Q, q.town, q_); if (q.plants) { S.s.remove(q.plants.g); q.plants.drop(); wipe(q.plants.g) } q.plants = p; S.s.add(p.g); shN = -1;
  }
  /* smoke, lamps and the light they throw, gathered from all squares */
  function gather() {
    S.agg = false; const A = { smoke: [], lamps: [], red: [], jets: [], fire: null, beacon: null }, lights = [], parked = [], spin = []; for (const { town: t } of S.sq.values()) if (t) { for (const k of ['smoke', 'lamps', 'red', 'jets']) for (const e of t[k]) A[k].push(e); for (const e of t.lights) lights.push(e); for (const e of t.parked) parked.push(e); for (const e of t.spin) spin.push(e); if (t.fire) A.fire = t.fire; if (t.beacon) A.beacon = t.beacon }
    if (S.works) { for (const e of S.works.lights) lights.push(e); for (const e of S.works.smoke) A.smoke.push(e) }
    if (S.glow) { S.s.remove(S.glow.g); wipe(S.glow.g) } S.glow = smokeAndGlow(A); S.s.add(S.glow.g); if (S.light) S.light.dispose(); S.light = lightMap(S.L, lights); U.uLight.value = S.light; if (S.cars) S.cars.park(parked); S.spin = spin; hour2 = -1;
  }
  let hour2 = -1;
  /* at most `ms` of work; true when there is nothing left to do */
  function work(w, now, ms) {
    const t0 = performance.now(), left = () => performance.now() - t0 < ms;
    if (!S.job && !S.queue.length && now >= S.next) { S.next = now + 1500; const m = marks(w); if (m[0] !== S.mark[0] || m[1] !== S.mark[1]) { S.job = catchUp(w, m[0] !== S.mark[0]); S.mark = m } }
    if (S.ready || !S.queue.length) if (S.V && !S.job && !S.queue.length && now >= (S.nextW || 0)) { S.nextW = now + 1000; const m = marksW(w) ^ S.mark[0]; if (m !== S.markW) { S.markW = m; if (S.works) { S.s.remove(S.works.g); wipe(S.works.g) } S.works = works(w, S.L); S.s.add(S.works.g); S.agg = true } }
    while (S.job && left()) if (S.job.next().done) S.job = null;
    if (!S.job) while (S.queue.length && left()) redo(S.queue.shift());
    if (!S.job && !S.queue.length) { if (S.agg) gather(); S.ready = true; return true } return false;
  }

  /* ---------- light: the game's hour and season ---------- */
  const hourOf = t => t < .6 ? 6.4 + t / .6 * 11.8 : t < .75 ? 18.2 + (t - .6) / .15 * 2.4 : t < .95 ? 20.6 + (t - .75) / .2 * 8 : 28.6 + (t - .95) / .05 * 1.8;
  function light(w) {
    const V = S.V, h = hour % 24, d = hash2(w.day, 77) % 8, winter = w.season === 3, falls = winter && d < 3, bad = falls ? .5 : winter ? .16 : d === 7 ? .3 : 0; U.uSnow.value = snow > .5 ? 1 : 0;
    const a = (h - 6) / 12 * Math.PI, up = Math.sin(a), day = clamp1((up + .2) * 2.6), low = Math.max(0, 1 - Math.abs(up - .04) * 2.7), night = 1 - day, C = c => new THREE.Color(c);
    if (up > -.1) sunD.set(-Math.cos(a) * .92, Math.max(.13, up * .95), .5).normalize(); else sunD.copy(sky.u.moonD.value); U.uNight.value = Math.max(night, bad * .12); U.uHour.value = h;
    /* sun and moon change over where the light comes from: both are dimmed to nothing at that moment, so no shadow jumps */ const moon = up <= -.1, dim = moon ? clamp1((-.1 - up) / .16) : clamp1((up + .1) / .14); sun.color.copy(moon ? C('#9db9ff') : lerpC('#fff3dd', '#ff8f45', low)); sun.intensity = (moon ? 1.45 : .25 + 3.5 * day + low * day * 1.6) * dim * (1 - bad * .72); hemi.intensity = (.95 + .55 * day) * (1 + bad * .25); hemi.color.copy(lerpC('#5f7cc4', '#d4e8ff', day)).lerp(C('#c8ccd2'), bad * day * .7); hemi.groundColor.copy(lerpC('#2c3654', '#8d8a62', day));
    const top = lerpC('#070f26', '#3f86c9', day).lerp(C('#5d6fa8'), low * .5), hor = lerpC('#18264a', '#b9dcec', day).lerp(C('#ff9f62'), low * .72), g = lerpC('#1c2436', '#a9b4bd', day); if (V.city) hor.lerp(C('#5a4a52'), night * .55); top.lerp(g, bad * .85); hor.lerp(g, bad * .9); sky.u.top.value.copy(top); sky.u.hor.value.copy(hor); sky.u.sunD.value.copy(sunD); sky.u.sunC.value.copy(lerpC('#fff2cf', '#ff9a50', low)); sky.u.over.value = bad;
    S.L.seaM.roughness = .2 + .4 * night; S.L.seaM.emissive.copy(C('#0b1a38')).multiplyScalar(night); U.uSky.value.copy(hor).lerp(top, .35); U.uMist.value.copy(lerpC('#1b2747', '#aebecb', day)).lerp(hor, .3); S.mist.u.lo.value.copy(lerpC('#1a2646', '#a3b6c6', day)).lerp(hor, .25); S.mist.u.hi.value.copy(lerpC('#3d4f7c', '#ffffff', day)).lerp(C('#ffcfa4'), low * .55).lerp(g, bad * .3); S.mist.u.far.value.copy(hor); S.mist.u.near.value = (falls ? 70 : 130) * (cam.aspect < 1 ? 1.7 : 1); S.mist.u.end.value = (falls ? 330 : 560) * (cam.aspect < 1 ? 1.7 : 1); const M = S.L.seaU; M.uDeep.value.copy(lerpC('#0a1a33', '#1d6592', day)).lerp(g, bad * .35); M.uShal.value.copy(lerpC('#17384f', '#58c0c0', day)).lerp(g, bad * .3); M.uSunV.value.copy(sunD); M.uSunC.value.copy(sun.color).multiplyScalar((moon ? .35 : 1) * dim * (1 - bad)); S.L.floor.material.color.copy(lerpC('#16304a', '#4d7f8e', day));
    U.uCloud.value = .55 + bad * .6; sky.cu.amt.value = .8 + bad * .8; sky.cu.col.value.copy(lerpC('#4d5c86', '#ffffff', day)).lerp(C('#ffc79a'), low * .7).lerp(g, bad * .5); sky.cu.dark.value.copy(lerpC('#1e2944', '#b9c8d8', day)).lerp(C('#a87a8a'), low * .6).lerp(g, bad * .4); if (S.glow) S.glow.u.col.value.copy(lerpC('#4f5a78', '#f2efe8', day)); sky.snow.visible = falls; sky.fu.op.value = .5 + .5 * day;
    const f = S.s.fog, tall = cam.aspect < 1 ? 1.7 : 1; f.color.copy(hor); f.near = (falls ? 70 : 130) * tall; f.far = (falls ? 330 : 560) * tall; ren.toneMappingExposure = 1.08 + night * .28; let n = 0, grown = 0; for (const b of w.of('farm')) if (b.state) { grown += b.state === 2 ? 1 : b.g || 0; n++ } U.uGrow.value = n ? .15 + .85 * grown / n : .15;
  }

  /* ---------- the camera: the 2D camera (R.cam) and this one always look at the same place ---------- */
  const distOf = z => Math.max(2.2, Math.min(230, vh / (z * CFG.T) / (2 * TAN) * .86)), zOf = d => Math.max(.45, Math.min(5, vh / (d * 2 * TAN / .86 * CFG.T))), dist = () => cam.position.distanceTo(ctl.target);
  function moveTo(x, z, d) { const off = cam.position.clone().sub(ctl.target), l = off.length() || 1; ctl.target.set(x, Math.max(.3, S.V ? S.L.hAt(x, z) : .5), z); cam.position.copy(ctl.target).addScaledVector(off, (d || l) / l) }
  function takeCam(c, turn) {
    const T = CFG.T; if (!last) { ctl.target.set(c.x / T, .5, c.y / T); const d = distOf(c.z); cam.position.set(c.x / T, .5 + d * .66, c.y / T + d * .75); last = {} }
    else { let dx = c.x - last.x, dy = c.y - last.y; if (dx || dy) { if (turn) { const a = Math.atan2(cam.position.x - ctl.target.x, cam.position.z - ctl.target.z), s = Math.sin(a), q = Math.cos(a); [dx, dy] = [dx * q + dy * s, dy * q - dx * s] } moveTo(ctl.target.x + dx / T, ctl.target.z + dy / T) } if (c.z !== last.z) moveTo(ctl.target.x, ctl.target.z, dist() * last.z / c.z) }
  }
  function giveCam(c) { const T = CFG.T, x = Math.max(1, Math.min(CFG.W - 1, ctl.target.x)), z = Math.max(1, Math.min(CFG.H - 1, ctl.target.z)); if (x !== ctl.target.x || z !== ctl.target.z) { cam.position.x += x - ctl.target.x; cam.position.z += z - ctl.target.z; ctl.target.x = x; ctl.target.z = z } last.x = c.x = x * T; last.y = c.y = z * T; last.z = c.z = zOf(dist()) }

  /* ---------- people ---------- */
  const span = (x, y) => S.V.span[(y | 0) * CFG.W + (x | 0)], stand = (x, y) => span(x, y) ? .47 : Math.max(-.06, S.L.hAt(x, y)) + .01, known = (x, y) => S.V.seen[(y | 0) * CFG.W + (x | 0)];
  /* nobody walks on the sea: who would stand in the water at the soft edge of a beach stands on the sand beside it. null: no land near */
  const ASH = [], AP = { x: 0, y: 0 }; for (const r of [.4, .8, 1.3, 1.9]) for (let i = 0; i < 12; i++) ASH.push([Math.cos(i * .5236) * r, Math.sin(i * .5236) * r]);
  function ashore(x, y) { AP.x = x; AP.y = y; if (S.L.hAt(x, y) > .1 || span(x, y) || S.V.ford[(y | 0) * CFG.W + (x | 0)]) return AP; for (const [a, b] of ASH) if (S.L.hAt(x + a, y + b) > .16) { AP.x = x + a; AP.y = y + b; return AP } return null }
  const GROW = { infant: .4, child: .62, youth: .82, adult: 1, elder: .96 };
  function folk(w, sp) {
    const F = S.folk, on = S.on || (S.on = new Set()), now = new Set(), k0 = S.V.city ? .86 : 1.02;
    for (const v of w.vills) { if (v.alive === false || (v.sleeping && !(v.hurt || v.trap)) || (v.ride && w.tick >= v.ride.dep) || (v.cur && v.cur.shelter) || (v.hurt && (v.hurt.bed || v.hurt.by)) || !Number.isFinite(v.x)) continue; const st = v.stage(), as = ashore(v.x + (v.sx || 0), v.y + (v.sy || 0)) || AP; F.put(v.id, as.x, as.y, { look: v.look * 7919 + v.id * 31, k: GROW[st] * k0, who: v, lie: !!(v.trap || v.hurt && !v.hurt.walk), bag: !!v.carry, work: !!v.cur && v.cur.type === 'work' && !/Chat|Talk|Feast|Eat|Idling|Hid/.test(v.label), coat: (v.sex === 'f' ? SHIRTS_F : SHIRTS_M)[v.look % 5], skin: SKIN[(v.look >> 3) % 5], hair: st === 'elder' ? '#b9bdc2' : HAIR[(v.look >> 5) % 6] }); now.add(v.id) }
    if (w.cas) for (const b of w.cas.bodies) if (b.e == null) { const k = -1e6 - b.id; F.put(k, b.x, b.y, { look: b.id * 31, k: k0, who: null, lie: true }); now.add(k) } for (const id of on) if (!now.has(id)) F.drop(id); S.on = now;
    /* the rest of the town, where the crowd of the 2D view is at this hour (crowdui.js) */
    if (!w.crowd || !w.crowd.n) { if (S.houses.size) { for (const l of S.houses.values()) for (const k of l) F.drop(k); S.houses.clear() } return } if (CW.w !== w) cwReset(w); CW.floods = Math.max(0, CW.perFrame - 1);       /* one new way looked for in each picture */
    if ((w._bv | 0) !== CW.bv) cwBuild(w);
    const hs = w.houses(), C = w.crowd, R0 = Math.max(16, Math.min(75, dist() * 1.05)), P = { x: 0, y: 0, dx: 0 }, tx = ctl.target.x, tz = ctl.target.z, live = sp <= 30; grid = (grid + 1) % 3; const there = new Set();
    for (let j = 0; j < hs.length; j++) { const h = hs[j]; there.add(h.id); if (j % 3 !== grid) continue; const old = S.houses.get(h.id); if (Math.hypot(h.x - tx, h.y - tz) > R0 + 14) { if (old) { for (const k of old) F.drop(k); S.houses.delete(h.id) } continue } const l = [], home = cwHome(w, h, C), n = cwCount(C, hs, h);
      for (let i = 0; i < n; i++) { const hh = hash2(h.id, i + 11), s = hh % 97, key = h.id * 10 + i + 1e7; let ok = true; if (live) ok = cwPlace(w, h, C, home, hh, w.tod, P); else { P.x = h.x + h.w / 2 + (s % 9 - 4) * .34; P.y = h.y + h.h + .5 + ((s / 9 | 0) % 4) * .3; P.mode = 'idle'; P.rolePlay = null } const as = ok ? ashore(P.x, P.y) : null, v = ok && P.mode === 'walk' ? cwVehicleKind(w, P.role, s) : null; if (!as || v === 'car' || Math.hypot(P.x - tx, P.y - tz) > R0) { F.drop(key); continue } if (F.put(key, as.x, as.y, { look: hh, k: (s % 7 === 0 ? .66 : .94 + (hh >> 9) % 10 / 80) * k0, who: null, bag: !!v || (P.mode === 'walk' && P.role && hh % 3 === 0), work: P.mode === 'work' && P.role !== 'serve' })) l.push(key) } if (old) for (const k of old) if (!l.includes(k)) F.drop(k); S.houses.set(h.id, l) }
    if (grid === 0) for (const [id, l] of S.houses) if (!there.has(id)) { for (const k of l) F.drop(k); S.houses.delete(id) }
  }

  /* ---------- who can be seen from here: a rough map of the roofs, two squares to a tile, that the line of sight is held against ---------- */
  let tops = null;
  function roofs(q) { if (!tops || tops.w !== CFG.W * 2 || tops.h !== CFG.H * 2) tops = { w: CFG.W * 2, h: CFG.H * 2, d: new Float32Array(CFG.W * CFG.H * 4) }; const { w: W, d } = tops, [x0, y0, x1, y1] = q.Q; for (let y = y0 * 2; y < y1 * 2; y++) d.fill(0, y * W + x0 * 2, y * W + x1 * 2);
    for (const o of q.town.g.children) { const p = o.geometry && !o.userData.spin && o.position.lengthSq() === 0 && o.geometry.attributes.position; if (!p) continue; const a = p.array; for (let i = 0; i < a.length; i += 9) { const ax = Math.min(a[i], a[i + 3], a[i + 6]), bx = Math.max(a[i], a[i + 3], a[i + 6]), az = Math.min(a[i + 2], a[i + 5], a[i + 8]), bz = Math.max(a[i + 2], a[i + 5], a[i + 8]); if ((bx - ax) * (bz - az) < .03) continue; const h = Math.min(a[i + 1], a[i + 4], a[i + 7]) * .5 + Math.max(a[i + 1], a[i + 4], a[i + 7]) * .5; if (h < .7) continue; for (let y = Math.max(0, Math.round(az * 2)); y < Math.min(tops.h, Math.round(bz * 2)); y++) for (let x = Math.max(0, Math.round(ax * 2)); x < Math.min(W, Math.round(bx * 2)); x++) if (d[y * W + x] < h) d[y * W + x] = h } } }
  function inSight(x, y, who) { if (!S || !S.L.hAt) return true; if (who) { const i = S.folk.slot.get(who.id); if (i === undefined) return false; x = S.folk.F[i].x; y = S.folk.F[i].z } const h = Math.max(0, S.L.hAt(x, y)) + .5, p = cam.position, l = Math.hypot(p.x - x, p.z - y, p.y - h) || 1, a = (p.x - x) / l, b = (p.z - y) / l, c = (p.y - h) / l; for (let t = .45; t < l; t += .4) { const X = x + a * t, Y = y + b * t, H = h + c * t; if (H > 26 || X < 0 || Y < 0 || X >= CFG.W || Y >= CFG.H) break; if (S.L.hAt(X, Y) > H + .1 || tops && tops.d[(Y * 2 | 0) * tops.w + (X * 2 | 0)] > H + .05) return false } return true }

  /* ---------- the mark round what is selected ---------- */
  const mark = new THREE.Group(), white = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .92, depthTest: false, fog: false }), ring = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 40).rotateX(-Math.PI / 2), white), bars = [0, 1, 2, 3].map(() => new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), white)); mark.add(ring, ...bars); mark.traverse(o => { o.renderOrder = 9 });
  function showMark(sel) {
    let p = null; mark.visible = false; if (!sel) return; if (sel.type && sel.w && sel.h || sel.tile) { const w = sel.w || 1, h = sel.h || 1, y = Math.max(.12, S.L.hAt(sel.x + w / 2, sel.y + h / 2), S.L.hAt(sel.x + w / 2, sel.y + h)) + .06, t = Math.max(.03, dist() * .0022); bars[0].position.set(sel.x + w / 2, y, sel.y); bars[1].position.set(sel.x + w / 2, y, sel.y + h); bars[2].position.set(sel.x, y, sel.y + h / 2); bars[3].position.set(sel.x + w, y, sel.y + h / 2); bars[0].scale.set(w, t, t); bars[1].scale.set(w, t, t); bars[2].scale.set(t, t, h); bars[3].scale.set(t, t, h); mark.visible = true; ring.visible = false; bars.forEach(b => { b.visible = true }); return }
    const i = S.folk.slot.get(sel.id), f = i !== undefined && S.folk.F[i].who === sel ? S.folk.F[i] : [S.beasts.P.get(sel.id), S.boats.P.get(sel.id)].find(q => q && q.a === sel); if (f) p = [f.x, f.y, f.z, S.boats.P.get(sel.id) === f ? 1.1 : .28]; else if (Number.isFinite(sel.x) && Number.isFinite(sel.y)) p = [sel.x, stand(sel.x, sel.y), sel.y, sel.look !== undefined ? .28 : 1.6]; if (!p) return;
    ring.position.set(p[0], p[1] + .05, p[2]); ring.scale.setScalar(Math.max(p[3], dist() * .009)); ring.visible = true; bars.forEach(b => { b.visible = false }); mark.visible = true;
  }

  /* ---------- what is under the pointer ---------- */
  const ray = new THREE.Raycaster(), q3 = V3(0, 0, 0), q4 = V3(0, 0, 0);
  function pick(sx, sy) {
    if (!S || !S.ready) return null; let best = null, bd = 1e9; const near = (o, x, y, z, r) => { q3.set(x, y, z).project(cam); if (q3.z > 1) return; const d = Math.hypot((q3.x + 1) / 2 * vw - sx, (1 - q3.y) / 2 * vh - sy), lim = Math.max(13, r * vh / (2 * TAN * cam.position.distanceTo(ray.ray.origin.set(x, y, z)))); if (d < lim && d < bd) { bd = d; best = o } };
    for (const f of S.folk.F) if (f.who) near(f.who, f.x, f.y + .25, f.z, .3); for (const f of S.beasts.P.values()) near(f.a, f.x, f.y + .15, f.z, .3); for (const f of S.boats.P.values()) near(f.a, f.x, .3, f.z, .8); const who = best;
    ray.setFromCamera(new THREE.Vector2(sx / vw * 2 - 1, 1 - sy / vh * 2), cam); const L = [...S.L.ground.children]; for (const s of S.sq.values()) if (s.town) for (const o of s.town.g.children) L.push(o); const hit = ray.intersectObjects(L, false)[0]; if (!hit) return who ? { who } : null;
    const land = S.L.ground.children.includes(hit.object), p = hit.point.clone(); if (!land) p.addScaledVector(ray.ray.direction, .1); let id = 0; const w = S.w, at = (x, y) => x < 0 || y < 0 || x >= CFG.W || y >= CFG.H ? 0 : w.bmap[(y | 0) * CFG.W + (x | 0)]; id = at(p.x, p.z); if (!id && !land) for (const [a, b] of [[.35, 0], [-.35, 0], [0, .35], [0, -.35], [0, -.6]]) if (!id) id = at(p.x + a, p.z + b);
    /* somebody hidden behind a house is not what was clicked */
    if (who && !land) { const f = [...S.folk.F].find(q => q.who === who); if (f && cam.position.distanceTo(q3.set(f.x, f.y + .2, f.z)) > hit.distance + 1.2) return { x: p.x, y: p.z, id } } return { who, x: p.x, y: p.z, id };
  }

  function frame(w, sel, now, dt, o) {
    if (!S || S.w !== w) open(w); if (o.vw !== vw || o.vh !== vh) { vw = o.vw; vh = o.vh; cam.aspect = vw / vh; cam.updateProjectionMatrix(); ren.setSize(vw, vh, false); last = last && { ...last } }
    if (next) { const t = next; next = null; applyStep(t) }
    takeCam(o.cam, o.turn); if (!S.ready) { work(w, now, 60); giveCam(o.cam); if (!S.ready) return false } else work(w, now, o.speed >= 30 ? 3 : 5);
    dt = Math.min(.1, Math.max(0, dt / 1000)); if (!calm || !frame.once) { clock += dt; frame.once = 1 } U.uTime.value = clock; ctl.update(); const lo = Math.max(.2, S.L.hAt(cam.position.x, cam.position.z) + .35); if (cam.position.y < lo) cam.position.y = lo; giveCam(o.cam);
    /* fast play keeps the light of the late morning: a day would last less than a second */
    if (still !== null) hour = still; const want = still !== null ? still : o.speed >= 30 ? 10.5 : hourOf(w.tod); let dh = want - hour; dh -= Math.round(dh / 24) * 24; hour = ((hour + (Math.abs(dh) < .3 && o.speed < 30 ? dh : dh * Math.min(1, dt * 2.5))) % 24 + 24) % 24; const sw = w.season === 3 ? 1 : 0; snow += Math.sign(sw - snow) * Math.min(Math.abs(sw - snow), dt * 1.5 + (frame.w !== w ? 1 : 0)); const lk = Math.round(hour * 600) + ':' + (snow > .5) + ':' + w.day; if (lk !== hour2) { hour2 = lk; light(w) } frame.w = w;
    if (!frame.f) { frame.f = 0 } folk(w, o.speed); S.folk.step(dt, stand); S.beasts.step(w.animals, dt, S.L.hAt, known); S.boats.step(w.boats, dt, clock, S.V, S.L); if (S.cars && S.V.city) S.cars.step(clock); for (const f of S.sky.run) f(clock); for (const [m, f, ax] of S.spin || []) { m.rotation[ax || 'y'] = f(clock); m.updateMatrix() } if (now > S.burnAt) { S.burnAt = now + 700; const l = []; for (const b of w.buildings.values()) if (b.fire) l.push(b); S.traffic.burning = l } S.traffic.step(w, S.works, S.L, o.speed > 0 ? o.frac : 0, clock);
    const d = dist(), RR = Math.max(11, Math.min(130, d * .92)), sc = sun.shadow.camera; if (Math.abs(sc.right - RR) > RR * .08) { Object.assign(sc, { left: -RR, right: RR, top: RR, bottom: -RR, near: Math.max(1, 210 - RR * 1.5 - 22), far: 210 + RR * 1.5 + 22 }); sun.shadow.bias = -.012 / (sc.far - sc.near); sc.updateProjectionMatrix() }
    const st = 2 * RR / sm * 8, tx = Math.round(ctl.target.x / st) * st, tz = Math.round(ctl.target.z / st) * st; sun.target.position.set(tx, 0, tz); sun.position.set(tx, 0, tz).addScaledVector(sunD, 210); sky.dome.position.copy(cam.position); sky.fu.c.value.copy(cam.position).lerp(ctl.target, Math.min(.5, 11 / d)); sky.fu.box.value = Math.max(16, Math.min(44, d * 1.1)); sky.fu.px.value = ren.domElement.height * .62; S.traffic.su.px.value = ren.domElement.height * 1.3; if (S.glow) S.glow.gu.px.value = sky.fu.px.value;
    for (const q of S.sq.values()) if (q.plants) q.plants.see(cam.position, snow > .5); S.folk.m.castShadow = d < 80; if (++shN % (d > 60 ? 3 : 2) === 0) ren.shadowMap.needsUpdate = true; showMark(sel); ren.render(S.s, cam);
    fr++; if (now - ft > 2000) { const fps = fr * 1000 / (now - ft); if (ft && now - ft < 4000 && auto && !document.hidden && o.speed < 30) { const t = tuner.step(fps); if (t) next = t } api.fps = fps; fr = 0; ft = now }
    return true;
  }
  /* ---------- detail ---------- */
  function setLevel(n) { if (n === level && q_ === DETAIL[n]) { sharp(); resize(); return } const old = q_; level = n; q_ = DETAIL[n]; sharp(); resize(); if (sm !== q_.shadow) { sm = q_.shadow; sun.shadow.mapSize.set(sm, sm); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null } } if (S) { S.mist.sheets(q_.mist); S.folk.cap = q_.folk; while (S.folk.F.length > q_.folk) S.folk.drop(S.folk.F[S.folk.F.length - 1].key); if (S.cars) { S.s.remove(S.cars.g); S.cars = null; S.mark = [0, S.mark[1]]; S.next = 0 } if (old.leaf !== q_.leaf || old.grass !== q_.grass || old.swap !== q_.swap) for (const q of S.sq.values()) if (!S.queue.includes(q)) S.queue.push(q) } }
  const resize = () => { ren.setPixelRatio(ratio); if (vw) ren.setSize(vw, vh, false) };
  let tuner = null, next = null;         // a change of detail empties the picture, so it is made right before the next one is drawn
  const applyStep = ([n, m]) => { setLevel(n); const r = Math.max(.75, Math.min(devicePixelRatio || 1, q_.ratio) * m); if (r !== ratio) { ratio = r; resize() } };
  ctl.addEventListener('start', () => hooks.start && hooks.start());
  let still = null;                      // tools/shot3d.js: an hour to hold
  const api = { frame, pick, close, inSight, detail(n) { auto = n === 'auto' || !DETAIL[n]; const l = auto ? 'high' : n, m = auto && small ? .8 : 1; tuner = makeTuner(l, m); next = [l, m] }, turn(a) { const x = cam.position.x - ctl.target.x, z = cam.position.z - ctl.target.z, C = Math.cos(a), s = Math.sin(a); cam.position.x = ctl.target.x + x * C - z * s; cam.position.z = ctl.target.z + x * s + z * C },
    /* for pictures and flights (tools/shot3d.js): look at a place from a distance, a direction and a height (0 straight down, 1.5 level), at a fixed hour */
    place(x, y, d, turn, tilt, h, up) { const c = hooks.cam(), T = CFG.T; ctl.target.set(x, up === undefined ? Math.max(.3, S.L.hAt(x, y)) : up, y); cam.position.set(x + d * Math.sin(tilt) * Math.sin(turn), ctl.target.y + d * Math.cos(tilt), y + d * Math.sin(tilt) * Math.cos(turn)); still = h === undefined ? null : h; last = {}; giveCam(c) },
    /* where a place on the map is on the screen; h: height above the ground, who: use the smoothed place of this person */
    project(x, y, h, who) { if (who) { const i = S.folk.slot.get(who.id); if (i !== undefined) { x = S.folk.F[i].x; y = S.folk.F[i].z } } q3.set(x, Math.max(0, S.L.hAt(x, y)) + (h || 0), y).project(cam); const dd = cam.position.distanceTo(q4.set(x, 0, y)); return q3.z > 1 ? [-999, -999, 1e9] : [(q3.x + 1) / 2 * vw, (1 - q3.y) / 2 * vh, dd] }, progress() { if (!S || !S.V) return 0; const n = S.sq.size, all = Math.ceil(CFG.W / SQ) * Math.ceil(CFG.H / SQ); if (S.job) return .1 + .2 * n / all; let left = 0; for (const q of S.sq.values()) left += (q.town ? 0 : 1) + (q.plants ? 0 : 1); return .3 + .7 * (1 - left / Math.max(1, 2 * n)) }, dist, zoom(f) { if (S) { const d = Math.max(2.2, Math.min(230, dist() / f)); moveTo(ctl.target.x, ctl.target.z, d); if (last) giveCam(hooks.cam()) } }, resume() { last = null; if (S) S.next = 0; ft = 0; fr = 0 }, info: () => ({ level, auto, calls: ren.info.render.calls, tris: ren.info.render.triangles, fps: api.fps || 0, ratio, folk: S ? S.folk.F.length : 0, squares: S ? S.sq.size : 0, queue: S ? S.queue.length : 0, ready: !!S && S.ready }), state: () => S, cam, ctl, ren, fps: 0 }; return api;
}
Object.assign(V3D, { makeTuner, createView, snapshot, marks });
})();
