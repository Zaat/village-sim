/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
/* ===== economy.js: what the crowd's work yields (v0.37) =====
   The crowd is the same kind of people as the villagers in play, counted instead of followed, so what a crowd worker
   produces comes from the same things that decide what a villager produces, not from a free number:
   - FOOD comes from FIELDS. A field gives what a villager's harvest gives (FARM_YIELD, the plough, rotation, every farming
     technology, the hardship level) by the season the villagers measured: nothing in spring, most in summer and autumn,
     a little in winter. A worker can tend about three fields at once (a field needs a sowing and a harvest visit and idles
     while it grows), so food is limited by the number of fields first and by hands second. The planner builds fields for
     the crowd's mouths at that yield, so better farming means fewer fields per person, not more food from nowhere.
   - WOOD and STONE come from TRIPS. A trip is a walk to the nearest standing trees or rock, the cutting, and the walk back,
     exactly the villager's job. How far the nearest trees are from a store or camp decides the yield, so a forest that is cut
     back, a camp built in the wood, a road or a better axe all change it. The crowd fells the trees it uses.
   - HANDS go where the town's need is largest: mouths first, then firewood and building, then stone. What is left over serves.
   Everything is derived each day from the world, with no random numbers (felling uses the crowd's own stream). */
const ECON = { work: 700, eff: 0.45, fieldYear: 41, profile: [0.1, 1.5, 1.95, 0.5], fieldTicks: 91, load: 4, near: 120, speed: 0.11, trip: 10 };
ECON.fph = ECON.work * ECON.eff / ECON.fieldTicks;                       // fields one worker can keep: the day's usable work over the work one field needs each day
const fieldMult = w => (w.has('rotation') ? 1.25 : 1) * (w.has('plow') ? 1.25 : 1) * (1 + techFx(w, 'farm')) * hardOf(w).crop * (w.settings.survival ? 0.75 : 1);
const fieldMean = w => ECON.fieldYear / CFG.DPS / 4 * fieldMult(w) * steadFx(w);       // food a field gives per day over a whole year
const fieldDay = w => ECON.fieldYear / CFG.DPS / 4 * ECON.profile[w.season] * fieldMult(w) * steadFx(w) * (w.drought ? 0.6 : 1);
/* the fields the villagers in play work (as the planner has always sized them), and the rest, which the crowd tends */
const focusFarms = w => { const n = w.vills.length; return Math.min(30 + Math.max(0, Math.floor((n - 130) / (CFG.FARM_SLOPE || 5))), Math.ceil((n + 1) / (3.2 / (1 + 0.15 * lesson(w, 'famine'))))) };
const crowdFields = w => Math.max(0, w.of('farm').length - focusFarms(w));
const crowdEat = C => C.kids * 0.5 + (C.adults + C.elders) * 0.85;
/* how many fields the town should have: the villagers' as before, plus enough for the crowd's mouths at this age's yield */
function farmsWanted(w) {
  const C = w.crowd, base = focusFarms(w); if (!C || C.n <= 0) return base;
  return base + Math.max(0, Math.ceil((crowdEat(C) - (C.fishAvg || 0)) * 0.8 / Math.max(0.3, fieldMean(w))));       // what the sea already gives needs no field
}
/* the nearest workable trees (or rock) and how far they are from the nearest store or camp: { d: mean walk in tiles, list: tile indices, nearCamp: share within reach of a camp } */
function gatherReach(w, kind) {
  const { W, H } = CFG, campType = kind === 'wood' ? 'logcamp' : 'minecamp', dep = [], camps = [];
  for (const b of w.buildings.values()) { if (b.type === 'store') dep.push([b.x + 1, b.y + 1]); else if (b.type === campType) { dep.push([b.x + 1, b.y + 1]); camps.push([b.x + 1, b.y + 1]) } }
  if (!dep.length) dep.push([w.cx, w.cy]);
  const found = [], deep = [], deepOn = kind === 'stone' && w.has('mining'), d2 = (x, y) => { let e2 = 1e18; for (const p of dep) { const dx = p[0] - x, dy = p[1] - y, e = dx * dx + dy * dy; if (e < e2) e2 = e } return Math.sqrt(e2) };
  for (let i = 0; i < W * H; i++) {
    const f = w.feat[i]; if (f && inReserveI(w, i)) continue;
    if (kind === 'wood' ? (f !== FEAT.OAK && f !== FEAT.PINE) || w.res[i] < 3 : f !== FEAT.STONE || w.res[i] < 1) { if (deepOn && (w.terr[i] === TERR.ROCK || w.terr[i] === TERR.PEAK) && f !== FEAT.STONE) { const x = i % W, y = (i / W) | 0, d = d2(x, y); if (d < 70) deep.push([d, i]) } continue }
    const x = i % W, y = (i / W) | 0; found.push([d2(x, y), i]);       // squared distances in the loop (v0.40: the day-change cost)
  }
  found.sort((a, b) => a[0] - b[0] || a[1] - b[1]); let k = Math.min(found.length, ECON.near), list = found.slice(0, k), nDeep = 0;
  if (deepOn && k < ECON.near * 0.5) { deep.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const add = deep.slice(0, ECON.near - k); list = list.concat(add); nDeep = add.length; k = list.length }       // v0.42: when the loose rock is gone the mountains are opened: slower and dearer, and never used up
  let s = 0, nc = 0; for (const [d, i] of list) { s += d; const x = i % W, y = (i / W) | 0; if (camps.some(p => Math.hypot(p[0] - x, p[1] - y) <= 14)) nc++ }
  return { d: k ? s / k : 0, list: list.map(a => a[1]), n: found.length, nearCamp: k ? nc / k : 0, nDeep };
}
/* what one crowd worker brings home in a day: trips a day times the load, from the walk and the cutting time */
function handYield(w, kind, R) {
  if (!R.list.length) return 0;
  const camp = R.nearCamp, load = (ECON.load + (kind === 'stone' ? 2 * camp : 0)) * (kind === 'wood' ? 1 + 0.25 * camp : 1), base = kind === 'wood' ? 60 : 80;
  const cut = base * 0.95 * (w.has('tools') ? 0.9 : 1) * (w.has('ironwork') ? 0.9 : 1) / (1 + techFx(w, 'work')) * (1 - 0.15 * camp), walk = 2 * R.d * 1.3 / (ECON.speed * transportFx(w)) + ECON.trip;
  const mix = kind === 'stone' && R.nDeep ? 1 - (R.nDeep / R.list.length) * (1 - deepFx(w)) : 1;
  return ECON.work * ECON.eff / (cut + walk) * load * mix;
}
/* ---- v0.42 the transport ladder: what the village's technology lets it move on the roads. A level sets how fast the crowd hauls and commutes (more trips a day), and which vehicles are drawn on the roads. ---- */
const TRANSPORT = [
  { id: 'foot', name: 'On foot', mult: 1, tech: null },
  { id: 'carts', name: 'Carts on paved ways', mult: 1.4, tech: 'roads' },
  { id: 'rail', name: 'Railways', mult: 1.9, tech: 'railways' },
  { id: 'trucks', name: 'Trucks and engines', mult: 2.6, tech: 'engines' },
  { id: 'highways', name: 'Highways', mult: 3.4, tech: 'highways' },
  { id: 'air', name: 'Air freight', mult: 4.0, tech: 'jetliners' }
];
const transportLevel = w => { let L = 0; for (let k = 1; k < TRANSPORT.length; k++) if (w.has(TRANSPORT[k].tech)) L = k; return L };
/* roads matter: a town with few paved tiles per person gets only part of the gain (a ladder on paper is not a network) */
function transportFx(w) {
  const L = transportLevel(w); if (!L) return 1; let road = 0; for (let i = 0; i < w.road.length; i++) if (w.road[i]) road++;
  const net = clamp(road / Math.max(60, w.pop * 0.12), 0.4, 1);
  return (1 + (TRANSPORT[L].mult - 1) * net) * busFx(w);       // v0.59 (#350): a bus line makes the trips of a big modern town a little quicker
}
function transportText(w) { const L = transportLevel(w), T = TRANSPORT[L], nx = TRANSPORT[L + 1]; return `${T.name}: hauling and commuting are ${transportFx(w).toFixed(2)}x as fast as on foot.` + (nx ? ` Next: ${nx.name} (needs ${TECHS[nx.tech] ? TECHS[nx.tech].name : nx.tech}).` : ' The ladder is complete.') }
/* how well a village digs into solid rock: a little with mining, more with steel, engines and mass production; it is never nothing and never as easy as loose stone */
const DEEP = { base: 0.3, steel: 0.2, engines: 0.2, massprod: 0.3, shore: 0.1 };
const deepFx = w => DEEP.base + (w.has('steel') ? DEEP.steel : 0) + (w.has('engines') ? DEEP.engines : 0) + (w.has('massprod') ? DEEP.massprod : 0);
/* v0.42: the crowd plants as well as fells. Before this the woods only came back where a stump resprouted or a sapling seeded beside a living tree, so a big town ate its forest down to a few dozen trees (Y242 save: 8,241 trees at the start, 23 left, wood at zero). Planters work from the idle hands, plant round the stores and camps, and plant more the thinner the forest is. */
const PLANT = { perHand: 3, thin: 0.8, queue: 600, maxHands: 0.04 };
const forestThin = w => clamp(1 - w.trees / Math.max(1, w.trees0 * PLANT.thin), 0, 1);
function crowdPlant(w, n, salt) {
  if (n <= 0 || w.season >= 3) return 0; const rr = crowdR(w, 940 + salt), dep = [];
  for (const b of w.buildings.values()) if (b.type === 'store' || b.type === 'logcamp') dep.push([b.x + 1, b.y + 1]); if (!dep.length) dep.push([w.cx, w.cy]);
  let pend = 0; for (const g of w.regrow) if (g.tree) pend++; n = Math.min(n, PLANT.queue - pend); let done = 0;
  for (let k = 0; k < n * 4 && done < n; k++) {
    const c = dep[(rr() * dep.length) | 0], a = rr() * 6.2832, d = 7 + rr() * 16, x = Math.round(c[0] + Math.cos(a) * d), y = Math.round(c[1] + Math.sin(a) * d), i = y * CFG.W + x;
    if (x < 3 || y < 3 || x >= CFG.W - 3 || y >= CFG.H - 3 || w.terr[i] !== TERR.GRASS || w.feat[i] || w.bmap[i] || w.road[i] || w.bpAt.has(i) || w.claim[i] >= 0) continue;
    let busy = false; for (let dy = -2; dy <= 2 && !busy; dy++) for (let dx = -2; dx <= 2; dx++) { const j = (y + dy) * CFG.W + x + dx; if (w.bmap[j] || w.road[j] || w.bpAt.has(j)) { busy = true; break } } if (busy) continue;
    w.regrow.push({ idx: i, at: w.tick + CFG.TPD * (w.has('forestry') ? 2 : 4), tree: w.E[i] > 0.58 ? FEAT.PINE : FEAT.OAK }); done++
  }
  return done;
}
/* the crowd fells what it uses, nearest first: partly cut trees grow back, felled ones may be replanted (more of them when the forest is thin, because people plant when wood is dear), rock does not return */
function crowdFell(w, kind, amount, R, salt) {
  if (amount <= 0) return 0; const rr = crowdR(w, 900 + salt), bonus = kind === 'wood' ? 1 + 0.25 * R.nearCamp : 1; let left = amount;
  for (const i of R.list) {
    if (left <= 0) break; const f = w.feat[i];
    if (kind === 'stone' && f !== FEAT.STONE && (w.terr[i] === TERR.ROCK || w.terr[i] === TERR.PEAK)) { const got = left / bonus, E = EN(w); left = 0; E.deepOut = (E.deepOut || 0) + got; const shore = Math.min(w.stock.wood, got * DEEP.shore); w.stock.wood -= shore; E.shored = (E.shored || 0) + shore; break }       // deep rock: never runs out, but the galleries need timber
    if (kind === 'wood' ? (f !== FEAT.OAK && f !== FEAT.PINE) : f !== FEAT.STONE) continue;
    const take = Math.min(w.res[i], Math.ceil(left / bonus)); if (take <= 0) continue; w.res[i] -= take; left -= take * bonus;
    if (w.res[i] > 0) { if (kind === 'wood' && !w.young.includes(i)) w.young.push(i) }
    else { w.clearTile(i); if (kind === 'wood' && rr() < Math.min(1, (w.has('forestry') ? 0.92 : 0.55) + 0.45 * forestThin(w))) w.regrow.push({ idx: i, at: w.tick + CFG.TPD * (w.has('forestry') ? 2 : 4), tree: f }) }
  }
  return amount - Math.max(0, left);
}

