/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   ranks.js (v0.41): what a settlement is called, and what it is working toward.
   RANKS   a camp becomes a hamlet, a village, a town, a city, a great city and at last a metropolis as people come. Each step is
           celebrated once (a feast, a gift from the neighbours, a line in the Chronicle) and opens more ambitions.
   AMBITIONS  a short list of the next great works, each with its reward named before it is won: wells, paved roads, a full larder,
           a loved town, heritage homes, a thousand coins in the chest, the great buildings. Finished ambitions earn renown, and
           renown draws newcomers a little more often.
   Everything is read from the world and written to w.ranks (plain data, saved with the world). No random numbers.
   ========================================================================== */
const RANKS = [
  { id: 'camp', name: 'Camp', pop: 0, gift: null },
  { id: 'hamlet', name: 'Hamlet', pop: 12, gift: null, line: 'a few households that mean to stay' },
  { id: 'village', name: 'Village', pop: 35, gift: { wood: 30 }, line: 'a village, with a place at the market and a name on the roads' },
  { id: 'town', name: 'Town', pop: 120, gift: { coins: 80, stone: 40 }, line: 'a town: neighbours now speak of it' },
  { id: 'city', name: 'City', pop: 450, gift: { coins: 200, points: 60 }, line: 'a city, with quarters, a skyline and a name abroad' },
  { id: 'great', name: 'Great city', pop: 1400, gift: { coins: 400, points: 120 }, line: 'a great city, the largest for many days around' },
  { id: 'metropolis', name: 'Metropolis', pop: 3200, gift: { coins: 800, points: 240 }, line: 'a metropolis: a place people cross the world to see' }
];
const rankIndex = pop => { let k = 0; for (let i = 0; i < RANKS.length; i++) if (pop >= RANKS[i].pop) k = i; return k };

