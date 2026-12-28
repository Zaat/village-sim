/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   history.js — the village chronicle and what it teaches. Hard events
   (famine, fire, storms, fever, wolves, hard winters, crime waves) leave a
   LESSON that grows with each blow and fades slowly, and a library helps it
   last. Lessons change what the village prepares for: deeper food reserves,
   fire watch, healers, firewood stacks, research priorities, defence. The
   chronicle also keeps the village's milestones for the history card.
   ========================================================================== */
const LESSONS = {
  famine: { name: 'Famine', teaches: 'keep deeper food reserves and plant more fields' },
  fire: { name: 'Fire', teaches: 'keep a fire watch, so fewer blazes take hold' },
  storm: { name: 'Storms', teaches: 'shelter the young crops, so storms flatten fewer fields' },
  fever: { name: 'Fever', teaches: 'tend the sick early, so outbreaks come milder and rarer' },
  wolves: { name: 'Wolves', teaches: 'stay ready: the village leans toward a watch and stronger walls' },
  cold: { name: 'Hard winters', teaches: 'stack far more firewood before winter' },
  crime: { name: 'Crime', teaches: 'take law and order more seriously' },
  tornado: { late: 1, name: 'Tornadoes', teaches: 'go to cover at the first dark funnel' },
  quake: { late: 1, name: 'Earthquakes', teaches: 'keep clear of walls when the ground shakes' },
  flood: { late: 1, name: 'Floods', teaches: 'leave the low ground early' },
  raids: { name: 'Raids', teaches: 'keep a watch on the dock and stand ready to defend the village' }
};
const LESSON_STEPS = [0.3, 0.55, 0.8];
const CHRON_KINDS = new Set(['regime', 'outpost', 'bridge', 'feud', 'techloss', 'diplomacy', 'voyage', 'discovery', 'era', 'project', 'election', 'lesson', 'event', 'cold', 'faction', 'concern', 'livelihood', 'war', 'culture', 'space']);
function initHistory(w) { const ks = Object.keys(LESSONS).filter(k => !LESSONS[k].late); w.chron = { lessons: Object.fromEntries(ks.map(k => [k, 0])), noted: Object.fromEntries(ks.map(k => [k, 0])), events: [] } }
const lesson = (w, k) => (w.chron ? w.chron.lessons[k] || 0 : 0);
function chronicle(w, kind, text) {
  const C = w.chron; if (!C || !text) return;
  C.events.unshift({ day: w.day, year: w.year, kind, text }); if (C.events.length > 40) C.events.pop();
}
/* each blow teaches a little; a lesson that has grown past a step is announced once */
function learn(w, k, amt) {
  const C = w.chron; if (!C || !LESSONS[k]) return; if (C.lessons[k] === undefined) C.lessons[k] = C.noted[k] = 0;       // v0.60: lessons of late (disasters) appear with the first one
  C.lessons[k] = Math.min(1, C.lessons[k] + amt);
  const lvl = LESSON_STEPS.filter(s => C.lessons[k] >= s).length;
  if (lvl > C.noted[k]) {
    C.noted[k] = lvl;
    w.emit('lesson', `${['', 'The village is learning', 'The village has learned', 'The village has learned hard'][lvl]} from ${LESSONS[k].name.toLowerCase()}: ${LESSONS[k].teaches}.`, { k, lvl });
    if (lvl === 2 && (k === 'wolves' || k === 'crime')) { const pk = k === 'wolves' ? 'defense' : 'law'; w.gov.policy[pk] = Math.max(w.gov.policy[pk], 0.5) }    // the council tightens policy; opinions are left to the villagers
  }
}
/* called from World.emit and World.kill */
/* tales (v0.36): every event is scored by how rare it is for its kind; the best few are kept for the end screen, so the story told is the odd one, not the daily one */
const TALE_BASE = { regime: 3, war: 3, feud: 2, faction: 2, discovery: 3, voyage: 3, era: 3, project: 2.5, outpost: 2.5, bridge: 2, election: 1, event: 1.5, death: 0.6, birth: 0.3, holiday: 1, lesson: 1, livelihood: 1.5, culture: 1.5, space: 3, techloss: 3, diplomacy: 1.5, cold: 1, expedition: 2, terraform: 2.5, wolfslain: 2, crime: 0.8, group: 1.2 };
const TALE_ODD = /\b(last|first|never|coup|stole|banish|fled|burn|fire|famine|storm|wolf|wolves|lost at sea|rival|duel|feud|revolt|secede|strike|prophe|miracle|twin|oldest|mended|refus)/i;
function taleNote(w, type, text, data) {
  const C = w.chron, base = TALE_BASE[type]; if (!C || !text || !base) return; const seen = C.seen || (C.seen = {}), n = seen[type] = (seen[type] || 0) + 1, tales = C.tales || (C.tales = []);
  const score = base / (1 + 0.5 * (n - 1)) + (TALE_ODD.test(text) ? 1 : 0) + (n === 1 ? 1.5 : 0); if (score < 1.2) return;
  tales.push({ day: w.day, year: w.year, kind: type, text, score: +score.toFixed(2) });
  if (tales.length > 90) { let lo = 0; for (let i = 1; i < tales.length; i++) if (tales[i].score < tales[lo].score) lo = i; tales.splice(lo, 1) }
}
function topTales(w, n) { const t = (w.chron && w.chron.tales) || []; return t.slice().sort((a, b) => b.score - a.score || a.day - b.day).slice(0, n || 6).sort((a, b) => a.day - b.day) }
function noteEvent(w, type, text, data) {
  if (!w.chron) return; taleNote(w, type, text, data);
  if (type === 'event' && data && data.kind) {
    const k = data.kind;
    if (k === 'fire') learn(w, 'fire', 0.25); else if (k === 'storm') learn(w, 'storm', 0.2); else if (k === 'fever') learn(w, 'fever', 0.04 + 0.0015 * (data.sick || 0));
    else if (k === 'wolves') learn(w, 'wolves', 0.05); else if (k === 'harsh') learn(w, 'cold', 0.1); else if (k === 'drought') learn(w, 'famine', 0.06);
    if (k !== 'newcomers') chronicle(w, 'event', text);
  } else if (type === 'cold') { learn(w, 'cold', 0.2); chronicle(w, 'cold', text) }
  else if (CHRON_KINDS.has(type) && type !== 'event') chronicle(w, type, text);
  else if (type === 'death' && data) {
    const why = data.why;
    if (why === 'starved') { learn(w, 'famine', 0.05); for (const v of w.vills) if (v.isAdult()) experience(v, 'hunger', 0.25); const C = w.chron; if (!C.lastFamine || w.day - C.lastFamine > 20) { C.lastFamine = w.day; statCount(w, 'famine', 1, 'Famine'); chronicle(w, 'event', `Famine: ${fullName(data.v)} starved. Food has run short.`) } }
    else if (why === 'froze to death') learn(w, 'cold', 0.07); else if (why === 'was killed by a wolf') learn(w, 'wolves', 0.04); else if (why === 'succumbed to the fever') learn(w, 'fever', 0.02);
  }
}
/* v0.44: the autopsy. When a year ends with the village a quarter smaller than it began (from 30 people up), the council reads the year's own books: which cause took the most people (old age
   and the sea teach nothing), and how many simply left. The worst preventable cause becomes a standing lesson (one full step: it changes what the council prepares for, as every lesson does).
   The record is kept in w.chron.autopsies (the last 6) and the chronicle; the end screen and the chronicle read it. */