/* ----- the sea (v0.37): a crowd fisher works the same water the villagers fish ----------------------------------------
   Fish are counted in every water tile (w.fish) and come back by the water's own rule, so the crowd draws on the real stock.
   A fisher walks to the nearest shore tile from a store or a dock and lands one load per trip, exactly the villager's job;
   boats and nets lift the load. Docks put the water at the door, so the walk is short, and with boats they open the deep water
   near the dock. How many people can fish at once is limited by the shore they can stand on and the boats the docks berth,
   so a coast feeds more people where it has harbours, and a town short of farmland can turn to the sea. Fields come first for
   the bulk of the food (a diet of fish alone is not kept up); the sea supplies a share, and everything the fields cannot give. */
const FISH = { shoreHand: 5, boatsPerDock: 3, crew: 4, seaReach: 9, trip: 100, winter: 0.7, cured: 0.75, share: 0.3, base: 120, perDock: 50, take: 0.08 };       // take: the share of the fish standing in the grounds that can be landed each day without thinning them
function fishReach(w) {
  const key = w.day >> 2; if (w._fishR && w._fishR.key === key) return w._fishR;
  const { W, H } = CFG, dep = [], docks = w.of('dock'), seaOK = w.has('boats') && docks.length; let frontage = 0;
  for (const b of w.buildings.values()) if (b.type === 'store' || b.type === 'dock') dep.push([b.x + 1, b.y + 1]);
  if (!dep.length) dep.push([w.cx, w.cy]);
  const found = [];
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
    const i = y * W + x, t = w.terr[i]; if (t > TERR.SHALLOW) continue;
    let shore = false, sea = false;
    if (t === TERR.SHALLOW) for (const [dx, dy] of NB) { const tt = w.terr[(y + dy) * W + x + dx]; if (tt === TERR.GRASS || tt === TERR.SAND) { shore = true; break } }
    if (seaOK) for (const k of docks) if ((k.x - x) * (k.x - x) + (k.y - y) * (k.y - y) <= FISH.seaReach * FISH.seaReach) { sea = true; break }
    if (!shore && !sea) continue;
    let e2 = 1e18; for (const p of dep) { const dx = p[0] - x, dy = p[1] - y, e = dx * dx + dy * dy; if (e < e2) e2 = e } const d = Math.sqrt(e2);
    if (shore && d <= 60) frontage++;
    if (d <= 70) found.push([d, i]);
  }
  found.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const k = Math.min(found.length, FISH.base + FISH.perDock * docks.length), list = found.slice(0, k); let s = 0; for (const [d] of list) s += d;
  const cap = seaOK ? docks.length * FISH.boatsPerDock * FISH.crew + frontage / FISH.shoreHand * 0.5 : frontage / FISH.shoreHand;
  return (w._fishR = { key, list: list.map(a => a[1]), d: k ? s / k : 0, frontage, cap: k ? cap : 0, docks: docks.length, boats: seaOK ? docks.length * FISH.boatsPerDock : 0 });
}
/* loads one fisher lands in a day, and what a load is worth */
const fishLoad = w => (2 + (w.has('nets') ? 1 : 0) + Math.round(2 * techFx(w, 'sea')) + (w.has('boats') && w.of('dock').length ? 1 : 0)) * FISH.cured;       // a quarter of the catch's work goes to gutting, salting and drying, because fish do not keep
function fishTrips(w, R) {
  if (!R.list.length) return 0;
  const walk = 2 * R.d * 1.3 / ECON.speed + ECON.trip, cast = FISH.trip * (w.has('nets') ? 0.85 : 1) / (1 + techFx(w, 'work'));
  return ECON.work * ECON.eff / (cast + walk) * (w.season === 3 ? FISH.winter : 1);
}
const fishHand = (w, R) => fishTrips(w, R) * fishLoad(w);
/* how many loads the grounds can give in a day: a fixed share of what swims there now, so a fished-out bay gives little until it fills again */
const fishAllow = (w, R) => { let s = 0; for (const i of R.list) s += w.fish[i]; return FISH.take * s };
/* the crowd takes the fish it lands from the nearest water, one tile at a time */
function crowdFish(w, trips) {
  const R = fishReach(w), n = R.list.length; if (trips <= 0 || !n) return 0;
  const rr = crowdR(w, 950); let left = Math.min(trips, fishAllow(w, R)), got = 0, start = (rr() * Math.min(n, 40)) | 0;
  for (let k = 0; k < n && left > 0; k++) { const i = R.list[(start + k) % n], f = w.fish[i]; if (f <= 0) continue; const take = Math.min(f, Math.ceil(left)); w.fish[i] -= take; left -= take; got += take }
  return got;
}