/* the catalogue. rank: the rank at which it appears; prog: how far along, as { have, want }; reward: what it gives (coins count as stone where there is no coinage yet) */
const roadTiles = w => { let n = 0; const r = w.road; for (let i = 0; i < r.length; i++) if (r[i] >= 2) n++; return n };
const AMBITIONS = [
  { id: 'larder', name: 'A full larder', rank: 2, text: 'Keep two weeks of food in store.', prog: w => ({ have: Math.round(w.stock.food), want: Math.round(Math.max(150, w.pop * 14)) }), reward: { mood: 4, wood: 20 } },
  { id: 'roads', name: 'Roads worth walking', rank: 2, text: 'Pave and surface 150 tiles of road.', prog: w => ({ have: roadTiles(w), want: 150 }), reward: { stone: 30, mood: 2 } },
  { id: 'lore', name: 'A learned people', rank: 2, text: 'Learn thirty technologies.', prog: w => ({ have: Object.keys(w.tech.known).length, want: 30 }), reward: { points: 60 } },
  { id: 'market', name: 'A market square', rank: 2, text: 'Have both a market and a square.', prog: w => ({ have: (w.of('market').length ? 1 : 0) + (w.of('plaza').length ? 1 : 0), want: 2 }), reward: { coins: 30, mood: 3 } },
  { id: 'harbour', name: 'A working harbour', rank: 2, text: 'Build two docks.', prog: w => ({ have: w.of('dock').length, want: 2 }), reward: { coins: 40, wood: 20 }, need: w => w.has('boats') },
  { id: 'wells', name: 'Clean water', rank: 3, text: 'Dig three wells with the treasury.', prog: w => ({ have: w.econ && w.econ.budget ? w.econ.budget.wells : 0, want: 3 }), reward: { coins: 60, mood: 3 }, need: w => w.has('coinage') },
  { id: 'chest', name: 'A full chest', rank: 3, text: 'Hold a thousand coins in the treasury.', prog: w => ({ have: w.econ ? Math.round(w.econ.treasury) : 0, want: 1000 }), reward: { feast: 1, mood: 3 }, need: w => w.has('coinage') },
  { id: 'loved', name: 'A town people love', rank: 3, text: 'Reach 55 out of 100 for looks across the town.', prog: w => ({ have: w.design ? w.design.avg || 0 : 0, want: 55 }), reward: { coins: 80, mood: 4 }, need: w => !!(w.design && w.design.style) },
  { id: 'monument', name: 'A monument to be proud of', rank: 3, text: 'Raise the Monument.', prog: w => ({ have: projBuilt(w, 'monument') ? 1 : 0, want: 1 }), reward: { coins: 60, mood: 3 }, need: w => w.has('masonry') },
  { id: 'heritage', name: 'The old homes kept', rank: 3, text: 'Keep three old homes as heritage.', prog: w => ({ have: w.houses().filter(h => h.heritage).length, want: 3 }), reward: { coins: 50, mood: 3 }, need: w => !!(w.design && w.design.style) },
  { id: 'library', name: 'A library', rank: 3, text: 'Raise the Library.', prog: w => ({ have: projBuilt(w, 'library') ? 1 : 0, want: 1 }), reward: { points: 80 }, need: w => w.has('writing') },
  { id: 'walls', name: 'Walls for the town', rank: 3, text: 'Raise the walls two stages with the treasury.', prog: w => ({ have: w.econ && w.econ.budget ? w.econ.budget.walls : 0, want: 2 }), reward: { coins: 60, stone: 40 }, need: w => w.has('coinage') && w.has('masonry') },
  { id: 'temple', name: 'A place of worship', rank: 3, text: 'Raise the Temple.', prog: w => ({ have: projBuilt(w, 'temple') ? 1 : 0, want: 1 }), reward: { mood: 5, coins: 40 }, need: w => w.has('masonry') },
  { id: 'games', name: 'Games and plays', rank: 4, text: 'Raise the Amphitheatre.', prog: w => ({ have: projBuilt(w, 'amphitheatre') ? 1 : 0, want: 1 }), reward: { mood: 6, coins: 100 }, need: w => w.has('masonry') },
  { id: 'beacon', name: 'A light for the coast', rank: 4, text: 'Raise the Lighthouse.', prog: w => ({ have: projBuilt(w, 'lighthouse') ? 1 : 0, want: 1 }), reward: { coins: 100, points: 40 }, need: w => w.has('boats') },
  { id: 'wise', name: 'A wise city', rank: 4, text: 'Learn a hundred technologies.', prog: w => ({ have: Object.keys(w.tech.known).length, want: 100 }), reward: { points: 150, coins: 150 } },
  { id: 'throng', name: 'A city of crowds', rank: 5, text: 'Reach three thousand people.', prog: w => ({ have: w.pop, want: 3000 }), reward: { coins: 300, mood: 4 } }
];
const AMBITION_SHOW = 4;

