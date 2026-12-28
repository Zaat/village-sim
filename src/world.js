/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   world.js — terrain generation, buildings, pathfinding, seasons, main step.
   ========================================================================== */
const SEARCH_BUDGET = 150000;                       // path-search nodes allowed per tick (a full flood of the biggest map is about 80000)
const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const TPD_ = CFG.TPD, DPS_ = CFG.DPS;                  // cached for the hot day and season getters
/* v0.36: births slow as the village nears what it can hold (beds and food), not at a fixed head-count, so a well-run village keeps growing */
function birthDamp(w) {
  if (CFG.BIRTH_DAMP) return clamp(1.15 - w.pop / CFG.BIRTH_DAMP, 0.35, 1);                       // old fixed ceiling (kept for probes)
  const beds = Math.max(1, w.beds()), room = (beds - w.pop) / beds, feed = w.stock.food / Math.max(1, w.pop * 6);
  return clamp(Math.min(0.3 + room * 5, 0.3 + feed * 0.7), 0.3, 1);
}
/* v0.56 (#248): which land generator a world uses. Saves and seeds do not store the terrain, so a shipped version is frozen: a later change is a new number beside it. No genV in the settings means 1 (every older world). */
const LAND_MAX = 2;
const genVOf = s => (s && +s.genV) || 1;
class World {
  constructor(seed, settings = {}, dims) {
    if (genVOf(settings) > LAND_MAX) throw new Error('This world uses newer land than this version has. Reload the page to update.');
    const [mw, mh] = dims || CFG.MAP_NEW; CFG.W = mw; CFG.H = mh; this.arch = (settings && settings.map && mw >= 200) ? settings.map : 'island'; this.full = FULL_MAPS.has(this.arch);
    this.ox = this.full ? -9999 : (mw - 160) >> 1; this.oy = this.full ? -9999 : (mh - 112) >> 1; this.hx = this.ox; this.hy = this.oy; this.coastSides = [0, 0, 0, 0];     // the home island always occupies the same 160x112 window; wider maps add open sea for other islands
    this.neigh = null; this.fog = false; this.seen = null; this.seenVer = 0; this.voyage = null; this.voyageCd = 0; this.visit = null; this.fortifyUntil = 0; this.dipDay = 0;
    this.dbg = { errors: new Map(), total: 0, prof: {}, ticks: 0, tickMs: 0, tickMax: 0, unstuck: 0, lastTickAt: 0, onFault: null };
    this.seed = seed >>> 0; this.rng = mulberry32(this.seed);
    this.settings = { survival: false, disasters: true, crime: true, raids: false, councilSelf: false, hardship: 1, openKnowledge: 0, philosophy: 'balanced', ...settings, map: this.arch }; initSociety(this); initTech(this); initEcon(this); initProjects(this); initHistory(this); initRegime(this); initStrife(this); initTrade2(this); initOutposts(this); initTerra(this); initDisc(this); this.sandbox = !!this.settings.openKnowledge; initBridges(this); initLives(this); initStats(this); initConcerns(this);
    const N = CFG.W * CFG.H, { W, H } = CFG;
    this.terr = new Uint8Array(N); this.feat = new Uint8Array(N); this.res = new Uint8Array(N);
    this.road = new Uint8Array(N); this.deck = new Uint8Array(N); this.bmap = new Int16Array(N); this.blk = new Uint8Array(N);
    this.storeAdj = new Uint8Array(N); this.bldAdj = new Uint8Array(N); this.campAdj = { wood: new Uint8Array(N), stone: new Uint8Array(N), food: new Uint8Array(N) };
    this.shade = new Uint8Array(N); this.fish = new Uint8Array(N).fill(CFG.FISH_MAX); this.claim = new Int32Array(N).fill(-1);
    this.grid = []; this.wolfList = []; for (let i = 0; i < Math.ceil(CFG.W / 6) * Math.ceil(CFG.H / 6); i++) this.grid.push([]); this._hk = new Float32Array(N * 4 + 16); this._hv = new Int32Array(N * 4 + 16); this._d = new Float32Array(N); this._p = new Int32Array(N); this._seen = new Int32Array(N); this._ds = new Int32Array(N); this._st = 0;
    this.buildings = new Map(); this.bnext = 1; this.bps = []; this.bpAt = new Map(); this.bpnext = 1;
    this.regrow = []; this.young = []; this.wet = 0; this.under = null; this.log = []; this.hist = []; this.listeners = []; this.connected = new Set();
    this.vills = []; this.animals = []; this.nextId = 1; this.tick = 0; this.rel = new Map();
    this.ledgerTag = ''; this.stock = ledgerStock(this, { ...CFG.START_STOCK }); if (this.settings.survival) for (const k in this.stock) this.stock[k] = Math.floor(this.stock[k] * 0.6); this.inbound = { wood: 0, stone: 0, food: 0 };
    this.nameUse = 0; this.births = 0; this.deaths = 0; this.causes = {}; this.dlog = []; this.dyr = {};
    this.harsh = false; this.drought = false; this.cold = false; this.festival = false; this.fishOK = false;
    this.gen(); for (let i = 0; i < N; i++) if (this.terr[i] === TERR.DEEP) this.fish[i] = CFG.FISH_DEEP;
    this.spawn();
    this.say('A small band of settlers makes camp beside the water.');
  }
  /* ----- time ----- */
  get day() { return ((this.tick / TPD_) | 0) + 1 }
  get pop() { return this.vills.length + (this.crowd ? this.crowd.n : 0) }          // everybody: the villagers in play plus the crowd (crowd.js)
  get tod() { return (this.tick % TPD_) / TPD_ }            // 0 = sunrise
  get season() { return ((((this.tick / TPD_) | 0) / DPS_) | 0) % 4 }
  get seasonDay() { return (this.day - 1) % CFG.DPS + 1 }
  get year() { return Math.floor((this.day - 1) / (CFG.DPS * 4)) + 1 }
  isNight() { return this.tod > 0.72 }
  r() { return this.rng() }
  /* v0.39.3: every line also goes to the long event record (events.js) with a group, a tier and, where the caller knew it, a place: `at` is anything with x and y (a villager, a building) */
  sayAt(at, text) { this.say(text, at) }
  say(text, at, type, data) {
    let e = null; try { e = evRecord(this, text, type, data, at) } catch (err) { this.fault ? this.fault('events', err) : console.error(err) }
    const l = { day: this.day, season: this.season, text }; if (e) { l.i = e.i; l.g = e.g; l.t = e.t; if (e.x !== undefined) { l.x = e.x; l.y = e.y } else if (e.v) l.v = 1 }
    this.log.unshift(l); if (this.log.length > 120) this.log.pop()
  }
  emit(type, text, data) { if (text) this.say(text, null, type, data); try { statFromEmit(this, type, text, data) } catch (e) { console.error(e) } try { noteEvent(this, type, text, data) } catch (e) { console.error(e) } for (const f of this.listeners) { try { f(type, text, data) } catch (e) { console.error(e) } } }