const AUTOPSY = { drop: 0.25, minPop: 30, step: 0.32, teach: { starved: 'famine', cold: 'cold', wolf: 'wolves', fever: 'fever', plague: 'fever', sickness: 'fever', fight: 'raids' } };
function autopsyYear(w) {
  const C = w.chron; if (!C) return null; const prev = C.popStart, y = w.year - 1; C.popStart = w.pop;
  if (!prev || prev < AUTOPSY.minPop || w.pop > prev * (1 - AUTOPSY.drop) || y < 1) return null;
  const D = w.dyr[y] || {}, kinds = Object.keys(DEATH_KINDS).filter(k => k !== 'age' && k !== 'sea' && (D[k] || 0) > 0).sort((a, b) => D[b] - D[a]);
  const S = typeof ST === 'function' ? ST(w) : null, left = S && S.ev && S.ev.left && S.ev.left.y ? S.ev.left.y[y - 1] || 0 : 0, died = Object.keys(DEATH_KINDS).reduce((a, k) => a + (D[k] || 0), 0);
  const top = kinds[0] || null, lessonKey = top ? AUTOPSY.teach[top] : null;
  const rec = { year: y, from: prev, to: w.pop, died, left, top, lesson: lessonKey };
  (C.autopsies || (C.autopsies = [])).push(rec); if (C.autopsies.length > 6) C.autopsies.shift();
  const loss = prev - w.pop, why = top ? `${D[top]} of the ${died} deaths were from ${DEATH_KINDS[top].label.toLowerCase()}` : `${died} died`, gone = left ? `, and ${left} left` : '';
  const text = `Autopsy of year ${y}: the village fell from ${prev} to ${w.pop} (${loss} fewer); ${why}${gone}.` + (lessonKey ? ` The council writes it down: ${LESSONS[lessonKey].teaches}.` : '');
  w.emit('lesson', text, { k: lessonKey, autopsy: true });       // the chronicle takes every 'lesson' event
  if (lessonKey) learn(w, lessonKey, AUTOPSY.step);
  return rec;
}
function historyDay(w) {
  const C = w.chron; if (!C) return; const keep = projBuilt(w, 'library') ? 0.995 : 0.99;       // a library keeps lessons alive
  if ((w.day - 1) % (CFG.DPS * 4) === 0) { try { autopsyYear(w) } catch (e) { w.fault('autopsy', e) } }
  for (const k in C.lessons) { C.lessons[k] *= keep; if (C.lessons[k] < 0.02) { C.lessons[k] = 0; C.noted[k] = 0 } else C.noted[k] = Math.min(C.noted[k], LESSON_STEPS.filter(s => C.lessons[k] >= s - 0.1).length) }
}
/* what the village has learned adds to how badly it wants a discovery */
function lessonNeed(w, id) {
  const L = k => lesson(w, k);
  return ({ granary: 0.4 * L('famine'), rotation: 0.4 * L('famine'), nets: 0.25 * L('famine'), masonry: 0.3 * L('fire'), carpentry: 0.15 * L('storm'), medicine: 0.45 * L('fever'), watchtowers: 0.4 * L('wolves') + 0.35 * L('raids'), ironwork: 0.15 * L('wolves') + 0.2 * L('raids'), forestry: 0.3 * L('cold'), tools: 0.1 * L('cold') })[id] || 0;
}