/* ==========================================================================
   v0.42 lean flow ledger (#191, #197). Every write to a store goes through a Proxy on w.stock, so each rise and fall of food, wood, stone and metal is booked
   under the part of the game that made it (crowd, upkeep = heating, spoilage and caps, work = villagers, building and everything else) and nothing can bypass it.
   Each day the totals are rolled into a short history. From it come real rates: what a stock gains and loses per day, and how many days it lasts at the current
   rate. Not saved (it is rebuilt as the game runs); the stock values themselves are saved as before.
   ========================================================================== */
const LEDGER_KEYS = ['food', 'wood', 'stone', 'metal'], LEDGER_DAYS = 16;
function ledgerNew(w) { return { cur: {}, hist: [], open: null } }
function ledgerStock(w, obj) {
  if (!w.ledger) w.ledger = ledgerNew(w);
  return new Proxy(obj, { set(t, k, v) {
    if (typeof v === 'number' && Number.isFinite(v) && LEDGER_KEYS.includes(k)) {
      const old = typeof t[k] === 'number' ? t[k] : 0, d = v - old;
      if (d !== 0 && w.ledger) { const e = w.ledger.cur[k] || (w.ledger.cur[k] = { in: {}, out: {} }), side = d > 0 ? e.in : e.out, tag = w.ledgerTag || 'work'; side[tag] = (side[tag] || 0) + Math.abs(d) }
    }
    t[k] = v; return true;
  } });
}
/* closes the day: files the totals with the opening and closing stock, so a check can reconcile them */
function ledgerDay(w) {
  const L = w.ledger || (w.ledger = ledgerNew(w)), now = {}; for (const k of LEDGER_KEYS) now[k] = w.stock[k] || 0;
  if (L.open) { const rec = { day: w.day, open: L.open, close: now, flow: L.cur }; L.hist.push(rec); if (L.hist.length > LEDGER_DAYS) L.hist.shift() }
  L.cur = {}; L.open = now;
}
const sumTags = o => { let n = 0; for (const t in o) n += o[t]; return n };
/* average gain and loss per day over the last `days` closed days */
function ledgerRate(w, k, days = 8) {
  const h = (w.ledger ? w.ledger.hist : []).slice(-days); if (!h.length) return { in: 0, out: 0, net: 0, n: 0, by: {} };
  let i = 0, o = 0; const by = {}; for (const r of h) { const e = r.flow[k]; if (!e) continue; i += sumTags(e.in); o += sumTags(e.out); for (const t in e.in) by[t] = (by[t] || 0) + e.in[t] / h.length; for (const t in e.out) by[t] = (by[t] || 0) - e.out[t] / h.length }
  return { in: i / h.length, out: o / h.length, net: (i - o) / h.length, n: h.length, by };
}
/* "n days left" at the current net loss; null when the stock is steady or growing or there is not yet a record */
function daysLeft(w, k) { const r = ledgerRate(w, k); if (r.n < 3 || r.net >= -0.05) return null; return Math.max(0, (w.stock[k] || 0) / -r.net) }
/* what other systems have already claimed: firewood kept back for winter, and what sites being built are waiting for. Automatic sellers and spenders leave it alone. */
function claimedStock(w, k) {
  let c = 0;
  if (k === 'wood') { try { c += woodReserve(w) } catch (e) { } }
  try { c += waitingNeed(w, k).need } catch (e) { }
  return c;
}
