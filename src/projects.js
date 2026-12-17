/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   projects.js — great projects. The council weighs a big, costly building
   (hall, library, bastion, monument). The social circles whose members care
   most about it back it and lend their hands; the whole village benefits
   when it is finished. One project at a time. Counsel (Claude) may choose.
   ========================================================================== */
const PROJECTS = {
  hall: {
    name: 'Great Hall', tech: 'carpentry', size: [4, 3], cost: { wood: 70, stone: 20 }, time: 900, minPop: 22,
    pitch: 'a great hall where the council can meet and the village can feast', gives: 'The council meets more often, approval rises, and feasts lift everyone’s mood.',
    fit: v => 0.6 * v.trait.soc + 0.2 * (v.op.labor + 1) / 2 + 0.2 * (v.op.law + 1) / 2,
    focus: 'community', need: w => clamp((72 - w.gov.approval) / 40, 0, 1)
  },
  library: {
    name: 'Library', tech: 'masonry', size: [3, 3], cost: { wood: 40, stone: 60 }, time: 1000, minPop: 28,
    pitch: 'a stone library to keep what the village has learned', gives: 'Everything the villagers learn counts half again as much, so discoveries come sooner.',
    fit: v => 0.7 * v.trait.cur + 0.15 * (v.op.growth + 1) / 2 + 0.15 * (1 - v.trait.brave),
    focus: 'knowledge', need: w => clamp(0.6 - Object.keys(w.tech.known).length / 30, 0, 1)
  },
  bastion: {
    name: 'Bastion', tech: 'watchtowers', size: [3, 3], cost: { wood: 30, stone: 90 }, time: 1100, minPop: 30,
    pitch: 'a stone bastion to guard the village', gives: 'Wolves come half as often, thefts and brawls fall by a third.',
    fit: v => 0.45 * v.trait.brave + 0.4 * (v.op.defense + 1) / 2 + 0.15 * (v.op.law + 1) / 2,
    focus: 'safety', need: w => clamp(0.3 * lesson(w, 'wolves') + 0.4 * lesson(w, 'raids') + crimeRate(w, 16) / Math.max(4, w.pop * 0.15) + (w.animals.some(a => a.kind === 'wolf' && a.alive) ? 0.3 : 0), 0, 1)
  },
  monument: {
    name: 'Monument', tech: 'masonry', size: [3, 3], cost: { wood: 20, stone: 80 }, time: 1000, minPop: 35,
    pitch: 'a monument to the village’s founders and those it has lost', gives: 'A steady lift in mood, and newcomers are drawn to the village.',
    fit: v => 0.4 * v.trait.soc + 0.3 * (1 - v.trait.ind) + 0.3 * v.trait.kind,
    focus: 'community', need: w => clamp((62 - avgMood(w)) / 30, 0, 1)
  },
  amphitheatre: {
    name: 'Amphitheatre', tech: 'masonry', size: [4, 3], cost: { wood: 30, stone: 70 }, time: 1000, minPop: 45,
    pitch: 'a stone amphitheatre for games, plays and festivals', gives: 'Holidays and games lift mood far more, for everyone in the village.',
    fit: v => 0.5 * v.trait.soc + 0.2 * (v.op.labor + 1) / 2 + 0.3 * (1 - v.trait.ind),
    focus: 'community', need: w => clamp((66 - avgMood(w)) / 30 + (w.holiday ? 0.1 : 0), 0, 1)
  },
  granaryhall: {
    name: 'Great Granary', tech: 'granary', size: [3, 3], cost: { wood: 60, stone: 40 }, time: 900, minPop: 25,
    pitch: 'a great granary so no winter finds the village hungry', gives: 'Stores hold 120 more, and food spoils far more slowly.',
    fit: v => 0.4 * (1 - v.trait.brave) + 0.3 * (1 - v.trait.ind) + 0.3 * v.trait.kind,
    focus: 'safety', need: w => clamp(0.8 * lesson(w, 'famine') + (w.stock.food < w.pop * 5 ? 0.3 : 0), 0, 1)
  },
  temple: {
    name: 'Temple', tech: 'masonry', size: [4, 3], cost: { wood: 40, stone: 70 }, time: 1000, minPop: 28, req: w => !!(w.rx && (w.rx.P > 0.1 || (w.regime && w.regime.prophet) || (w.strife && w.strife.sect))),
    pitch: 'a temple where the faithful can gather', gives: 'The faithful are lifted every day, thefts fall, and rival creeds find a shared roof.',
    fit: v => 0.6 * v.char.piety + 0.2 * v.trait.soc + 0.2 * (1 - v.trait.cur),
    focus: 'community', need: w => clamp(0.6 * (w.rx ? w.rx.P : 0) + (w.regime && w.regime.prophet ? 0.3 : 0) + (w.strife && w.strife.sect ? 0.3 : 0) + 0.2 * lesson(w, 'famine'), 0, 1)
  },
  foundry: {
    name: 'Foundry', tech: 'ironwork', size: [3, 3], cost: { wood: 50, stone: 70 }, time: 1000, minPop: 30, req: w => !!(w.rx && w.rx.I > 0.1),
    pitch: 'a stone foundry and workshop', gives: 'Every trade works about 8% faster, and new ideas come a little sooner.',
    fit: v => 0.35 * v.trait.cur + 0.3 * v.trait.ind + 0.35 * v.char.amb,
    focus: 'enterprise', need: w => clamp(0.9 * (w.rx ? w.rx.I : 0) + (w.stock.stone < 30 ? 0.1 : 0), 0, 1)
  },
  barracks: {
    name: 'Barracks', tech: 'spears', size: [3, 2], cost: { wood: 50, stone: 30 }, time: 800, minPop: 24, req: w => threatLevel(w) > 0.1 || soldiersOf(w).length >= 4,
    pitch: 'a barracks where the village’s soldiers can train and be kitted', gives: 'The ranks drill faster, fight a quarter better, and can carry the best arms the village knows.',
    fit: v => 0.5 * v.trait.brave + 0.3 * (v.op.defense + 1) / 2 + 0.2 * (v.op.law + 1) / 2,
    focus: 'safety', need: w => clamp(0.7 * threatLevel(w) + 0.2 * (soldiersOf(w).length / Math.max(4, targetSize(w))), 0, 1)
  },
  watchtower: {
    name: 'Watchtower', tech: 'watchtowers', size: [2, 3], cost: { wood: 35, stone: 40 }, time: 700, minPop: 26, req: w => threatLevel(w) > 0.1,
    pitch: 'a tall watchtower above the approaches', gives: 'Raiders are seen long before they land: the defenders are readier and the raid is easier to beat.',
    fit: v => 0.35 * v.trait.brave + 0.35 * (1 - v.trait.cur) + 0.3 * (v.op.defense + 1) / 2,
    focus: 'safety', need: w => clamp(0.6 * threatLevel(w) + 0.2 * lesson(w, 'raids'), 0, 1)
  },
  citadel: {
    name: 'Citadel', tech: 'ironwork', size: [4, 3], cost: { wood: 40, stone: 120 }, time: 1300, minPop: 38, req: w => projBuilt(w, 'bastion') && !!(w.rx && w.rx.A > 0.15),
    pitch: 'a garrisoned citadel above the village', gives: 'A standing garrison deters raiders, cows crime, and makes uprisings and coups far harder.',
    fit: v => 0.4 * v.trait.brave + 0.3 * (v.op.defense + 1) / 2 + 0.3 * (v.op.law + 1) / 2,
    focus: 'safety', need: w => clamp(0.9 * (w.rx ? w.rx.A : 0) + 0.3 * lesson(w, 'raids') + (w.strife && (w.strife.shadow || w.strife.civil) ? 0.3 : 0), 0, 1)
  },
  airport: {
    name: 'Airport', tech: 'aviation', size: [6, 3], cost: { wood: 60, stone: 160 }, time: 1500, minPop: 150, req: w => powerCount(w) > 0,
    pitch: 'an airfield and terminal, so that the world can arrive by air', gives: 'More newcomers come, and the village is no longer cut off by distance.',
    fit: v => 0.4 * v.trait.cur + 0.35 * v.trait.brave + 0.25 * (v.op.growth + 1) / 2,
    focus: 'enterprise', need: w => clamp(0.2 + (w.pop > 400 ? 0.2 : 0) + (w.has('jetliners') ? 0.2 : 0), 0, 1)
  },
  datacentre: {
    name: 'Data centre', tech: 'internet', size: [4, 3], cost: { wood: 60, stone: 140 }, time: 1300, minPop: 200, req: w => powerCount(w) > 0,
    pitch: 'a data centre that keeps what the village knows and runs its machines', gives: 'Research gets a steady lift. It needs the power stations to keep running.',
    fit: v => 0.6 * v.trait.cur + 0.2 * v.trait.ind + 0.2 * (v.op.growth + 1) / 2,
    focus: 'knowledge', need: w => clamp(0.3 + 0.3 * (1 - Object.keys(w.tech.known).length / Math.max(1, Object.keys(TECHS).length)), 0, 1)
  },
  /* v0.44 (#204): pilot sites. A final technology cannot be finished until its site stands; the council wants the site as soon as that technology is within reach. */
  fusionplant: {
    name: 'Fusion plant', tech: 'fission', size: [4, 3], cost: { wood: 80, stone: 200 }, time: 1800, minPop: 300, req: w => powerCount(w) > 0, pilot: true,
    pitch: 'a pilot fusion plant, to show that a small sun can be held in a bottle', gives: 'The study of fusion can be finished once this stands.',
    fit: v => 0.5 * v.trait.cur + 0.3 * v.trait.ind + 0.2 * (v.op.growth + 1) / 2,
    focus: 'knowledge', need: w => pilotNeed(w, 'fusionplant')
  },
  aicentre: {
    name: 'AI centre', tech: 'computers', size: [4, 3], cost: { wood: 60, stone: 180 }, time: 1600, minPop: 300, req: w => projBuilt(w, 'datacentre') && powerCount(w) > 0, pilot: true,
    pitch: 'an AI centre, where the first thinking machines are trained', gives: 'The study of artificial intelligence can be finished once this stands. It needs a data centre and power.',
    fit: v => 0.6 * v.trait.cur + 0.2 * v.trait.ind + 0.2 * (v.op.growth + 1) / 2,
    focus: 'knowledge', need: w => pilotNeed(w, 'aicentre')
  },
  launchsite: {
    name: 'Launch site', tech: 'rocketry', size: [5, 3], cost: { wood: 80, stone: 220 }, time: 2000, minPop: 300, req: w => powerCount(w) > 0, pilot: true,
    pitch: 'a launch site, with pads, a gantry and a control room', gives: 'Spaceflight, orbital habitats and off-world settlement can be finished once this stands.',
    fit: v => 0.4 * v.trait.brave + 0.3 * v.trait.cur + 0.3 * (v.op.growth + 1) / 2,
    focus: 'knowledge', need: w => pilotNeed(w, 'launchsite')
  },
  lighthouse: {
    name: 'Lighthouse', tech: 'navigation', size: [2, 3], cost: { wood: 40, stone: 60 }, time: 900, minPop: 30, req: w => w.of('dock').length > 0, place: placeLighthouse,
    pitch: 'a lighthouse above the docks to guide the boats home', gives: 'The deep fisheries recover faster, and trading ships come more often.',
    fit: v => 0.4 * v.trait.cur + 0.3 * v.trait.brave + 0.3 * (1 - v.trait.soc),
    focus: 'enterprise', need: w => clamp(w.stock.food < w.pop * 4 ? 0.5 : 0.15 + (w.has('seatrade') ? 0.2 : 0), 0, 1)
  }
};
/* v0.46 (#235): the lighthouse stands where it is needed. Candidates are free ground on the coast within reach of a dock; the best are the most exposed (a headland or harbour mouth: much open water within a few tiles),
   not too far from the dock, away from other lighthouses. `docks` limits the search to those docks (for a second light where a dock lies far from the first). */