/* ---- causes of death (v0.32): every death is logged with a plain cause, the year and the age group, so the player can see what is killing people ---- */
const DEATH_KINDS = {
  age: { label: 'Old age', col: '#9aa5ae', tip: 'A natural end. Better health care and food let people live longer.' },
  starved: { label: 'Hunger', col: '#e0a458', tip: 'Build more farms and storehouses, keep a larger food reserve, send hands to the fields.' },
  cold: { label: 'Cold', col: '#6a8fd0', tip: 'Stock firewood before winter and build enough warm homes; warmer clothes and fuel tech help.' },
  wolf: { label: 'Wolves and bears', col: '#b8896a', tip: 'Raise the watch, hunt the packs and keep children close to the village.' },
  fever: { label: 'Fever season', col: '#c678dd', tip: 'Medicine and clean water cut the seasonal fevers; keep stores of food so weak people can recover.' },
  plague: { label: 'Plague', col: '#a64fb0', tip: 'Quarantine and medicine slow a plague; a council that acts early loses far fewer people.' },
  sickness: { label: 'Everyday illness', col: '#d89ae0', tip: 'Ordinary sickness and accidents among the crowd; health technology, medicine and good food bring it down.' },
  disaster: { label: 'Disasters', col: '#e06c75', tip: 'Stone buildings stand up to the wind far better than wood, and a warning gives people time to take shelter.' },
  sea: { label: 'The sea', col: '#4fa3c7', tip: 'Fewer voyages in storm seasons and better ships and navigation.' },
  fight: { label: 'Fighting', col: '#e07a6a', tip: 'Raids, war and unrest: soldiers, watchtowers, treaties and a calmer council.' }
};
function deathKey(why) {
  return /tornado|meteor|earthquake|flood/.test(why) ? 'disaster' : /everyday illness/.test(why) ? 'sickness' : /old age/.test(why) ? 'age' : /starv/.test(why) ? 'starved' : /froze/.test(why) ? 'cold' : /wolf|bear/.test(why) ? 'wolf' : /fever|plague|sick/.test(why) ? 'fever' : /sea/.test(why) ? 'sea' : /raid|battle|unrest/.test(why) ? 'fight' : 'age';
}
/* v0.40: the all-time column is summed from the same per-year tally as "this year" and "last year", so a row can never read 0 in all while it has deaths this year. (It used to re-read the raw cause text, which files the crowd's ordinary illness under "Fever season".) Saves with no yearly tally fall back to the raw text. */
function deathTotals(w) {
  const all = {}; let n = 0;
  for (const y in w.dyr) for (const k in DEATH_KINDS) { const c = w.dyr[y][k] || 0; if (c) { all[k] = (all[k] || 0) + c; n += c } }
  if (n) return all;
  for (const why in w.causes) { const k = deathKey(why); all[k] = (all[k] || 0) + w.causes[why] } return all;
}
function noteDeath(w, v, why) {
  let k = deathKey(why); if (k === 'fever' && v && v.plague) k = 'plague'; const y = w.year, g = v.isChild() ? 'child' : v.isElder() ? 'elder' : 'adult';
  const Y = (w.dyr[y] = w.dyr[y] || {}); Y[k] = (Y[k] || 0) + 1; Y[g] = (Y[g] || 0) + 1;
  w.dlog.unshift({ day: w.day, name: v.name, age: Math.floor(v.age * CFG.LIFE_BASE / (CFG.DPS * 4)), k, g, why: String(why || '').slice(0, 60) }); if (w.dlog.length > 60) w.dlog.length = 60;
}
