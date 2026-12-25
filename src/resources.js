/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   resources.js (v0.37): one place that says what each resource is for, how
   much is wanted now, which way the store is moving and why it may be short.
   A data table (RESOURCES) plus resourceInfo(w, id); the side panel reads it,
   so a new resource later (iron, cloth, salt) is one more row, not new UI.
   Pure: no page access, no random numbers.
   ========================================================================== */
const RESOURCES = {
  food: { name: 'Food', col: '#e0a458', want: w => resourceTargets(w).tgt.food, use: 'eaten every day; stores spoil a little', subs: 'farms, fishing, hunting, trade' },
  wood: { name: 'Wood', col: '#a8743c', want: w => w.season === 3 ? winterWood(w) * Math.max(1, CFG.DPS - w.seasonDay + 1) : fuelWant(w, [0.2, 0.5, 1][w.season] || 1), use: 'houses, boats, and firewood all winter', subs: 'coal, better hearths, timber by boat' },
  stone: { name: 'Stone', col: '#9aa3ab', want: w => resourceTargets(w).tgt.stone * 0.5, use: 'walls, roads, quays and great works', subs: 'salvage from old buildings, deep rock, trade' },
  metal: { name: 'Metal', col: '#8aa0b8', want: w => metalWant(w), use: 'power stations, foundries and steel homes', subs: 'salvage from old buildings' },
  fuel: { name: 'Coal', col: '#7d7a86', want: w => Math.round(heatNeed(w) * CFG.DPS * (ENERGY.share.coal + ENERGY.share.peat)), use: 'winter heat (coal and peat, counted as firewood-equivalents); wood covers the rest', subs: 'wood, power stations' }
};
/* v0.42: what a store holds. 'fuel' (shown as Coal since v0.58, #421) is the coal and peat in the stores in firewood-equivalents (the heat they give); metal and the others are plain stocks. */
function stockOf(w, id) { if (id === 'fuel') { const E = EN(w); return Math.round(E.coal.stock * ENERGY.heat.coal + E.peat.stock * ENERGY.heat.peat) } return w.stock[id] || 0 }
const resShown = (w, id) => id === 'metal' ? w.has('ironwork') : id === 'fuel' ? w.has('mining') || stockOf(w, 'fuel') >= 5 : true;
/* net change per day over the last two samples of the stock series (they are 4 days apart) */
function resourceTrend(w, id) {
  const a = w.stats && w.stats.s && w.stats.s[id]; if (!a || a.length < 2) return 0;
  return (a[a.length - 1] - a[a.length - 2]) / (w.stats.every || 4);
}
/* the short form for the card's notice line (the full text stays in the sheet): what is left in the ground and, when wood is not the only heat, the shares */
function fuelShort(w) {
  const sh = heatShares(w), bits = []; for (const k of ['coal', 'peat']) { const d = depositInfo(w).find(x => x.id === k); if (d && d.total) bits.push(`${k} left ${Math.round(100 * d.left / d.total)}%`) }
  const mix = [sh.wood < 100 && sh.wood + '% wood', sh.coal && sh.coal + '% coal', sh.peat && sh.peat + '% peat', sh.elec && sh.elec + '% power'].filter(Boolean).join(', ');
  return [mix, bits.join(', ')].filter(Boolean).join('; ');
}
function resourceInfo(w, id) {
  const R = RESOURCES[id], have = stockOf(w, id), want = R.want(w), r = want > 0 ? have / want : 1, trend = resourceTrend(w, id);
  const state = r >= 1 ? 'ok' : r >= 0.6 ? 'watch' : 'short'; let note = ''; const days = LEDGER_KEYS.includes(id) ? daysLeft(w, id) : null;
  if (id === 'wood') {
    const per = winterWood(w), save = Math.round((1 - fuelFx(w)) * 100), t = w.timber;
    note = `A winter burns about ${per} a day (${per * CFG.DPS} in all)` + (save ? `, ${save}% saved by technology` : '') + (t && t.runs ? `; boats have fetched ${t.wood}` : '') + (state !== 'ok' && t && t.why ? `; no timber run: ${t.why}` : '') + '. ' + energyText(w);
  } else if (id === 'stone') {
    note = depositText(w, 'stone') + (w.energy && w.energy.runs ? ` Boats have fetched ${w.energy.ran} from far shores.` : '');
    { const E = EN(w); if (E.salv && E.salv.n) note += ` Old buildings have given back ${E.salv.stone} stone and ${E.salv.wood} wood.`; if (E.deepOut) note += ` ${Math.round(E.deepOut)} stone has come out of the deep rock, which is slow work and never runs out.` }
    for (const k of ['coal', 'oil', 'peat', 'gas', 'clay', 'iron']) { const t = depositText(w, k); if (t) note += ' ' + t }
  } else if (id === 'metal') { const E = EN(w); note = `Ore left in the ground: ${Math.round(E.iron.left)} (${Math.round(E.iron.stock || 0)} dug, waiting for the smelter). ${foundryCount(w)} foundr${foundryCount(w) === 1 ? 'y' : 'ies'}${E.smelt ? `; ${E.smelt.toFixed(1)} smelted a day` : E.smeltWhy ? '; smelting stopped: ' + E.smeltWhy : ''}. Made so far ${Math.round(E.metalMade || 0)}, used ${Math.round(E.metalUsed || 0)}; when it is short, new iron things cost extra stone.`
  } else if (id === 'fuel') note = energyText(w) + ` ${depositText(w, 'coal')} ${depositText(w, 'peat')}`.trimEnd()
  else if (id === 'food') note = `${Math.round(w.pop * 0.85)} eaten a day; ${farmLadderText(w)}`;
  if (days != null && days < 60) { const n = Math.max(1, Math.round(days)); note = `About ${n} day${n === 1 ? '' : 's'} left at the current rate. ` + note }
  if ((id === 'wood' || id === 'stone') && transportLevel(w) > 0) note += ' ' + transportText(w);
  return { id, name: R.name, col: R.col, have, want, state, trend, note, days, use: R.use, subs: R.subs };
}