const exposure = (w, x, y, r) => { let n = 0; const { W, H } = CFG; for (let yy = Math.max(0, y - r); yy <= Math.min(H - 1, y + r); yy++) for (let xx = Math.max(0, x - r); xx <= Math.min(W - 1, x + r); xx++) { const t = w.terr[yy * W + xx]; if (t === TERR.SHALLOW || t === TERR.DEEP) n++ } return n };
function placeLighthouse(w, docks) {
  const [bw, bh] = CFG.SIZE.lighthouse, { W, H } = CFG, cands = [], ds = docks || w.of('dock'), others = w.of('lighthouse').concat(w.bps.filter(b => b.type === 'lighthouse'));
  for (const d of ds) for (let y = d.y - 18; y <= d.y + 18; y += 1) for (let x = d.x - 18; x <= d.x + 18; x += 1) {
    if (x < 2 || y < 2 || x + bw >= W - 2 || y + bh >= H - 2) continue;
    let ok = true;
    for (let dy = 0; dy < bh && ok; dy++) for (let dx = 0; dx < bw; dx++) { const i = (y + dy) * W + x + dx; if ((w.terr[i] !== TERR.GRASS && w.terr[i] !== TERR.SAND) || w.feat[i] || w.bmap[i] || w.road[i] || w.bpAt.has(i) || w.claim[i] >= 0) { ok = false; break } }
    if (!ok) continue; const dd = Math.hypot(x - d.x, y - d.y); if (dd < 3 || dd > 18) continue;
    const ex = exposure(w, x + 1, y + 1, 5); if (ex < 14) continue;                                // inland ground is no place for a light
    let near = 1e9; for (const o of others) near = Math.min(near, Math.hypot(o.x - x, o.y - y)); if (near < 30) continue;
    cands.push({ x, y, s: -ex * 0.5 + dd * 0.6 + w.r() * 2 });
  }
  cands.sort((a, b) => a.s - b.s);
  for (const c of cands.slice(0, 16)) if (w.search(w.cx - 1, w.cy, (x, y) => w.nearRect(x, y, { x: c.x, y: c.y, w: bw, h: bh }), 900)) return makeBp(w, 'lighthouse', c.x, c.y);
  return null;
}
for (const id in PROJECTS) {
  const p = PROJECTS[id]; CFG.COST[id] = p.cost; CFG.SIZE[id] = p.size; CFG.BUILD_TIME[id] = p.time; CFG.SOLID[id] = true;
}
/* how much the council wants a pilot site: a lot once the technology that needs it is the one being studied, some while it is within reach */
const pilotNeed = (w, site) => { const t = w.tech; if (t.focus && FINALS[t.focus] && FINALS[t.focus].site === site) return 0.95; return FINAL_IDS.some(id => FINALS[id].site === site && techAvailableRaw(w).includes(id)) ? 0.6 : 0.2 };
const projBuilt = (w, id) => !!(w.proj && w.proj.done[id]);
const avgMood = w => { const a = adultsOf(w); return a.length ? a.reduce((s, v) => s + v.mood, 0) / a.length : 60 };
function initProjects(w) { w.proj = { active: null, done: {}, cooldown: 10 } }
function projAvailable(w) {
  const pop = adultsOf(w).length + 0;
  return Object.keys(PROJECTS).filter(id => { const p = PROJECTS[id]; return (!p.req || p.req(w)) && w.has(p.tech) && !projBuilt(w, id) && w.pop >= p.minPop && pop >= 8 });
}
/* which circles back it: those whose members like it, best first */
function projBackers(w, id) {
  const p = PROJECTS[id], out = [];
  for (const g of w.groups) {
    const ms = g.members.map(i => w.vills.find(v => v.id === i)).filter(v => v && !v.isChild());
    if (ms.length < 2) continue; out.push({ g, fit: ms.reduce((s, v) => s + p.fit(v), 0) / ms.length });
  }
  return out.sort((a, b) => b.fit - a.fit);
}
/* The council's agenda item. Returns true when it used the meeting. */
function projectAgenda(w, base, ms) {
  const P = w.proj; if (!P || P.active || P.cooldown > 0) return false;
  if (w.regime && w.regime.ax.cohes < 0.3 && w.r() < 0.7) return false;                    // a divided village cannot agree on a great work
  const ids = projAvailable(w).filter(id => w.stock.wood >= PROJECTS[id].cost.wood * 0.5 && w.stock.stone >= PROJECTS[id].cost.stone * 0.35 && !(P.noroom && P.noroom[id] > w.day));       // v0.51: a work that found no ground sits out a month, so the council does not vote for it again and again
  if (!ids.length || w.bps.filter(b => b.type !== 'road' && b.type !== 'upgrade' && b.type !== 'bridge').length > 4) return false;       // v0.51 (#309): queued repairs, roads and upgrades never block a great work (a big town always has some waiting)
  const ad = adultsOf(w), score = {};
  for (const id of ids) {
    const p = PROJECTS[id], pub = ad.reduce((s, v) => s + p.fit(v), 0) / ad.length, cou = ms.reduce((s, m) => s + p.fit(m.v), 0) / ms.length;
    score[id] = 0.35 * pub + 0.25 * cou + 0.4 * p.need(w) + (rulingFocus(w) === p.focus ? 0.1 : 0) + regimeProjectBias(w, id) + w.r() * 0.08;
  }
  const best = ids.slice().sort((a, b) => score[b] - score[a])[0], go = score[best] > 0.46 - Math.min(0.14, 0.035 * (P.waits || 0));       // each refusal makes the next vote a little easier
  const options = ids.map(id => ({ id, text: `Build the ${PROJECTS[id].name}, ${PROJECTS[id].pitch}. Cost ${PROJECTS[id].cost.wood} firewood and ${PROJECTS[id].cost.stone} stone, many days of work. ${PROJECTS[id].gives}` }));
  options.push({ id: 'wait', text: 'Wait: the village is not ready to commit to a great project yet' });
  deliberate(w, { ...base, kind: 'project', topic: `The council is asked to commit the village to one great project. It takes many hands for many days and drains the stores, but it benefits everyone when finished. ${PROJECTS[best].name} has the most support.`, options, default: go ? best : 'wait',
    apply: (id, sp, reason, src) => {
      const g = w.gov;
      if (id === 'wait') { P.cooldown = 6; P.waits = (P.waits || 0) + 1; recordDecision(w, 'to hold off on any great project for now.', sp, src); g.nextMeeting = w.day + 4; return }
      const bp = PROJECTS[id].place ? PROJECTS[id].place(w) : (placeBuilding(w, id) || placeBuilding(w, id, true) || makeRoom(w, id));       // v0.51 (#309): a great work that finds no ground makes the council clear some
      if (!bp) { P.cooldown = 8; (P.noroom || (P.noroom = {}))[id] = w.day + 30; recordDecision(w, `to raise a ${PROJECTS[id].name}, but no good site could be found. They will try again.`, sp, src); g.nextMeeting = w.day + 4; return }
      bp.maxWorkers = 6; bp.proj = true;
      const back = projBackers(w, id).filter(x => x.fit > 0.5).slice(0, 3), champ = ms.slice().sort((a, b) => PROJECTS[id].fit(b.v) - PROJECTS[id].fit(a.v))[0];
      P.waits = 0; P.active = { type: id, since: w.day, backers: back.map(x => x.g.id), names: back.map(x => x.g.name), champ: champ.v.name };
      recordDecision(w, `to raise a ${PROJECTS[id].name}, ${PROJECTS[id].pitch}. ${champ.v.name} led the argument${back.length ? '; ' + back.map(x => x.g.name).join(' and ') + ' pledged their labour' : ''}.`, sp, src);
      w.emit('project', `Work begins on the ${PROJECTS[id].name}.`, { id });
      g.nextMeeting = w.day + 4;
    } });
  return true;
}
function projectDone(w, b, bp) {
  const P = w.proj, id = bp.type, p = PROJECTS[id], a = P.active && P.active.type === id ? P.active : { backers: [], names: [], champ: '' };
  P.done[id] = { day: w.day, year: w.year, champ: a.champ, names: a.names, x: b.x, y: b.y }; P.active = null; P.cooldown = 14;
  const ad = adultsOf(w); for (const v of w.vills) v.mood = clamp(v.mood + (a.backers.includes(v.group) ? 10 : 5), 0, 100);
  if (id === 'hall') w.gov.approval = clamp(w.gov.approval + 10, 0, 100);
  if (id === 'library') w.tech.points += 40;
  if (id === 'amphitheatre') for (const v of w.vills) v.mood = clamp(v.mood + 4, 0, 100);
  w.emit('project', `The ${p.name} is finished! ${a.names.length ? a.names.join(' and ') + ' are proud of their work. ' : ''}${p.gives}`, { id, done: true });
  w.gov.decisions.unshift({ day: w.day, text: `the ${p.name} was completed after ${w.day - (a.since || w.day)} days of labour`, speeches: [], source: 'rules' }); if (w.gov.decisions.length > 12) w.gov.decisions.pop();
  void ad;
}
function projectDay(w) {
  const P = w.proj; if (!P) return;
  if (P.cooldown > 0) P.cooldown--;
  if (P.active && !w.bps.some(b => b.type === P.active.type)) P.active = null;       // site lost: forget it
  if (projBuilt(w, 'monument')) for (const v of adultsOf(w)) v.mood = clamp(v.mood + 0.6, 0, 100);
  if (projBuilt(w, 'temple')) for (const v of adultsOf(w)) if (v.char && v.char.piety > 0.55) v.mood = clamp(v.mood + 0.5, 0, 100);
  if (projBuilt(w, 'hall') && w.festival) for (const v of adultsOf(w)) v.mood = clamp(v.mood + 0.8, 0, 100);
}