  /* ----- generation ----- */
  gen() {
    if (genVOf(this.settings) === 2 && CFG.W >= 200) return landGen2(this);          // the original 160x112 map only ever had the first land
    const { W, H } = CFG, rng = this.rng, full = this.full, nz = full ? makeNoise(rng, W, H) : makeNoise(rng);
    const e1 = nz(46), e2 = nz(20), e3 = nz(9), e4 = nz(4), m1 = nz(28), m2 = nz(11), r1 = nz(7);
    const E = new Float32Array(W * H), M = new Float32Array(W * H);
    const OX = full ? 0 : this.ox, OY = full ? 0 : this.oy, RW = full ? W : 160, RH = full ? H : 112, fade = !full && (this.settings.fade || this.arch === 'archipelago'), fshape = full ? fullShape(this, rng) : null, ashape = this.arch === 'archipelago' ? archipelagoShape(rng) : null;
    for (let y = OY; y < OY + RH; y++) for (let x = OX; x < OX + RW; x++) {
      const xx = x - OX, yy = y - OY, i = y * W + x; let e = 0.5 * e1(xx, yy) + 0.3 * e2(xx, yy) + 0.15 * e3(xx, yy) + 0.05 * e4(xx, yy);
      e = (e - 0.5) * 1.6 + 0.5;
      if (full) e += fshape(x, y); else { const dx = (xx - 80) / 80, dy = (yy - 56) / 56; e -= 0.34 * Math.pow(Math.min(1, ashape ? ashape(xx, yy) : Math.hypot(dx, dy) / 1.05), 2.6); if (ashape) e += 0.1; if (fade) e -= 0.6 * smooth01(0, 10, 10 - Math.min(xx, 159 - xx, yy, 111 - yy)) }
      E[i] = e; M[i] = 0.6 * m1(xx, yy) + 0.4 * m2(xx, yy); this.shade[i] = (rng() * 5) | 0;
      this.terr[i] = e < 0.28 ? TERR.DEEP : e < 0.34 ? TERR.SHALLOW : e < 0.37 ? TERR.SAND : e > 0.80 ? TERR.PEAK : e > 0.66 ? TERR.ROCK : TERR.GRASS;
    }
    this.E = E; this.M = M; if (this.arch === 'river') carveRivers(this, rng);
    // choose a start: flat grass, close to water, near hills, near the map middle (on the biggest connected land for the new map types)
    let best = null, bs = -1e9; const reg = this.arch !== 'island' ? landRegions(this) : null, big = reg ? Math.max(...reg.sizes) : 0, fx = this.arch === 'peninsula' ? W * 0.7 : W / 2, fy = H / 2;
    const sx0 = full ? 30 : OX + 14, sx1 = full ? W - 30 : OX + 160 - 14, sy0 = full ? 24 : OY + 14, sy1 = full ? H - 24 : OY + 112 - 14;
    for (let y = sy0; y < sy1; y += 3) for (let x = sx0; x < sx1; x += 3) {
      if (reg && reg.sizes[reg.label[y * W + x]] < big * 0.6) continue;
      let grass = 0; for (let dy = -6; dy <= 6; dy += 2) for (let dx = -6; dx <= 6; dx += 2) if (this.terr[(y + dy) * W + x + dx] === TERR.GRASS) grass++;
      if (grass < 40) continue;
      let water = 0, rock = 0;
      for (let a = 0; a < 8; a++) for (const d of [9, 14, 20]) {
        const px = Math.round(x + Math.cos(a * 0.785) * d), py = Math.round(y + Math.sin(a * 0.785) * d); if (px < 0 || py < 0 || px >= W || py >= H) continue;
        const t = this.terr[py * W + px]; if (t === TERR.SHALLOW) water++; if (t === TERR.ROCK) rock++;
      }
      let s = grass * 2 + Math.min(water, 6) * 8 + Math.min(rock, 6) * 5 - Math.hypot(x - fx, y - fy) * 0.8;
      if (reg) {                                         // new map types: fishers need a shore they can actually walk to
        const lb = reg.label[y * W + x]; let shore = 0;
        for (let dy = -22; dy <= 22 && shore < 6; dy += 2) for (let dx = -22; dx <= 22; dx += 2) { const px = x + dx, py = y + dy; if (px < 2 || py < 2 || px >= W - 2 || py >= H - 2 || this.terr[py * W + px] !== TERR.SHALLOW) continue; const q = py * W + px; if (reg.label[q - 1] === lb || reg.label[q + 1] === lb || reg.label[q - W] === lb || reg.label[q + W] === lb) { shore++; if (shore >= 6) break } }
        if (shore < 6) s -= 90;
      }
      if (s > bs) { bs = s; best = [x, y] }
    }
    [this.cx, this.cy] = best || [W >> 1, H >> 1]; this._reg = null;
    this.hx = full ? clamp(this.cx - 80, 1, W - 161) : OX; this.hy = full ? clamp(this.cy - 56, 1, H - 113) : OY;
    for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) {
      const i = (this.cy + dy) * W + this.cx + dx; if (Math.hypot(dx, dy) < 7.5) this.terr[i] = TERR.GRASS;
    }
    // vegetation & resources
    for (let y = OY; y < OY + RH; y++) for (let x = OX; x < OX + RW; x++) {
      const i = y * W + x, t = this.terr[i], m = M[i], e = E[i];
      if (Math.hypot(x - this.cx, y - this.cy) < 7.5) continue;
      if (t === TERR.GRASS) {
        const p = clamp((m - 0.46) * 2.4, 0, 0.78) * (0.55 + 0.9 * r1(x - OX, y - OY));
        if (rng() < p) { this.feat[i] = e > 0.58 || m < 0.5 && rng() < 0.3 ? FEAT.PINE : FEAT.OAK; this.res[i] = 4 }
        else if (rng() < 0.014) { this.feat[i] = FEAT.BUSH; this.res[i] = 4 }
      } else if (t === TERR.ROCK) {
        if (rng() < 0.5) { this.feat[i] = FEAT.STONE; this.res[i] = 8 } else if (rng() < 0.1) { this.feat[i] = FEAT.PINE; this.res[i] = 4 }
      }
    }
    for (let k = 0; k < 8; k++) { const a = rng() * 6.28, d = 8 + rng() * 4; this.put(FEAT.BUSH, Math.round(this.cx + Math.cos(a) * d), Math.round(this.cy + Math.sin(a) * d), 0, 4) }
    const count = f => { let n = 0; for (let i = 0; i < W * H; i++) if (this.feat[i] === f) n++; return n };
    const cluster = (f, res, min, rmin, rmax, rad) => { let g = 0; while (count(f) < min && g++ < 30) { const a = rng() * 6.28, d = rmin + rng() * (rmax - rmin); this.put(f, Math.round(this.cx + Math.cos(a) * d), Math.round(this.cy + Math.sin(a) * d), rad, res) } };
    cluster(FEAT.OAK, 4, 500, 9, 22, 3); cluster(FEAT.STONE, 8, 90, 11, 24, 2);
    this.trees = 0; for (let i = 0; i < W * H; i++) if (this.feat[i] === FEAT.OAK || this.feat[i] === FEAT.PINE) this.trees++; this.trees0 = this.trees;
    // can villagers fish? (shallow water with walkable shore near camp)
    for (let y = 0; y < H && !this.fishOK; y++) for (let x = 0; x < W; x++) {
      if (this.terr[y * W + x] !== TERR.SHALLOW || Math.hypot(x - this.cx, y - this.cy) > 32) continue;
      for (const [dx, dy] of NB) { const j = (y + dy) * W + x + dx; if (this.terr[j] === TERR.GRASS || this.terr[j] === TERR.SAND) { this.fishOK = true; break } }
    }
    if (this.arch !== 'island' && this.fishOK) {                       // new map types: fishing only counts if a shore can really be walked to from the camp
      const NBS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      this.fishOK = !!this.search(this.cx, this.cy + 2, (x, y) => { for (const [dx, dy] of NBS) if (this.terr[(y + dy) * W + x + dx] === TERR.SHALLOW) return true; return false }, 120, true);
    }
    this.addBuilding('campfire', this.cx, this.cy);
    this.addBuilding('store', this.cx + CFG.LATTICE, this.cy);
    spawnWildlife(this);
    if (full) genFullNeighbours(this); else if (this.ox > 0) genNeighbours(this);                     // other lands: on foot across the continent, or islands in the open sea (new, wider maps only)
  }
  put(f, x, y, rad, res) {
    const { W, H } = CFG;
    for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
      if (dx * dx + dy * dy > rad * rad + 1) continue; const px = x + dx, py = y + dy;
      if (px < 1 || py < 1 || px >= W - 1 || py >= H - 1) continue; const i = py * W + px;
      if (Math.hypot(px - this.cx, py - this.cy) < 7.5 || this.terr[i] === TERR.DEEP || this.terr[i] === TERR.SHALLOW || this.terr[i] === TERR.PEAK) continue;
      if (this.bmap[i] || this.feat[i] && f === FEAT.BUSH) continue;
      this.feat[i] = f; this.res[i] = res; if (f === FEAT.STONE && this.terr[i] === TERR.GRASS) this.terr[i] = TERR.ROCK;
    }
  }
  spawn() {
    let k = 0, guard = 0;
    while (k < CFG.START_VILLAGERS && guard++ < 200) {
      const x = this.cx - 5 + ((this.r() * 11) | 0), y = this.cy + 2 + ((this.r() * 5) | 0);
      if (!this.walkable(y * CFG.W + x)) continue;
      this.vills.push(new Villager(this, k % 2 ? 'f' : 'm', CFG.ADULT_DAYS + this.r() * 26, x, y)); k++;
    }
  }

  /* ----- buildings ----- */
  addBuilding(type, x, y) {
    const [w, h] = CFG.SIZE[type], b = { id: this.bnext++, type, x, y, w, h, occ: [], state: 0, g: 0, claim: 0 };
    this.buildings.set(b.id, b); this._bv = (this._bv | 0) + 1;
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) { const i = (y + dy) * CFG.W + x + dx; this.bmap[i] = b.id; if (CFG.SOLID[type]) this.blk[i] = 1; this.road[i] = 0 }
    if (CFG.SOLID[type]) this.markAdj(b, this.adjFor(type));
    return b;
  }
  markAdj(b, extra) {
    const { W } = CFG;
    for (let y = b.y - 1; y <= b.y + b.h; y++) for (let x = b.x - 1; x <= b.x + b.w; x++) {
      const inX = x >= b.x && x < b.x + b.w, inY = y >= b.y && y < b.y + b.h;
      if ((inX && inY) || (!inX && !inY)) continue;
      const i = y * W + x; this.bldAdj[i] = 1; if (extra) extra[i] = 1;
    }
  }
  /* lists of buildings by kind, kept until a building is added or removed (they were rebuilt by walking every building on each call, which in a big town was done thousands of times a day); each caller gets its own copy */
  houses() { const a = this.of('house'); return a.some(b => b.use) ? a.filter(b => !b.use) : a }       // v0.59: a tower turned into offices is no home (each caller gets its own copy, as with of())
  of(type) { let c = this._bc; if (!c || c.v !== this._bv) { c = this._bc = { v: this._bv, m: new Map() }; for (const b of this.buildings.values()) { let a = c.m.get(b.type); if (!a) c.m.set(b.type, a = []); a.push(b) } } const a = c.m.get(type); return a ? a.slice() : [] }
  adjFor(type) { return type === 'store' ? this.storeAdj : type === 'logcamp' ? this.campAdj.wood : type === 'minecamp' ? this.campAdj.stone : type === 'lodge' ? this.campAdj.food : null }
  /* is there a camp for this resource close by? (logging camp for wood, mining camp for stone, lodge for food) */
  campNear(kind, x, y, r = 14) { const type = kind === 'wood' ? 'logcamp' : kind === 'stone' ? 'minecamp' : 'lodge'; for (const b of this.buildings.values()) if (b.type === type && Math.hypot(b.x + 1 - x, b.y + 1 - y) <= r) return b; return null }
  has(id) { return !!this.tech.known[id] }
  beds() { let n = 0; for (const b of this.buildings.values()) if (b.type === 'house') n += bedsOf(b); return n }
  /* storage (v0.37): food keeps in storehouses and granaries (cap); wood and stone keep outdoors in yards that grow with stores (bigger, better ones hold more), logging camps and quarries, and with technology */
  capOf(kind) { return kind === 'food' ? this.cap() : kind === 'metal' ? Math.round(this.yardCap('stone') * 0.3) : this.yardCap(kind) }
  yardCap(kind) {
    let n = 150, camps = 0; for (const b of this.buildings.values()) { if (b.type === 'store') n += 130 + 50 * (b.style || 0); else if (b.type === (kind === 'stone' ? 'minecamp' : 'logcamp')) camps++ }
    const tech = ['tools', 'carpentry', 'masonry', 'brickwork', 'canals', 'railways', 'steel'].filter(t => this.has(t)).length;
    return Math.round((n + camps * 110) * (1 + 0.08 * tech + techFx(this, 'store')))
  }
  cap() { let n = 60 + (projBuilt(this, 'granaryhall') ? 120 : 0); const g = this.has('granary') ? 40 : 0; for (const b of this.of('store')) n += 100 + g + 50 * (b.style || 0); n += svcStore(this); return Math.round(n * (1 + techFx(this, 'store'))) }       // v0.37: a better built storehouse (timber, then the stone granary) keeps more in the same ground
  passable(i) { const t = this.terr[i], f = this.feat[i]; return (t === TERR.GRASS || t === TERR.SAND || t === TERR.ROCK) && this.blk[i] === 0 && (f === FEAT.OAK || f === FEAT.PINE || f === FEAT.BUSH) }
  clearTile(i) { const f = this.feat[i]; if (f === FEAT.OAK || f === FEAT.PINE) this.trees--; this.feat[i] = 0; this.res[i] = 0 }
  walkable(i) { const t = this.terr[i]; return (t === TERR.GRASS || t === TERR.SAND || t === TERR.ROCK || t === TERR.FORD || t === TERR.BRIDGE || (t === TERR.SHALLOW && this.deck[i] === 1)) && this.feat[i] === 0 && this.blk[i] === 0 }       // v0.52: a plank walk on shallow water (the stilt quarter) can be walked; the terrain tile itself is unchanged
  nearStock(x, y, i) { return this.storeAdj[i] === 1 }
  /* a goal "next to this building or site" that also tells the search where it is, so the search can lean towards it (A*) instead of flooding every direction */
  goalRect(b) { const f = (x, y) => this.nearRect(x, y, b); f.rect = b; return f }
  nearRect(x, y, b) { const dx = x < b.x ? b.x - x : x >= b.x + b.w ? x - (b.x + b.w - 1) : 0, dy = y < b.y ? b.y - y : y >= b.y + b.h ? y - (b.y + b.h - 1) : 0; return dx + dy <= 1 }
  assignHome(v) {
    if (v.home != null) return;
    let best = null, bd = 1e9; const pv = privOf(v), R = landRegions(this), vr = R.label[(v.y | 0) * CFG.W + (v.x | 0)];       // v0.49: a bed across the water is no bed (an island settler only takes an island home, and the mainland only the mainland's)
    for (const h of this.houses()) {
      if (h.occ.length >= bedsOf(h)) continue; if (vr > 0 && R.label[h.y * CFG.W + h.x] !== vr) continue;
      if (h.cabin && h.owner != null && h.owner !== v.id && !(v.partner != null && h.owner === v.partner)) continue;      // a cabin belongs to the one who built it (and their partner)
      const n = h.occ.length, d = Math.abs(h.x - this.cx) + Math.abs(h.y - this.cy) - (n === 0 ? 14 * pv : 5 * pv * n) - (n > 0 ? (1 - pv) * 2.5 * Math.min(n, 2) : 0);      // private people look for empty houses, sociable ones for company
      if (d < bd) { bd = d; best = h }
    }
    if (best) { best.occ.push(v.id); v.home = best.id; claimHome(this, best, v) }
  }
  pending() { const p = { wood: 0, stone: 0 }; for (const b of this.bps) for (const t of ['wood', 'stone']) p[t] += Math.max(0, b.cost[t] - b.have[t] - b.inc[t]); return p }
  complete(bp) {
    bp.alive = false; this.bps.splice(this.bps.indexOf(bp), 1);
    for (let dy = 0; dy < bp.h; dy++) for (let dx = 0; dx < bp.w; dx++) this.bpAt.delete((bp.y + dy) * CFG.W + bp.x + dx);
    if (bp.type === 'road') { this.road[bp.idx] = this.has('concrete') ? 4 : this.has('roads') ? 3 : this.has('masonry') ? 2 : 1; return }
    if (bp.type === 'bridge') { bridgeTileDone(this, bp); return }
    if (bp.type === 'upgrade') { const b = this.buildings.get(bp.target); if (b) matUse(this, 'upgrade', bp.toStyle); if (b && bp.renew) { b.style = bp.toStyle; ensureStats(this, b); restyle(this, b); renewFinished(this, b, bp) } else if (b) { b.style = bp.toStyle; ensureStats(this, b); restyle(this, b); this.sayAt(b, `A ${HOUSE_STYLES[bp.toStyle - 1].toLowerCase()} has been rebuilt as a ${HOUSE_STYLES[bp.toStyle].toLowerCase()}.`) } return }
    if (bp.type === 'farm' || bp.type === 'house') { let got = 0; for (let dy = 0; dy < CFG.SIZE[bp.type][1]; dy++) for (let dx = 0; dx < CFG.SIZE[bp.type][0]; dx++) { const i = (bp.y + dy) * CFG.W + bp.x + dx, f = this.feat[i]; if (f === FEAT.OAK || f === FEAT.PINE) { got += this.res[i]; this.clearTile(i) } } if (got) { this.stock.wood = Math.min(this.capOf('wood'), this.stock.wood + got); statCount(this, bp.type === 'farm' ? 'fields_cleared' : 'plots_cleared') } }
    const b = this.addBuilding(bp.type, bp.x, bp.y); if (bp.stilt) { b.stilt = true; deckRing(this, b) } if (bp.terrace) { b.terrace = true; this.stock.stone = Math.min(this.capOf('stone'), this.stock.stone + 3) } b.style = bp.type === 'house' ? siteStyle(this, bp.x, bp.y) : bp.type === 'store' ? styleNow(this) : 0;
    if (bp.strong) b.firm = bp.strong; ensureStats(this, b); matUse(this, bp.type, b.style);
    if (PROJECTS[bp.type]) { projectDone(this, b, bp); return }
    if (bp.type === 'dock') { b.dir = bp.dir; addBoat(this, b); this.sayAt(b, 'A new dock is finished, and a fishing boat is launched.'); if (this.has('navigation')) addBoat(this, b); return }
    if (bp.type === 'market') this.sayAt(b, 'A market square is opened. Merchants will know where to find us.');
    if (bp.type === 'plaza') this.sayAt(b, this.has('masonry') ? 'A cobbled village square is finished, with a well at its heart.' : 'A village square is laid out around a new well. The village has a place to meet.');
    if (bp.type === 'power') this.sayAt(b, this.has('renewables') ? 'A power station is finished. Wind and water will light the village.' : 'A power station is finished. The first lamps and electric hearths come alive.');
    if (bp.type === 'workshop') this.sayAt(b, 'A workshop is finished. The crafts will work side by side now.');
    if (bp.type === 'tavern') this.sayAt(b, 'A tavern opens its doors. Evenings will be livelier.');
    if (SERVICES[bp.type]) { this.sayAt(b, SERVICES[bp.type].done); statCount(this, 'service_' + bp.type) }
    if (bp.type === 'logcamp') this.sayAt(b, 'A logging camp is raised beside the forest.');
    if (bp.type === 'minecamp') this.sayAt(b, 'A mining camp opens at the rockface.');
    if (bp.type === 'lodge') this.sayAt(b, 'A hunting lodge is built near the game trails.');
    if (bp.type === 'house' && bp.cabin) { cabinDone(this, b, bp); return }
    if (bp.type === 'house') this.sayAt(b, `A new ${HOUSE_STYLES[b.style].toLowerCase()} is finished.`);
    if (bp.type === 'farm') this.sayAt(b, 'A new field is ready for sowing.');
    if (bp.type === 'store') this.sayAt(b, b.style >= 2 ? 'A stone granary is raised, so the village can keep more.' : 'A storehouse is raised, so the village can keep more.');
  }

  /* ----- pathfinding: Dijkstra, roads cheap, sand/rock slightly dear ----- */
  search(sx, sy, goal, maxCost = 1e9, through = false) {
    if (this._nodes > SEARCH_BUDGET) { this.deferredSearch = true; this.dbg.deferred = (this.dbg.deferred || 0) + 1; return null }       // too many map floods this tick: the caller waits and tries again
    const { W, H } = CFG, { GRASS, SAND, ROCK, FORD, BRIDGE, SHALLOW } = TERR, dist = this._d, prev = this._p, seen = this._seen, ds = this._ds, hk = this._hk, hv = this._hv, st = ++this._st, terr = this.terr, feat = this.feat, blk = this.blk, road = this.road, deck = this.deck;
    const rc = goal.rect, fx = this._fx, hf = rc && !fx ? (x, y) => 0.55 * Math.max(0, (x < rc.x ? rc.x - x : x >= rc.x + rc.w ? x - (rc.x + rc.w - 1) : 0) + (y < rc.y ? rc.y - y : y >= rc.y + rc.h ? y - (rc.y + rc.h - 1) : 0) - 1) : null;       // the cheapest step costs 0.55 (a road), so this never overestimates
    const s = sy * W + sx, wet = this.under && !this.under[s] && !goal.wade ? this.under : null; dist[s] = 0;       // v0.58: nobody walks into flood water, but whoever stands in it may walk out
    seen[s] = st; prev[s] = -1; let hs = 1; hk[0] = hf ? hf(sx, sy) : 0; hv[0] = s;
    while (hs > 0) {
      const u = hv[0]; hs--;
      if (hs > 0) { const lk = hk[hs], lv = hv[hs]; let i = 0; for (; ;) { let c = 2 * i + 1; if (c >= hs) break; if (c + 1 < hs && hk[c + 1] < hk[c]) c++; if (hk[c] >= lk) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c } hk[i] = lk; hv[i] = lv }
      if (ds[u] === st) continue; ds[u] = st; this._nodes++; const ux = u % W, uy = (u / W) | 0;
      if (goal(ux, uy, u)) { const path = []; let c = u; while (c !== s) { path.push(c); c = prev[c] } path.reverse(); return path }
      if (dist[u] > maxCost) continue;
      for (let k = 0; k < 4; k++) {
        const nb = NB[k], nx = ux + nb[0], ny = uy + nb[1]; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const v = ny * W + nx; if (ds[v] === st || (wet && wet[v])) continue; const t = terr[v]; let extra = 0;
        if (blk[v] !== 0 || feat[v] !== 0 || !(t === GRASS || t === SAND || t === ROCK || t === FORD || t === BRIDGE || (t === SHALLOW && deck[v] === 1))) { if (!through || !this.passable(v)) continue; extra = 6 }       // the same rule as walkable(), written out: this line runs millions of times (v0.59, #433)
        const nd = dist[u] + extra + (road[v] ? 0.55 : t === GRASS ? 1 : t === SAND ? 1.15 : 1.4);
        if (seen[v] !== st || nd < dist[v]) {
          dist[v] = nd; seen[v] = st; prev[v] = u;
          const key = hf ? nd + hf(nx, ny) : nd; let i = hs++; while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= key) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p } hk[i] = key; hv[i] = v;
        }
      }
      const fl = fx && fx.get(u); if (fl) for (const e of fl) {       // v0.53: a ferry or a train is one more step, costing the wait and the ride
        const v = e.to; if (ds[v] === st) continue; const nd = dist[u] + e.cost;
        if (seen[v] !== st || nd < dist[v]) { dist[v] = nd; seen[v] = st; prev[v] = u; const key = nd; let i = hs++; while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= key) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p } hk[i] = key; hv[i] = v }
      }
    }
    return null;
  }
  /* ----- natural movement: straight, diagonal shortcuts instead of staircases ----- */
  /* can a walker go straight between two tile centres, staying about 0.3 tile clear of obstacles, over plain ground only? */
  clearLine(x0, y0, x1, y1) {
    const { W } = CFG, dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy); if (len < 1e-6) return true;
    const n = Math.ceil(len / 0.2), px = -dy / len * 0.3, py = dx / len * 0.3;
    for (let k = 1; k < n; k++) {
      const t = k / n, x = x0 + dx * t, y = y0 + dy * t;
      for (let m = -1; m <= 1; m++) { const i = Math.floor(y + py * m) * W + Math.floor(x + px * m); if (!this.walkable(i) || (this.under && this.under[i])) return false; const tr = this.terr[i]; if (tr !== TERR.GRASS && tr !== TERR.SAND) return false }
    }
    return true;
  }
  /* string-pulling: keep only the waypoints that are needed; never leave a road, never cut through brush or odd ground */
  smoothPath(sx, sy, path) {
    if (path.length < 3) return path; const W = CFG.W, out = []; let ax = sx + 0.5, ay = sy + 0.5, i = 0;
    while (i < path.length) {
      let best = i; const lim = Math.min(path.length - 1, i + 14);
      for (let j = lim; j > i; j--) {
        let road = false; for (let k = i; k <= j; k++) if (this.road[path[k]]) { road = true; break } if (road) continue;
        if (this.clearLine(ax, ay, (path[j] % W) + 0.5, ((path[j] / W) | 0) + 0.5)) { best = j; break }
      }
      out.push(path[best]); ax = (path[best] % W) + 0.5; ay = ((path[best] / W) | 0) + 0.5; i = best + 1;
    }
    return out;
  }
  /* ----- social ----- */
  relKey(a, b) { return a.id < b.id ? a.id + '_' + b.id : b.id + '_' + a.id }
  getRel(a, b) { return this.rel.get(this.relKey(a, b)) || 0 }
  interact(a, b) { socialInteract(this, a, b) }
  interactOld(a, b) {
    const prev = this.getRel(a, b); let sim = 0; for (const t of TRAITS) sim += 1 - Math.abs(a.trait[t] - b.trait[t]); sim /= TRAITS.length;
    const kind = (a.trait.kind + b.trait.kind) / 2, r = clamp(prev + (4 + this.r() * 6 + kind * 3) * (0.55 + 0.9 * sim), 0, 100); this.rel.set(this.relKey(a, b), r);
    a.social = Math.min(100, a.social + 45); b.social = Math.min(100, b.social + 30);
    if (prev < 50 && r >= 50) this.say(`${a.name} and ${b.name} became friends.`);
    if (!a.isChild() && !b.isChild()) {
      if (this.r() < 0.06) this.say(chatTopic(this, a, b));
      if (a.trait.cur + b.trait.cur > 1.25 && this.r() < 0.5) this.emit('chat', null, { a, b });
      if (a.sex !== b.sex && r >= 40) this.tryConceive(a.sex === 'f' ? a : b, a.sex === 'f' ? b : a);
    }
  }
  tryConceive(f, m) {
    if (!f.isAdult() || !m.isAdult() || f.partner !== m.id) return;
    statCount(this, 'lim_try');                                  // the limits ledger (v0.36): which gate stopped each attempt; counters only, no dice
    if (f.preg > 0) { statCount(this, 'lim_preg'); return }
    if (this.tick - f.lastBirth < CFG.BIRTH_COOLDOWN) { statCount(this, 'lim_cool'); return }
    if (f.age > CFG.FERTILE_MAX * (this.lifeScale || 1)) { statCount(this, 'lim_age'); return }
    if (CFG.DEP_CAP && f.kids.reduce((n, id) => { const k = this.vills.find(x => x.id === id); return n + (k && !k.isAdult() ? 1 : 0) }, 0) >= CFG.DEP_CAP) { statCount(this, 'lim_dep'); return }   // families space their children: a limit on children still growing up
    if (this.pop + 1 > this.beds()) { statCount(this, 'lim_beds'); return }
    const gp = this.gov.policy.growth; if (this.stock.food < this.pop * 3.5 * (1 - 0.25 * gp) * (this.settings.survival ? CFG.SURV_FOOD : 1)) { statCount(this, 'lim_food'); return }
    if (!(this.r() < CFG.BIRTH_CHANCE * CFG.BIRTH_MULT * birthDamp(this) * (1 + 0.3 * gp) * (this.rx ? this.rx.birth : 1) * hardOf(this).fert * fertilityMult(this))) { statCount(this, 'lim_dice'); return }
    statCount(this, 'lim_ok'); f.preg = CFG.PREGNANCY; f.father = m.id; this.say(`${f.name} is expecting a child.`); f.story('Learned a child was on the way.')
  }
  /* v0.36: a settled couple has a chance of a child each day (the old route needed the pair to chat, which happens less and less as a town grows, so births stalled at any size) */
  coupleDay() {
    const by = new Map(); for (const v of this.vills) by.set(v.id, v);
    for (const f of this.vills) {
      if (f.sex !== 'f' || f.partner == null || f.preg > 0 || !f.isAdult()) continue;
      const m = by.get(f.partner); if (!m || m.sex !== 'm' || m.partner !== f.id) continue;
      if (this.r() < CFG.COUPLE_TRY) this.tryConceive(f, m);
    }
    if (CFG.COURT_TRY) this.courtDay();
  }
  /* v0.36: young people find each other even in a big town (meeting by chance in the street needs friendship 50, which a town of hundreds rarely gives) */
  courtDay() {
    const lim = CFG.FERTILE_MAX * (this.lifeScale || 1), kin = (a, b) => a.parentIds.some(id => id != null && (b.parentIds.includes(id) || b.id === id)) || b.parentIds.includes(a.id);
    const men = this.vills.filter(v => v.sex === 'm' && v.partner == null && v.isAdult() && v.age <= lim + 20), p = CFG.COURT_TRY * hardOf(this).fert * fertilityMult(this);
    if (!men.length) return;
    for (const f of this.vills) {
      if (f.sex !== 'f' || f.partner != null || !f.isAdult() || f.age > lim || !men.length) continue;
      if (!(this.r() < p)) continue;
      let best = null, bs = -1e9;
      for (const m of men) { if (m.partner != null || kin(f, m)) continue; const rel = this.getRel(f, m); if (rel < -20) continue; const sc = rel + this.r() * 25 - Math.abs(f.age - m.age) * 0.4; if (sc > bs) { bs = sc; best = m } }
      if (best) { pairUp(this, f, best); statCount(this, 'courted') }
    }
  }
  birth(f) {
    if (this.vills.length >= CROWD.focus) { const C = crowdState(this); C.kids++; C.n++; C.born++; this.births++; this.abirths = (this.abirths || 0) + 1; noteFlow(this, 'born'); statCount(this, 'born'); f.lastBirth = this.tick; f.story('Gave birth to a child who will grow up among the townsfolk.'); return }       // the focus is full: the child joins the crowd
    const dad = this.vills.find(v => v.id === f.father), c = new Villager(this, this.r() < 0.5 ? 'f' : 'm', 0, f.tx, f.ty, null, [f, dad]);
    c.home = f.home; c.parentIds = [f.id, dad ? dad.id : null]; if (f.home != null) { const h = this.buildings.get(f.home); if (h) h.occ.push(c.id) }
    f.kids.push(c.id); if (dad) dad.kids.push(c.id); c.story(`Born to ${f.name}${dad ? ' and ' + dad.name : ''} of House ${c.family}.`); f.story(`Gave birth to ${c.name}.`); if (dad) dad.story(`Became a father to ${c.name}.`); remember(this, f, 'child', c); if (dad) remember(this, dad, 'child', c);
    this.vills.push(c); f.lastBirth = this.tick; this.births++; this.abirths = (this.abirths || 0) + 1; noteFlow(this, 'born');
    this.emit('birth', `${fullName(c)} was born to ${f.name}${dad ? ' and ' + dad.name : ''}.`, { c, f });
  }
  kill(v, why) {
    const lead = !!(this.gov && this.gov.council && this.gov.council.some(c => c.id === v.id));
    try { onChiefDeath(this, v) } catch (e) { this.fault('succession', e) }
    try { casDeath(this, v, why) } catch (e) { this.fault('casualties', e) }       // v0.58: they are laid to rest
    v.alive = false; v.endJob(); this.vills.splice(this.vills.indexOf(v), 1); this.deaths++; noteFlow(this, 'died'); this.causes[why] = (this.causes[why] || 0) + 1; try { noteDeath(this, v, why) } catch (e) { this.fault('deathlog', e) }
    for (const h of this.houses()) { const k = h.occ.indexOf(v.id); if (k >= 0) h.occ.splice(k, 1) }
    const grieve = (id, d, days, txt) => { const o = this.vills.find(x => x.id === id); if (o) { o.mournUntil = this.tick + CFG.TPD * days; o.mood = Math.max(0, o.mood - d); o.story(txt); remember(this, o, 'lost', v); experience(o, 'loss', d / 20) } };
    if (v.partner != null) { const p = this.vills.find(x => x.id === v.partner); if (p) p.partner = null; grieve(v.partner, 25, 6, `Lost ${v.name}, their partner.`) }
    for (const id of v.kids) grieve(id, 15, 4, `Lost their parent ${v.name}.`);
    for (const id of v.parentIds) if (id != null) grieve(id, 20, 5, `Lost their child ${v.name}.`);
    try { inheritFrom(this, v) } catch (e) { this.fault('inherit', e) }
    this.lastGone = { name: fullName(v), day: this.day, key: deathKey(why), age: Math.floor(v.age * CFG.LIFE_BASE / (CFG.DPS * 4)), season: this.season, here: this.vills.length };
    this.emit('death', `${fullName(v)}${lead ? ', a council member,' : ''} ${why}.`, { v, why, lead });
  }
  removeBuilding(b, how) {
    try { salvage(this, b, how) } catch (e) { this.fault('salvage', e) }
    this.buildings.delete(b.id); this._bv = (this._bv | 0) + 1; const { W } = CFG;
    for (const bp of this.bps.slice()) if (bp.type === 'upgrade' && bp.target === b.id) {      // v0.40: a queued upgrade of a building that is gone is cancelled (it made the save impossible to load)
      bp.alive = false; this.bps.splice(this.bps.indexOf(bp), 1); for (let dy = 0; dy < bp.h; dy++) for (let dx = 0; dx < bp.w; dx++) this.bpAt.delete((bp.y + dy) * W + bp.x + dx);
    }
    for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++) { const i = (b.y + dy) * W + b.x + dx; this.bmap[i] = 0; this.blk[i] = 0 }
    this.storeAdj.fill(0); this.bldAdj.fill(0); for (const k in this.campAdj) this.campAdj[k].fill(0); for (const x of this.buildings.values()) if (CFG.SOLID[x.type]) this.markAdj(x, this.adjFor(x.type));
    for (const id of b.occ) { const v = this.vills.find(x => x.id === id); if (v) { v.home = null; v.mood = Math.max(0, v.mood - 20); v.story('Lost their home.') } }
    if (how === 'ruin') { try { rubbleAdd(this, b) } catch (e) { this.fault('rubble', e) } }
    this.connected.delete(b.id); this.scars.push({ x: b.x, y: b.y, w: b.w, h: b.h, until: this.tick + CFG.TPD * 3 });
  }

  /* ----- calendar hooks ----- */
  onNewDay() {
    const s = this.season, pop = this.pop;
    if (CFG.COUPLE_TRY) this.coupleDay();
    if (this.seasonDay === 1 && this.day > 1) {
      if (s === 0) { this.harsh = false; this.say('Spring arrives. The snow melts and the fields stir.') }
      if (s === 1) this.say('Summer begins. Long warm days.')
      if (s === 2) { this.drought = false; this.say('Autumn comes. Time to bring in the harvest and stack firewood.') }
      if (s === 3) this.say('Winter settles in. The fields are frozen.');
      if (s === 0) { this.wet = Math.round((this.r() * 2 - 1) * 100) / 100; if (this.day > 8 && Math.abs(this.wet) > 0.55) this.say(this.wet > 0 ? 'A wet year: crops should do well and the streams run full.' : 'A dry year: the fields will struggle without rain.') }
      this.emit('season', null, { season: s });
    }
    this.ledgerTag = 'upkeep';
    const stc = this.gov.council.find(c => c.title === 'Steward'), std = stc ? this.vills.find(v => v.id === stc.id) : null;
    this.stock.food = Math.floor(this.stock.food * (1 - (s === 1 ? 0.04 : 0.015) * (std ? 1 - 0.3 * std.trait.ind : 1) * (this.has('granary') ? 0.7 : 1) * (projBuilt(this, 'granaryhall') ? 0.7 : 1) * (1 - Math.min(0.5, techFx(this, 'store')))));
    if (s === 3) {
      const need = burnFuel(this);
      if (this.stock.wood >= need) { this.stock.wood -= need; if (this.cold) this.say('Warm hearths again; the cold has eased.'); this.cold = false }
      else { this.stock.wood = 0; if (!this.cold) this.emit('cold', 'The firewood has run out. The village is freezing!'); this.cold = true }
    } else this.cold = false;
    for (const k of ['wood', 'stone', 'food']) this.stock[k] = Math.min(this.stock[k], this.capOf(k));
    this.ledgerTag = '';
    animalsNewDay(this);
    townNewDay(this);
    calamityDay(this); casDay(this);
    try { energyDay(this) } catch (e) { this.fault('energy', e) }
    techDay(this);
    tradeDay(this);
    outpostDay(this);
    try { warDay(this) } catch (e) { this.fault('war', e) }
    try { cultureAll(this) } catch (e) { this.fault('culture', e) }
    bridgeDay(this);
    try { linksDay(this) } catch (e) { this.fault('links', e) }
    try { terraDay(this) } catch (e) { this.fault('terra', e) }
    try { discoveryDay(this) } catch (e) { this.fault('disc', e) }
    try { timberDay(this) } catch (e) { this.fault('timber', e) }
    try { voicesDay(this) } catch (e) { this.fault('voices', e) }
    neighbourDay(this);
    try { neighMoveDay(this); questionsDay(this); decisionsDay(this) } catch (e) { this.fault('moves', e) }
    buildingDay(this);
    try { servicesDay(this) } catch (e) { this.fault('services', e) }
    try { spaceDay(this) } catch (e) { this.fault('space', e) }
    try { recordsDay(this) } catch (e) { this.fault('records', e) }
    try { achieveDay(this) } catch (e) { this.fault('achieve', e) }
    try { absorbDay(this) } catch (e) { this.fault('absorb', e) }
    try { shrinkDay(this) } catch (e) { this.fault("shrink", e) }
    try { gameoverDay(this) } catch (e) { this.fault('over', e) }
    try { playDay(this) } catch (e) { this.fault('play', e) }
    characterDay(this);
    regimeDay(this);
    strifeDay(this);
    projectDay(this);
    if (this.tech) { if (this.stock.wood >= 60) this.tech.timberSeen = 1; if (this.stock.stone >= 40) this.tech.stoneSeen = 1 }       // v0.49: see the timber and rock gates in unlocks.js
    historyDay(this);
    livelihoodsDay(this);
    concernsDay(this);
  }
  /* v0.40 (#134/#135): the four heaviest day jobs run a little after the day turns, one per slot, so no tick and no fast-forward frame carries the whole day's work.
     The slots are fixed ticks of the day (nothing is stored, so a loaded game keeps the same rhythm); all fall before the evening council and holiday. */
  dayJob(k) {
    const S = CFG.DAY_SLOTS;
    if (k === S.society) societyNewDay(this); else if (k === S.crowd) { try { crowdDay(this) } catch (e) { this.fault('crowd', e) } }
    else if (k === S.lives) livesDay(this); else if (k === S.stats) statsDay(this);
    else if (k === S.city) { try { cityDay(this) } catch (e) { this.fault('city', e) } } else if (k === S.routes) { routesDay(this); try { linksPlanDay(this) } catch (e) { this.fault('links', e) } }
  }

  /* ----- diagnostics: every subsystem is timed and isolated, so one bug cannot stop the village ----- */
  fault(where, e, ent) {
    const d = this.dbg, msg = (e && e.message) || String(e), stack = ((e && e.stack) || '').split('\n').slice(0, 6).join('\n'), key = where + ': ' + msg;
    let r = d.errors.get(key);
    if (!r) { r = { where, msg, stack, count: 0, first: { day: this.day, tick: this.tick }, last: null, ent: ent ? `${ent.constructor.name} #${ent.id} ${ent.name || ent.kind || ''}` : null }; d.errors.set(key, r); if (d.errors.size > 40) d.errors.delete(d.errors.keys().next().value) }
    r.count++; r.last = { day: this.day, tick: this.tick }; d.total++;
    if (d.onFault) { try { d.onFault(r) } catch (_) { } }
    return r;
  }
  section(name, fn) {
    const t0 = nowMs(); try { fn() } catch (e) { this.fault(name, e) }
    const dt = nowMs() - t0, p = this.dbg.prof[name] || (this.dbg.prof[name] = { t: 0, n: 0, max: 0 }); p.t += dt; p.n++; if (dt > p.max) p.max = dt;
  }
  entityFault(kind, ent, e) {
    this.fault(kind + '.update', e, ent); ent.faults = (ent.faults || 0) + 1;
    try { if (ent.abort) ent.abort(0) } catch (_) { }
    if (ent.faults >= 8) {                         // a villager or animal that keeps failing is removed rather than allowed to spam errors forever
      ent.alive = false; if (kind === 'villager') { const k = this.vills.indexOf(ent); if (k >= 0) this.vills.splice(k, 1); this.say(`${ent.name} has vanished without a trace.`) }
    }
  }
  /* repairs corrupted numbers and frees villagers that have stopped making progress */
  sanity() {
    const bad = x => !Number.isFinite(x); let fixed = 0, unstuck = 0;
    for (const v of this.vills) {
      if (bad(v.x) || bad(v.y) || v.x < 0 || v.y < 0 || v.x >= CFG.W || v.y >= CFG.H) { v.x = this.cx + 0.5; v.y = this.cy + 2.5; try { v.abort(0) } catch (_) { } fixed++ }
      for (const k of ['hunger', 'energy', 'social', 'health', 'mood', 'age']) if (bad(v[k])) { v[k] = k === 'age' ? 20 : 70; fixed++ }
      if (v.path && v.path.some(p => !(p >= 0))) { v.path = []; fixed++ }
      if (!v.sleeping && v._px === v.x && v._py === v.y && v._pl === v.label && v._pt !== undefined && this.tick - v._pt >= CFG.TPD * 2) { try { v.abort(0) } catch (_) { } unstuck++; v._pt = this.tick }
      else if (v._px !== v.x || v._py !== v.y || v._pl !== v.label || v._pt === undefined) { v._px = v.x; v._py = v.y; v._pl = v.label; v._pt = this.tick }
    }
    for (const a of this.animals) if (bad(a.x) || bad(a.y)) { a.alive = false; fixed++ }
    for (const k in this.stock) if (!Number.isFinite(this.stock[k])) { this.stock[k] = 0; fixed++ }
    if (fixed) this.fault('sanity', new Error(`repaired ${fixed} corrupted values`));
    this.dbg.unstuck += unstuck;
  }
  profReset() { this.dbg.prof = {}; this.dbg.ticks = 0; this.dbg.tickMs = 0; this.dbg.tickMax = 0 }

  /* villagers bucketed into 6-tile cells, so animals only look at the neighbours that matter */
  rebuildGrid() {
    const gw = Math.ceil(CFG.W / 6); for (const c of this.grid) c.length = 0;
    for (const v of this.vills) { const i = ((v.y / 6) | 0) * gw + ((v.x / 6) | 0); if (this.grid[i]) this.grid[i].push(v) }
    this.wolfList = this.animals.filter(a => (a.kind === 'wolf' || a.kind === 'bear') && a.alive);
  }
  /* ----- main step ----- */
  nature() {
    if (this.tick % 4800 === 0 && this.season < 3 && this.young.length) {                  // saplings take about 12 days of growing weather to reach full size
      for (let k = this.young.length - 1; k >= 0; k--) { const i = this.young[k], f = this.feat[i]; if (f !== FEAT.OAK && f !== FEAT.PINE || this.res[i] >= 4) { this.young.splice(k, 1); continue } this.res[i]++; if (this.res[i] >= 4) this.young.splice(k, 1) }
    }
    const g = GROW[this.season] * (1 + 0.15 * this.wet) * (this.drought ? 0.5 : 1) * (this.settings.survival ? 0.85 : 1) * (this.has('rotation') ? 1.15 : 1);
    for (const b of this.buildings.values()) if (b.type === 'farm' && b.state === 1) { b.g += g / CFG.FARM_GROW; if (b.g >= 1) { b.state = 2; b.g = 1 } }
    if (this.tick % 50 === 0) for (let k = this.regrow.length - 1; k >= 0; k--) { const g = this.regrow[k]; if (g.at > this.tick || this.season >= 3) continue; if (g.tree) { const i = g.idx; if (this.terr[i] === TERR.GRASS && !this.feat[i] && !this.bmap[i] && !this.road[i] && !this.bpAt.has(i)) { this.feat[i] = g.tree; this.res[i] = 1; this.young.push(i); this.trees++ } } else this.res[g.idx] = 4; this.regrow.splice(k, 1) }
    if (this.tick % Math.round((this.settings.survival ? 400 : 200) * (projBuilt(this, 'lighthouse') ? 0.7 : 1)) === 0 && this.season < 3) for (let i = 0; i < this.fish.length; i++) if (((this.terr[i] === TERR.SHALLOW && this.fish[i] < CFG.FISH_MAX) || (this.terr[i] === TERR.DEEP && this.fish[i] < CFG.FISH_DEEP)) && fishSpawn(this, i)) this.fish[i]++;
    if (this.tick % 100 === 0 && this.season < 2 && this.trees < this.trees0 * (this.has('forestry') ? 1.5 : 1.15)) {      // saplings spread from existing woods (capped, and never beside roads or buildings); foresters replant more. v0.41: the woods spread slower while the wood store is full, so a well-stocked town does not out-plant its own need
      const sc = clamp(1.4 - this.stock.wood / (this.pop * 6 + 300), 0.2, 1), want = (this.has('forestry') ? 24 : 14) * sc, n = Math.floor(want) + (hash2(this.tick, 3) % 100 < (want % 1) * 100 ? 1 : 0);
      for (let a = 0; a < n; a++) {
        const x = this.hx + 1 + ((this.r() * 158) | 0), y = this.hy + 1 + ((this.r() * 110) | 0), i = y * CFG.W + x;
        if (this.terr[i] !== TERR.GRASS || this.feat[i] || this.bmap[i] || this.road[i] || this.bpAt.has(i) || this.claim[i] >= 0) continue;
        if (Math.hypot(x - this.cx, y - this.cy) < 8) continue;
        let busy = false; for (let dy = -2; dy <= 2 && !busy; dy++) for (let dx = -2; dx <= 2; dx++) { const j = (y + dy) * CFG.W + x + dx; if (this.road[j] || this.bmap[j]) { busy = true; break } } if (busy) continue;
        let near = false; for (const [dx, dy] of NB) { const f = this.feat[(y + dy) * CFG.W + x + dx]; if (f === FEAT.OAK || f === FEAT.PINE) { near = true; break } }
        if (near && this.r() < 0.5) { this.feat[i] = this.E[i] > 0.58 ? FEAT.PINE : FEAT.OAK; this.res[i] = 1; this.young.push(i); this.trees++ }
      }
    }
  }
  step() {
    const t0 = nowMs(), d = this.dbg; this.tick++; this._nodes = 0; this.deferredSearch = false;
    if (this.tick % CFG.TPD === 0) { this._nodes = -1e9; this.section('calendar', () => this.onNewDay()); this._nodes = 0; this.section('sanity', () => this.sanity()) }       // daily planning is not rationed
    { const k = this.tick % CFG.TPD; if (k > 0 && CFG.DAY_SLOT_AT[k]) this.section(CFG.DAY_SLOT_AT[k], () => this.dayJob(k)) }
    this.section('nature', () => this.nature());
    if (this.tick % 4 === 0) this.section('grid', () => this.rebuildGrid());
    this.section('animals', () => { for (const a of this.animals) if (a.alive) { try { a.update() } catch (e) { this.entityFault('animal', a, e) } } if (this.tick % 20 === 0) this.animals = this.animals.filter(a => a.alive) });
    this.section('villagers', () => { for (const v of this.vills.slice()) if (v.alive) { try { v.update() } catch (e) { this.entityFault('villager', v, e) } } });
    if (this.tick % 60 === 0) this.section('planner', () => planTown(this));
    if (this.tick % 40 === 7) this.section('city', () => cityTick(this));
    if (this.tick % FIRE_STEP === 37) this.section('fire', () => fireTick(this));
    if (this.cas && this.cas.bodies.length) this.section('casualties', () => casTick(this));
    if (this.cal && this.cal.cur) this.section('calamity', () => calamityTick(this));
    if (this.cal && this.cal.echo) this.section('aftershock', () => quakeEcho(this));
    if (this.tick % 20 === 0) this.section('disasterwatch', () => calWatch(this));
    if (this.tick % 400 === 0) this.section('groups', () => updateGroups(this));
    if (this.tick % 20 === 0) this.section('voices', () => voicesTick(this));
    if (!this.holidayDone && this.tod > 0.68) this.section('holiday', () => resolveHoliday(this));
    if (!this.meetingDone && this.tod > 0.62) { this.meetingDone = true; this.section('council', () => holdMeeting(this)) }
    if (this.tick % 240 === 0) this.section('roles', () => assignRoles(this));
    if (this.fog && this.tick % 40 === 0) this.section('fog', () => revealTick(this));
    if (this.tick % 100 === 0) {
      this.hist.push({ pop: this.pop, food: this.stock.food, wood: this.stock.wood, stone: this.stock.stone, season: this.season });
      if (this.hist.length > 1500) this.hist.shift();
    }
    const dt = nowMs() - t0; d.ticks++; d.tickMs += dt; if (dt > d.tickMax) d.tickMax = dt; d.lastTickAt = nowMs();
  }
}