/* ==========================================================================
   v0.40 the farming ladder: what the technologies add up to for a harvest, step by step, and the next step.
   Reads the same factors the farmers use (crop rotation, the heavy plough, and the "farm" effects of the other techs); it changes nothing.
   Soil tiredness (each field's fertility), the weather and hardship are separate and shown beside it.
   ========================================================================== */
const FARM_STEPS = ['rotation', 'plow', 'crop3', 'agronomy', 'fertilizer', 'mechfarm', 'hybrids', 'greenrev'];
const FARM_STEP_NAME = { rotation: 'crop rotation', plow: 'the heavy plough', crop3: 'the three-field system', agronomy: 'selective breeding', fertilizer: 'fertilizer', mechfarm: 'machines in the fields', hybrids: 'hybrid crops', greenrev: 'the green revolution' };
function farmMult(w, extra) {
  const has = id => !!w.tech.known[id] || id === extra; let fx = 0;
  for (const id in TECHS) if (TECHS[id].fx && TECHS[id].fx.farm && (has(id))) fx += TECHS[id].fx.farm;
  return (has('rotation') ? 1.25 : 1) * (has('plow') ? 1.25 : 1) * (1 + fx);
}
function farmLadder(w) {
  const now = farmMult(w), done = FARM_STEPS.filter(id => w.tech.known[id]), next = FARM_STEPS.find(id => !w.tech.known[id]) || null;
  const nextGain = next ? farmMult(w, next) / now - 1 : 0, fields = w.of('farm'), fert = fields.length ? fields.reduce((a, b) => a + (b.fert ?? 1), 0) / fields.length : 1;
  const per = Math.round(CFG.FARM_YIELD * now * fert * (w.settings.survival ? 0.75 : 1) * hardOf(w).crop);
  return { mult: now, done, next, nextName: next ? FARM_STEP_NAME[next] : '', nextGain, fert, per, steps: FARM_STEPS.map(id => ({ id, name: FARM_STEP_NAME[id], known: !!w.tech.known[id] })) };
}
function farmLadderText(w) {
  const L = farmLadder(w), now = `Technology multiplies a harvest by ${L.mult.toFixed(2)}`, soil = L.fert < 0.9 ? ` The soil is ${Math.round((1 - L.fert) * 100)}% tired.` : '';
  return `${now}; an average field gives about ${L.per} food. ` + (L.next ? `Next: ${L.nextName} (about ${Math.round(L.nextGain * 100)}% more).` : 'The ladder is complete.') + soil;
}