function ranksState(w) {
  if (w.ranks) return w.ranks;
  const R = w.ranks = { top: rankIndex(w.pop), hist: [], done: {}, renown: 0, fest: -99, last: null };
  if (w.pop >= RANKS[2].pop) for (const a of AMBITIONS) if (ambitionAvailable(w, a)) { const p = a.prog(w); if (p.have >= p.want) R.done[a.id] = { day: w.day, year: w.year, before: true } }       // a world that is already grown (an older save) starts with what it has already achieved, without the prizes
  return R;
}
const rankNow = w => RANKS[rankIndex(w.pop)];
const renownMul = w => w.ranks ? 1 + Math.min(0.4, 0.04 * w.ranks.renown) : 1;
const ambitionAvailable = (w, a) => ranksState(w).top >= a.rank && (!a.need || a.need(w));
const ambitionList = w => { const R = ranksState(w); return AMBITIONS.filter(a => !R.done[a.id] && ambitionAvailable(w, a)).slice(0, AMBITION_SHOW) };
function rewardText(w, r, ui) {
  const tr = ui ? (s, a) => i18n(s, a) : (s, a) => s.replace(/\{(\w+)\}/g, (m, k) => a[k]), bits = [];
  if (r.coins) bits.push(w.has('coinage') ? tr('{n} coins', { n: r.coins }) : tr('{n} stone', { n: Math.round(r.coins / 2) })); if (r.stone) bits.push(tr('{n} stone', { n: r.stone })); if (r.wood) bits.push(tr('{n} firewood', { n: r.wood })); if (r.points) bits.push(tr('{n} research points', { n: r.points }));
  if (r.feast) bits.push(tr('a feast', {})); if (r.mood) bits.push(tr('a lift in mood', {}));
  return bits.length ? tr('{list} and renown that draws newcomers', { list: bits.join(', ') }) : tr('renown that draws newcomers', {});
}
function giveReward(w, r) {
  if (r.coins) { if (w.has('coinage') && w.econ) treasuryIn(w, 'other', r.coins); else w.stock.stone = Math.min(w.capOf('stone'), w.stock.stone + Math.round(r.coins / 2)) }
  if (r.stone) w.stock.stone = Math.min(w.capOf('stone'), w.stock.stone + r.stone); if (r.wood) w.stock.wood = Math.min(w.capOf('wood'), w.stock.wood + r.wood);
  if (r.points && w.tech) w.tech.points += r.points * lumpFx(w.tech.focus && TECHS[w.tech.focus] ? TECHS[w.tech.focus].age : villageAge(w)); if (r.feast) w.forceFeast = true;
  if (r.mood) for (const v of w.vills) if (v.alive) v.mood = Math.min(100, v.mood + r.mood);
}

/* the day: a rank reached is celebrated once; an ambition met is won once */
function ranksDay(w) {
  const R = ranksState(w), k = rankIndex(w.pop);
  while (R.top < k) {
    R.top++; const rk = RANKS[R.top]; R.hist.push({ rank: rk.id, day: w.day, year: w.year }); R.last = { kind: 'rank', id: rk.id, day: w.day };
    if (R.top >= 2) { const g = rk.gift || {}; giveReward(w, g); if (R.top >= 3 && w.day - R.fest > 8) { w.forceFeast = true; R.fest = w.day } }
    const gifts = rk.gift ? Object.keys(rk.gift).length ? ` The neighbours send a gift: ${rewardText(w, { ...rk.gift }).replace(/ and renown that draws newcomers$/, '')}.` : '' : '';
    w.emit('rank', `The settlement is now a ${rk.name.toLowerCase()}: ${rk.line}.${R.top >= 3 ? ' A feast is held.' : ''}${gifts}`, { rank: rk.id, pop: w.pop });
  }
  for (const a of ambitionList(w)) {
    const p = a.prog(w); if (p.have < p.want) continue;
    R.done[a.id] = { day: w.day, year: w.year }; R.renown++; giveReward(w, a.reward); R.last = { kind: 'ambition', id: a.id, day: w.day };
    w.emit('rank', `Ambition won: ${a.name}. ${a.text.replace(/\.$/, '')}, and the village gets ${rewardText(w, a.reward)}.`, { ambition: a.id });
  }
}
/* what the Rank card shows */
function ranksView(w) {
  const R = ranksState(w), k = rankIndex(w.pop), nx = RANKS[k + 1] || null;
  return { rank: RANKS[k], next: nx, toNext: nx ? nx.pop - w.pop : 0, frac: nx ? clamp((w.pop - RANKS[k].pop) / (nx.pop - RANKS[k].pop), 0, 1) : 1, renown: R.renown, hist: R.hist.slice(-6),
    ambitions: ambitionList(w).map(a => { const p = a.prog(w); return { id: a.id, name: a.name, text: a.text, have: Math.min(p.have, p.want), want: p.want, reward: rewardText(w, a.reward, true) } }),
    done: AMBITIONS.filter(a => R.done[a.id]).map(a => ({ id: a.id, name: a.name, day: R.done[a.id].day, year: R.done[a.id].year })), last: R.last, total: AMBITIONS.length };
}
