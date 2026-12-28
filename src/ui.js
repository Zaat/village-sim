/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   ui.js — input, panels, settings, the optional Claude counsel, main loop.
   ========================================================================== */
const $ = id => document.getElementById(id);
let world = null, selected = null, speed = 10, follow = false, selSeen = null;
/* v0.39.1 layout modes: Docked (map and side panel), Overlay (the map fills the screen, the panels float), Clean (only the essentials). Remembered per device; Docked is the default. */
const LAYOUTS = ['docked', 'clean'], LAYOUT_NAME = { docked: 'Docked', clean: 'Clean' };
let layout = 'docked'; try { const v = localStorage.getItem('villagesim.layout'); if (LAYOUTS.includes(v)) layout = v } catch (e) { }
function setLayout(m, quiet) {
  if (!LAYOUTS.includes(m)) m = 'docked'; layout = m; document.body.dataset.layout = m;
  try { localStorage.setItem('villagesim.layout', m) } catch (e) { }
  const sel = $('set_layout'); if (sel) sel.value = m;
  if (typeof resizeRender === 'function') { resizeRender(); if (typeof clampCam === 'function') clampCam() }
  if (!quiet && typeof puNote === 'function') puNote('Layout: ' + LAYOUT_NAME[m] + (m === 'clean' ? ' (press L or use the corner button to leave)' : ''));
}
function cycleLayout() { setLayout(LAYOUTS[(LAYOUTS.indexOf(layout) + 1) % LAYOUTS.length]) }
const keys = {};
const ROLE_COL = { farmer: '#d8b84a', woodcutter: '#b0562a', miner: '#8a929a', builder: '#e8a03a', hunter: '#3f7d4a', fisher: '#4aa3d8' };
/* panels redraw only when their content actually changed, which stops needless reflow and flicker */
(function () {
  const desc = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
  for (const id of ['statCard', 'techCard', 'econCard', 'treasuryCard', 'rankCard', 'livCard', 'projCard', 'chronCard', 'neighCard', 'warCard', 'cityCard', 'cultCard', 'deathCard', 'harbourCard', 'discCard', 'regimeCard', 'councilCard', 'groupCard', 'talkCard', 'nowCard', 'feedCard', 'yearsCard', 'sel', 'diagBody', 'mindLog']) {
    const el = document.getElementById(id); if (!el) continue;
    Object.defineProperty(el, 'innerHTML', { configurable: true, get() { return desc.get.call(this) }, set(v) { if (this._h !== v) { this._h = v; desc.set.call(this, v) } } });
  }
})();
const escapeHtml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- Claude counsel (OFF by default) ----------
   The village runs entirely on rules. When this is on, the council and its courts
   hand Claude a concrete list of options (pass a motion, pick a remedy for a crime
   wave, choose a sentence). Claude picks one, informed by each member's personality
   and opinions, the village's state and what worked before, and writes the debate.
   The answer is validated: an unknown choice is ignored and the rules decide. */
const MIND = { on: false, sample: null, ready: false, canRetry: false, busy: false, backoff: 0, count: 0, MAX: 40, entries: [] };
const mindMsg = t => { $('mindStatus').textContent = t };
function mindUI() {
  $('mindLabel').textContent = MIND.on ? 'On — Claude deliberates council decisions' : 'Off — uses your Claude usage when on';
  $('mindToggle').checked = MIND.on; $('mindToggle').disabled = !MIND.ready && !MIND.canRetry;
  $('mindRetry').style.display = MIND.canRetry ? '' : 'none';
}
async function mindInit() {
  try { MIND.sample = (typeof claude !== 'undefined' && claude.use) ? await claude.use('sample') : null } catch (e) { MIND.sample = null }
  MIND.ready = !!MIND.sample;
  if (MIND.ready) mindMsg('Off by default. When on, Claude chooses between options the simulation offers the council and courts (up to ' + MIND.MAX + ' per session). It asks your permission the first time.');
  else if (typeof claude === 'undefined') mindMsg('Not available here: this works on the published page, where the page can call Claude.');
  else { MIND.canRetry = true; mindMsg('This page could not reach Claude yet. Click "Request permission again", or reload the page and allow access when asked.') }
  mindUI();
}
async function mindProbe() {
  if (!MIND.sample) {
    try { MIND.sample = (typeof claude !== 'undefined' && claude.use) ? await claude.use('sample') : null } catch (e) { MIND.sample = null }
    MIND.ready = !!MIND.sample;
    if (!MIND.sample) { MIND.canRetry = true; mindMsg('Claude is still not reachable from this page. Reload the page and choose Allow when the permission prompt appears.'); mindUI(); return false }
  }
  mindMsg('Requesting permission… look for a prompt from Claude and choose Allow.'); MIND.canRetry = false; mindUI();
  try { await MIND.sample('Reply with exactly one word: ready', { modelTier: 'quick', cache: false }); return true }
  catch (e) {
    MIND.canRetry = true; const code = e && e.code;
    if (code === 'not_granted') mindMsg('Permission was not granted. Click "Request permission again" and choose Allow. If no prompt appears, reload the page and try once more.');
    else if (code === 'rate_limited') { MIND.backoff = Date.now() + 120000; mindMsg('Claude is rate limited right now. Try again in a couple of minutes.') }
    else mindMsg('Could not reach Claude (' + (code || 'error') + (e && e.message ? ': ' + String(e.message).slice(0, 120) : '') + '). You can try again.');
    mindUI(); return false;
  }
}
async function mindEnable() {
  const ok = await mindProbe(); MIND.on = ok; MIND.canRetry = !ok; MIND.ready = MIND.ready || ok; mindUI();
  if (ok) mindMsg('On · ' + MIND.count + '/' + MIND.MAX + ' deliberations used. Turn the switch off any time to stop all Claude calls; the rules take over.');
}
const mindApi = {
  ready: () => MIND.on && !!MIND.sample && !MIND.busy && Date.now() >= MIND.backoff && MIND.count < MIND.MAX,
  ask: req => askCounsel(req),
};
function parseJson(text) { const m = String(text || '').match(/\{[\s\S]*\}/); if (!m) return null; try { return JSON.parse(m[0]) } catch (e) { return null } }
async function askCounsel(req) {
  MIND.busy = true; MIND.count++; mindMsg('The council is deliberating with Claude… (' + MIND.count + '/' + MIND.MAX + ')');
  const names = req.members.map(m => m.name), f = x => (x >= 0 ? '+' : '') + x.toFixed(1);
  const prompt = `You are the deliberative mind of a small village council in a simulation. Decide what the council actually does, in character, from the members' personalities and opinions.\n\nSituation: ${req.topic}\n\nVillage: ${req.state}\n\nCouncil members:\n${req.members.map(m => `- ${m.name} (${m.title}; ${m.traits}${m.group ? '; belongs to ' + m.group : ''}) opinions on a -1..+1 scale: growth ${f(m.op.growth)}, leisure ${f(m.op.labor)}, strict law ${f(m.op.law)}, watch/defense ${f(m.op.defense)}, higher taxes ${f(m.op.tax || 0)}`).join('\n')}\n\nEarlier decisions and how they turned out:\n${req.history.length ? req.history.join('\n') : '(none yet)'}\n\nOptions (choose exactly one id):\n${req.options.map(o => `- ${o.id}: ${o.text}`).join('\n')}\n\nReply with ONLY compact JSON in this form: {"choice":"<one option id>","speeches":[{"who":"<council member name>","line":"<under 25 words, in their voice>"}],"reason":"<one short sentence>"}. Give 2 to 4 speeches that reflect real disagreement where the members' views differ. Pick the option this particular group would most plausibly choose; do not invent options or names.`;
  try {
    const r = await Promise.race([MIND.sample(prompt, { modelTier: 'quick', cache: false }), new Promise((_, rej) => setTimeout(() => rej({ code: 'timeout' }), 30000))]);
    const j = parseJson(r.text); if (!j || typeof j.choice !== 'string') throw { code: 'bad_reply' };
    const speeches = (Array.isArray(j.speeches) ? j.speeches : []).filter(s => s && names.includes(s.who) && typeof s.line === 'string').slice(0, 4).map(s => ({ who: s.who, line: s.line.slice(0, 180) }));
    const chosen = req.options.find(o => o.id === j.choice);
    if (chosen) { MIND.entries.unshift({ day: world.day, topic: req.topic, choice: chosen.text, reason: String(j.reason || '').slice(0, 200), speeches }); if (MIND.entries.length > 8) MIND.entries.pop(); renderMind() }
    req.finish(j.choice, speeches, String(j.reason || '').slice(0, 200), 'claude');
    mindMsg('On · ' + MIND.count + '/' + MIND.MAX + ' deliberations used.');
  } catch (e) {
    const code = e && e.code; req.finish(req.default, [], '', 'rules');
    if (code === 'not_granted') { MIND.on = false; MIND.canRetry = true; mindMsg('Permission was withdrawn or denied, so the rules are deciding. Click "Request permission again" to allow it.'); mindUI() }
    else if (code === 'rate_limited') { MIND.backoff = Date.now() + 180000; mindMsg('Rate limited; the rules decide for a few minutes.') }
    else mindMsg('Claude did not return a usable answer (' + (code || 'error') + '); the rules decided this one.');
  } finally { MIND.busy = false }
}
function renderMind() { $('mindLog').innerHTML = MIND.entries.map(e => `<div>${ydTag(e.day)} ${escapeHtml(e.choice)}${e.reason ? `<small>${escapeHtml(e.reason)}</small>` : ''}${e.speeches.map(s => `<small><i>${escapeHtml(s.who)}:</i> “${escapeHtml(s.line)}”</small>`).join('')}</div>`).join('') }
$('mindToggle').addEventListener('change', async e => {
  if (e.target.checked) { e.target.disabled = true; await mindEnable(); e.target.disabled = false } else { MIND.on = false; mindMsg('Off. No Claude calls are being made; the rules decide.'); mindUI() }
});
$('mindRetry').addEventListener('click', () => mindEnable());

/* ---------- settings ---------- */
const SETTING_DEFAULTS = { survival: false, disasters: true, crime: true, raids: false, councilSelf: false };
function loadSettings() { let s = {}; try { s = JSON.parse(localStorage.getItem('villagesim.settings') || '{}') } catch (e) { } return { ...SETTING_DEFAULTS, ...s } }
function saveSettings() { try { localStorage.setItem('villagesim.settings', JSON.stringify(world.settings)) } catch (e) { } }
for (const k of Object.keys(SETTING_DEFAULTS)) $('set_' + k).addEventListener('change', e => { world.settings[k] = e.target.checked; saveSettings(); logAction(world, 'setting', k + ' ' + (e.target.checked ? 'on' : 'off')) });
$('set_hardship').addEventListener('change', e => {            // live change: noted in the chronicle so it never passes silently
  const v = +e.target.value; if (v === world.settings.hardship) return; world.settings.hardship = v; saveSettings(); lsSet('villagesim.hardship', String(v)); logAction(world, 'setting', 'hardship ' + HARD_NAMES[v]);
  world.emit('event', `The council notes that life feels ${['gentler', 'as it was', 'harsher'][v]} now (hardship set to ${HARDSHIP[v].name}).`, { kind: 'hardship' });
});

const OPEN_LEVELS = [{ name: 'Off', note: 'Research has limits: scholars, rising costs, and the inputs a technology needs.' }, { name: 'Relaxed', note: 'No input gates, twice the scholar capacity, slower cost growth.' }, { name: 'Unlimited', note: 'Every technology is open at once, cheap and fast; grant any at will.' }];
$('set_philosophy').innerHTML = Object.keys(PHILOSOPHIES).map(k => `<option value="${k}">${PHILOSOPHIES[k].name}</option>`).join('');
$('set_philosophy').addEventListener('change', e => {
  const v = e.target.value; if (v === world.settings.philosophy) return; world.settings.philosophy = v; saveSettings(); lsSet('villagesim.phil', v); logAction(world, 'setting', 'philosophy ' + v);
  world.emit('event', `The council turns its mind to a ${PHILOSOPHIES[v].name.toLowerCase()} way of learning. ${PHILOSOPHIES[v].hint}`, { kind: 'philosophy' });
});
$('set_open').addEventListener('change', e => {            // a sandbox switch: always noted in the chronicle and in the records
  const v = +e.target.value; if (v === (world.settings.openKnowledge || 0)) return; world.settings.openKnowledge = v; if (v) world.sandbox = true; saveSettings(); logAction(world, 'setting', 'open knowledge ' + v); lsSet('villagesim.open', String(v));
  world.emit('event', v ? `Sandbox: knowledge is now ${OPEN_LEVELS[v].name.toLowerCase()}. ${OPEN_LEVELS[v].note}` : 'Knowledge is bound by its limits again.', { kind: 'open' }); renderTech();
});

/* ---------- world lifecycle ---------- */
function adoptWorld(w) {
  try { $('mapnow').innerHTML = `<span>${MAP_TYPES[w.arch].label}</span> · ${CFG.W}×${CFG.H} · <span>seed</span> ${w.seed}. <span>${MAP_TYPES[w.arch].blurb}</span>` } catch (e) { }       // v0.57 (#382): each part on its own, so Spanish finds it
  if (tt) { tt = null; $('ttGo').disabled = false; $('ttCancel').disabled = true; $('ttSel').disabled = false }
  colGoHome(); if (!w.uid) w.uid = w.loadedFrom ? 'old-' + w.seed + '-' + CFG.W : rwNewUid(); world = w; world.seenFrom = w.day; world.spd = speed; world.mind = mindApi; selected = null; follow = false; R.terrKey = ''; renderWorldLine(); puWorld(); if (typeof sndWorld === 'function') sndWorld(w);
  world.listeners.push(followEvent);
  world.listeners.push(type => { if (type === 'season' && !tt && autosaveOn && $('autosave').checked) saveToStorage(false) });
  world.dbg.onFault = () => dbgPersist(world); world.profReset();
  for (const k of Object.keys(SETTING_DEFAULTS)) $('set_' + k).checked = !!world.settings[k]; $('set_hardship').value = String(world.settings.hardship == null ? 1 : world.settings.hardship); $('set_philosophy').value = world.settings.philosophy || 'balanced'; $('set_open').value = String(world.settings.openKnowledge || 0);
  R.cam.x = (world.cx + 1) * CFG.T; R.cam.y = (world.cy + 1) * CFG.T; R.cam.z = Math.max(1.4, Math.min(3, R.vw / 420)); clampCam(); concernsReset(); updateUI();
}
const MAP_SIZES = { compact: { dims: [200, 140], label: 'Compact', note: '200 × 140: quick and close' }, standard: { dims: [260, 180], label: 'Standard', note: '260 × 180: the usual world' }, large: { dims: [340, 236], label: 'Large', note: '340 × 236: room for far settlements' } };
const lsGet = (k, d) => { try { return localStorage.getItem(k) || d } catch (e) { return d } }, lsSet = (k, v) => { try { localStorage.setItem(k, v) } catch (e) { } };
function mapChoice() { const m = lsGet('villagesim.maptype', 'auto'); return MAP_TYPES[m] ? m : 'auto' }
function sizeChoice() { const m = lsGet('villagesim.mapsize', 'standard'); return MAP_SIZES[m] ? m : 'standard' }
/* island and archipelago worlds need sea around them for neighbours, so the compact size is not used for them */
function sizeFor(type, size) { return (size === 'compact' && (type === 'island' || type === 'archipelago')) ? 'standard' : size }
function newWorld(seed, opts) {
  if (world && world.day > 8 && !(opts && opts.noBackup)) { try { const w0 = world; savesPut('backup', 'Backup', listMeta(w0), JSON.stringify(serializeWorld(w0))).catch(() => { }) } catch (e) { } }       // v0.47 (#253): the village left behind is always kept as the Backup
  seed = seed >>> 0; const mc = (opts && opts.type) || mapChoice(), type = mc === 'auto' ? pickMapType(seed) : mc, size = sizeFor(type, (opts && opts.size) || sizeChoice());
  adoptWorld(new World(seed, newSettings(type, opts), MAP_SIZES[size].dims));
}
/* the settings a new world gets; "Check this world" uses the same, so that it describes the world Go makes (#366). a new world gets the newest land unless the caller asks for an older one; genV is never taken from the remembered settings (they hold whatever the last open world had) */
function newSettings(type, opts) {
  const set = { ...loadSettings(), hardship: (opts && opts.hardship != null) ? opts.hardship : +lsGet('villagesim.hardship', '1'), philosophy: (opts && opts.phil) || lsGet('villagesim.phil', 'balanced'), openKnowledge: (opts && opts.open != null) ? opts.open : +lsGet('villagesim.open', '0'), fade: true, map: type };
  const gv = opts && opts.genV != null ? +opts.genV || 1 : LAND_MAX; delete set.genV; if (gv > 1) set.genV = gv;       // no genV in the settings means Classic land
  return set;
}
/* ---- the new-world dialog ---- */
/* v0.44 (#217): a first estimate of how hard a world will be, from its settings and map (a rule of thumb, not a fitted model; the pace figures are from tools/probe_pace.js and probe_finals.js) */
function worldDifficulty(type, hard, open) {
  const set = loadSettings(), why = []; let sc = 0;
  if (hard === 0) { sc -= 2; why.push(i18n('gentle hardship')) } else if (hard === 2) { sc += 3; why.push(i18n('harsh hardship: thin harvests and cold winters')) }
  for (const [k, txt] of [['survival', 'survival rules on'], ['disasters', 'disasters on'], ['crime', 'crime on'], ['raids', 'raids on']]) if (set[k]) { sc += 1; why.push(i18n(txt)) }
  if (type === 'archipelago') { sc += 1; why.push(i18n('islands: boats are needed to reach anyone')) } else if (type === 'lakeland') { sc += 0.5; why.push(i18n('lakes: homes and farms need careful placing')) }
  if (open >= 1) { sc -= open === 1 ? 1.5 : 3; why.push(i18n('open knowledge: research is easier')) }
  const level = sc <= 0 ? 'Gentle' : sc <= 2 ? 'Moderate' : sc <= 4 ? 'Demanding' : 'Harsh';
  return { level, score: sc, why };
}
function worldDifficultyHtml(type, hard, open) {
  const d = worldDifficulty(type, hard, open);
  return `<b>${i18n('Difficulty')}: ${i18n(d.level)}</b> <span class="hint">${d.why.length ? '· ' + d.why.join(', ') : ''}</span>`;
}
/* v0.50 (#296): how fast research goes is for people who ask, so it sits under Advanced */
function researchPaceHtml() {
  return `<div class="hint" style="margin-top:10px">${i18n('Research pace: the first ages by about year 60, the Information Age by about year 108 and the last technologies about a century later with trade (about 160 years alone) for a town of 4,000. A town of 1,500 is about a third slower in the late ages.')}</div>`;
}
let nwType = 'auto', nwSize = 'standard', nwHard = 1, nwPhil = 'balanced', nwOpen_ = 0, nwLand = LAND_MAX;       // nwLand is not remembered: Classic is a choice for one old seed
function nwRender() { if ($('nw_traits')) $('nw_traits').textContent = ''; if ($('nw_diff')) $('nw_diff').innerHTML = worldDifficultyHtml(nwType, nwHard, nwOpen_); if ($('nw_pace')) $('nw_pace').innerHTML = researchPaceHtml();
  $('nw_types').innerHTML = [['auto', 'Auto', 'Chosen by the seed'], ...Object.keys(MAP_TYPES).map(k => [k, MAP_TYPES[k].label, MAP_TYPES[k].blurb])].map(([k, l, b]) => `<button data-t="${k}" class="${nwType === k ? 'sel' : ''}"><b>${l}</b><span>${b}</span></button>`).join('');
  $('nw_sizes').innerHTML = Object.keys(MAP_SIZES).map(k => `<button data-s="${k}" class="${nwSize === k ? 'sel' : ''}"><b>${MAP_SIZES[k].label}</b><span>${MAP_SIZES[k].note}</span></button>`).join('');
  $('nw_hard').innerHTML = HARDSHIP.map((h, i) => `<button data-h="${i}" class="${nwHard === i ? 'sel' : ''}"><b>${h.name}</b><span>${h.note}</span></button>`).join('');
  $('nw_phil').innerHTML = Object.keys(PHILOSOPHIES).map(k => `<button data-p="${k}" class="${nwPhil === k ? 'sel' : ''}"><b>${PHILOSOPHIES[k].name}</b><span>${PHILOSOPHIES[k].hint}</span></button>`).join('');
  $('nw_open').innerHTML = OPEN_LEVELS.map((h, i) => `<button data-o="${i}" class="${nwOpen_ === i ? 'sel' : ''}"><b>${h.name}</b><span>${h.note}</span></button>`).join('');
  $('nw_land').innerHTML = [[LAND_MAX, 'New'], [1, 'Classic']].map(([v, l]) => `<button data-l="${v}" class="${nwLand === v ? 'sel' : ''}"><b>${l}</b></button>`).join('');
  const eff = sizeFor(nwType === 'auto' ? 'x' : nwType, nwSize); $('nw_note').textContent = eff !== nwSize ? 'Island and archipelago worlds need sea around them, so they use the Standard size.' : nwSize === 'large' ? 'Large maps take more memory and a little more time per step; they suit settlements and long games.' : '';
}
function nwOpen() { if (drawerOpen()) toggleDrawer(false); { const bk = $('nw_backup'), w0 = typeof world !== 'undefined' ? world : null; bk.textContent = w0 && w0.day > 8 && !w0.over ? i18n('Your current village is kept first, under Saves… as Before this village.') : ''; bk.style.display = bk.textContent ? '' : 'none' } /* v0.49 (#286) */ nwType = mapChoice(); nwSize = sizeChoice(); nwHard = +lsGet('villagesim.hardship', '1'); nwPhil = lsGet('villagesim.phil', 'balanced'); nwOpen_ = +lsGet('villagesim.open', '0'); nwLand = LAND_MAX; nwSw = null; $('nw_seed').value = (Math.random() * 1e9) | 0; nwRender(); $('nw').style.display = 'flex'; $('nw_seed').focus(); $('nw_seed').select() }
function nwClose() { $('nw').style.display = 'none' }
$('restart').onclick = nwOpen; $('treeBtn').onclick = () => treeOpen(); $('nw_cancel').onclick = nwClose; $('nw').addEventListener('pointerdown', e => { if (e.target === $('nw')) nwClose() });
$('nw_dice').onclick = () => { $('nw_seed').value = (Math.random() * 1e9) | 0; $('nw_seed').focus(); $('nw_seed').select() };
$('nw_types').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { nwType = b.dataset.t; nwRender() } });
$('nw_hard').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { nwHard = +b.dataset.h; nwRender() } });
$('nw_phil').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { nwPhil = b.dataset.p; nwRender() } });
$('nw_open').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { nwOpen_ = +b.dataset.o; nwRender() } });
$('nw_land').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { nwLand = +b.dataset.l; nwRender() } });
$('nw_sizes').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { nwSize = b.dataset.s; nwRender() } });
$('nw_check').onclick = () => {
  const el = $('nw_traits'); el.textContent = 'Generating this world…'; setTimeout(() => {
    const keepW = CFG.W, keepH = CFG.H;       // v0.40: building a World sets the map size for everybody; the village on screen must keep its own
    try { const v = $('nw_seed').value.trim(), seed = (v === '' || isNaN(+v) ? 1 : +v) >>> 0, type = nwType === 'auto' ? pickMapType(seed) : nwType, size = sizeFor(type, nwSize), w = new World(seed, { ...newSettings(type, { hardship: nwHard, phil: nwPhil, open: nwOpen_, genV: nwLand }), ...(nwSw || {}) }, MAP_SIZES[size].dims);
      el.innerHTML = `<b><span>${MAP_TYPES[type].label}</span>, <span>${MAP_SIZES[size].label}</span>, <span>seed</span> ${seed}</b>` + worldTraits(w).map(([k, t]) => `<div><span style="color:#9fb4c8">${i18n(k)}:</span> ${escapeHtml(t)}</div>`).join('') } catch (e) { el.textContent = i18n('Could not check this world:') + ' ' + e.message }
    finally { CFG.W = keepW; CFG.H = keepH; R.terrKey = '' }
  }, 30) };
let nwSw = null;      // switches taken from a pasted world line, applied at Go
$('nw_seed').addEventListener('input', () => {
  $('nw_traits').textContent = ''; const raw = $('nw_seed').value; if (!/seed/i.test(raw)) return;       // a whole world line pasted into the seed box sets everything it names
  const p = parseWorldLine(raw); if (!p) return; $('nw_seed').value = String(p.seed); nwSw = p.switches || null;
  if (p.map && MAP_TYPES[p.map]) nwType = p.map; if (p.size && MAP_SIZES[p.size]) nwSize = p.size; if (p.hardship != null && p.hardship >= 0) nwHard = p.hardship; if (p.phil && PHILOSOPHIES[p.phil]) nwPhil = p.phil; if (p.open != null && p.open >= 0) nwOpen_ = p.open;
  nwLand = Math.min(p.genV || 1, LAND_MAX); if (nwLand === 1) $('nw_land').closest('details').open = true;       // a line without "terrain" is a Classic world; show the choice it set
  nwRender(); $('nw_traits').textContent = 'Taken from the pasted world line: seed, map, size and settings.';
});
$('nw_go').onclick = () => { const v = $('nw_seed').value.trim(); lsSet('villagesim.maptype', nwType); lsSet('villagesim.mapsize', nwSize); lsSet('villagesim.hardship', String(nwHard)); lsSet('villagesim.phil', nwPhil); lsSet('villagesim.open', String(nwOpen_)); if (nwSw) { try { localStorage.setItem('villagesim.settings', JSON.stringify({ ...loadSettings(), ...nwSw })) } catch (e) { } nwSw = null } nwClose(); replaceAsk(() => { newWorld(v === '' || isNaN(+v) ? (Math.random() * 1e9) | 0 : +v, { type: nwType, size: nwSize, hardship: nwHard, phil: nwPhil, open: nwOpen_, genV: nwLand }); camOpening() }) };
$('nw_seed').addEventListener('keydown', e => { if (e.key === 'Enter') $('nw_go').click(); e.stopPropagation() });

/* ---------- save & load ----------
   Autosave and "Save now" use this browser's storage; Export/Import use a file, which is the
   safe way to keep or move a village. Jobs in progress are not saved: after loading, villagers
   simply decide again. */
const SAVE_KEY = 'villagesim.save', META_KEY = 'villagesim.meta', BACKUP_KEY = 'villagesim.backup', BACKUP_META = 'villagesim.backupmeta';
let autosaveOn = true, DL = null;
(async () => { try { DL = (typeof claude !== 'undefined' && claude.use) ? await claude.use('downloads') : null } catch (e) { DL = null } })();
const seasonName = m => SEASONS[m.season];
const metaText = m => `Year ${m.year}, ${seasonName(m)}, day ${m.day} · ${m.pop} people · seed ${m.seed}`;
function saveInfo(t) { $('saveInfo').textContent = t }
const readMeta = async (id = 'auto') => { try { const r = (await savesList()).find(x => x.id === id); return r && r.meta && r.meta.pop !== undefined ? { ...r.meta, savedAt: r.at } : null } catch (e) { return null } };
let _saveBusy = false;
async function saveToStorage(manual) {
  if (!world || world.tick === 0 || _saveBusy) return false;
  _saveBusy = true;
  try {
    const json = JSON.stringify(serializeWorld(world)), meta = { ...listMeta(world), speed };
    const bytes = await savesPut('auto', 'Autosave', meta, json);
    saveInfo(`${manual ? 'Saved' : 'Autosaved'} at ${new Date().toLocaleTimeString()}: ${metaText(meta)} (${Math.max(1, Math.round(bytes / 1024))} KB).`); return true;
  } catch (e) { saveInfo('This browser would not store the save (' + ((e && (e.name || e.message)) || 'error') + '). Use "Export file" to keep your village.'); return false }
  finally { _saveBusy = false }
}
let loadErr = '';       // the last reason a load failed, shown in the Saves and Resume dialogs (v0.40)
async function loadFromStorage(id = 'auto') {
  loadErr = '';
  try {
    const r = await savesGet(id); if (!r) { saveInfo('No browser save found.'); return false }
    adoptWorld(deserializeWorld(JSON.parse(r.text))); saveInfo('Loaded ' + (id === 'auto' ? 'the autosave' : r.name || 'the save') + ': ' + metaText(saveMeta(world)) + '.'); return true;
  } catch (e) { loadErr = (e && e.message) || String(e); DBG.lastLoadError = { id, msg: loadErr, at: Date.now() }; saveInfo('Could not load that save: ' + loadErr); return false }
}
async function saveTextFile(name, text, okMsg) {
  try {
    if (DL) { const r = await DL.save({ filename: name, data: text }); saveInfo(r.status === 'saved' ? (okMsg || 'Saved ') + name + '.' : 'Sent.') }
    else { const url = URL.createObjectURL(new Blob([text], { type: 'application/json' })), a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000); saveInfo((okMsg || 'Saved ') + name + '.') }
    return true;
  } catch (e) { saveInfo(e && e.code === 'declined' ? 'Cancelled.' : 'Could not save the file (' + ((e && (e.code || e.message)) || 'error') + ').'); return false }
}
/* hand a file to the person: the app's download dialog or a browser download (v0.40: bytes as well as text) */
async function giveFile(name, data, what) {
  try {
    const type = /\.zip$/.test(name) ? 'application/zip' : /\.gz$/.test(name) ? 'application/gzip' : /\.json$/.test(name) ? 'application/json' : 'application/octet-stream';
    if (DL) { const r = await DL.save({ filename: name, data }); saveInfo(r.status === 'saved' ? what + ' ' + name + '.' : what + ' sent.') }
    else { const url = URL.createObjectURL(new Blob([data], { type })), a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000); saveInfo(what + ' ' + name + '.') }
    return true;
  } catch (e) { saveInfo(e && e.code === 'declined' ? what + ' cancelled.' : what + ' did not complete (' + ((e && (e.code || e.message)) || 'error') + '). Try again.'); return false }
}
async function exportFile() {
  if (!world) return; const json = JSON.stringify(serializeWorld(world)), base = `village-y${world.year}-${SEASONS[world.season].toLowerCase()}-d${world.seasonDay}-seed${world.seed}`;
  const bytes = new TextEncoder().encode(json);
  if (zipOk()) await giveFile(base + '.zip', await zipPack(base + '.json', bytes), 'Exported'); else await giveFile(base + '.json', bytes, 'Exported');
}
/* a saved record as a file, even one that will not load: the decoded text when it can be decoded, the stored bytes otherwise (v0.40) */
async function downloadRecord(id) {
  const rec = await savesRaw(id); if (!rec) { saveInfo('That save is no longer there.'); return false }
  let bytes, ext = '.json';
  try { bytes = new TextEncoder().encode(typeof rec.data === 'string' ? rec.data : await savesDecode(rec.data)) } catch (e) { bytes = typeof rec.data === 'string' ? new TextEncoder().encode(rec.data) : new Uint8Array(rec.data); ext = '.raw' }
  const base = 'village-' + (id === 'auto' ? 'autosave' : id === 'backup' ? 'backup' : String(rec.name || 'save').replace(/[^\w-]+/g, '-'));
  return giveFile(zipOk() ? base + '.zip' : base + ext, zipOk() ? await zipPack(base + ext, bytes) : bytes, 'Downloaded');
}
function importFileObj(file) {
  const rd = new FileReader();
  rd.onload = async () => { try { adoptWorld(deserializeWorld(JSON.parse(await savesDecode(rd.result)))); autosaveOn = true; hideResume(); saveInfo('Imported ' + file.name + ': ' + metaText(saveMeta(world)) + '.') } catch (e) { saveInfo('That file could not be loaded: ' + ((e && e.message) || e)) } };
  rd.onerror = () => saveInfo('Could not read that file.'); rd.readAsArrayBuffer(file);
}
function hideResume() { $('resume').style.display = 'none' }
/* Saves screen: the autosave, the backup and up to SAVES.MAX named saves */
const escHtml = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/* v0.57 (#406): two groups, a small picture by the town's size, name, year and people, date; Load plus one menu */
const listMeta = w => ({ ...saveMeta(w), ver: APP_VERSION });       // what the list shows; ver only tells which game version wrote it
function saveWhen(t) {
  if (!t) return ''; const d = new Date(t), loc = I18N.lang === 'es' ? 'es' : [], time = d.toLocaleTimeString(loc, { hour: 'numeric', minute: '2-digit' });
  return (d.toDateString() === new Date().toDateString() ? i18n('Today') : d.toLocaleDateString(loc, { month: 'short', day: 'numeric', ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) })) + ', ' + time;
}
/* one house for a handful, three for a village, tall buildings for a city */
function saveArt(cv, pop) {
  const g = cv.getContext('2d'), R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h) }, lit = '#ffd96a';
  R('#7fb4d8', 0, 0, 44, 36); R('#5f9a4a', 0, 22, 44, 14); R('#4d8a3c', 0, 28, 44, 8);
  const house = (x, y) => { R('#6b4a2a', x, y, 8, 6); R('#c4543c', x - 1, y - 3, 10, 3); R(lit, x + 3, y + 2, 2, 2) };
  if (pop < 8) house(18, 20); else if (pop < 300) { house(8, 20); house(20, 18); house(31, 21) }
  else { [[3, 14, 12], [11, 8, 18], [20, 11, 15], [28, 5, 21], [36, 13, 13]].forEach(([x, y, h], i) => { R(i % 2 ? '#8fa3b5' : '#b9c3cb', x, y, 7, h); for (let j = y + 2; j < y + h - 2; j += 3) for (const k of [1, 4]) R((j + k + i) % 3 ? lit : '#4f6f8a', x + k, j, 2, 1) }); R('#6f767e', 0, 27, 44, 3) }
}
async function savesOpen() {
  let list = []; try { list = await savesList() } catch (e) { modal('Saves', `<div class="hint">${escHtml((e && e.message) || 'Saves are not available in this browser.')} Export file still works.</div>`); return }
  const named = list.filter(r => r.id[0] === 'n'), auto = list.find(r => r.id === 'auto'), back = list.find(r => r.id === 'backup'), full = named.length >= SAVES.MAX;
  const kb = b => b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
  const ib = (k, id, kind) => `<button class="ib" data-${k}="${id}" title="${i18n(kind)}" aria-label="${i18n(kind)}">${icon({ dw: 'download', ov: 'overwrite' }[k], 16)}</button>`;
  const load = id => `<button data-ld="${id}">${i18n('Load')}</button>`;
  const line = m => !m || m.pop === undefined ? '' : i18n(m.pop === 1 ? 'Y{y} · 1 person' : 'Y{y} · {p} people', { y: m.year, p: m.pop.toLocaleString('en') });
  const row = (r, label, btns) => `<div class="saverow" data-id="${r.id}"><canvas class="svart" width="44" height="36" data-pop="${(r.meta && r.meta.pop) || 0}"></canvas><div class="svtext"><b class="sv_label"${r.id[0] === 'n' ? ' data-i18n="off"' : ''}>${label}</b><div class="hint">${line(r.meta)}</div><div class="hint">${saveWhen(r.at)}</div></div><div class="btnrow">${btns}</div></div>`;
  const own = r => { const m = r.meta || {}, info = [['Seed', m.seed], ['Version', m.ver && 'v' + m.ver], ['Size', kb(r.bytes)]].filter(x => x[1] !== undefined && x[1] !== '');
    return ib('ov', r.id, 'Save over this') + load(r.id) + `<button class="ib" data-more="${r.id}" title="${i18n('More')}" aria-label="${i18n('More')}" aria-haspopup="true" aria-expanded="false">⋯</button>
      <div class="svmenu" hidden><button data-dw="${r.id}">${i18n('Download')}</button><button data-rn="${r.id}">${i18n('Rename')}</button><button class="del" data-dl="${r.id}">${i18n('Delete')}</button><div class="svinfo">${info.map(([k, v]) => `<span>${i18n(k)}</span><span>${escHtml(String(v))}</span>`).join('')}</div></div>` };
  const fixed = [auto && row(auto, 'Autosave', load('auto') + ib('dw', 'auto', 'Download')), back && row(back, 'Before this village', load('backup') + ib('dw', 'backup', 'Download'))].filter(Boolean).join('');
  const dflt = world ? `Year ${world.year} ${SEASONS[world.season]}` : 'My village';
  modal('Saves', `<div class="saverow svnew"><input id="sv_name" maxlength="40" value="${escHtml(dflt)}" aria-label="Name for the new save"><button id="sv_new" ${full ? 'disabled title="Delete a save first"' : ''}>Save</button></div>
    <div class="hint" id="sv_err" style="color:#e07a5f"></div>
    ${fixed ? `<div class="svhead">${i18n('Automatic')}</div>${fixed}` : ''}
    <div class="svhead">${i18n('Yours')}<span>${i18n('{n} of {max}', { n: named.length, max: SAVES.MAX })}</span></div>
    ${full ? `<div class="hint">${i18n('Delete one to make room.')}</div>` : ''}${named.length ? named.map(r => row(r, escHtml(r.name || 'Save'), own(r))).join('') : `<div class="hint">${i18n('No saves of your own yet.')}</div>`}
    <div class="svhead">${i18n('Files')}</div><div class="btnrow"><button id="sv_exp">${i18n('Export file')}</button><button id="sv_imp">${i18n('Import file')}</button></div>
    <div class="hint" style="margin-top:6px">${i18n('Kept in this browser only. Export file makes a copy you keep.')}</div>`);
  $('sv_exp').onclick = () => exportFile(); $('sv_imp').onclick = () => { modalClose(); $('importFile').click() };
  const body = $('modal_b'), snap = () => JSON.stringify(serializeWorld(world)), meta = () => ({ ...listMeta(world), speed });
  body.querySelectorAll('canvas.svart').forEach(c => saveArt(c, +c.dataset.pop));
  const shut = () => body.querySelectorAll('.svmenu').forEach(m => { m.hidden = true; m.previousElementSibling.setAttribute('aria-expanded', 'false') });
  body.onclick = e => { if (!e.target.closest('.svmenu,[data-more]')) shut() };
  body.querySelectorAll('[data-more]').forEach(b => b.onclick = () => { const m = b.nextElementSibling, open = m.hidden; shut(); m.hidden = !open; b.setAttribute('aria-expanded', String(open)); if (open) m.scrollIntoView({ block: 'nearest' }) });
  const sure = (b, f) => { if (b.dataset.sure !== '1') { const t = b.innerHTML; b.dataset.sure = '1'; b.classList.add('ask'); b.textContent = i18n('Sure?'); setTimeout(() => { if (b.isConnected) { b.dataset.sure = ''; b.classList.remove('ask'); b.innerHTML = t } }, 3000); return } f() };
  const fail = e => { saveInfo('That did not work: ' + ((e && e.message) || e)); const x = $('sv_err'); if (x) x.textContent = $('saveInfo').textContent };
  $('sv_new').onclick = async () => { try { await savesPut('n' + Date.now(), $('sv_name').value.trim() || dflt, meta(), snap()); saveInfo('Saved ' + ($('sv_name').value.trim() || dflt) + '.'); savesOpen() } catch (e) { fail(e) } };
  body.querySelectorAll('[data-ld]').forEach(b => b.onclick = async () => { const id = b.dataset.ld; if (id !== 'auto' && world && world.tick > 0) await saveToStorage(false); if (await loadFromStorage(id)) { autosaveOn = true; hideResume(); modalClose() } else { const e = $('sv_err'); if (e) e.textContent = 'That save could not be loaded: ' + (loadErr || 'unknown error') + '. Download it and send it in a report.' } });
  body.querySelectorAll('[data-dw]').forEach(b => b.onclick = async () => { await downloadRecord(b.dataset.dw); const e = $('sv_err'); if (e) e.textContent = $('saveInfo').textContent });
  body.querySelectorAll('[data-ov]').forEach(b => b.onclick = () => sure(b, async () => { try { const r = named.find(x => x.id === b.dataset.ov); await savesPut(r.id, r.name, meta(), snap()); saveInfo('Overwrote ' + r.name + '.'); savesOpen() } catch (e) { fail(e) } }));
  body.querySelectorAll('[data-dl]').forEach(b => b.onclick = () => sure(b, async () => { try { await savesDelete(b.dataset.dl); savesOpen() } catch (e) { fail(e) } }));
  body.querySelectorAll('[data-rn]').forEach(b => b.onclick = () => {
    const rowEl = b.closest('.saverow'), r = named.find(x => x.id === b.dataset.rn), lab = rowEl.querySelector('.sv_label');
    shut(); const more = rowEl.querySelector('[data-more]');
    const inp = document.createElement('input'); inp.maxLength = 40; inp.value = r.name || ''; lab.replaceWith(inp); inp.focus(); inp.select();
    const done = async () => { try { await savesRename(r.id, inp.value.trim() || r.name) } catch (e) { fail(e) } savesOpen() };
    inp.onkeydown = e => { if (e.key === 'Enter') done(); e.stopPropagation() }; more.textContent = 'OK'; more.onclick = done;
  });
}
$('saveNow').onclick = () => saveToStorage(true); $('newWorldBtn').onclick = () => nwOpen();
$('loadSave').onclick = savesOpen;
$('exportBtn').onclick = exportFile; $('importBtn').onclick = () => $('importFile').click();
$('importFile').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; if (f) importFileObj(f); e.target.value = '' });
$('resumeBtn').onclick = async () => { if (await loadFromStorage()) { autosaveOn = true; hideResume(); setSpeed(10) } else { $('resumeInfo').textContent = 'The saved village could not be loaded: ' + (loadErr || 'unknown error') + '. Download it to keep a copy.'; $('resumeDl').style.display = '' } };
$('resumeDl').onclick = () => downloadRecord('auto');
$('resumeNo').onclick = async () => {          // keep the old save as a backup before the new village starts overwriting it
  try { const r = await savesGet('auto'); if (r) await savesPut('backup', 'Backup', r.meta, r.text) } catch (e) { }
  autosaveOn = true; hideResume(); setSpeed(10);
};
setInterval(() => { if (!tt && autosaveOn && $('autosave').checked && speed >= 0) saveToStorage(false) }, 60000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && autosaveOn && $('autosave').checked) saveToStorage(false) });
addEventListener('pagehide', () => { if (autosaveOn && $('autosave').checked) saveToStorage(false) });

/* ---------- panels ---------- */
function bar(label, val, col) { return `<div class="hint">${label} ${Math.round(val)}</div><div class="bar"><i style="background:var(--acc);width:${clamp(val, 0, 100)}%;background:${col}"></i></div>` }
/* a resource bar with a mark where the store should be, a trend arrow and, when short, why (v0.37) */
function resRow2(w, id, cap) {
  const I = resourceInfo(w, id), sc = I.want > 0 ? Math.min(cap, Math.max(I.want * 2, I.have * 1.05, 1)) : cap, pct = v => clamp(v / sc * 100, 0, 100),       // v0.49 (#288): a bar is full at twice what the village needs (never past the storage), so a small need no longer looks empty beside a big store
     arrow = I.trend > 0.5 ? '▲' : I.trend < -0.5 ? '▼' : '▬', tc = I.state === 'short' ? '#e07a5f' : I.state === 'watch' ? '#e0a458' : '#8fd18b';
  return `<div class="res" data-rid="${id}" style="cursor:pointer" data-spark="${id}" data-tip="${escapeHtml(I.name + ' ' + Math.floor(I.have) + ' of ' + cap + (I.state === 'ok' ? ', healthy' : I.state === 'watch' ? ', getting low' : ', short') + (I.days != null && I.days < 40 ? ', about ' + Math.max(1, Math.round(I.days)) + ' days left' : '') + '. ' + (I.state !== 'ok' && I.note ? ((id === 'fuel' && fuelShort(w)) || I.note) + ' ' : '') + 'Click for what it is for and how to get more.')}"><span class="hint"${I.state === 'ok' || (id === 'fuel' && resourceInfo(w, 'wood').state === 'ok') ? '' : ` style="color:${tc}"`}>${I.name}</span><div class="bar"><i style="width:${pct(I.have)}%;background:${I.col}"></i><u style="left:${pct(I.want)}%"></u></div><b title="${Math.floor(I.have)} / ${cap}">${short(Math.floor(I.have))} / ${short(cap)} <span style="color:${tc}">${arrow}</span>${I.days != null && I.days < 40 ? `<small style="color:${tc}"> ${Math.max(1, Math.round(I.days))}d</small>` : ''}</b></div>`;
}
/* v0.42 (#196): the reference sheet for a resource opens on a click, so the hover tip stays short and does not fight the trend graph */
function resSheet(id) {
  const w = world; if (!w || !RESOURCES[id]) return; const I = resourceInfo(w, id);
  modal(I.name, `<p><b>Used for:</b> ${escapeHtml(I.use)}.</p><p><b>Instead of it, or to get more:</b> ${escapeHtml(I.subs)}.</p>${I.note ? `<p>${escapeHtml(I.note)}</p>` : ''}<p class="hint">In store: ${Math.floor(I.have)}. The mark on the bar is where the village wants it to be (${Math.round(I.want)}).</p>`);
}
document.addEventListener('click', e => { const r = e.target.closest && e.target.closest('.res[data-rid]'); if (r) resSheet(r.dataset.rid) });
/* v0.56 (#383): every village has a name, made from its seed (nothing stored, no random numbers drawn) */
const VNAME_A = ['Alder', 'Birch', 'Elder', 'Fern', 'Hazel', 'Oak', 'Rowan', 'Thorn', 'Willow', 'Ash', 'Bram', 'Clover', 'Heather', 'Juniper', 'Maple', 'Linden'];
const VNAME_B = ['brook', 'field', 'mere', 'vale', 'wold', 'combe', 'ridge', 'hollow', 'bury', 'leigh', 'den', 'cross'];
function villageName(w) { const h = Math.imul((w.seed >>> 0) ^ 0x5bd1e995, 2654435761) >>> 0; return VNAME_A[h % VNAME_A.length] + VNAME_B[(h >>> 8) % VNAME_B.length] }
function resRow(name, val, cap, col) { return `<div class="res"><span class="hint">${name}</span><div class="bar"><i style="background:var(--acc);width:${clamp(val / cap * 100, 0, 100)}%;background:${col}"></i></div><b title="${Math.floor(val)} / ${cap}">${short(Math.floor(val))} / ${short(cap)}</b></div>` }
function opBar(label, v) { const a = Math.abs(v) * 50; return `<div class="opr"><span>${label}</span><div class="opb"><i style="left:${v < 0 ? 50 - a : 50}%;width:${a}%;background:${v < 0 ? '#6a8fd0' : '#e0a458'}"></i></div></div>` }
function skillWord(s) { return s > 0.7 ? 'expert' : s > 0.45 ? 'skilled' : s > 0.2 ? 'capable' : 'novice' }
function moodWord(m) { return m > 80 ? 'joyful' : m > 62 ? 'content' : m > 42 ? 'uneasy' : m > 25 ? 'unhappy' : 'miserable' }
/* v0.57 (#405): the hunger bar says how fed (full bar = well fed); a villager goes to eat under 18 */
function foodWord(h) { return h > 70 ? 'well fed' : h > 40 ? 'fed' : h > 15 ? 'hungry' : 'starving' }
const foodBar = h => bar(i18n('Hunger') + ' (' + i18n(foodWord(h)) + ')', h, '#e0a458');
function nameOf(id) { const v = world.vills.find(x => x.id === id); return v ? v.name : null }
function updateUI() {
  dzSync();
  overCheck(); renderConcerns(); decisionsRender(); followRender();
  try { achUpdate(); colUpdate(); if (viewCol) colPanelRender() } catch (e) { dbgNote('colony', e) }
  try { exLife(world, performance.now()) } catch (e) { dbgNote('sound', e) }
  const w = world, hrs = (6 + w.tod * 24) % 24, hh = Math.floor(hrs), mm = Math.floor((hrs - hh) * 60), s = w.season;
  { const hd = $('hudDate'), k = w.year + '|' + s + '|' + w.seasonDay + '|' + i18n('Y{n}', { n: w.year }); if (hd._k !== k) { hd._k = k; hd.innerHTML = `${i18n('Y{n}', { n: w.year })}<span class="hudL"> · ${i18n(SEASONS[s])} </span><span class="hudS" role="img" aria-label="${i18n(SEASONS[s])}"> ${['🌱', '☀️', '🍂', '❄️'][s]} </span>${w.seasonDay}` } } $('hudDate').title = `Day ${w.day} since the village began: day ${w.seasonDay} of ${SEASONS[s].toLowerCase()}, year ${w.year} (Y${w.year} D${((w.day - 1) % (CFG.DPS * 4)) + 1})`;
  { const pp = Math.max(1, w.pop), fd = Math.floor(w.stock.food), wd = Math.floor(w.stock.wood); $('hudRes').innerHTML = `<span>People <b>${w.pop}</b></span> <span class="${fd < pp * 0.5 ? 'low' : ''}">Food <b>${fd}</b></span> <span class="${wd < pp * 0.3 ? 'low' : ''}">Wood <b>${wd}</b></span>` }
  { const st = w.cold ? 'freezing' : w.festival ? w.holiday : w.harsh && s === 3 ? 'harsh winter' : w.drought && s === 1 ? 'drought' : '', ht = $('hudTime'), night = w.isNight(), clk = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`, ic = w.cold || (w.harsh && s === 3) ? '❄' : w.festival ? '🎉' : w.drought && s === 1 ? '☀' : '', key = clk + '|' + night + '|' + AGES[techEra(w)] + '|' + st;
    if (ht._k !== key) { ht._k = key; ht.textContent = ''; const part = (t, cls) => { const e = document.createElement('span'); e.textContent = t; if (cls) e.className = cls; ht.appendChild(e) };
      part(clk, 'hudClk'); if (night) part(' ☾', 'hudNight'); part(' · ' + AGES[techEra(w)], 'hudAge'); if (st) part(' · ' + st, 'hudSt'); if (ic) part(' ' + ic, 'hudIc'); $('hud').title = clk + (night ? ' ☾' : '') + ' · ' + AGES[techEra(w)] + (st ? ' · ' + st : '') } }       // v0.41: each piece is its own span, so a narrow bar keeps only the night mark and a status icon (the whole line is the tooltip) and does not grow
  const stg = {}; for (const v of w.vills) stg[v.stage()] = (stg[v.stage()] || 0) + 1; if (w.crowd) { stg.child = (stg.child || 0) + w.crowd.kids; stg.adult = (stg.adult || 0) + w.crowd.adults; stg.elder = (stg.elder || 0) + w.crowd.elders }
  const ad = w.vills.filter(v => v.isAdult()), mood = ad.length ? ad.reduce((a, v) => a + v.mood, 0) / ad.length : 0;
  const ages = `${stg.infant || 0} infants · ${stg.child || 0} children · ${stg.youth || 0} youths · ${stg.adult || 0} adults · ${stg.elder || 0} elders`;       // v0.56 (#385): a hover, not a line
  const shown = id => stockOf(w, id) >= 1 || (id === 'metal' && w.has('ironwork') && resourceInfo(w, 'metal').state !== 'ok');
  $('statCard').innerHTML = `<div class="vhead"><div class="big">${escapeHtml(villageName(w))}</div><span class="hint vmood">${i18n('mood')} ${i18n(moodWord(mood))}</span>
    ${popRow(w.pop, growthChip(w), flowLine(w), ages + (growthParts(w).length ? '\n' + i18n('Past year') + ': ' + growthParts(w).join(', ') : ''))}</div>
    ${resRow2(w, 'food', w.capOf('food'))}${resRow2(w, 'wood', w.capOf('wood'))}${resRow2(w, 'stone', w.capOf('stone'))}${shown('fuel') ? resRow2(w, 'fuel', w.capOf('wood')) : ''}${shown('metal') ? resRow2(w, 'metal', w.capOf('metal')) : ''}`;
  $('sel').style.display = selected ? '' : 'none';
  if (curTab === 'progress') { renderRanks(); renderTech(); renderEcon(); renderTreasury(); renderHarbour(); renderDisc(); renderProjects() } else if (curTab === 'world') { renderChron(); renderOutposts(); renderNeigh(); renderWar(); renderCity() } else if (curTab === 'society') { renderRegime(); renderCouncil(); renderLiv(); renderLives(); renderGroups(); renderCulture(); renderDeaths() }       // only the visible tab is redrawn
  if (curTab === 'stats') renderStats(); if (curTab === 'events') renderEvents();
  updateInspector(); drawChart();
}
/* v0.44 (#204): why a technology is waiting beyond its points: the pilot site of a final technology, the write-up gap, and how fast trade and teaching make it go */
function techWaitHtml(w, id) {
  if (!FINALS[id] || w.tech.known[id]) return '';
  const wt = techWaiting(w, id).filter(x => x.kind === 'gap' && w.tech.focus === id && w.tech.points >= techCost(w, id)), b = finalBoost(w, id), site = FINALS[id].site, nm = i18n(finalSiteName(id));
  const rows = [projBuilt(w, site) ? `<span style="color:#7fd08a">✓ ${i18n('{site} stands', { site: nm })}</span>` : `<span style="color:#e8a87c">✗ ${i18n('needs {site} to be built (a great work)', { site: nm })}</span>`];
  for (const x of wt) rows.push(i18n('writing up the last finding, {n} days', { n: x.days }));
  rows.push(b > 1.01 ? i18n('trade and teaching: ×{n}', { n: b.toFixed(1) }) : i18n('no trade partners yet: the full solo pace'));
  return `<div class="hint btg">${rows.join('<br>')}</div>`;
}
/* v0.44 (#153): the space race card: shown once spaceflight is learned or a colony exists */
/* v0.48: the sky strip, one pip per mission in order; a flown mission is lit and says when */
function skyStripHtml(w) {
  const S = w.space, m = S && S.m || {}, flown = MISSIONS.filter(x => m[x.id]).length; if (!w.has('rocketry') && !flown) return '';
  const pips = MISSIONS.map((x, i) => { const r = m[x.id], tip = escapeHtml(x.name + (r ? ' · ' + i18n('year {n}', { n: r.year || 1 }) : x.tech && w.has(x.tech) ? ' · ' + i18n('waiting for the next launch') : ' · ' + i18n('needs {t}', { t: (TECHS[x.tech] || { name: x.tech }).name })));
    return `<i title="${tip}" style="left:${10 + i * 20}%;background:${r ? '#fff3c4' : '#3a4560'};box-shadow:${r ? '0 0 6px 2px rgba(255,236,170,.7)' : 'none'}"></i>`;
  }).join('');
  return `<div class="skystrip" style="position:relative;height:34px;margin:2px 0 4px;border-radius:5px;background:linear-gradient(#0a1430,#1d2b57 70%,#3b3f6b);overflow:hidden">${pips}<style>.skystrip i{position:absolute;top:12px;width:7px;height:7px;border-radius:50%}</style><span class="hint" style="position:absolute;left:6px;bottom:2px;font-size:10px;color:#aab6d8">${i18n('{a} of {b} missions flown', { a: flown, b: MISSIONS.length })}${S && S.body ? ' · ' + i18n('surveyed: {b}', { b: S.body }) : ''}</span></div>`;
}
/* v0.57 (#378): the next colony ship at a glance: where it goes, what it takes and what is still missing. The plain reasons stay in the lines underneath. */
function planetSvg(body) {
  const m = body === 'Mars' ? ['#f0a066', '#a8452f', '<path d="M8 26q9-6 18-2t20-4" stroke="#8f3f34" stroke-width="3" fill="none"/><ellipse cx="32" cy="12" rx="9" ry="3" fill="#f6d9c0"/>'] : body === 'the Moon' ? ['#e6e4de', '#77767e', '<g fill="#9b9aa0"><circle cx="20" cy="20" r="6"/><circle cx="36" cy="32" r="4"/><circle cx="33" cy="14" r="2.5"/><circle cx="18" cy="37" r="2.5"/></g>'] : ['#f4fbff', '#7fa8d8', '<path d="M6 22l12 4 8-7 10 6 12-3M20 26l3 12M34 25l-2 16" stroke="#3f7fc0" stroke-width="1.6" fill="none"/>'];
  const id = 'pl' + m[1].slice(1);
  return `<svg class="planet" viewBox="0 0 52 52" width="52" height="52" aria-hidden="true"><defs><radialGradient id="${id}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${m[0]}"/><stop offset="1" stop-color="${m[1]}"/></radialGradient><clipPath id="${id}c"><circle cx="26" cy="26" r="23"/></clipPath></defs><circle cx="26" cy="26" r="23" fill="url(#${id})"/><g clip-path="url(#${id}c)">${m[2]}</g></svg>`;
}
function launchCardHtml(w) {
  if (!w.has('offworld') || coloniesAlive(w).length >= SPACE.max) return '';
  const K = colonyCost(w), body = colonyTarget(w), gaps = colonyGaps(w), C = w.crowd, S = SP(w), known = !!S.m.probe;
  const rows = [['Crew', C ? Math.min(SPACE.crew, Math.floor(C.adults / 2)) : 0, SPACE.crew], ['Coins', w.econ ? Math.floor(w.econ.treasury) : 0, K.coins], ['Food', Math.floor(w.stock.food), K.food], ['Wood', Math.floor(w.stock.wood), K.wood], ['Stone', Math.floor(w.stock.stone), K.stone]];
  const share = Math.min(1, rows.reduce((a, r) => a + Math.min(1, r[1] / r[2]), 0) / rows.length), wait = gaps.length ? gaps[0].text : '';
  return `<div class="launchcard"><div class="lc-title">${i18n('Next colony ship')}</div><div class="lc-head">${planetSvg(body)}<div><b>${known ? escapeHtml(i18n(body)) : i18n('Not surveyed yet')}</b><div class="hint">${['', i18n('farther and harder than the first'), i18n('the farthest and hardest')][colTier(w)] || i18n('the first colony')}</div></div></div>` +
    rows.map(r => `<div class="lc-row"><span>${i18n(r[0])}</span><span class="${r[1] >= r[2] ? 'ok' : 'no'}">${i18n('{n} of {m}', { n: Math.min(r[1], r[2]).toLocaleString(), m: r[2].toLocaleString() })}</span></div>`).join('') +
    `<div class="tprog"><i style="width:${Math.round(share * 100)}%"></i></div><div class="hint">${gaps.length ? i18n('Waiting: {why}.', { why: escapeHtml(wait) }) : i18n('Ready to found a colony.')}</div></div>`;
}
function spaceCardHtml(w) {
  const S = w.space; if (!w.has('rocketry') && !w.has('spaceflight') && !(S && S.colonies.length)) return '';
  let h = `<div class="hint" style="margin:8px 0 3px">${i18n('Space')}</div>` + skyStripHtml(w);
  if (S) for (const c of S.colonies) {
    const st = { founding: i18n('just landed'), growing: i18n('growing'), 'self-sufficient': i18n('feeds itself'), lost: i18n('lost') }[c.state] || c.state, alive = c.state !== 'lost';
    h += `<div class="spc ${c.state}" data-cid="${c.id}" role="button" tabindex="0" title="${i18n('Open this colony')}"><button class="filmbtn" data-film="${c.id}" title="${i18n('Watch the film')}" aria-label="${i18n('Watch the film')}">▶</button><b>${escapeHtml(c.name)}</b> <span class="hint">${st} · ${i18n('founded year {n}', { n: c.year })}</span><div class="hint">${i18n('{n} people', { n: Math.round(c.pop) })}${Math.round(c.lost) ? ' · ' + i18n('{n} lost', { n: Math.round(c.lost) }) : ''}${alive && c.sup <= 0 && c.suff < 1 ? ' · ' + i18n('NOT supplied') : ''}</div>${alive ? colProgressHtml(c) : ''}</div>`;
  }
  const F = FINAL_IDS.filter(id => w.tech.known[id]).length;
  if (w.has('offworld')) h += launchCardHtml(w);
  else if (!S || !S.colonies.length) h += `<div class="hint">${i18n('{a} of {b} final technologies learned.', { a: F, b: FINAL_IDS.length })}</div>`;
  if (S && S.rival) {
    const R = S.rival, rst = { founding: i18n('just landed'), growing: i18n('growing'), 'self-sufficient': i18n('feeds itself'), retry: i18n('trying again'), failed: i18n('failed'), won: i18n('independent') }[R.state];
    h += `<div class="hint">${i18n('{name} founded a colony on another world in year {n}.', { name: escapeHtml(R.name), n: R.year })}${R.pop > 0 && rst ? ' ' + i18n('{n} people, {st}.', { n: Math.round(R.state === 'retry' || R.state === 'failed' ? 0 : R.pop), st: rst }) : ''}</div>`;       /* v0.50 (#283): the rival is a real colony */
  }
  if (S && S.title) h += `<div class="hint"><b>${S.title.by === 'you' ? i18n('The village was first to the stars, in year {n}.', { n: S.title.year }) : i18n('{name} was first to the stars, in year {n}.', { name: escapeHtml(S.title.name), n: S.title.year })}</b></div>`;
  return h;
}
function techRowHtml(w, id, avail) {
  const t = w.tech, T = TECHS[id], U = unlocksOf(id), open = openLevel(w), gaps = techGaps(w, id), raw = techAvailableRaw(w).includes(id);
  const st = t.known[id] ? 'k' : avail.includes(id) ? 'a' : raw ? 'b' : 'l';
  let tail = AGES[T.age].replace(' Age', '');
  if (st === 'a') tail += ' · ' + techCost(w, id); else if (st === 'b') tail += ' · waiting for ' + gaps.map(g => GATES[g].name).join(', ');
  else if (st === 'l') { const m = T.req.filter(r => !t.known[r]).map(r => TECHS[r].name); tail += m.length ? ' · needs ' + m.join(', ') : ' · opens with the next age' }
  const gv = `<div class="hint btg">${st === 'k' || st === 'a' ? 'Gives: ' : 'Would give: '}${U.gives.map(escapeHtml).join(' · ')}${U.needs.length ? '<br>Needs: ' + U.needs.map(g => (GATES[g].ok(w) ? '✓ ' : '✗ ') + GATES[g].name).join(', ') : ''}</div>`;
  const grant = open && !t.known[id] ? ` <button class="grant" data-grant="${id}" title="Sandbox: learn this now">Grant</button>` : '';
  return `<div class="bt ${st}" title="${escapeHtml(T.desc)}"><span>${T.name}${grant}</span><span class="hint">${tail}</span></div>${gv}${techWaitHtml(w, id)}`;
}
let techOpen = null;                    // the branch whose list is open in the Ages panel
function renderTech() {
  const w = world, t = w.tech, el = $('techCard'), era = techEra(w), known = Object.keys(t.known), avail = techAvailable(w), total = Object.keys(TECHS).length;
  const all = known.length >= total;       // v0.56 (#396): with everything discovered, the full bars say nothing
  const focus = t.focus ? TECHS[t.focus] : null, pct = focus ? Math.min(100, t.points / techCost(w, t.focus) * 100) : 0;
  const nextAge = era < AGES.length - 1 ? era + 1 : null, have = AGE_IDS[era].filter(id => t.known[id]).length, need = AGE_NEED[era];
  const ageBar = AGES.map((a, i) => `<i title="${a}" style="background:${i < era ? '#8fd18b' : i === era ? '#e0b070' : '#2b333b'}"></i>`).join('');
  let h = `<div class="era"><b>${AGES[era]}</b><span class="hint">${known.length} of ${total} discoveries</span></div><div class="agebar">${ageBar}</div>
    <div class="hint" style="margin:4px 0 6px">${nextAge !== null ? `${have} of the ${need} needed in the ${AGES[era]} to reach the ${AGES[nextAge]}.` : all ? 'Everything is discovered.' : `The last age. ${total - known.length} still to discover.`}</div>`;
  h += focus ? `<div class="hint">Studying <b style="color:var(--ink)">${focus.name}</b> <span style="color:${BRANCHES[focus.branch].col}">· ${BRANCHES[focus.branch].name.toLowerCase()}</span> · ${Math.round(t.points)} / ${techCost(w, t.focus)}</div><div class="tprog"><i style="width:${pct}%"></i></div><div class="hint">${focus.desc}</div>${techWaitHtml(w, t.focus)}` : avail.length ? `<div class="hint">The council will choose what to study next.</div>` : all ? '' : `<div class="hint">Nothing to study until the next age begins.</div>`;
  h += spaceCardHtml(w);
  if (!all) h += `<div class="hint" style="margin:8px 0 3px">Branches of knowledge</div>` + Object.keys(BRANCHES).map(b => {
    const ids = TECH_BY_BRANCH[b], k = ids.filter(id => t.known[id]).length, nowOpen = techOpen === b, open = ids.filter(id => avail.includes(id));
    return `<div class="brrow" data-br="${b}"><span class="brn" style="color:${BRANCHES[b].col}">${BRANCHES[b].name}</span><span class="brbar"><i style="width:${Math.round(100 * k / ids.length)}%;background:${BRANCHES[b].col}"></i></span><span class="hint brk">${k}/${ids.length}${open.length ? ' · ' + open.length + ' open' : ''}</span></div>${nowOpen ? `<div class="brlist">${ids.slice().sort((x, y) => TECHS[x].age - TECHS[y].age).map(id => techRowHtml(w, id, avail)).join('')}</div>` : ''}`;
  }).join('');
  if (!all) h += t.log.slice(0, 3).map(l => `<div class="techrow"><b>${TECHS[l.id].name}</b> <span class="hint">${ydTag(l.day)}${l.by ? ' · led by ' + escapeHtml(l.by) : ''}</span></div>`).join('');
  if (t.lost) h += `<div class="hint" style="margin-top:4px">Knowledge lost to hard times: ${t.lost}.</div>`;
  el.innerHTML = h;
}
$('techCard').addEventListener('click', e => { const gb = e.target.closest('[data-grant]'); if (gb) { grantTech(world, gb.dataset.grant); renderTech(); return } const r = e.target.closest('[data-br]'); if (!r) return; techOpen = techOpen === r.dataset.br ? null : r.dataset.br; renderTech() });
/* the harbour, the fleet and the trade the village runs for itself */
function renderDisc() {
  const w = world, el = $('discCard'), box = $('discBox'), D = w.disc; const show = !!(D && (D.sites.some(s => s.known) || D.exped.length || D.log.length)); box.style.display = show ? '' : 'none'; if (!show) return;
  const mats = MAT_LIST.map(m => { const src = matSource(w, m); return `<span class="chip" title="${src === 'found' ? 'found by an expedition' : src === 'trade' ? 'bought from a neighbour' : 'not yet found: look in the far places once we know the craft, or buy it from a friendly neighbour'}" style="margin-right:6px;color:${src ? '#8fd18b' : '#6c7782'}">${src ? '✓' : '·'} ${MATS[m].name}</span>` }).join('');
  let h = MAT_LIST.every(m => matSource(w, m)) ? '' : `<div class="hint" style="margin-bottom:3px">Materials the later technologies need</div><div>${mats}</div>`;
  const run = D.exped.filter(e => e.state === 'running' || e.state === 'pending');
  if (run.length) h += `<div class="hint" style="margin:6px 0 2px">On the road</div>` + run.map(e => { const s = D.sites.find(x => x.id === e.site), K = s && SITE_KINDS[s.kind], l = e.leader ? w.vills.find(v => v.id === e.leader) : null; return `<div class="techrow"><b${K ? ` class="sitelink" data-site="${s.id}" style="cursor:pointer;text-decoration:underline dotted" title="Show on the map"` : ''}>${K ? K.name : 'An expedition'}</b> <span class="hint">${e.state === 'pending' ? 'waiting for someone to lead it' : (l ? escapeHtml(l.name) + ' leads, ' : '') + (e.mode === 'sea' ? 'by boat' : 'on foot')}</span></div>` }).join('');
  const sites = D.sites.filter(s => s.known && !s.done); if (sites.length) h += `<div class="hint" style="margin:6px 0 2px">Heard of, not yet visited (${sites.length})</div>` + sites.slice(0, 3).map(s => `<div class="techrow"><b class="sitelink" data-site="${s.id}" style="cursor:pointer;text-decoration:underline dotted" title="Show on the map">${SITE_KINDS[s.kind].name}</b> <span class="hint">${Math.round(Math.hypot(s.x - w.cx, s.y - w.cy))} tiles ${compass(w, s.x, s.y)}${s.mat && w.has(SURVEY[s.mat]) ? ', may hold ' + MATS[s.mat].name : ''}</span></div>`).join('');
  if (D.log.length) h += `<div class="hint" style="margin:6px 0 2px">Returned</div>` + compactList('disclog', D.log.map(l => `<div class="techrow"><span class="hint">${ydTag(l.day)}</span> ${escapeHtml(l.text)}</div>`), 2, 8);
  h += `<div class="hint" style="margin-top:6px">${D.done} expeditions returned · ${D.lost} lost · ${D.lore} old writings found${D.deals ? ' · ' + D.deals + ' lessons bought' : ''}</div>`; el.innerHTML = h; el.onclick = e => { const b = e.target.closest('[data-site]'); if (!b || !world.disc) return; const st = world.disc.sites.find(x => String(x.id) === b.dataset.site); if (st) evShowAt(st.x, st.y) };
}
function renderHarbour() {
  const w = world, el = $('harbourCard'), box = $('harbourBox'), t = w.trade2; const show = !!(t && w.neigh && w.has('trade') && (w.of('dock').length || w.neigh.some(n => n.reach === 'land' && n.found))); box.style.display = show ? '' : 'none'; if (!show) return;
  const docks = w.of('dock'), tier = docks.length ? Math.max(...docks.map(dockTier)) : 0, app = tradeAppetite(w), L = t.ledger, coin = w.has('coinage');
  const kinds = {}; for (const b of w.boats) { const k = b.kind || 'fishing'; kinds[k] = (kinds[k] || 0) + 1 }
  const fleet = Object.entries(kinds).map(([k, n]) => `${n} ${SHIPS[k].name.toLowerCase()}${n > 1 ? 's' : ''}`).join(' · ') || 'no ships';
  let h = docks.length ? `<div class="polh"><span><b>${TIERS[tier].name}</b> <span class="hint">${docks.length} landing${docks.length > 1 ? 's' : ''}</span></span><span class="hint">${fleet}</span></div>` : '';
  const up = docks.find(d => d.upg), yard = t.yard[0];
  if (up) h += `<div class="hint">Building a ${TIERS[up.upg.tier].name.toLowerCase()}, ready in ${Math.max(0, up.upg.at - w.day)} days.</div>`;
  if (yard) h += `<div class="hint">A ${SHIPS[yard.kind].name.toLowerCase()} is on the slip, ready in ${Math.max(0, yard.at - w.day)} days.</div>`;
  const a = t.active, an = a && w.neigh.find(n => n.id === a.plan.nid);
  if (a && an) { const sk = a.skipper != null ? w.vills.find(v => v.id === a.skipper) : null; h += `<div style="margin:6px 0 2px">${a.state === 'pending' ? 'A trading trip to' : `${sk ? escapeHtml(sk.name) + ' is on the way to' : 'On the way to'}`} <b>${escapeHtml(an.name)}</b> by ${a.plan.label}${a.state === 'pending' ? ', waiting for someone to take the helm' : ''}.</div>` }
  else h += `<div class="hint" style="margin:6px 0 2px">${app > 1.4 ? 'The village is eager to trade abroad.' : app < 0.6 ? 'The village is wary of foreign trade.' : 'The village trades abroad when it pays.'}${t.lastPlan ? ` Best prospect: ${escapeHtml(t.lastPlan.n)}.` : ''}</div>`;
  const rs = Object.entries(t.routes).filter(([, r]) => r.standing).map(([id, r]) => { const n = w.neigh.find(x => x.id === +id); return n ? `<div class="hint">Standing route to <b style="color:var(--ink)">${escapeHtml(n.name)}</b>: ${r.trips} trip${r.trips === 1 ? '' : 's'}${coin ? ', ' + (r.profit >= 0 ? '+' : '') + r.profit + ' coins' : ''}</div>` : '' }).join(''); h += rs;
  if (L.trips || L.lost) h += `<div class="stats" style="margin-top:6px"><div><span class="hint">Trips made</span><b>${L.trips}</b></div><div><span class="hint">${coin ? 'Profit' : 'Goods gained'}</span><b>${coin ? (L.profit >= 0 ? '+' : '') + short(L.profit) + ' coins' : L.imports + ' loads'}</b></div>${coin ? `<div><span class="hint">Sold abroad</span><b>${short(L.exports)}</b></div><div><span class="hint">Bought abroad</span><b>${short(L.imports)}</b></div>` : ''}${L.lost ? `<div><span class="hint">Lost at sea or road</span><b>${L.lost}</b></div>` : ''}</div>`;
  if (t.trips.length) h += `<div class="story" style="margin-top:6px"><div class="hint">Recent trips</div>${compactList('trips', t.trips.map(x => `<div>${ydTag(x.day)} ${escapeHtml(x.text)}</div>`), 3, 12)}</div>`;
  el.innerHTML = h || '<div class="hint">No trade abroad yet.</div>';
}
/* settlements founded by the village */
const LOY_WORDS = l => l >= 0.75 ? 'devoted' : l >= 0.55 ? 'loyal' : l >= 0.4 ? 'restless' : l >= 0.25 ? 'resentful' : 'on the brink of leaving';
const loyCol = l => l >= 0.55 ? '#7ad07a' : l >= 0.4 ? '#d9c26a' : '#e07a5a';
function renderOutposts() {
  const w = world, el = $('outCard'), box = $('outBox'), S = w.out; const live = S ? S.list.filter(o => o.state !== 'gone') : [], gone = S ? S.list.filter(o => o.state === 'gone') : [];
  const show = !!(S && (live.length || gone.length || S.lastPlan) && w.pop >= 1); box.style.display = show ? '' : 'none'; if (!show) return;
  const app = expandAppetite(w); let h = '';
  h += live.map(o => {
    const role = OUT_ROLES[o.role], st = o.state === 'travelling' ? `on the road, arriving in ${Math.max(0, o.arrive - w.day)} day${o.arrive - w.day === 1 ? '' : 's'}` : `${OUT_STAGES[o.stage]} · ${o.pop} people`;
    return `<div class="grp"><a class="lnk" data-oid="${o.id}"><b>${escapeHtml(o.name)}</b></a> <span class="hint">${role.label} · ${st}</span>
      ${o.state === 'active' ? `<div class="polh" style="margin-top:3px"><span class="hint">${LOY_WORDS(o.loyalty)} (${Math.round(o.loyalty * 100)}%)</span><span class="hint">${o.mode === 'sea' ? 'by sea' : 'by land'} · ${Math.round(outFar(w, o.x, o.y))} tiles</span></div><div class="bar"><i style="background:${loyCol(o.loyalty)};width:${Math.round(o.loyalty * 100)}%"></i></div>` : ''}</div>`;
  }).join('');
  if (!live.length) h += `<div class="hint">${S.lastPlan && S.lastPlan.none ? 'The council has looked for good land to settle and found none yet.' : app < 0.6 ? 'The village is wary of leaving home.' : 'No outposts yet. When the village feels cramped or short of timber, stone or food, the council may send settlers.'}</div>`;
  const back = S.back.food + S.back.wood + S.back.stone;
  if (S.founded) h += `<div class="stats" style="margin-top:6px"><div><span class="hint">Founded</span><b>${S.founded}</b></div><div><span class="hint">Sent out</span><b>${S.sent.food + S.sent.wood}</b></div><div><span class="hint">Came home</span><b>${back}</b></div>${S.broke + S.freed ? `<div><span class="hint">Broke away</span><b>${S.broke + S.freed}</b></div>` : ''}${S.failed ? `<div><span class="hint">Failed</span><b>${S.failed}</b></div>` : ''}</div>`;
  if (S.log.length) h += `<div class="story" style="margin-top:6px"><div class="hint">Recent</div>${S.log.slice(0, 3).map(x => `<div>${logLine(x)}</div>`).join('')}</div>`;
  el.innerHTML = h;
}
function neighPanel(w, n) {
  const r = Math.round(n.rel || 0), col = r >= 40 ? '#7ad07a' : r >= 12 ? '#b8d070' : r > -12 ? '#d9c26a' : '#e07a5a', kn = Array.isArray(n.knows) ? n.knows.filter(id => TECHS[id]) : null;
  const ours = Object.keys(w.tech.known), theyOnly = kn ? kn.filter(id => !w.tech.known[id]) : [], weOnly = kn ? ours.filter(id => !kn.includes(id)) : [];
  const names = a => a.slice(0, 6).map(id => escapeHtml(TECHS[id].name)).join(', ') + (a.length > 6 ? ' and ' + (a.length - 6) + ' more' : '');
  const ageOf = kn && kn.length ? Math.max(...kn.map(id => TECHS[id].age)) : null;
  const land = n.reach === 'land', trav = land ? Math.max(1, Math.round(n.dist / 108 * 10) / 10) + ' days on foot' : Math.max(1, Math.round(n.dist / 84 * 10) / 10) + ' days by boat';
  const temper = n.temper == null ? '—' : n.temper > 0.6 ? 'fierce' : n.temper > 0.35 ? 'proud' : 'peaceable';
  const rows = [['People', 'about ' + n.pop + (n.pop > w.pop ? ' (more than us)' : n.pop < w.pop * 0.6 ? ' (fewer than us)' : ' (about as many as us)')], ['Kind', NEIGH_KINDS[n.kind].label], ['Temper', temper], ['Strength', n.strength != null ? Math.round(n.strength) + (w.war && w.settings.raids ? ' fighters, roughly' : '') : '—'], ['Found', 'day ' + (n.foundDay != null ? n.foundDay : '?')], ['Distance', compass(w, n.x, n.y) + ', ' + trav]];
  const dips = [['Treaty', PACT_NAMES[n.pact || 0]], ['Trades done', n.tradeCount || 0], ['Gifts and aid', n.gifts || 0], ['Favours owed to us', n.owes || 0], ['Raids on us', n.raids || 0]];
  if (n.grudge > 0.05) dips.push(['Grudge', n.grudge > 0.5 ? 'deep' : 'some']); if (n.tribute > w.day) dips.push(['Paid for peace until', ydText(n.tribute)]);
  const knowHtml = kn ? `<div class="hint">Knows ${kn.length} crafts${ageOf != null ? ', as far as the ' + AGES[ageOf] : ''}.</div>${theyOnly.length ? `<div class="hint"><b>They know, we do not:</b> ${names(theyOnly)}</div>` : ''}${weOnly.length ? `<div class="hint"><b>We know, they do not:</b> ${names(weOnly)}</div>` : ''}${(n.space || 0) ? `<div class="hint">${i18n('Space programme: {a} of {b} final technologies', { a: n.space, b: FINAL_IDS.length })}${w.space && w.space.rival && w.space.rival.nid === n.id ? ' · ' + i18n('has a colony on another world') : ''}.</div>` : ''}` : '<div class="hint">What they know is a mystery to us so far.</div>';
  return `<h3>Settlement</h3><div class="big">${escapeHtml(n.name)}</div><div class="hint">${escapeHtml(NEIGH_KINDS[n.kind].blurb)} Offers ${escapeHtml(NEIGH_PROFILE[n.kind].goods)}.</div>
    <div class="polh" style="margin-top:6px"><span class="hint">${relLabel(r)} toward us (${r > 0 ? '+' : ''}${r})</span><span class="hint">${PACT_NAMES[n.pact || 0]}</span></div><div class="bar"><i style="background:${col};width:${Math.round((r + 100) / 2)}%"></i></div>
    ${sec('About', kvs(rows))}${sec('Dealings', kvs(dips))}${sec('Knowledge', knowHtml)}${n.colony ? sec('Origin', `<div class="hint">Founded on ${ydTag(n.colony.day)} by ${escapeHtml(n.colony.circle)}, who left ${n.colony.mode === 'peace' ? 'in peace' : 'in bitterness'}.</div>`) : ''}${n.hist && n.hist.length ? sec('Recent history', n.hist.slice(0, 8).map(h => `<div class="hint">${logLine(h)}</div>`).join('')) : ''}`;
}
function outpostPanel(w, o) {
  const role = OUT_ROLES[o.role], travelling = o.state === 'travelling', share = Math.round(outShare(w, o) * 100);
  const rows = [['Kind', role.label], ['People', travelling ? o.pop + ' on the road' : o.pop + ' (room for ' + o.cap + ')'], ['Stage', travelling ? 'not yet built' : OUT_STAGES[o.stage]], ['Distance', Math.round(outFar(w, o.x, o.y)) + ' tiles ' + (o.mode === 'sea' ? 'by sea' : 'on foot') + ', about ' + o.days + ' days'], ['Led by', escapeHtml(o.leader)], ['Founded', dateText(o.day)]];
  if (!travelling) rows.push(['Share sent home', share + '%'], ['Sent so far', (o.sentHome || 0) + ' goods'], ['Making', (OUT_ROLES[o.role].key === 'food' ? 'food' : OUT_ROLES[o.role].key) + ' (' + (Math.round(o.rich * 100)) + '% rich site)']);
  return `<h3>${role.label.replace(/^./, c => c.toUpperCase())}</h3><div class="big">${escapeHtml(o.name)}</div><div class="hint">${travelling ? 'Settlers are on their way to found it.' : `Settlers from the village who ${role.verb}. They feed themselves and send a share home.`}</div>
    ${travelling ? '' : bar('Loyalty to the village: ' + LOY_WORDS(o.loyalty), o.loyalty * 100, loyCol(o.loyalty)) + bar('Stores of food', clamp(o.food / (30 + o.pop * 7) * 100, 0, 100), '#e0a458')}
    ${sec('Details', kvs(rows))}${o.founders && o.founders.length ? sec('Founders', `<div class="hint">${o.founders.map(escapeHtml).join(', ')}${o.fl > o.founders.length ? ' and others' : ''}</div>`) : ''}`;
}
/* v0.45: in Play, the village can make moves toward a neighbour it has met */
function moveButtons(w, n) {
  if (!(w.play && w.play.on) || !n.met) return '';
  return '<div class="movebar">' + Object.keys(MOVES).map(a => { const why = canMove(w, n, a), odds = a === 'gift' ? '' : ' · ' + i18n('about {p}% to work', { p: Math.round(100 * moveOdds(w, n, a)) }); return `<button data-move="${a}" data-nid="${n.id}" ${why ? 'disabled' : ''} title="${escapeHtml(i18n(MOVES[a].blurb) + odds + (why ? ' (' + why + ')' : ''))}">${i18n(MOVES[a].label)}</button>` }).join('') + '</div>';
}
function renderNeigh() {
  const w = world, el = $('neighCard'), box = el.parentElement; box.style.display = w.neigh ? '' : 'none'; if (!w.neigh) return; box.style.order = w.neigh.some(n => n.found) ? '' : '9'; /* v0.38.1: sized to its content; with nobody met yet it drops to the bottom of the tab */
  const anyLand = w.neigh.some(n => n.reach === 'land');
  if (!w.has('boats') && !anyLand) { el.innerHTML = '<div class="hint">Beyond the horizon the sea may hide other lands. With boats, the village could one day find out.</div>'; return }
  if (!w.has('boats') && !w.neigh.some(n => n.found)) { el.innerHTML = '<div class="hint">Other peoples live beyond the hills. Hunters and curious villagers will go looking for them.</div>'; return }
  const found = w.neigh.filter(n => n.found), left = w.neigh.length - found.length, vy = w.voyage && w.vills.find(v => v.id === w.voyage.id);
  let html = vy ? (w.voyage.land ? `<div class="hint" style="margin-bottom:6px">🥾 ${escapeHtml(vy.name)} is exploring on foot, looking for other peoples.</div>` : `<div class="hint" style="margin-bottom:6px">⛵ ${escapeHtml(vy.name)} is at sea, bound for unknown shores.</div>`) : '';
  if (w.visit) { const vn = w.neigh.find(x => x.id === w.visit.n); if (vn) html += `<div class="hint" style="margin-bottom:6px">${w.visit.type === 'raid' ? '⚔️ Raiders from' : vn.reach === 'land' ? '🛖 Visitors from' : '⛵ A ship from'} ${escapeHtml(vn.name)} ${vn.reach === 'land' ? 'are in the village.' : 'is at the dock.'}</div>` }
  if (w.fortifyUntil > w.day) html += `<div class="hint" style="margin-bottom:6px">🛡 The village is on guard for ${w.fortifyUntil - w.day} more days.</div>`;
  html += found.map(n => {
    const r = Math.round(n.rel || 0), col = r >= 40 ? '#7ad07a' : r >= 12 ? '#b8d070' : r > -12 ? '#d9c26a' : '#e07a5a', pct = Math.round((r + 100) / 2);
    return `<div class="grp"><b class="nblink" data-nb="${n.id}" style="cursor:pointer;text-decoration:underline dotted" title="Show details">${escapeHtml(n.name)}</b> <span class="hint">${NEIGH_KINDS[n.kind].label} · about ${short(n.pop)} people</span>
      <div class="polh" style="margin-top:3px"><span class="hint">${relLabel(r)} (${r > 0 ? '+' : ''}${r})</span><span class="hint">${PACT_NAMES[n.pact || 0]}</span></div><div class="bar"><i style="background:${col};width:${pct}%"></i></div>
      <div class="hint">${compass(w, n.x, n.y)} · ${n.reach === 'land' ? Math.max(1, Math.round(n.dist / 108 * 10) / 10) + ' day' + (n.dist > 140 ? 's' : '') + ' on foot' : Math.max(1, Math.round(n.dist / 84 * 10) / 10) + ' day' + (n.dist > 100 ? 's' : '') + ' by boat'} · offers ${escapeHtml(NEIGH_PROFILE[n.kind].goods)}</div>
      ${moveButtons(w, n)}${n.colony ? `<div class="hint">Founded on ${ydTag(n.colony.day)} by ${escapeHtml(n.colony.circle)}, who left ${n.colony.mode === 'peace' ? 'in peace' : 'in bitterness'}.</div>` : ''}${n.tribute > w.day ? `<div class="hint">Paid for peace until ${ydTag(n.tribute)}</div>` : ''}${n.hist && n.hist[0] ? `<div class="hint">${logLine(n.hist[0])}</div>` : ''}</div>`;
  }).join('');
  html += left ? `<div class="hint" style="margin-top:6px">${left} more land${left > 1 ? 's' : ''} may lie in the mist.${w.neigh.some(n => !n.found && n.reach === 'navigation') && !w.has('navigation') ? ' The farthest need better navigation.' : ''}</div>` : '';
  el.innerHTML = html; el.onclick = e => { const mv = e.target.closest('[data-move]'); if (mv && !mv.disabled) { const nb = w.neigh.find(x => String(x.id) === mv.dataset.nid); if (nb) { doMove(w, nb, mv.dataset.move, 'player'); renderNeigh() } return } const b = e.target.closest('[data-nb]'); if (!b) return; const nb = w.neigh.find(x => String(x.id) === b.dataset.nb); if (nb) { selected = nb; showTab('village'); evShowAt(nb.x, nb.y) } };
}
const UNIT_ICON = { militia: '🪓', spearman: '🔱', archer: '🏹', swordsman: '⚔️', legionary: '🛡', musketeer: '🔫' };
/* ---- the city card: layout character, density, rings, hamlets, redevelopment ---- */
const STYLE_COL = ['#9a7b52', '#b98f55', '#9aa0a6', '#b5574a', '#7f8fb0', '#6c7a89', '#4f6d8a', '#3f6f9a', '#4a9a6a'];
function tabsLine() { try { const t = tabProbe(); if (!t) return 'tabs: n/a'; return 'tabs: ' + t.buttons + ' buttons, ' + (t.covered.length ? 'COVERED: ' + t.covered.join(', ') : 'all clear') + (t.cursor ? ', cursor ' + t.cursor : '') + (t.bar ? ', bar ' + t.bar : '') + (t.side ? ', side ' + t.side : '') + (t.view ? ', window ' + t.view : '') } catch (e) { return 'tabs: probe failed' } }
function diagExtras() { const errs = typeof dbgAllErrors === 'function' ? dbgAllErrors(world).slice(-3).map(r => r.where + ': ' + r.msg + ' x' + r.count) : []; return `browser: touch pointers held ${ptrs.size}${pinch ? ' (pinch on)' : ''} · speed ${speed} · loop: ${(DBG.tpf || 0).toFixed(1)} ticks/frame, ${(DBG.stepMs || 0).toFixed(1)} ms ticking, ${DBG.frameMs.toFixed(1)} ms/frame, ${DBG.fps.toFixed(0)} drawn fps (display calls ${(DBG.rafFps || 0).toFixed(0)}/s), longest gap ${Math.round(DBG.lastDtMax || 0)} ms · ${perfVerdict(speed)} · zoom ${R.cam.z.toFixed(2)} · window ${innerWidth}x${innerHeight} · ratio ${devicePixelRatio} · ${tabsLine()} · storage ${DBG.persist || 'not asked yet'}` + (errs.length ? '\nrecent errors: ' + errs.join(' | ') : '\nrecent errors: none') }
function wireLineCopy(a, shown, full) {       // short text shown, the full line copied on a click (copy cursor); still selectable
  if (!a || a._copied) return; a.textContent = shown; a.title = 'Click to copy the full world line (paste it into the Seed box to rebuild this world)'; a.style.cursor = 'copy';
  a.onclick = () => { if (window.getSelection && String(window.getSelection())) return; try { navigator.clipboard.writeText(full); a._copied = true; a.textContent = 'Copied to the clipboard'; setTimeout(() => { a._copied = false; a.textContent = shown }, 1200) } catch (e) { } };
}
function renderWorldLine() { const w = world; try { for (const id of ['worldLine', 'worldLine2']) wireLineCopy($(id), worldLineShort(w), worldLine(w)); renderDiagText() } catch (e) { } }
function renderDiagText() { const d = $('diagText'); if (!d || !d.parentElement.open) return; let t = ''; try { t = diagText(world) } catch (e) { t = 'world line: ' + worldLineShort(world) + '\n(the full snapshot could not be built: ' + (e && e.message || e) + ')' } try { t += '\n' + diagExtras() } catch (e) { t += '\n(browser details unavailable: ' + (e && e.message || e) + ')' }
  /* v0.38.2: rewrite only when the text changed and never while part of it is selected, so it can be selected and copied (the paused game rebuilt it every second and cleared the selection) */
  if (d.textContent === t) return; try { const sel = getSelection(); if (sel && !sel.isCollapsed && d.contains(sel.anchorNode)) return } catch (e) { } d._text = t; d.textContent = t }
function diagCopyText() { const d = $('diagText'); let t = ''; try { t = diagText(world) + '\n' + diagExtras() } catch (e) { t = d ? d.textContent : '' } return t }
{ const dd = $('diagText'); if (dd) dd.parentElement.addEventListener('toggle', renderDiagText) }
/* the district list and the chosen district's card, with group orders while playing (v0.37) */
function districtCard(w) {
  const D = districtsView(w), sel = D.list.find(d => d.key === R.distSel), playing = !!(w.play && w.play.on), orders = (w.play && w.play.dorders) || {};
  const legend = Object.keys(D.kinds || {}).map(q => `<span><i style="display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:3px;background:rgb(${QUARTERS[q].rgb.join(',')})"></i>${i18n(QUARTERS[q].name)}</span>`).join('');       /* v0.51 (#295): the quarters, in their colours */
  let h = `<div class="hint" style="margin-top:8px">${D.list.length} districts, ${D.total} people. Click the map or a name to choose one.</div>${legend ? `<div class="hint" style="display:flex;flex-wrap:wrap;gap:2px 10px;margin-top:3px">${legend}</div>` : ''}<div style="display:flex;flex-wrap:wrap;gap:3px;margin:3px 0">${D.list.slice().sort((a, b) => b.pop - a.pop).slice(0, 14).map(d => `<button class="btn" data-dsel="${d.key}" style="padding:1px 6px;${d.key === R.distSel ? 'outline:1px solid #ffe58a' : ''}">${escapeHtml(d.name)} ${d.pop}</button>`).join('')}</div>`;
  if (!sel) return h;
  const ord = orders[sel.key], tiers = sel.tiers.map((n, i) => n ? `${n} ${HOUSE_STYLES[i].toLowerCase()}${n === 1 ? '' : 's'}` : '').filter(Boolean).join(', '), notes = [];
  if (sel.full) notes.push('no spare beds'); if (!sel.stores && w.of('store').length) notes.push('no store of its own'); if (!sel.farms && sel.pop > 40) notes.push('no fields here');
  if (sel.pop > 20) { const miss = SVC_TYPES.filter(t => !SERVICES[t].dock && !SERVICES[t].rural && t !== 'distrhall' && (t !== 'police' || (w.settings && w.settings.crime)) && w.of(t).length && !svcAt(w, t, Math.round(sel.cx), Math.round(sel.cy))).map(t => SERVICES[t].name.toLowerCase()); if (miss.length) notes.push(i18n('no {list} within reach', { list: miss.slice(0, 3).map(x => i18n(x)).join(', ') })) }       // v0.53 (#337): the weakest spots show on the card, and the planner builds there first
  h += `<div style="border:1px solid var(--line);border-radius:6px;padding:6px 8px;margin-top:4px"><b>${escapeHtml(sel.name)}</b> <span class="hint">${sel.pop} people</span><div class="hint">${sel.homes} homes, ${sel.beds} beds: ${tiers || 'none'}. ${sel.farms} farms, ${sel.stores} stores, ${sel.shops} workshops and markets, ${sel.camps} camps.${notes.length ? ' <span style="color:#e0b86a">' + notes.join('; ') + '.</span>' : ''}</div>`;
  h += playing ? `<div class="hint" style="margin-top:4px">Group order: its crowd works at</div><div style="display:flex;gap:3px;margin-top:2px">${[['', 'auto'], ['farm', 'farming'], ['wood', 'firewood'], ['stone', 'stone']].map(([k, l]) => `<button class="btn" data-dkey="${sel.key}" data-dord="${k}" style="padding:1px 7px;${(ord || '') === k ? 'outline:1px solid #8fd18b' : ''}">${l}</button>`).join('')}</div>` : '<div class="hint" style="margin-top:4px">Switch to Play to give this district a group order.</div>';
  return h + '</div>';
}
/* City design card: the plan, the looks score, and the project ledger */
function designCard(w) {
  const D = w.design; if (!D || !D.style) return w.pop >= 60 ? `<div class="hint" style="margin-top:6px">${i18n('No plan yet. The council will draw one once the village reaches {n} people.', { n: DESIGN.first })}</div>` : '';
  const view = districtsView(w), rows = view.list.filter(d => D.beauty[d.key] !== undefined).sort((a, b) => D.beauty[a.key] - D.beauty[b.key]);
  let h = `<div style="border:1px solid var(--line);border-radius:6px;padding:6px 8px;margin-top:6px"><div class="hint">${designText(w)}</div>${w.renew && renewText(w) ? `<div class="hint" style="margin-top:3px">${escapeHtml(renewText(w))}</div>` : ''}`;
  h += rows.slice(0, 6).map(d => `<div class="hint" style="display:flex;gap:6px;align-items:center"><span title="${escapeHtml(d.name)}" style="width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(d.name)}</span><span style="flex:1;height:6px;background:var(--line);border-radius:3px"><i style="display:block;height:6px;border-radius:3px;width:${D.beauty[d.key]}%;background:#9bbf7a"></i></span><b style="width:24px;text-align:right">${D.beauty[d.key]}</b></div>`).join('');
  const play = typeof puOn === 'function' && puOn(), wait = D.ledger.filter(e => e.state === 'proposed'), L = D.ledger.filter(e => e.state !== 'proposed').slice(0, 3), STATE = { done: i18n('finished'), lapsed: i18n('lapsed'), rejected: i18n('turned down'), taken: i18n('approved') };
  for (const e of wait) h += `<div class="proj" style="margin-top:6px;padding:5px 6px;border:1px solid var(--acc);border-radius:5px"><div class="hint"><b>${i18n('Waiting for you:')}</b> ${escapeHtml(e.text)}</div>${e.options.map(o => `<button class="btn" style="display:block;width:100%;text-align:left;margin-top:3px;${o.id === e.def ? 'border-color:var(--acc)' : ''}" data-ddec="${e.id}" data-dopt="${o.id}">${o.id === e.def ? i18n('Approve: ') : i18n('Change to: ')}${escapeHtml(o.text)}</button>`).join('')}<button class="btn" style="display:block;margin-top:3px" data-ddec="${e.id}" data-dopt="reject">${i18n('Turn it down')}</button></div>`;
  if (L.length) h += `<div class="hint" style="margin-top:4px">${i18n('Projects')}</div>` + L.map(e => `<div class="hint">${escapeHtml(e.text)} · ${STATE[e.state] || i18n('under way')} · ${cnYear(e.day)}</div>`).join('');
  if (play) h += `<div class="hint" style="margin-top:6px">${i18n('Approve automatically:')}</div><div class="hint">${Object.keys(DESIGN_KINDS).map(k => `<label style="margin-right:8px;white-space:nowrap"><input type="checkbox" data-drule="${k}"${D.rules && D.rules[k] ? ' checked' : ''}> ${escapeHtml(i18n(DESIGN_KINDS[k]))}</label>`).join('')}</div>`;
  return h + '</div>';
}
/* v0.58 (#414): one line on homes: how many, how full, and what is wrong. Tap "empty" to visit the empty homes one by one. In a big town the crowd is not placed in houses, so "empty" is only counted while everyone is in play. */
const emptyHomes = w => crowdSize(w) ? [] : w.houses().filter(h => !h.occ.length);
function housingLine(w) {
  const n = w.houses().length, beds = w.beds(), over = w.pop - beds, empty = emptyHomes(w); if (!n && !w.pop) return '';
  const warn = t => `<span style="color:#e0b86a">${t}</span>`, bits = [`${i18n('Homes')} <b>${n}</b>`, `${i18n('beds')} <b>${beds}</b>`];
  bits.push(over > 0 ? warn(i18n('{n} more people than beds', { n: over })) : i18n('{n}% in use', { n: beds ? Math.round(100 * w.pop / beds) : 0 }));
  if (empty.length) bits.push(`<a class="lnk" data-empty="1" href="#">${i18n('{n} empty', { n: empty.length })}</a>`);
  return `<div class="hint housing" style="margin-bottom:4px">${bits.join(' · ')}</div>`;
}
let _emptyAt = 0;
$('cityCard').addEventListener('click', e => {
  const a = e.target.closest('a[data-empty]'); if (!a || !world) return; e.preventDefault(); const list = emptyHomes(world); if (!list.length) return;
  const o = list[_emptyAt++ % list.length], T = CFG.T; selected = o; follow = false; { const cg = { ...R.cam }; R.cam.x = (o.x + 0.5) * T; R.cam.y = (o.y + 0.5) * T; if (R.cam.z < 1.2) R.cam.z = 1.2; clampCam(); camFrom(cg) } pinAdd(o.x, o.y, 2, true); updateUI();
});
function renderCity() {
  const w = world, el = $('cityCard'); if (!el) return; if (!w._lv) { el.innerHTML = housingLine(w) + '<div class="hint">The town is still too small to map.</div>'; return }
  const s = cityStats(w), b = s.bias, tot = s.beds.reduce((a, c) => a + c, 0) || 1, lay = b.compact > 0.75 ? 'tight and orderly' : b.compact > 0.5 ? 'fairly compact' : b.compact > 0.3 ? 'loose' : 'spread out';
  const why = []; if (w.rx && w.rx.A > 0.6) why.push('strong authority'); if (w.rx && w.rx.A < 0.25) why.push('little central authority'); if (w.settings.philosophy === 'martial') why.push('a martial outlook'); if (w.settings.philosophy === 'mercantile') why.push('a love of the shore and market'); if (typeof threatLevel === 'function' && threatLevel(w) > 0.35) why.push('danger from outside');
  const bits = []; if (s.cleared.farm) bits.push(`${s.cleared.farm} field${s.cleared.farm === 1 ? '' : 's'} given up to building`); if (s.cleared.ruin) bits.push(`${s.cleared.ruin} ruin${s.cleared.ruin === 1 ? '' : 's'} cleared`); if (s.paved) bits.push(`${s.paved} path tiles paved where people walk`); if (s.surfaced) bits.push(`${s.surfaced} busy road tiles improved`);
  let html = housingLine(w) + `<div class="hint" style="margin-bottom:4px"${bits.length ? ` title="So far: ${bits.join(', ')}."` : ''}>The town is laid out <b>${lay}</b>${why.length ? ' (' + why.join(', ') + ')' : ''}.</div>`;
  html += `<div class="hint">Homes by style (beds)</div><div style="display:flex;height:9px;border-radius:3px;overflow:hidden;margin:2px 0 3px">${s.beds.map((n, i) => n ? `<i title="${HOUSE_STYLES[i]}: ${s.byStyle[i]} homes, ${n} beds" style="width:${(100 * n / tot).toFixed(1)}%;background:${STYLE_COL[i]}"></i>` : '').join('')}</div>`;
  html += `<div class="hint">${s.byStyle.map((n, i) => n ? `<span style="color:${STYLE_COL[i]}">■</span> ${n} ${HOUSE_STYLES[i].toLowerCase()}${n === 1 ? '' : 's'}` : '').filter(Boolean).join(' · ') || 'No homes yet.'}</div>`;
  html += `<div class="hint" style="margin-top:4px">Homes in the old core <b>${s.core}</b> · inner ring <b>${s.inner}</b> · outer ring <b>${s.outer}</b>${s.hamlets.length ? ' · hamlets <b>' + s.hamlet + '</b>' : ''}. Land value at homes <b>${s.avgLv}</b> of ${s.vmax} at the dearest ground.</div>`;
  if (s.hamlets.length) {       // v0.56 (#396): one line that folds open
    const j = s.hamlets.filter(h => h.joined !== undefined).length;
    html += `<details class="earlier"${_clOpen.ham ? ' open' : ''} ontoggle="_clOpen.ham=this.open"><summary class="hint">${s.hamlets.length} hamlet${s.hamlets.length === 1 ? '' : 's'}${j ? ' · ' + j + ' joined the city' : ''}</summary>${s.hamlets.map(h => `<div class="hint"><b>${escapeHtml(h.name)}</b> · ${h.n} home${h.n === 1 ? '' : 's'} · founded ${cnYear(h.day)}${h.joined !== undefined ? ' · joined ' + cnYear(h.joined) : ''}</div>`).join('')}</details>`;
  }
  if (typeof designText === 'function') html += designCard(w);
  const hd = w.hdiag; if (hd && hd.why.length && w.beds() < w.pop + 2) html += `<div class="hint" style="margin-top:4px;color:#e0b86a">Housing is held up: ${escapeHtml(hd.why.join('; '))}.</div>`;
  if (typeof svcFx === 'function' && SVC_TYPES.some(t => w.of(t).length)) {            // v0.46: what the town services reach (share of people within range of each kind)
    const fx = svcFx(w), rows = SVC_TYPES.filter(t => w.of(t).length && !SERVICES[t].rural).map(t => { const bs = w.of(t), pc = Math.round(100 * fx[t]), burning = bs.filter(b => b.fire).length; return `<div class="polh" title="${escapeHtml(i18n(SERVICES[t].gives))}"><span class="hint">${escapeHtml(i18n(svcName(bs[0])))}${bs.length > 1 ? ' ×' + bs.length : ''}${burning ? ' 🔥' : ''}</span><span class="hint">${i18n('{n}% of people covered', { n: pc })}</span></div><div class="bar"><i style="background:${pc >= 70 ? '#7ad07a' : pc >= 40 ? '#d9c26a' : '#e07a5a'};width:${pc}%"></i></div>` });
    html += `<div class="hint" style="margin-top:6px"><b>${i18n('Town services')}</b></div>${rows.join('')}`;
  }
  const mb = (id, on, t) => `<button id="${id}" class="btn${on ? ' on' : ''}" aria-pressed="${!!on}">${i18n(t)}</button>`;
  html += `<div class="mapbtns"><span class="hint">${i18n('On the map:')}</span>${mb('lvBtn', R.lvShow, 'Land value')}${mb('distBtn', R.distShow, 'Districts')}${w.design && w.design.style ? mb('beautyBtn', R.beautyShow, 'Beauty') : ''}</div>`;
  if (R.distShow) html += districtCard(w);
  if (R.beautyShow) html += `<div class="hint" style="margin-top:4px">${i18n('Each district block is tinted by its looks: red is plain or spoilt, green is well kept. The number is the score out of 100.')}</div>`;
  if (R.lvShow) html += `<div class="hint" style="margin-top:4px">${i18n('Green is cheap ground, red is dear. Value comes from the centre, services, roads and the shore, so early on only the ground around the camp is tinted.')}</div>`;
  el.innerHTML = html; const bt = $('lvBtn'); if (bt) bt.onclick = () => { R.lvShow = !R.lvShow; renderCity() };
  const bb = $('beautyBtn'); if (bb) bb.onclick = () => { R.beautyShow = !R.beautyShow; renderCity() };
  el.querySelectorAll('[data-ddec]').forEach(b => b.onclick = () => { designDecide(world, +b.dataset.ddec, b.dataset.dopt); renderCity() });
  el.querySelectorAll('[data-drule]').forEach(b => b.onchange = () => { designRule(world, b.dataset.drule, b.checked); renderCity() });
  const db = $('distBtn'); if (db) db.onclick = () => { R.distShow = !R.distShow; if (!R.distShow) R.distSel = null; renderCity() };
  el.querySelectorAll('[data-dsel]').forEach(b => b.onclick = () => { R.distSel = +b.dataset.dsel; renderCity() });
  el.querySelectorAll('[data-dord]').forEach(b => b.onclick = () => { districtOrder(world, +b.dataset.dkey, b.dataset.dord || null); renderCity() });
}
function renderWar() {
  const w = world, el = $('warCard'), box = el.parentElement; if (!w.neigh) { box.style.display = 'none'; return } box.style.display = '';
  const W = w.war, on = w.settings.raids, rolls = W ? W.rolls : {}, ids = Object.keys(rolls), t = threatLevel(w), tgt = targetSize(w);
  if (on && !ids.length && !(W && (W.battles.length || W.campaign || W.repelled || W.won || W.lost || W.drawn || W.fallen)) && t < 0.05) { el.innerHTML = '<div class="hint">No danger felt and no soldiers.</div>'; return }
  if (!on && !ids.length && !(W && W.battles.length)) { el.innerHTML = '<div class="hint">Peace holds. Turn on <b>Raids and war</b> in Settings and hostile neighbours may attack the dock and the outposts, and the council may answer with soldiers.</div>'; return }
  const byT = {}; for (const id of ids) { const r = rolls[id]; byT[r.t] = (byT[r.t] || 0) + 1 }
  const away = W ? W.away.length : 0, mor = W ? Math.round(W.morale * 100) : 70, col = mor >= 60 ? '#7ad07a' : mor >= 35 ? '#d9c26a' : '#e07a5a';
  let html = `<div class="hint" style="margin-bottom:4px">Danger felt: ${t < 0.05 ? 'none' : t < 0.35 ? 'a little' : t < 0.8 ? 'real' : 'grave'}${tgt ? ` · the council wants about ${tgt} under arms` : ''}${projBuilt(w, 'watchtower') ? ' · 🗼 watchtower keeps watch' : ''}${projBuilt(w, 'barracks') ? ' · barracks drill the ranks' : ''}</div>`;
  if (ids.length) html += `<div class="grp"><b>${ids.length} under arms</b> <span class="hint">strength ${armyPower(w).toFixed(1)}${away ? ` · ${away} away on campaign` : ''}</span>
    <div class="hint">${UNIT_ORDER.filter(k => byT[k]).map(k => `${UNIT_ICON[k]} ${byT[k]} ${byT[k] === 1 ? UNITS[k].one : UNITS[k].name.toLowerCase()}`).join(' · ')}</div>
    <div class="polh" style="margin-top:3px"><span class="hint">Morale</span><span class="hint">${mor}%</span></div><div class="bar"><i style="background:${col};width:${mor}%"></i></div></div>`;
  else html += '<div class="hint">No standing soldiers.</div>';
  if (W && W.campaign) { const n = w.neigh.find(x => x.id === W.campaign.n); html += `<div class="hint" style="margin-top:4px">⚔️ The army is marching on ${escapeHtml(n ? n.name : 'a neighbour')}; it is due back around ${ydTag(W.campaign.back)}.</div>` }
  if (W && (W.repelled || W.won || W.lost || W.drawn || W.fallen || W.slain || W.battles.length)) {
    html += `<div class="hint" style="margin-top:6px">Raids beaten off ${W.repelled} · campaigns won ${W.won}, lost ${W.lost}, drawn ${W.drawn} · fallen ${W.fallen} · enemies slain ${W.slain}${W.plunder ? ' · plunder ' + W.plunder : ''}${W.sacked ? ' · outposts overrun ' + W.sacked : ''}</div>`;
    if (W.battles.length) html += `<div style="margin-top:6px">${compactList('battles', W.battles.map(b => `<div class="hint">${ydTag(b.d)}: ${b.kind === 'campaign' ? 'campaign against' : b.kind === 'outpost' ? (b.at ? escapeHtml(b.at) + ' against' : 'outpost against') : 'raid by'} ${escapeHtml(b.foe)} · <b>${b.outcome}</b> · lost ${b.lostOurs || 0}, enemy ${b.lostTheirs || 0}</div>`), 5, 24)}</div>`;
  }
  el.innerHTML = html;
}
function renderDeaths() {
  const w = world, el = $('deathCard'); if (!el) return;
  const all = deathTotals(w);
  const total = Object.values(all).reduce((a, b) => a + b, 0);
  if (!total) { el.innerHTML = '<div class="hint">Nobody has died yet. When they do, the causes are tallied here so you can see what to prepare for.</div>'; return }
  const yr = w.year, cur = w.dyr[yr] || {}, prev = w.dyr[yr - 1] || {}, keys = Object.keys(DEATH_KINDS).sort((a, b) => (all[b] || 0) - (all[a] || 0)), sum = o => keys.reduce((a, k) => a + (o[k] || 0), 0);
  const mx = Math.max(1, ...keys.map(k => all[k] || 0));
  let h = `<div class="polh"><span class="hint"><b>${total}</b> deaths in all</span><span class="hint">this year ${sum(cur)} · last year ${sum(prev)}</span></div>
    <div class="dgrid"><span class="hint"></span><span class="hint"></span><span class="hint dn">all</span><span class="hint dn">this yr</span><span class="hint dn">last yr</span>`;
  for (const k of keys) { const D = DEATH_KINDS[k], n = all[k] || 0; if (!n && !(cur[k] || prev[k])) continue;
const ys = []; for (let y = 1; y <= yr; y++) ys.push((w.dyr[y] || {})[k] || 0); const dv = `data-vals="${ys.join(',')}" data-label="${escapeHtml(D.label)} deaths a year" data-tip="${escapeHtml(D.label + ': ' + n + ' in all (' + Math.round(n / total * 100) + '%), ' + (cur[k] || 0) + ' this year, ' + (prev[k] || 0) + ' last year.\n' + D.tip)}"`;
    h += `<span ${dv} class="sparkable" style="color:${D.col}">${D.label}</span><div class="bar" ${dv} style="margin:6px 0"><i style="background:${D.col};width:${Math.round(n / mx * 100)}%"></i></div><b class="dn">${n} <span class="hint">${Math.round(n / total * 100)}%</span></b><b class="dn">${cur[k] || 0}</b><b class="dn">${prev[k] || 0}</b>` }
  h += '</div>';
  const grp = { child: 0, adult: 0, elder: 0 }; for (const y in w.dyr) for (const g in grp) grp[g] += w.dyr[y][g] || 0;
  if (grp.child + grp.adult + grp.elder) h += `<div class="hint" style="margin-top:2px">Recorded by age: ${grp.child} children · ${grp.adult} adults · ${grp.elder} elders</div>`;
  const worry = keys.find(k => k !== 'age' && ((cur[k] || 0) + (prev[k] || 0)) >= 2) || keys.find(k => k !== 'age' && (all[k] || 0) >= 3);
  if (worry) h += `<div class="cn" style="margin-top:6px"><b>${DEATH_KINDS[worry].label} is the main preventable cause.</b> <span class="hint">${DEATH_KINDS[worry].tip}</span></div>`;
  if (w.dlog.length) { const rows = w.dlog.map(d => { const K = DEATH_KINDS[d.k] || DEATH_KINDS.age, why = i18n(d.why ? d.why.replace(/^(was|were)\s+/, '') : K.label.toLowerCase()), age = `${d.age} (≈${humanYears((d.age + 0.5) * CFG.DPS * 4 / CFG.LIFE_BASE)})`; return `<div class="hint" title="${ydText(d.day)}: ${escapeHtml(d.name)}, ${d.age}, ${escapeHtml(d.why || K.label)}"><span style="color:${K.col}">●</span> ${escapeHtml(d.name)}, ${age} · ${escapeHtml(why)} · ${ydText(d.day)}</div>` }); h += `<details style="margin-top:6px"${w.deathOpen ? ' open' : ''} ontoggle="world.deathOpen=this.open"><summary class="hint">${i18n('Recent deaths')} (${w.dlog.length})</summary>${compactList('deaths', rows, 8, 60)}</details>` }
  el.innerHTML = h;
}
function renderCulture() {
  const w = world, el = $('cultCard'), C = w.cul; if (!C) { el.innerHTML = '<div class="hint">Weddings, funerals and shared stories will build a culture here.</div>'; return }
  const sick = plagueSick(w), sc = Math.round(C.score), col = sc >= 55 ? '#7ad07a' : sc >= 25 ? '#d9c26a' : '#e07a5a';
  const P = C.p || { trad: 0, learn: 0, her: 0, tog: 0 }, kf = cultureKnownFor(w), pc = v => v >= 55 ? '#7ad07a' : v >= 25 ? '#d9c26a' : '#e07a5a';
  let html = `<div class="polh" title="${escapeHtml(i18n('Culture is four things, each 0 to 100 and measured per person, so a big town is not simply a bigger number: Traditions (weddings, funerals and story nights lately), Learning (a library, curious minds, crafts known), Heritage (years, old homes kept, great works) and Togetherness (mood and unity). The overall figure is their weighted mean. It slightly speeds up research and nudges how the village is governed.'))}"><span class="hint">${i18n('Culture')} <span style="opacity:.6">ⓘ</span></span><span class="hint">${sc}/100</span></div><div class="bar"><i style="background:${col};width:${sc}%"></i></div>
    ${kf ? `<div class="hint" style="margin-top:3px">${i18n(kf)}</div>` : ''}
    ${['trad', 'learn', 'her', 'tog'].map(k => `<div class="polh" style="margin-top:3px"><span class="hint">${i18n(CULT.names[k])}</span><span class="hint">${Math.round(P[k])}</span></div><div class="bar" style="height:4px"><i style="background:${pc(P[k])};width:${Math.round(P[k])}%"></i></div>`).join('')}
    <div class="hint" style="margin-top:4px">${C.weddings} weddings · ${C.funerals} funerals · ${C.tales} story nights${C.floods ? ' · ' + C.floods + ' floods' : ''}${C.plagues ? ' · ' + C.plagues + ' plagues (' + (deathTotals(w).plague || 0) + ' dead)' : ''}</div>`;
  if (sick) html += `<div class="hint" style="margin-top:4px">🤒 ${sick} ill${C.plague.quarantine ? ', quarantined' : ''}.</div>`;
  if (C.guilds.length) html += C.guilds.map(g => `<div class="grp"><b>${escapeHtml(g.name)}</b> <span class="hint">${g.members} members · dues paid ${Math.round(g.dues)}</span></div>`).join(''); else html += '<div class="hint" style="margin-top:4px">No guilds yet (they need coinage and five in one trade).</div>';
  if (C.sold || C.stolen || C.caught || C.stolenBy || C.lostSpies) html += `<div class="hint" style="margin-top:6px">Lessons sold ${C.sold} (${short(Math.round(C.earned))} coins) · crafts lost to spies ${C.stolen}, spies caught ${C.caught}${C.stolenBy ? ' · crafts taken ' + C.stolenBy : ''}${C.lostSpies ? ' · our spies caught ' + C.lostSpies : ''}</div>`;
  if (w.out && w.out.list.some(o => o.head)) html += `<div class="hint" style="margin-top:6px">Outpost leaders: ${w.out.list.filter(o => o.head && o.state === 'active').map(o => escapeHtml(o.head) + ' of ' + escapeHtml(o.name)).join(', ')}</div>`;
  el.innerHTML = html;
}
function renderChron() {
  const w = world, C = w.chron, el = $('chronCard'); if (!C) return;
  const ls = Object.keys(LESSONS).filter(k => C.lessons[k] > 0.04).sort((a, b) => C.lessons[b] - C.lessons[a]);
  let html = ls.length ? ls.map(k => `<div class="pol"><div class="polh"><span>${LESSONS[k].name}</span><span class="hint">${C.lessons[k] >= 0.8 ? 'learned hard' : C.lessons[k] >= 0.55 ? 'learned' : C.lessons[k] >= 0.3 ? 'learning' : 'a first scare'}</span></div><div class="bar"><i style="background:var(--acc);width:${Math.round(C.lessons[k] * 100)}%"></i></div></div>`).join('') + '<div class="hint" style="margin-bottom:6px">Hard times teach the village what to prepare for; the lessons fade slowly, and a library helps them last.</div>' : '<div class="hint" style="margin-bottom:6px">Nothing hard has taught the village anything yet.</div>';
  el.innerHTML = html;
}
function renderProjects() {
  const w = world, P = w.proj, el = $('projCard'); if (!P) return;
  const first = Object.keys(PROJECTS).some(id => w.has(PROJECTS[id].tech));
  if (!first) { el.innerHTML = '<div class="hint">Once the village masters carpentry, masonry or watchtowers, the council may commit to a great project: a hall, library, bastion or monument.</div>'; return }
  let html = '';
  if (P.active) {
    const p = PROJECTS[P.active.type], bp = w.bps.find(b => b.type === P.active.type), have = bp ? bp.have.wood + bp.have.stone : 0, need = bp ? bp.cost.wood + bp.cost.stone : 1, pr = bp ? bp.prog / bp.time : 0;
    html += `<div class="big">${p.name}</div><div class="hint">${escapeHtml(p.pitch)}. Raised since ${ydTag(P.active.since)}${P.active.names.length ? ' with ' + P.active.names.map(escapeHtml).join(' and ') : ''}.</div>
      <div class="hint" style="margin-top:6px">Materials ${Math.round(100 * have / need)}% · construction ${Math.round(100 * pr)}%</div><div class="bar"><i style="background:var(--acc);width:${Math.round(100 * (0.5 * have / need + 0.5 * pr))}%"></i></div>`;
  } else html += `<div class="hint">${P.cooldown > 0 ? 'The village is resting before its next great undertaking.' : 'No project underway. The council weighs one when stores allow.'}</div>`;
  const done = Object.keys(P.done);
  html += `<div style="margin-top:8px">${done.length ? done.map(id => `<div class="polh" style="cursor:help" title="${escapeHtml(PROJECTS[id].gives)}${P.done[id].names && P.done[id].names.length ? ' Raised by ' + P.done[id].names.map(escapeHtml).join(' and ') + '.' : ''}"><span><b>${PROJECTS[id].name}</b></span><span class="hint">Y${P.done[id].year}</span></div>`).join('') : '<div class="hint">Nothing finished yet.</div>'}</div>`;
  const next = projAvailable(w).filter(id => !(P.active && P.active.type === id));
  if (next.length) html += `<div class="hint" style="margin-top:6px">Within reach: ${next.map(id => PROJECTS[id].name).join(', ')}</div>`;
  el.innerHTML = html;
}
function renderEcon() {
  const w = world, E = w.econ, card = $('econCard'), box = $('moneyBox'); box.style.display = w.has('trade') || w.has('coinage') ? '' : 'none'; card.style.display = w.has('trade') ? '' : 'none'; if (!w.has('trade')) return;
  const coin = w.has('coinage'), arrow = d => d > 0.15 ? '▲' : d < -0.15 ? '▼' : '•', ad = w.vills.filter(v => v.isAdult()), rich = ad.slice().sort((a, b) => (b.coins || 0) - (a.coins || 0)).slice(0, 3), cs = ad.map(v => v.coins || 0).sort((a, b) => a - b);
  const c = E.caravan;
  card.innerHTML = `${coin ? '' : '<div class="era"><b>Bartering</b><span class="hint">no coins yet</span></div>'}
    <table class="prices">${['wood', 'stone', 'food'].map(k => `<tr><td>${k}</td><td>${coin ? E.prices[k].toFixed(1) + ' coins' : short(w.stock[k]) + ' in store'}</td><td class="tr ${E.trend[k] > 0.15 ? 'up' : E.trend[k] < -0.15 ? 'down' : ''}">${arrow(E.trend[k])}</td></tr>`).join('')}</table>
    <div class="hint">${w.of('market').length ? (c ? `${escapeHtml(c.name)} ${c.sea ? '(by ship) ' : ''}stay until ${ydTag(c.leaves)}.` : `Next merchants expected around ${ydTag(E.nextCaravan)}.`) : 'Build a market and merchants will come.'}</div>
    <div class="ledger">${compactList('trades', E.trades.map(t => `<div class="techrow">${escapeHtml(t.text)}<span class="hint">${ydTag(t.day)}</span></div>`), 2, 12)}</div>
    ${coin ? `<div class="hint" style="margin-top:6px">Wealth: median ${short(cs.length ? cs[cs.length >> 1] : 0)} coins · richest ${rich.map(v => escapeHtml(v.name) + ' ' + short(v.coins || 0)).join(', ') || '–'}</div>` : ''}`;
}
/* v0.56 (#396): the treasury over time, drawn under the coins in the money card */
function treasuryLine(w) {
  const tr = w.stats && w.stats.s && w.stats.s.treasury ? w.stats.s.treasury.slice(-48) : []; if (tr.length < 4) return '';
  const lo = Math.min(...tr), hi = Math.max(...tr), sp = Math.max(1, hi - lo), W = 200, H = 26;
  return `<svg class="tline" width="100%" height="${H}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><title>Treasury over the last ${tr.length} readings: ${Math.round(lo)} to ${Math.round(hi)} coins</title><polyline fill="none" stroke="#8fd18b" stroke-width="1.5" points="${tr.map((v, i) => (i / (tr.length - 1) * W).toFixed(1) + ',' + (H - 2 - (v - lo) / sp * (H - 4)).toFixed(1)).join(' ')}"/></svg>`;
}
/* v0.41: the Treasury part of the card: the budget, what came in and went out by kind (this year and last), public works, and in Play the hands to change it */
function treasuryCard(w) {
  const V = treasuryView(w); if (!V) return ''; const mine = typeof puOn === 'function' && puOn() && w.play && w.play.auto.treasury === false, row = r => `<tr><td>${escapeHtml(i18n(r.name))}</td><td>${r.now}</td><td class="hint">${r.was || '–'}</td></tr>`;
  const opt = (v, cur, t) => `<option value="${v}"${v === cur ? ' selected' : ''}>${escapeHtml(t)}</option>`, ctl = mine ? `<div class="tctl">
    <label>${i18n('Budget')} <select data-tset="preset">${Object.keys(BUDGETS).map(k => opt(k, V.preset, i18n(BUDGETS[k].name))).join('')}${V.preset === 'custom' ? opt('custom', 'custom', i18n('Custom')) : ''}</select></label>
    <label>${i18n('Works share')} <input type="range" data-tset="works" min="0" max="60" value="${Math.round(V.works * 100)}"> <span class="hint">${Math.round(V.works * 100)}%</span></label>
    <label>${i18n('Wages')} <select data-tset="wages">${opt('full', V.wages, i18n('Full'))}${opt('half', V.wages, i18n('Half'))}${opt('none', V.wages, i18n('None'))}</select></label>
    <label>${i18n('Relief')} <select data-tset="relief">${opt('on', V.relief, i18n('When food is low'))}${opt('famine', V.relief, i18n('Only in a famine'))}${opt('off', V.relief, i18n('Never'))}</select></label>
    <label>${i18n('Next works')} <select data-tset="focus">${opt('auto', V.focus, i18n('Whatever is needed'))}${Object.keys(WORKS).map(k => opt(k, V.focus, i18n(WORKS[k].name))).join('')}</select></label></div>` : '';
  return `<div class="tsec"><div class="hint" style="margin-top:8px"><b>${escapeHtml(i18n('Budget: {name}', { name: i18n(V.budget.name) }))}</b> (${V.by === 'player' ? i18n('set by you') : V.by === 'council' ? i18n('set by the council on {day}', { day: ydTag(V.set) }) : i18n('the default')})</div>
    <div class="hint">${escapeHtml(i18n(V.budget.blurb))}${V.arrears >= 3 ? ' <b>' + i18n('Wages are behind.') + '</b>' : ''}</div>${ctl}
    <table class="prices tbook"><tr><td><b>${i18n('Income')}</b></td><td class="hint">Y${V.year}</td><td class="hint">${i18n('last')}</td></tr>${V.income.map(row).join('')}<tr><td><b>${i18n('Total')}</b></td><td>${V.inTotal}</td><td class="hint">${V.prevIn || '–'}</td></tr>
    <tr><td><b>${i18n('Spending')}</b></td><td></td><td></td></tr>${V.spending.map(row).join('')}<tr><td><b>${i18n('Total')}</b></td><td>${V.outTotal}</td><td class="hint">${V.prevOut || '–'}</td></tr></table>
    <div class="hint">${i18n('Set aside for public works: {n} coins', { n: V.pot })}${V.wells ? ' · ' + i18n('wells dug {n}', { n: V.wells }) : ''}${V.walls ? ' · ' + i18n('wall stages {n}', { n: V.walls }) : ''}${V.reliefTotal ? ' · ' + i18n('food bought in famines {n}', { n: V.reliefTotal }) : ''}</div>
    ${V.log.length ? `<div class="ledger">${V.log.slice(0, 1).map(l => `<div class="techrow">${escapeHtml(i18n(WORKS[l.kind].name))} · ${i18n('{n} coins', { n: l.cost })}<span class="hint">${ydTag(l.day)}</span></div>`).join('')}</div>` : ''}</div>`;
}
/* v0.41: the settlement's rank and the next great works, each with its reward stated before it is won */
function renderRanks() {
  const w = world, el = $('rankCard'); if (!el) return; const V = ranksView(w), recent = V.last && w.day - V.last.day <= 12;
  const bar = (f, c) => `<span style="display:block;height:6px;background:var(--line);border-radius:3px"><i style="display:block;height:6px;border-radius:3px;width:${Math.round(100 * f)}%;background:${c || 'var(--acc)'}"></i></span>`;
  let h = `<div class="era"><b>${escapeHtml(i18n(V.rank.name))}</b><span class="hint">${V.next ? i18n('{n} more people to become a {rank}', { n: V.toNext, rank: i18n(V.next.name).toLowerCase() }) : i18n('the highest rank')}${V.renown ? ' · ' + i18n('renown {n}', { n: V.renown }) : ''}</span></div>${V.next ? bar(V.frac) : ''}`;
  if (recent) h += `<div class="hint" style="margin-top:6px;padding:4px 6px;border:1px solid var(--acc);border-radius:5px">${V.last.kind === 'rank' ? escapeHtml(i18n('★ New rank: {rank}. A feast and gifts from the neighbours.', { rank: i18n(V.rank.name) })) : escapeHtml(i18n('★ Ambition won: {name}', { name: i18n((AMBITIONS.find(a => a.id === V.last.id) || {}).name || '') }))}</div>`;
  h += V.ambitions.length ? `<div class="hint" style="margin-top:8px"><b>${i18n('Ambitions')}</b></div>` + V.ambitions.map(a => `<div style="margin-top:5px"><div style="display:flex;justify-content:space-between;gap:6px"><b>${escapeHtml(i18n(a.name))}</b><span class="hint">${a.have} / ${a.want}</span></div>${bar(a.have / a.want, '#9bbf7a')}<div class="hint">${escapeHtml(i18n(a.text))} ${escapeHtml(i18n('Reward: {r}.', { r: a.reward }))}</div></div>`).join('') : `<div class="hint" style="margin-top:8px">${i18n('No ambitions to chase just now. New ones appear as the settlement grows and learns.')}</div>`;
  if (V.done.length || V.hist.length) h += `<details class="earlier" style="margin-top:8px"${_clOpen.won ? ' open' : ''} ontoggle="_clOpen.won=this.open"><summary class="hint">${i18n('Won {n} of {t}', { n: V.done.length, t: V.total })}</summary><div class="hint">${V.done.map(d => escapeHtml(i18n(d.name))).join(', ')}</div>${V.hist.slice().reverse().map(x => `<div class="techrow">${escapeHtml(i18n((RANKS.find(r => r.id === x.rank) || {}).name || x.rank))}<span class="hint">Y${x.year}</span></div>`).join('')}</details>`;
  el.innerHTML = h;
}
function renderTreasury() {
  const w = world, card = $('treasuryCard'), on = w.has('coinage'); card.style.display = on ? '' : 'none'; if (!on) return;
  const a = document.activeElement; if (a && card.contains(a) && /^(SELECT|INPUT)$/.test(a.tagName)) return;       // do not rebuild a control while it is being used
  const V = treasuryView(w); card.innerHTML = `<div class="era"><b>${i18n('{n} coins', { n: short(V.treasury) })}</b><span class="hint">${i18n('about {n} in a day · tax {p}%', { n: V.perDay, p: Math.round(taxRate(w) * 100) })}</span></div>${treasuryLine(w)}${treasuryCard(w)}`; wireTreasury(card);
}
function wireTreasury(card) {
  card.querySelectorAll('[data-tset]').forEach(el => { const go = () => { treasurySet(world, el.dataset.tset, el.dataset.tset === 'works' ? el.value / 100 : el.value); renderTreasury() }; if (el.type === 'range') el.onchange = go; else el.onchange = go });
}
/* v0.57 (#380): the Jobs card. Every adult's job by name, grouped in eight fields, counted for the whole town (the people followed one by one stand for everyone else);
   needed / steady / crowded comes from the same numbers the village works by; a job opens to the people who do it */
const jobsOpen = new Set(), ROLE_STORE = { woodcutter: 'wood', miner: 'stone', farmer: 'food', hunter: 'food', fisher: 'food' };
function jobsData(w) {
  const S = livelihoodSummary(w), L = LIV(w), rt = resourceTargets(w), jobs = new Map(); let adults = 0, working = 0;
  const stateOf = id => {
    const res = ROLE_STORE[id]; if (res) { const q = rt.eff[res] / Math.max(1, rt.tgt[res]); return q < 0.6 ? 'needed' : q > 1.6 ? 'crowded' : 'steady' }
    if (id === 'builder') return w.bps.length > 3 ? 'needed' : 'steady'; const r = L.tdone[id]; return !r ? 'steady' : r.J < r.D * 0.6 ? 'needed' : r.J > r.D * 1.3 ? 'crowded' : 'steady';
  };
  const town = !!(w.crowd && w.crowd.workers), fx = town ? svcFx(w) : null, want = town ? { 'Shops and offices': officeDemand(w) - officeDesks(w) > 50, 'Care and safety': w.has('hospitals') && fx.hospital < 0.6, 'Learning and science': fx.school < 0.6 } : null;
  const stateIn = (field, id) => town && !ROLE_STORE[id] && id !== 'builder' ? (want[field] ? 'needed' : 'steady') : stateOf(id);       // v0.59: in a town with a crowd a few followed villagers say little about what is missing; the desks, the hospitals and the schools do
  const row = (name, field, id) => { let j = jobs.get(field + '|' + name); if (!j) jobs.set(field + '|' + name, j = { name, field, n: 0, who: [], state: stateIn(field, id) }); return j };
  for (const v of w.vills) { if (!v.isAdult() || v.isElder()) continue; adults++; const id = v.role || v.trade, job = id && jobNamed(w, id, v.id); if (!job) continue; working++; const j = row(job.name, job.field, id); j.n++; j.who.push(v) }
  for (const r of S.rows) if (r.D > 0.5 && stateOf(r.id) === 'needed' && !w.vills.some(v => v.trade === r.id && !v.role)) { const job = jobNamed(w, r.id, 1); if (job) row(job.name, job.field, r.id) }       // wanted, and nobody does it yet
  const crowd = w.crowd ? w.crowd.adults : 0, k = adults ? (adults + crowd) / adults : 1;
  /* v0.59 (#380): the numbers per field are those of the whole town (what the crowd worked at today), shared out over the jobs the villagers in play have */
  let all = Math.round(working * k); if (w.crowd && w.crowd.workers) { const TF = townFields(w); all = 0;
    for (const m of jobMix(w)) row(m.name, m.field, m.id).w = m.w; const ws = {}; for (const j of jobs.values()) { j.w = (j.w || 0.3) + j.n * 0.25; ws[j.field] = (ws[j.field] || 0) + j.w }
    for (const f of JOB_FIELDS) all += TF[f]; for (const [k2, j] of [...jobs]) { j.total = Math.round(TF[j.field] * j.w / ws[j.field]); if (j.total < 1 && !j.n) jobs.delete(k2) } }
  else for (const j of jobs.values()) j.total = Math.round(j.n * k);
  return { S, adults: Math.round(adults * k), working: Math.min(all, Math.round(adults * k)), jobs: [...jobs.values()] };
}
const JOB_STATE = { needed: '<em class="jneed">▲ needed</em>', crowded: '<em>▼ crowded</em>', steady: '<em>steady</em>' };
const jobState = s => JOB_STATE[s].replace(s, i18n(s));
function renderLiv() {
  const w = world, el = $('livCard'); if (!el) return;
  if (w.vills.length < 6) { el.innerHTML = `<div class="hint">${i18n('Too few people for jobs yet.')}</div>`; return }
  const D = jobsData(w), S = D.S, num = n => n.toLocaleString(I18N.lang === 'es' ? 'es' : 'en-US'), pct = D.adults ? Math.round(100 * D.working / D.adults) : 0;
  const goods = Object.entries(S.goods).filter(([, x]) => x >= 1).map(([k, x]) => k + ' ' + Math.round(x)).join(' · '), without = D.adults - D.working;
  const tip = [goods && `Goods in the village: ${goods}`, `Dreams achieved: ${S.stats.dreams} · jobs invented: ${S.stats.invented}`].filter(Boolean).join('\n');
  let h = `<div class="era" title="${escapeHtml(tip)}"><b>${i18n('{n}% of adults have work', { n: pct })}</b><span class="hint">${without ? i18n('{n} without', { n: num(without) }) : ''}</span></div>${S.ot ? `<div class="cnorders">${S.ot === 1 ? 'Volunteers are working longer hours.' : 'Longer hours have been ordered.'}</div>` : ''}`;
  for (const f of JOB_FIELDS) {
    const list = D.jobs.filter(j => j.field === f).sort((a, b) => b.total - a.total); if (!list.length) continue;
    const n = list.reduce((a, j) => a + j.total, 0), need = list.filter(j => j.state === 'needed'), full = list.filter(j => j.state === 'crowded').reduce((a, j) => a + j.total, 0), state = full > n / 2 ? 'crowded' : need.reduce((a, j) => a + Math.max(1, j.total), 0) > n * 0.4 ? 'needed' : 'steady', open = jobsOpen.has(f);
    h += `<div class="jrow jf" data-jf="${f}" role="button" tabindex="0" aria-expanded="${open}"><i>${open ? '▾' : '▸'}</i><span>${i18n(f)}</span>${jobState(state)}<b>${num(n)}</b></div>`;
    if (open) for (const j of list) {
      const key = f + '|' + j.name, on = jobsOpen.has(key);
      h += `<div class="jrow jj" data-jf="${escapeHtml(key)}" role="button" tabindex="0" aria-expanded="${on}"><i></i><span>${escapeHtml(i18n(j.name))}</span>${jobState(j.state)}<b>${num(j.total)}</b></div>`;
      if (on) h += `<div class="jwho">${j.who.slice(0, 20).map(v => `<button class="plink" data-jv="${v.id}">${escapeHtml(fullName(v))}</button>`).join('') || `<span class="hint">${i18n('Nobody yet.')}</span>`}${j.total > Math.min(20, j.who.length) && j.who.length ? `<span class="hint">${i18n('and {n} more', { n: num(j.total - Math.min(20, j.who.length)) })}</span>` : ''}</div>`;
    }
  }
  el.innerHTML = h;
}
function personGo(id) { const v = world.vills.find(x => x.id === id); if (!v) return; { const cg = { ...R.cam }; R.cam.x = v.x * CFG.T; R.cam.y = v.y * CFG.T; clampCam(); camFrom(cg) } follow = false; selected = v; showTab('village'); updateUI() }
{
  const go = e => { const p = e.target.closest('[data-jv]'); if (p) return personGo(+p.dataset.jv); const r = e.target.closest('[data-jf]'); if (!r) return; const k = r.dataset.jf; if (jobsOpen.has(k)) jobsOpen.delete(k); else jobsOpen.add(k); renderLiv() };
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#livCard')) go(e) });
  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('#livCard .jrow')) { e.preventDefault(); e.stopPropagation(); go(e) } }, true);
}
function renderRegime() {
  const w = world, R = w.regime, el = $('regimeCard'); if (!R) return;
  const col = { auth: '#e0705a', comm: '#c4a24a', pious: '#b89cf0', indus: '#9aa3ab', open: '#6fb0e0', cohes: '#7ad07a' }, chief = councilMembers(w).find(m => m.title === 'Chief'), heir = R.heir ? w.vills.find(v => v.id === R.heir) : null;
  let h = `<div class="big" style="margin-bottom:2px">${escapeHtml(R.label)}</div><div class="hint" style="margin-bottom:8px">${escapeHtml(REGIME_TXT[R.label] || '')}</div>`;
  h += AXES.map(k => `<div class="polh"><span>${AXIS_TXT[k]}</span><span class="hint">${Math.round(R.ax[k] * 100)}</span></div><div class="bar"><i style="background:${col[k]};width:${Math.round(R.ax[k] * 100)}%"></i></div>`).join('');
  if (chief) h += `<div class="hint" style="margin-top:6px"><b style="color:var(--ink)">${escapeHtml(chief.v.name)}</b> leads. ${escapeHtml(R.leaderText.replace(chief.v.name + ' is', 'Is'))}</div>`;
  h += `<div class="hint" style="margin-top:4px">${R.ax.auth > 0.65 ? 'The Chief names the council.' : 'Councils are elected.'}${heir ? ` Heir: ${escapeHtml(heir.name)}.` : ''}${R.prophet ? ` ${escapeHtml(R.prophet.name)} preaches.` : ''}</div>`;
  /* v0.56 (#395): the last change is shown; earlier ones and the counts of troubles are in its hover text */
  const S = w.strife, n = (k, one, many) => k ? [`${k} ${k > 1 ? many || one + 's' : one}`] : [];
  const past = R.history.slice(1, 8).map(x => `Y${x.year}: ${x.from} to ${x.to}`);
  const counts = [].concat(n(R.dynasty, 'inherited leadership'), n(R.coups, 'coup'), n(R.revolts, 'uprising'), n(R.purges, 'purge'), S ? [].concat(n(S.secessions, 'secession'), n(S.strikes, 'strike'), n(S.clashes, 'clash', 'clashes'), n(S.casualties, 'dead in the fighting', 'dead in the fighting'), n(S.schisms, 'sect')) : []);
  const tip = [past.length ? 'Before that:\n' + past.join('\n') : '', counts.join(' · ')].filter(Boolean).join('\n');
  if (R.history.length || tip) h += `<div class="hint" style="margin-top:6px${tip ? ';cursor:help' : ''}"${tip ? ` title="${escapeHtml(tip)}"` : ''}>${R.history.length ? `Last change Y${R.history[0].year}: ${escapeHtml(R.history[0].from)} to ${escapeHtml(R.history[0].to)}` : 'Past troubles'}${tip ? ' ⓘ' : ''}</div>`;
  if (S) {
    const ln = [];
    if (S.shadow) ln.push(`<b style="color:#e0705a">Rival council:</b> ${escapeHtml(S.shadow.name)} under ${escapeHtml(S.shadow.leaderName)}, ${w.day - S.shadow.since} days`);
    if (S.civil) ln.push(`<b style="color:#e0705a">Fighting</b> between the council and ${escapeHtml(S.civil.name)}`);
    if (S.strike) ln.push(`<b style="color:#d9a24a">Strike:</b> ${escapeHtml(S.strike.name)} over ${escapeHtml(ISSUE_TXT[S.strike.issue].name.toLowerCase())}`);
    if (S.sect) ln.push(`<b style="color:#b89cf0">${escapeHtml(S.sect.name)}</b> (${DOCTRINES[S.sect.doctrine].label.toLowerCase()}, ${S.sect.stance}): ${S.sect.members.length} followers`);
    if (ln.length) h += `<div class="hint" style="margin-top:8px;line-height:1.5">${ln.join('<br>')}</div>`;
  }
  el.innerHTML = h;
}
/* one quiet sentence about where the population came from this past year */
/* v0.40 growth: a small coloured chip (arrow and yearly rate) on the population heading row beside the mood, so it takes no new space. The line below, which was already there, keeps last year's births, arrivals, deaths and departures, and when the village is not growing it says why instead. */
function growthParts(w) { return [[flowYear(w, 'born'), 'born'], [flowYear(w, 'arrived'), 'arrived'], [flowYear(w, 'died'), 'died'], [flowYear(w, 'left'), 'left']].filter(p => p[0] > 0).map(p => `${p[0]} ${p[1]}`) }
function growthChip(w) {
  const g = growthStatus(w), icon = { growing: '▲', slowing: '↗', flat: '→', falling: '▼' }[g.state], pct = ' ' + (Math.round(g.rate * 100) > 0 ? '+' : '') + Math.round(g.rate * 100) + '%';
  if (!w.pop || g.state === 'new') return '';                  // v0.58 (#420): nothing to say yet, or nobody left
  const bo = flowYear(w, 'born'), ar = flowYear(w, 'arrived'), di = flowYear(w, 'died'), le = flowYear(w, 'left'), gain = bo + ar, loss = di + le, net = gain - loss, L = [];
  L.push(`${g.word}: ${pct.trim()} a year`);
  L.push(`Past year: ${net > 0 ? '+' : net < 0 ? '−' : ''}${Math.abs(net)} people (${gain} gained, ${loss} lost)`);
  if (gain) L.push(`  Gained: ${[bo && bo + ' born', ar && ar + ' arrived'].filter(Boolean).join(', ')}`);
  if (loss) L.push(`  Lost: ${[di && di + ' died', le && le + ' left'].filter(Boolean).join(', ')}`);
  if (g.reasons.length) L.push('Why: ' + g.reasons.join(', '));
  return `<span class="gchip" data-spark="pop" data-tip="${escapeHtml(L.join('\n'))}" style="color:${g.col};border-color:${g.col}66;background:${g.col}1f">${icon}${pct}</span>`;
}
/* v0.57 (#400): one shared line for the village and colony cards: the number, "people", the arrow and percent on one baseline, the word at the right */
const popRow = (n, chip, word, tip) => `<div class="popline"><b class="popn" title="${escapeHtml(tip || '')}">${Math.round(n).toLocaleString(I18N.lang === 'es' ? 'es' : 'en-US')}</b><span class="popw">${i18n('people')}</span>${chip}${word}</div>`;
function colTrend(c) {
  const h = c.hist || []; if (h.length < 3) return ''; const old = h[Math.max(0, h.length - 5)].p || 1, r = Math.round(100 * (c.pop - old) / old), k = r > 1 ? 'growing' : r < -1 ? 'falling' : 'flat';
  return `<span class="gchip" style="color:${{ growing: '#8fd18b', falling: '#e8896f', flat: '#9aa7b4' }[k]}">${{ growing: '▲', falling: '▼', flat: '→' }[k]} ${r > 0 ? '+' : ''}${k === 'flat' ? 0 : r}%</span>`;
}
function flowLine(w) {       // v0.56 (#390): a word or two on the card, the why on hover
  if (!w.flow || !w.pop) return ''; const g = growthStatus(w), parts = growthParts(w), line = (t, why) => `<div class="hint flow" title="${escapeHtml(why)}">${escapeHtml(t)}</div>`;
  if (g.state !== 'growing' && g.state !== 'new' && g.reasons.length) return line({ falling: 'Shrinking', flat: 'Holding steady', slowing: 'Growth is slowing' }[g.state] || 'Not growing', g.reasons.join(' and '));
  const up = flowYear(w, 'born') + flowYear(w, 'arrived') > flowYear(w, 'died') + flowYear(w, 'left');     // a young village has no rate yet: the word only when it really gained people
  return parts.length && (g.state !== 'new' || up) ? line('Growing', 'This past year: ' + parts.join(', ')) : '';
}
/* families, wealth and feuds */
function renderLives() {
  const w = world, el = $('livesCard'), L = w.lives; if (!el || !L) return;
  const ad = adultsOf(w), fams = new Map(); for (const v of w.vills) { const f = fams.get(v.family) || { n: 0, wealth: 0, own: 0, st: 0, ad: 0 }; f.n++; if (v.isAdult()) { f.wealth += wealthOf(v); f.st += v.status || 0; f.ad++ } fams.set(v.family, f) }
  for (const b of w.buildings.values()) if (b.owner) { const o = w.vills.find(v => v.id === b.owner); if (o && fams.get(o.family)) fams.get(o.family).own++ }
  const top = [...fams.entries()].filter(([, f]) => f.ad).sort((a, b) => b[1].st - a[1].st || b[1].n - a[1].n).slice(0, 5), feuds = L.feuds.filter(f => !f.over);
  let h = top.length ? `<div class="hint" style="margin-bottom:3px">Leading families</div>` + top.map(([n, f]) => `<div class="polh"><span><b>${escapeHtml(n)}</b> <span class="hint">${f.n} ${f.n === 1 ? 'person' : 'people'}${f.own ? ' · owns ' + f.own : ''}</span></span><span class="hint">${STATUS_WORDS(f.st / f.ad)}</span></div>`).join('') : '';
  h += feuds.length ? `<div class="hint" style="margin:8px 0 3px">Feuds</div>` + feuds.map(f => `<div class="grp"><b>${escapeHtml(f.na)}</b> <span class="hint">against</span> <b>${escapeHtml(f.nb)}</b> <span class="hint">· ${escapeHtml(f.cause)} · since ${ydTag(f.since)}</span><div class="bar"><i style="background:${f.heat > 0.6 ? '#e07a5a' : '#d9c26a'};width:${Math.round(f.heat * 100)}%"></i></div></div>`).join('') : `<div class="hint" style="margin-top:6px">No family quarrels at the moment.</div>`;
  if (L.past && L.past.length) h += `<details class="evyr" style="margin-top:6px"><summary class="hint">Past feuds (${L.past.length})</summary>` + L.past.slice(0, 12).map(f => `<div class="grp"><b>${escapeHtml(f.na)}</b> <span class="hint">and</span> <b>${escapeHtml(f.nb)}</b> <span class="hint">· ${escapeHtml(f.cause)} · Y${Math.floor(f.since / (CFG.DPS * 4)) + 1}\u2013Y${Math.floor(f.end / (CFG.DPS * 4)) + 1} · ${escapeHtml(f.how)}${f.side ? ' · the council sided with ' + escapeHtml(f.side) : ''}</span></div>`).join('') + `</details>`;
  const S = L.stats; if (S.feuds || S.inherited || S.hobbies) h += `<div class="stats" style="margin-top:6px"><div><span class="hint">Estates passed on</span><b>${S.inherited}</b></div><div><span class="hint">Feuds so far</span><b>${S.feuds}</b></div><div><span class="hint">Mended</span><b>${S.reconciled}</b></div><div><span class="hint">Pastimes enjoyed</span><b>${S.hobbies}</b></div></div>`;
  if (L.log.length) h += `<div class="story" style="margin-top:6px">${L.log.slice(0, 3).map(x => `<div>${logLine(x)}</div>`).join('')}</div>`;
  el.innerHTML = h;
}
function renderCouncil() {
  const w = world, g = w.gov, el = $('councilCard');
  const ENDS = { growth: ['Small and close', 'Growing'], labor: ['Work first', 'More leisure'], law: ['Lenient', 'Strict'], defense: ['Trusting', 'Watchful'], tax: ['Light taxes', 'Heavy taxes'] }, STRENGTH = p => { const a = Math.abs(p); return a < 0.15 ? '' : a < 0.45 ? 'leans' : a < 0.8 ? 'favours' : 'strongly' };
  const meters = ISSUES.map(k => { const p = g.policy[k], e = ENDS[k], a = Math.abs(p), word = STRENGTH(p), side = p > 0 ? e[1] : e[0], col = p > 0 ? '#8fc4e8' : '#e0b070';
    return `<div class="pol"><div class="polh"><span>${ISSUE_TXT[k].name}</span><span class="hint">${word ? word + ' <b style="color:' + col + '">' + side.toLowerCase() + '</b>' : 'balanced'}</span></div><div class="polb"><i class="fill" style="left:${p >= 0 ? 50 : 50 + p * 50}%;width:${a * 50}%;background:${col}"></i><i class="mid"></i><i class="dot" style="left:${(p + 1) / 2 * 100}%"></i></div><div class="polends"><span>${e[0]}</span><span>${e[1]}</span></div></div>` }).join('');
  const mem = councilMembers(w).map(m => { const gr = w.groups.find(x => x.id === m.v.group); return `<span class="chip" title="${escapeHtml(m.v.traitWords().join(', '))}"><i style="background:${gr ? gr.color : '#555'}"></i>${m.title}: ${escapeHtml(m.v.name)}</span>` }).join('');
  const dec = g.decisions.slice(0, 4).map(d => `<div>${ydTag(d.day)} ${escapeHtml((/^to /.test(d.text) ? 'Decided ' + d.text : d.text).replace(/^./, c => c.toUpperCase()))}${d.source === 'claude' ? ' <span class="cl">Claude</span>' : ''}</div>`).join('');
  el.innerHTML = g.council.length ? `<div class="chips" style="margin:0 0 6px">${mem}</div><div class="hint" style="margin-bottom:4px">${(() => { const R = rulingGroup(w); return R ? `Led by <b>${escapeHtml(R.name)}</b>, pledged to ${escapeHtml(platformText(R))}. ` : 'No circle leads; a coalition of independents. ' })()}Approval ${Math.round(g.approval)}% · term ends ${ydTag(g.termEnd)} · ${g.elections} election${g.elections === 1 ? '' : 's'} held${g.welfare ? ' · food relief' : ''}${g.mediation ? ' · mediation' : ''}</div>${meters}<div class="declog">${dec || '<span class="hint">No decisions yet.</span>'}</div>`
    : `<div class="hint">No council yet. When the village has enough adults (8+), they will hold an election.</div>`;
  const ps = g.council.length ? powerShares(w) : []; if (ps.length) el.innerHTML += `<div class="hint" style="margin:8px 0 3px">Who holds power</div><div class="powbar">${ps.map(x => `<i title="${escapeHtml(x.label)} ${Math.round(x.share * 100)}%" style="width:${(x.share * 100).toFixed(1)}%;background:${x.col}"></i>`).join('')}</div><div class="powkey">${ps.slice(0, 4).map(x => `<span><i style="background:${x.col}"></i>${escapeHtml(x.label)} ${Math.round(x.share * 100)}%</span>`).join('')}</div>`;
}
function renderGroups() {
  const w = world, el = $('groupCard');
  if (!w.groups.length) { el.innerHTML = '<div class="hint">No lasting social circles yet. They form as friendships deepen.</div>'; return }
  el.innerHTML = w.groups.map(g => {       // v0.56 (#396): one line each; the platform and who they stand with are in the hover text
    const ally = w.groups.filter(h => h !== g && (g.stance[h.id] || 0) >= 0.3).map(h => h.name), riv = w.groups.filter(h => h !== g && (g.stance[h.id] || 0) <= -0.3).map(h => h.name), ld = nameOf(g.leader);
    const ruling = w.gov.ruling && w.gov.ruling.gid === g.id, cross = !ruling && g.satisfied < -0.4;
    const tip = [ruling ? 'The ruling circle.' : cross ? 'In opposition, and unhappy.' : '', ld ? 'Led by ' + ld + '.' : '', 'Platform: ' + platformText(g) + (g.platform ? ' · focus on ' + FOCUS_TXT[g.platform.focus] : ''), ally.length ? 'Friendly with ' + ally.join(', ') + '.' : '', riv.length ? 'Rivals: ' + riv.join(', ') + '.' : ''].filter(Boolean).join('\n');
    return `<div class="circ" title="${escapeHtml(tip)}"><span class="dot" style="background:${g.color}"></span><b>${escapeHtml(g.name)}${ruling ? ' ★' : ''}</b><span class="hint">${g.members.length} · ${g.platform ? FOCUS_TXT[g.platform.focus] : ''}</span></div>`;
  }).join('');
}

/* ---- selectable-unit panels: small building blocks so every panel reads the same way ---- */
const sec = (title, body) => body ? `<div class="sec"><div class="sech">${title}</div>${body}</div>` : '';
const BLD_MAT_WORLD = new Set(Object.keys(BLD_MATERIAL).filter(k => /^\s*(\(?\s*)?w\b/.test(String(BLD_MATERIAL[k]))));
const kvs = rows => `<div class="stats">${rows.filter(Boolean).map(([k, v]) => `<div><span class="hint">${k}</span><b>${v}</b></div>`).join('')}</div>`;
/* v0.53 (#336): "Workers 12 · mood 71 · tired 20%", the last two only when they matter (amber), no per-person list unless asked */
const workRow = (w, b) => { const L = workLine(w, b); if (!L) return ''; const am = t => `<span style="color:#e0985a">${t}</span>`; return `<div class="hint">Workers <b style="color:var(--ink)">${L.n}</b>${L.lowMood ? ' · ' + am(i18n('mood') + ' ' + L.mood) : ''}${L.longHours ? ' · ' + am(i18n('tired') + ' ' + L.tired + '%') : ''}</div>` };
const vlink = (v, extra) => `<a class="lnk" data-vid="${v.id}">${escapeHtml(v.name)}</a>${extra ? ' <span class="hint">' + extra + '</span>' : ''}`;
const dateText = d => { const L = CFG.DPS * 4; return i18n('Y{y} D{d}', { y: Math.floor((d - 1) / L) + 1, d: ((d - 1) % L) + 1 }) };       // v0.53 (#346): a dated line reads Y280 D23; the overall day number lives in hovers and Diagnostics
/* v0.39.1: short dates and shared compact lists. "Y53 D7" is the day of the 32-day year; the full form is in the hover text. */
const ydTag = d => { const L = CFG.DPS * 4, y = Math.floor((d - 1) / L) + 1, dd = ((d - 1) % L) + 1; return `<b title="Year ${y}, day ${dd} of ${L} (day ${d} overall)">Y${y} D${dd}</b>` };
/* logs are stored as "D123: text" (saves keep them); shown with the Y date (v0.56, #395) */
const logLine = x => escapeHtml(x).replace(/^D(\d+): /, (m, d) => ydTag(+d) + ' ');
const ydText = d => { const L = CFG.DPS * 4; return `Y${Math.floor((d - 1) / L) + 1} D${((d - 1) % L) + 1}` };
/* v0.52: "Y12 · Spring 3", the year, the season and the day of the season (8 days a season); the exact day of the year is in the hover text */
const _clOpen = {};
function compactList(id, rows, recent = 5, max = 30) {       // rows: html strings, newest first; the first few always show, the rest sit in one collapsible block (no inner scrolling)
  if (!rows.length) return '';
  const head = rows.slice(0, recent).join(''), more = rows.slice(recent, max);
  return head + (more.length ? `<details class="earlier"${_clOpen[id] ? ' open' : ''} ontoggle="_clOpen['${id}']=this.open"><summary class="hint">Earlier (${more.length})</summary>${more.join('')}</details>` : '');
}
const humanAge = days => `${ageYears(days)} (about ${humanYears(days)} in human years)`;
const ageYears = days => { const y = days * CFG.LIFE_BASE / (CFG.DPS * 4); return y < 1 ? `${Math.round(days * CFG.LIFE_BASE)} days` : `${y.toFixed(1)} years` };
const spark = h => { const mx = Math.max(1, ...h); return `<span class="spark">${h.map((n, i) => `<i style="height:${Math.max(2, Math.round(16 * n / mx))}px;opacity:${i === h.length - 1 ? 0.55 : 1}" title="${n} visit${n === 1 ? '' : 's'}"></i>`).join('')}</span>` };
const BUILDING_NAMES = { plaza: 'Village square', tavern: 'Tavern', workshop: 'Workshop', power: 'Power station', hall: 'Great Hall', library: 'Library', bastion: 'Bastion', monument: 'Monument', amphitheatre: 'Amphitheatre', granaryhall: 'Great Granary', lighthouse: 'Lighthouse', temple: 'Temple', foundry: 'Foundry', airport: 'Airport', datacentre: 'Data centre', fusionplant: 'Fusion plant', aicentre: 'AI centre', launchsite: 'Launch site', citadel: 'Citadel', barracks: 'Barracks', watchtower: 'Watchtower', market: 'Market square', house: 'Home', farm: 'Field', store: 'Storehouse', campfire: 'Village campfire', dock: 'Dock', logcamp: 'Logging camp', minecamp: 'Mining camp', lodge: 'Hunting lodge', school: 'School', hospital: 'Hospital', theatre: 'Theatre', baths: 'Public baths', firestation: 'Fire station', police: 'Police station', quay: 'Quay' };
const bName = s => SERVICES[s.type] ? svcName(s) : s.type === 'house' ? (isOffice(s) ? 'Office tower' : HOUSE_STYLES[s.style || 0]) : s.type === 'store' ? ['Storehouse', 'Timber storehouse', 'Stone granary'][Math.min(2, s.style || 0)] : BUILDING_NAMES[s.type] || s.type;
const OUTPUT = { logcamp: 'firewood', minecamp: 'stone', lodge: 'food', farm: 'food', dock: 'food', firestation: 'fires fought', quay: 'loads handled' };
const VENUES = { monument: 'sightseers', temple: 'visitors', library: 'readers', lighthouse: 'sightseers', bastion: 'sightseers', citadel: 'sightseers', barracks: 'visits', watchtower: 'sightseers', foundry: 'sightseers', granaryhall: 'sightseers', airport: 'visitors', datacentre: 'sightseers', fusionplant: 'sightseers', aicentre: 'sightseers', launchsite: 'sightseers', plaza: 'visits', tavern: 'visits', hall: 'visits', amphitheatre: 'visits', market: 'visits', campfire: 'visits', dock: 'landings', school: 'pupils', hospital: 'patients', theatre: 'spectators', baths: 'bathers', police: 'patrols', park: 'visitors', office: 'clerks', shops: 'customers', stadium: 'spectators' };
function buildingPanel(w, s, extra) {
  const pct = Math.max(0, Math.round(100 * s.hp / s.maxHp)), cx = s.x + s.w / 2, cy = s.y + s.h / 2;
  const near = w.vills.filter(v => !v.isChild() && Math.hypot(v.x - cx, v.y - cy) < Math.max(s.w, s.h) + 2.5);
  const proj = PROJECTS[s.type] ? PROJECTS[s.type].gives : '', purpose = { plaza: 'The village meets here in the evenings and for councils when there is no hall. Cobbled once masonry is known.', tavern: 'Adults spend evenings here: talk, rumour, and a lift in spirits.', workshop: 'Smiths, carpenters, potters, weavers and other crafts work here side by side, away from the heart of the town.', power: 'Makes power for electric hearths and lamps, enough for a few score of people. It burns coal or oil, or nothing at all once wind and water are known. Short of fuel, it makes less and the village works a little slower.', campfire: 'The first gathering place. Evenings and talk start here.' }[s.type] || (SERVICES[s.type] ? SERVICES[s.type].gives : '');
  const mat = (BLD_MATERIAL[s.type] || (() => '-'))(BLD_MAT_WORLD.has(s.type) ? w : s.style), wr = (BLD_WEAR[s.type] || [0.003])[s.style || 0] || (BLD_WEAR[s.type] || [0.003])[0];
  const facts = kvs([['Age', ageText(w, s)], ['Built', dateText(s.built ?? w.day)], ['Built in', AGES[s.builtEra !== undefined ? s.builtEra : (s.era || 0)]], s.upgraded !== undefined ? ['Rebuilt', dateText(s.upgraded) + ` (${ERAS[s.era || 0]})`] : null, ['Material', escapeHtml(mat)], ['Size', `${s.w} x ${s.h} tiles`], ['Repairs', s.repairs || 0], s.firm ? ['Walls', i18n(s.firm === 2 ? 'Put up in haste after a disaster' : 'Strengthened after a disaster')] : null, isAbandoned(s) ? ['Empty for', s.empty + ' days'] : null, ['Wear', wr * 100 > 0 ? (wr * 3200).toFixed(1) + '% a year' : '-']]);
  let people = '', use = '';
  if (isOffice(s)) {
    const d = desksIn(s); people = sec('Workers', `<div class="hint">${i18n('{n} desks. The town has work for {want} people at desks and room for {have}.', { n: d, want: short(officeDemand(w)), have: short(officeDesks(w)) })}</div>`);
  } else if (s.type === 'house') {
    const res = s.occ.map(id => w.vills.find(v => v.id === id)).filter(Boolean), beds = bedsOf(s);
    people = sec('Residents', `<div class="hint">${res.length ? res.length + ' living here' : crowdSize(w) && !s.empty ? 'Lived in' : 'Empty'} · ${beds} beds${res.length > beds ? ' (children and newborns share)' : ''}</div>` + res.map(v => `<div>${vlink(v, `${ageYears(v.age)} (≈${humanYears(v.age)})${v.role && !v.isChild() ? ' · ' + v.role : ''}`)}</div>`).join(''));
  } else if (s.type === 'farm') {
    const fe = s.fert ?? 1;
    people = sec('Field', `<div class="hint">${['Bare soil, waiting to be sown.', 'Crops growing: ' + Math.round(s.g * 100) + '%.', 'Ripe and ready to harvest.'][s.state]}</div><div class="hint">Soil: <b>${fe >= 1.03 ? 'rich' : fe >= 0.9 ? 'good' : fe >= 0.75 ? 'tired' : 'worn out'}</b> (${Math.round(fe * 100)}% yield). ${fe < 0.85 ? 'Fields left bare in winter recover faster; crop rotation wears the soil half as fast.' : ''}</div>`);
  } else if (s.type === 'store') {
    people = sec('Stores', `<div class="hint">The village holds ${short(Math.round(w.stock.food))} food, ${short(Math.round(w.stock.wood))} firewood and ${short(Math.round(w.stock.stone))} stone of ${short(w.capOf('food'))} food, ${short(w.capOf('wood'))} firewood and ${short(w.capOf('stone'))} stone it can keep. Food keeps in storehouses and granaries; firewood and stone stack in yards that grow with stores, logging camps and quarries, and better stores and tools hold more.</div>`);
  } else if (s.type === 'dock') {
    const bs = w.boats.filter(b => b.dock === s.id);
    const tr = dockTier(s), kinds = {}; for (const b of bs) { const k = b.kind || 'fishing'; kinds[k] = (kinds[k] || 0) + 1 }
    people = sec('Harbour', `<div class="hint"><b style="color:var(--ink)">${TIERS[tr].name}</b>${s.upg ? ' (building a ' + TIERS[s.upg.tier].name.toLowerCase() + ')' : ''}: ${Object.entries(kinds).map(([k, n]) => n + ' ' + SHIPS[k].name.toLowerCase() + (n > 1 ? 's' : '')).join(', ') || 'no ships'} of ${berths(w, s)} berths (${bs.filter(b => b.state === 'out').length} at sea). ${s.catch ? 'Landed ' + Math.round(s.catch) + ' food in all.' : 'No catch landed yet.'}${tr < 3 ? ' ' + (tr === 1 ? 'A quay adds berths and cargo ships.' : 'A port adds carracks and customs revenue.') : ''}</div>`);
  } else if (s.type === 'logcamp' || s.type === 'minecamp' || s.type === 'lodge') {
    const role = { logcamp: 'woodcutter', minecamp: 'miner', lodge: 'hunter' }[s.type], rad = s.type === 'lodge' ? 22 : 14, ws = w.vills.filter(v => v.role === role && Math.hypot(v.x - cx, v.y - cy) < rad + 6);
    people = sec('Workers', workRow(w, s) + ws.slice(0, 5).map(v => `<div>${vlink(v, v.label)}</div>`).join(''));
  } else if (PROJECTS[s.type]) {
    const d = w.proj && w.proj.done[s.type];
    people = sec('A great work', `<div class="hint">${escapeHtml(proj)}</div>` + (d ? `<div class="hint">Finished ${dateText(d.day)}${d.champ ? '. Championed by ' + escapeHtml(d.champ) : ''}${d.names && d.names.length ? '; ' + escapeHtml(d.names.join(' and ')) + ' pledged their labour' : ''}.</div>` : ''));
  } else if (s.type === 'shops') { people = sec('Workers', `<div class="hint">${i18n('About {n} people work here: shopkeepers, cooks and porters.', { n: 9 })}</div>`);
  } else if (s.type === 'farmstead') { const near = w.of('farm').filter(f => Math.hypot(f.x - s.x, f.y - s.y) < STEAD.r).length; people = sec('Field', `<div class="hint">${i18n('It serves {n} fields.', { n: near })}</div>`);
  } else if (s.type === 'market') people = sec('Market', workRow(w, s) + `<div class="hint">Where visiting merchants trade. Surplus goods are sold and shortages bought; the council decides how to deal with each visit.</div>`);
  if (!people && typeof workLine === 'function') { const wl = workLine(w, s); if (wl && wl.n) people = sec('Workers', workRow(w, s) + workersAt(w, s).slice(0, 5).map(v => `<div>${vlink(v, v.label)}</div>`).join('')) }
  if (VENUES[s.type] || s.vtot) {
    const P = popularity(w, s), regs = Object.entries(s.reg || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, n]) => ({ v: w.vills.find(x => x.id === +id), n })).filter(x => x.v);
    const col = P.arrow === '▲' ? '#7ad07a' : P.arrow === '▼' ? '#e0985a' : '#9aa5ae';
    use = sec('Usage', kvs([['This season', P.season], ['Last season', P.last], ['Past year', P.year], ['All time', s.vtot || 0]]) + `<div class="polh" style="margin-top:6px"><span><span style="color:${col}">${P.arrow}</span> Popularity: <b>${P.trend}</b></span>${spark(P.hist)}</div>`
      + `<div class="hint">${P.year ? 'About ' + P.perDay.toFixed(1) + ' ' + (VENUES[s.type] || 'visits') + ' a day. ' : ''}${near.length} villager${near.length === 1 ? '' : 's'} here right now${near.length ? ': ' + near.slice(0, 4).map(v => vlink(v)).join(', ') + (near.length > 4 ? '…' : '') : ''}.</div>`
      + (regs.length ? `<div class="hint">Regulars: ${regs.map(x => vlink(x.v, '×' + x.n)).join(', ')}</div>` : ''));
  }
  if (OUTPUT[s.type]) {
    const O = popularity(w, s, 'oh'), col = O.arrow === '▲' ? '#7ad07a' : O.arrow === '▼' ? '#e0985a' : '#9aa5ae', u = OUTPUT[s.type];
    use += sec('Output', kvs([['This season', Math.round(O.season) + ' ' + u], ['Last season', Math.round(O.last) + ' ' + u], ['Past year', Math.round(O.year) + ' ' + u], ['All time', Math.round(s.otot || 0) + ' ' + u]]) + `<div class="polh" style="margin-top:6px"><span><span style="color:${col}">${O.arrow}</span> Output: <b>${O.trend}</b></span>${spark(O.hist.map(Math.round))}</div>`);
  }
  const hist = [s.last ? `Last event: ${escapeHtml(s.last)}` : '', s.hp / s.maxHp < 0.75 ? (s.repairer ? 'A builder is on the way to mend it.' : 'Needs repair: builders will mend it when wood is available.') : ''].filter(Boolean);
  return `<h3>Building</h3><div class="big">${bName(s)}</div><div class="hint">${escapeHtml(purpose || (s.type === 'logcamp' || s.type === 'minecamp' || s.type === 'lodge' ? extra : '') || '')}</div>
    <div class="polh" style="margin-top:8px"><span>Condition: <b>${condition(s)}</b></span><span class="hint">${Math.round(s.hp)} / ${s.maxHp} hit points</span></div><div class="bar"><i style="background:${conditionColor(s)};width:${pct}%"></i></div>
    ${use}${people}${sec('Details', facts)}${hist.length ? `<div class="hint" style="margin-top:6px">${hist.join('<br>')}</div>` : ''}`;
}
function familyBlock(w, s, home) {
  const by = ids => ids.map(id => w.vills.find(v => v.id === id)).filter(Boolean);
  const ptn = s.partner != null ? by([s.partner])[0] : null, kids = by(s.kids), par = by((s.parentIds || []).filter(x => x != null)), mates = home ? by(home.occ).filter(v => v !== s) : [];
  const fav = Object.entries(s.fav || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t, n]) => `${(BUILDING_NAMES[t] || t).toLowerCase()} ×${n}`).join(', ');
  const rows = [['Partner', ptn ? vlink(ptn) : 'none'], par.length ? ['Parents', par.map(v => vlink(v)).join(', ')] : null, ['Children', kids.length ? kids.slice(0, 6).map(v => vlink(v)).join(', ') + (kids.length > 6 ? '…' : '') : 'none'],
    ['Home', home ? `<a class="lnk" data-bid="${home.id}">cabin at ${home.x},${home.y}</a>${mates.length ? ' with ' + mates.map(v => vlink(v)).join(', ') : ''}` : 'none'], fav ? ['Often found at', escapeHtml(fav)] : null,
    s.isAdult() && (s.role || s.trade || s.side) ? ['Job', escapeHtml(i18n(jobOf(w, s).name)) + (!s.role && (s.trade || s.side) && s.shop ? ' · own shop' : '') + (s.role && s.side ? ' · ' + i18n('side job') + ': ' + escapeHtml(i18n(jobNamed(w, s.side, s.id).name)) : '')] : null, s.isAdult() && dreamText(s) ? ['Dream', escapeHtml(dreamText(s))] : null,
    s.isAdult() && s.hobby ? ['Hobby', HOBBIES[s.hobby].label] : null, s.status !== undefined && s.isAdult() ? ['Standing', STATUS_WORDS(s.status) + (wealthOf(s) >= 1 ? ' · means ' + (wealthOf(s) < 8 ? 'modest' : wealthOf(s) < 30 ? 'comfortable' : 'considerable') : '')] : null, (() => { const ps = propsOf(w, s); return ps.length ? ['Owns', ps.map(b => b.type === 'house' ? 'a home' : 'a field').join(' and ')] : null })(), (() => { const f = feudOf(w, s); return f ? ['Feud', `${f.ka.has(s.id) ? escapeHtml(f.nb) : escapeHtml(f.na)}'s kin, over ${escapeHtml(f.cause)} (${Math.round(f.heat * 100)}% hot)`] : null })(),
    s.output ? ['Work output', `${Math.round(s.output)} units gathered`] : null, s.came ? ['Came from', (s.came.from ? escapeHtml(s.came.from) : i18n('the road, as a traveller')) + ', ' + ydTag(s.came.d)] : null, ['Born', Math.round(w.day - s.age * CFG.LIFE_BASE) < 1 ? i18n('before the village began') : dateText(Math.round(w.day - s.age * CFG.LIFE_BASE))]];
  return sec('Family &amp; life', `<div class="kvl">${rows.filter(Boolean).map(([k, v]) => `<div><span class="hint">${k}</span><span>${v}</span></div>`).join('')}</div>`);
}
/* ---- v0.39.3 (#170): ships, visitors and the things on the ground can be selected too ---- */
function visitorAt(w, p) {
  const T = CFG.T, E = w.econ, c = E && E.caravan, v = w.visit; if (!c && !v) return null; const id = v ? v.n : c && c.from !== undefined ? c.from : null, n = id != null && w.neigh ? w.neigh.find(x => x.id === id) : null;
  if ((c && c.sea) || v) for (const d of [visitDock(w)].filter(Boolean)) { const bt = w.boats.find(x => x.dock === d.id); if (!bt || !d.dir) continue; const sx = (bt.mx + d.dir[0] * 2.2) * T, sy = (bt.my + d.dir[1] * 2.2) * T; if (Math.hypot(sx - p.x, sy - 4 - p.y) < Math.max(16, 24 / R.cam.z)) return { visitor: 'ship', n, raid: !!(v && v.type === 'raid') } }
  if (c && !c.sea) for (const m of w.of('market')) { const wx = m.x * T + 41, wy = m.y * T + 25; if (Math.hypot(wx - p.x, wy - p.y) < Math.max(18, 26 / R.cam.z)) return { visitor: 'wagon', n, raid: false } }
  return null;
}
function boatPanel(w, b) {
  const sh = shipOf(b), dk = w.buildings.get(b.dock), crew = b.crew != null ? w.vills.find(v => v.id === b.crew) : null, hold = b.hold ? Object.entries(b.hold).filter(([, n]) => n > 0).map(([k, n]) => n + ' ' + k).join(', ') : '';
  const job = crew ? crew.jobKind : null, doing = b.state === 'out' ? (job === 'timber' ? 'Fetching timber across the water' : job === 'voyage' ? 'On a trading voyage' : job === 'fish' ? 'Out fishing' : 'At sea') : b.crew != null ? 'Being made ready' : b.noSea ? 'Laid up: no open water within reach' : 'Moored at its dock';
  return `<h3>${b.kind === 'fishing' ? 'Boat' : 'Ship'}</h3><div class="big">${escapeHtml(sh.name)}</div><div class="hint">${doing}</div>` + sec('Details', kvs([
    ['Crew', crew ? vlink(crew) : 'none aboard'], ['Home dock', dk ? `<a class="lnk" data-bid="${dk.id}">dock at ${dk.x},${dk.y}</a>` : 'gone'], ['Carries up to', sh.cap + ' units'], hold ? ['Aboard', escapeHtml(hold)] : null, ['Upkeep', sh.upkeep + ' per day'], ['Open water from the dock', b.range() + ' tiles']]));
}
function visitorPanel(w, s) {
  const E = w.econ, c = E && E.caravan, v = w.visit, n = s.n ? w.neigh.find(x => x.id === s.n.id) : null, what = s.visitor === 'ship' ? (s.raid ? 'Raiders' : 'A visiting ship') : 'A merchant’s wagon';
  let h = `<h3>Visitors</h3><div class="big">${what}</div><div class="hint">${n ? 'From ' + escapeHtml(n.name) + '.' : 'A travelling merchant, not tied to any neighbour.'}${c && !s.raid ? ' Here since ' + ydTag(c.arrived) + ', leaving about ' + ydTag(c.leaves) + '.' : ''}${v ? ' ' + ({ raid: 'They came to fight.', trade: 'They came to trade.', aid: 'They bring help.', teach: 'They came to teach.', migrants: 'Settlers looking for a home.', tribute: 'They came for tribute.', contact: 'A first meeting.', leader: 'Their leader has come to speak.' }[v.type] || '') : ''}</div>`;
  if (n && n.found) h += neighPanel(w, n); return h;
}
/* v0.47 (#238): a discovered site (the yellow-flag places) reads as itself: what it is, how far, who is going, what it may hold */
function sitePanel(w, s) {
  const K = SITE_KINDS[s.kind], D = w.disc, name = K.name.charAt(0).toUpperCase() + K.name.slice(1), dist = Math.round(Math.hypot(s.x - w.cx, s.y - w.cy));
  const ex = D.exped.find(e => e.site === s.id && (e.state === 'running' || e.state === 'pending')), lead = ex && ex.leader ? w.vills.find(v => v.id === ex.leader) : null;
  const status = s.done ? 'Used up.' : ex ? (ex.state === 'pending' ? 'An expedition is planned, waiting for someone to lead it.' : (lead ? escapeHtml(lead.name) + ' leads an expedition ' : 'An expedition is on its way ') + (ex.mode === 'sea' ? 'by boat.' : 'on foot.')) : 'Heard of, not yet visited. The village sends an expedition when it has people and time to spare.';
  const risk = s.risk > 0.07 ? 'a risky journey' : s.risk > 0.05 ? 'some risk' : 'a fairly safe journey';
  return `<h3>Place of interest</h3><div class="big">${escapeHtml(name)}</div><div class="hint">${dist} tiles ${compass(w, s.x, s.y)} of the village${K.sea ? ', out on the water' : ''}${s.known && s.day != null ? ', heard of ' + ydTag(s.day) : ''}</div>
    <div style="margin:6px 0">${status}</div>
    ${sec('Details', kvs([['What people do there', K.how.toLowerCase()], ['Journey', risk], s.mat && w.has(SURVEY[s.mat]) ? ['May hold', MATS[s.mat].name] : null, s.uses > 1 ? ['Can be used', s.uses + ' times'] : null, ['Position', s.x + ', ' + s.y]]))}
    <div class="cnr" style="margin-top:6px"><button data-siteloc="1">Centre the map here</button></div>`;
}
function updateInspector() {
  const w = world, s = selected, el = $('sel');
  if (s instanceof Villager && s.alive) {
    const friends = w.vills.filter(o => o !== s).map(o => ({ o, r: w.getRel(s, o) })).filter(x => Math.abs(x.r) > 15).sort((a, b) => Math.abs(b.r) - Math.abs(a.r)).slice(0, 4);
    const home = s.home != null ? w.buildings.get(s.home) : null, sk = Object.entries(s.skill).filter(([, v]) => v > 0.2).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const gr = w.groups.find(x => x.id === s.group), tt = titleOf(w, s), ptn = s.partner != null ? nameOf(s.partner) : null;
    el.innerHTML = `<h3>Villager<button class="folbtn${follow ? ' on' : ''}" data-follow title="Follow this villager with the camera (F)">◎ Follow</button></h3><div class="big">${escapeHtml(shortName(s))} <span class="hint">of House ${escapeHtml(s.family)}</span></div>
      <div class="hint">${s.sex === 'f' ? 'Woman' : 'Man'} · ${s.stage()} · age ${humanAge(s.age)}${tt ? ' · council ' + tt : ''}${s.role && !s.isChild() ? ' · ' + escapeHtml(i18n(jobOf(w, s) ? jobOf(w, s).name : s.role)).toLowerCase() : ''}${w.war && w.war.rolls[s.id] ? ' · ' + UNITS[w.war.rolls[s.id].t].one + (w.war.away.includes(s.id) ? ' (away on campaign)' : '') : ''}${s.preg > 0 ? ' · expecting' : ''}</div>
      <div class="tags">${s.traitWords().map(t => `<span class="tag">${t}</span>`).join('') || '<span class="tag">Even-tempered</span>'}${gr ? `<span class="tag" style="border-color:${gr.color}">${escapeHtml(gr.name)}</span>` : ''}</div>
      ${s.char ? `<div class="hint" style="margin:4px 0">Character: <b style="color:var(--ink)">${ruthWord(s.char)}</b>, ${faithWord(s.char)}, ${ambWord(s.char)}. ${escapeHtml(upbringingText(s))}</div>` : ''}
      <div style="margin-bottom:6px">${escapeHtml(s.label)}${s.carry ? ' · carrying ' + s.carry.amt + ' ' + s.carry.kind : ''}</div>
      ${thoughtBlock(w, s)}
      ${bar(i18n('Mood') + ' (' + i18n(moodWord(s.mood)) + ')', s.mood, '#c678dd')}${foodBar(s.hunger)}${bar('Energy', s.energy, '#6a8fd0')}${bar('Health', s.health, '#8fd18b')}
      ${s.desire ? `<div class="hint" style="margin:4px 0"><b>${i18n('Life Goal:')}</b> ${escapeHtml(i18n(s.desireText()))}</div>` : ''}
      ${w.has('coinage') ? `<div class="hint">Coins: ${short(s.coins || 0)} (earned ${short(s.earned || 0)} in all)</div>` : ''}
      ${familyBlock(w, s, home)}
      <div class="hint">Skills: ${sk.length ? sk.map(([k, v]) => k + ' (' + skillWord(v) + ')').join(', ') : 'still learning'}</div>
      <div class="hint">Bonds: ${friends.length ? friends.map(f => escapeHtml(f.o.name) + ' ' + (f.r > 0 ? '+' : '') + Math.round(f.r)).join(', ') : 'none yet'}</div>
      ${s.isChild() ? '' : `<div class="opinions"><div class="hint">Opinions</div>${opBar('Growth', s.op.growth)}${opBar('Leisure', s.op.labor)}${opBar('Strict law', s.op.law)}${opBar('Watch', s.op.defense)}${opBar('Taxes', s.op.tax || 0)}</div>`}
      <div class="story"><div class="hint">Life story</div>${s.bio.slice(-8).reverse().map(b => `<div>${ydTag(b.day)} ${escapeHtml(b.text)}</div>`).join('') || '<div class="hint">Just beginning.</div>'}</div>`;
  } else if (s instanceof Animal && s.alive) {
    const mx = s.kind === 'bear' ? 90 : s.kind === 'wolf' ? 40 : s.kind === 'deer' ? 20 : s.kind === 'fox' ? 8 : 5, near = w.vills.filter(v => !v.isChild() && Math.hypot(v.x - s.x, v.y - s.y) < 8), pack = s.kind === 'wolf' ? w.animals.filter(a => a.alive && a.kind === 'wolf' && Math.hypot(a.x - s.x, a.y - s.y) < 12).length : 0;
    el.innerHTML = `<h3>Animal</h3><div class="big">${s.kind === 'wolf' ? 'Wolf' : s.kind === 'bear' ? 'Bear' : s.kind === 'fox' ? 'Fox' : s.kind === 'deer' ? (s.sex === 'm' ? 'Stag' : 'Deer') : 'Rabbit'}</div><div class="hint">${s.kind === 'wolf' ? 'A predator. Hunters and brave villagers will fight it; others flee.' : s.kind === 'bear' ? 'A bear from the far woods. Dangerous, sleeps through the winter. A strong watch can drive it off.' : s.kind === 'fox' ? 'Lives on rabbits and keeps clear of people. Harmless to villagers.' : 'Wild game. Hunters track it for food.'}</div>
      ${bar('Health', 100 * Math.max(0, s.hp) / mx, '#8fd18b')}${foodBar(s.hunger)}
      ${sec('Details', kvs([['Sex', s.sex === 'm' ? 'Male' : 'Female'], s.born !== undefined ? ['Age', ageYears(w.day - s.born)] : null, ['Doing', s.moving ? (s.target ? 'Hunting or fleeing' : 'Roaming') : 'Resting'], ['Position', `${Math.round(s.x)}, ${Math.round(s.y)}`], s.kind === 'wolf' ? ['Pack nearby', pack] : null, ['Villagers near', near.length]]))}`;
  } else if (s && s.role && s.loyalty !== undefined && s.state) {
    el.innerHTML = outpostPanel(w, s);
  } else if (s && s.kind && typeof NEIGH_KINDS !== 'undefined' && NEIGH_KINDS[s.kind] && s.rel !== undefined && s.found) {
    el.innerHTML = neighPanel(w, s);
  } else if (s && s.type && s.w) {
    let extra = ''; if (isOffice(s)) extra = ''; else if (s.type === 'house') extra = !s.occ.length && crowdSize(w) && !s.empty ? `Lived in · ${bedsOf(s)} beds` : `Sleeps ${s.occ.length} of ${bedsOf(s)}: ${s.occ.map(nameOf).filter(Boolean).join(', ') || 'empty'}`;
    if (s.type === 'market') extra = 'Where visiting merchants trade. Surplus goods are sold and shortages bought; the council decides how to deal with each visit.';
    if (s.type === 'dock') { const bs = w.boats.filter(b => b.dock === s.id); extra = `${bs.length} fishing boat${bs.length === 1 ? '' : 's'} work from here (${bs.filter(b => b.state === 'out').length} at sea). Catches go straight to the stores.` }
    if (s.type === 'logcamp') extra = 'A depot beside the forest. Woodcutters within about 14 tiles work about 15% faster and get a quarter more wood from every tree.';
    if (s.type === 'minecamp') extra = 'A depot at the rockface. Miners within about 14 tiles work faster, carry bigger loads and get more stone.';
    if (s.type === 'lodge') extra = 'A depot near the game trails. Hunters within about 22 tiles strike surer, and hunting parties and foragers can unload here.'; if (s.type === 'farm') extra = ['Bare soil, waiting to be sown.', 'Crops growing: ' + Math.round(s.g * 100) + '%.', 'Ripe and ready to harvest.'][s.state] + ' Soil ' + Math.round((s.fert ?? 1) * 100) + '% fertile. ' + farmLadderText(w); if (s.type === 'store') extra = 'Raises the village storage limit.' + (s.style === 2 ? ' Built of stone: the best protection from damp and spoilage.' : ''); if (s.type === 'campfire') extra = 'Where the village gathers, and where the council meets.';
    ensureStats(w, s); el.innerHTML = buildingPanel(w, s, extra);
  } else if (s && s.constructor === Boat && w.boats.includes(s)) { el.innerHTML = boatPanel(w, s)
  } else if (s && s.visitor) { if ((w.econ && w.econ.caravan) || w.visit) el.innerHTML = visitorPanel(w, s); else { selected = null; el.innerHTML = '<h3>Inspector</h3><div class="hint">The visitors have gone.</div>' }
  } else if (s && w.disc && s.kind && SITE_KINDS[s.kind] && w.disc.sites.includes(s)) { el.innerHTML = sitePanel(w, s); const lb = el.querySelector('[data-siteloc]'); if (lb) lb.onclick = () => evShowAt(s.x, s.y)
  } else if (s && s.grave) { el.innerHTML = gravePanel(w, s)
  } else if (s && s.tile) { el.innerHTML = puTilePanel(w, s)
  } else { el.innerHTML = '<h3>Inspector</h3><div class="hint">Click a villager, animal, boat, building, tree, rock or any patch of ground on the map.</div>'; if (s && ((s instanceof Villager) || (s instanceof Animal))) selected = null }
  puInspect(el, selected);
  if (selected !== selSeen) { selSeen = selected; if (selected && el.offsetParent) { const r = el.getBoundingClientRect(), sd = $('side').getBoundingClientRect(); if (r.top < sd.top || r.bottom > sd.bottom) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) } }   // v0.39.1: bring the inspector into view once per new selection, only when it is off screen
}
/* ---- side panel tabs ---- */
let curTab = 'village'; try { curTab = localStorage.getItem('villagesim.tab') || 'village' } catch (e) { }
function showTab(t, quiet) {
  if (!$('tab_' + t)) t = 'village'; curTab = t; try { localStorage.setItem('villagesim.tab', t) } catch (e) { }
  document.querySelectorAll('#tabbar button').forEach(b => b.classList.toggle('on', b.dataset.tab === t)); document.querySelectorAll('.tab').forEach(s => s.classList.toggle('on', s.id === 'tab_' + t));
  if (world) updateUI();
}
$('outCard').addEventListener('click', e => { const a = e.target.closest('a.lnk'); if (!a || !world || !a.dataset.oid) return; e.preventDefault(); const o = world.out.list.find(x => x.id === +a.dataset.oid); if (o) { selected = o; R.cam.x = o.x * CFG.T + 8; R.cam.y = o.y * CFG.T + 8; follow = false; showTab('village'); updateUI() } });
$('sel').addEventListener('click', e => {
  const a = e.target.closest('a.lnk'); if (!a || !world) return; e.preventDefault(); let o = null;
  if (a.dataset.vid) o = world.vills.find(v => v.id === +a.dataset.vid); else if (a.dataset.bid) o = world.buildings.get(+a.dataset.bid); else if (a.dataset.oid) o = world.out.list.find(x => x.id === +a.dataset.oid);
  if (o) { selected = o; const T = CFG.T; { const cg = { ...R.cam }; R.cam.x = (o.x + (o.w || 0) / 2) * T; R.cam.y = (o.y + (o.h || 0) / 2) * T; camFrom(cg) } follow = o instanceof Villager; showTab('village'); updateUI() }
});
/* v0.39.3: the pin button on an event line: move the map to the place and ring it (a village-wide event goes to the middle of the village) */
/* a colony event's pin: switch to the colony view and centre on its base */
function evShowColony(cid) {
  const S = world && world.space, c = S && S.colonies.find(q => q.id === cid); if (!c) return;
  if (viewCol && R.col !== c) showWorld(false);
  if (!viewCol) { openColony(cid); const M = colonyMap(world, c); R.cam.x = (M.spot.x + 0.5) * COL.T; R.cam.y = (M.spot.y + 1) * COL.T; clampCam(); updateUI() }
}
function evShowAt(x, y) {
  if (!world) return; const T = CFG.T, wide = x == null, tx = wide ? world.cx + 1 : x, ty = wide ? world.cy + 1 : y;
  follow = false; { const cg = { ...R.cam }; R.cam.x = (tx + 0.5) * T; R.cam.y = (ty + 0.5) * T; if (R.cam.z < 1.2) R.cam.z = 1.2; clampCam(); camFrom(cg) } if (!wide) pinAdd(tx, ty, 2, true); updateUI();
}
$('tabbar').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; showTab(b.dataset.tab) }); showTab(curTab, true);
const chart = $('chart'), cc = chart.getContext('2d');
function drawChart() {
  const dpr = Math.min(3, window.devicePixelRatio || 1), cssW = Math.round(chart.clientWidth) || 300, cssH = Math.round(chart.clientHeight) || 84;       // draw at the size it is shown and at the screen's sharpness, so a wide card (Overlay, bottom tabs) does not stretch the lines and the text
  if (chart.width !== Math.round(cssW * dpr) || chart.height !== Math.round(cssH * dpr)) { chart.width = Math.round(cssW * dpr); chart.height = Math.round(cssH * dpr) }
  cc.setTransform(dpr, 0, 0, dpr, 0, 0);
  const h = world.hist, cw = cssW, ch = cssH; cc.clearRect(0, 0, cw, ch); if (h.length < 2) return;
  const n = h.length, maxP = Math.max(10, ...h.map(p => p.pop)), maxF = Math.max(40, ...h.map(p => p.food)), bw = (cw - 2) / (n - 1), cols = ['#2e4a2a', '#4a4a22', '#4a3622', '#2a3a4a'];
  cc.globalAlpha = 0.5; for (let i = 0, j; i < n; i = j) { j = i; while (j < n && h[j].season === h[i].season) j++; const x0 = i ? 1 + i * bw : 0, x1 = j >= n ? cw : 1 + j * bw; cc.fillStyle = cols[h[i].season]; cc.fillRect(x0, 0, x1 - x0, ch) } cc.globalAlpha = 1;       // one band per run of a season: no faint seams between samples
  const top = 15, line = (key, max, col) => { cc.strokeStyle = col; cc.lineWidth = 1.5; cc.beginPath(); h.forEach((p, i) => { const X = i / (n - 1) * (cw - 2) + 1, Y = ch - 3 - ((p[key] || 0) / max) * (ch - 3 - top); i ? cc.lineTo(X, Y) : cc.moveTo(X, Y) }); cc.stroke() };
  // v0.58 (#418): wood (on its own scale, like food) in place of the food balance
  line('food', maxF, '#e0a458'); line('wood', Math.max(40, ...h.map(p => p.wood || 0)), '#6fb7e0'); line('pop', maxP, '#8fd18b');
  cc.fillStyle = '#c4ccd3'; cc.font = '10px sans-serif'; cc.fillText('pop max ' + maxP.toLocaleString(), 4, 11);
}

/* ---------- input ---------- */
const cv = $('cv'); initRender(cv, $('mini')); puInit(); overInit(); menuInit();
let drag = null;
/* two fingers: pinch to zoom, and drag with both to pan (v0.35.1) */
const ptrs = new Map(); let pinch = null;
const pinchNow = () => { const [a, b] = [...ptrs.values()]; return { d: Math.max(8, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
function pinchEnd(e) { if (e.pointerType !== 'touch') return false; ptrs.delete(e.pointerId); if (pinch) { if (ptrs.size < 2) pinch = null; drag = null; cv.classList.remove('drag'); return true } return false }
cv.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') { if (e.isPrimary) { ptrs.clear(); pinch = null } ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptrs.size >= 2) { PU.paint = null; PU.box = null; clearTimeout(PU.hold); PU.hold = null; drag = null; try { cv.setPointerCapture(e.pointerId) } catch (_) { } if (ptrs.size === 2) pinch = pinchNow(); return } } if (!viewCol && puDown(e)) return; try { cv.setPointerCapture(e.pointerId) } catch (_) { } drag = { x: e.clientX, y: e.clientY, moved: 0 }; cv.classList.add('drag') });
cv.addEventListener('pointermove', e => { if (e.pointerType === 'touch' && ptrs.has(e.pointerId)) { ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pinch && ptrs.size === 2) { const n = pinchNow(), r = cv.getBoundingClientRect(); zoomAt(n.d / pinch.d, pinch.x - r.left, pinch.y - r.top); R.cam.x -= (n.x - pinch.x) / R.cam.z; R.cam.y -= (n.y - pinch.y) / R.cam.z; follow = false; clampCam(); pinch = n; return } } if (pinch) return; if (!viewCol && puMove(e)) return; if (viewCol && !drag) colHoverTip(e); if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; if (drag.moved > 5) { R.cam.x -= dx / R.cam.z; R.cam.y -= dy / R.cam.z; follow = false; clampCam() } });
cv.addEventListener('pointercancel', e => { pinchEnd(e); drag = null; cv.classList.remove('drag') });
cv.addEventListener('pointerup', e => { if (pinchEnd(e)) return; cv.classList.remove('drag'); cv._moved = drag ? drag.moved : 0; if (!viewCol && puUp(e)) { drag = null; return } if (viewCol) { if (drag && drag.moved <= 5 && shownColony()) { const r = cv.getBoundingClientRect(), q = screenToWorld(e.clientX - r.left, e.clientY - r.top); try { if (shownColony().shape) colPick(world, shownColony(), q.x, q.y) } catch (err) { dbgNote('colony', err) } } drag = null; return } if (drag && drag.moved <= 5) { const r = cv.getBoundingClientRect(); try { pick(e.clientX - r.left, e.clientY - r.top); puPicked(e, selected) } finally { drag = null } } drag = null });       // v0.40: an error while drawing the inspector used to leave the drag on, so the map kept panning with no button down
/* a finger lifted over a button or outside the canvas never reaches the canvas: clean up at window level, and when the page loses focus (#188) */
const ptrsDrop = e => { if (e.pointerType === 'touch') { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null } };
window.addEventListener('pointerup', ptrsDrop, true); window.addEventListener('pointercancel', ptrsDrop, true);
const ptrsReset = () => { ptrs.clear(); pinch = null; drag = null; cv.classList.remove('drag') };
window.addEventListener('blur', ptrsReset); document.addEventListener('visibilitychange', () => { if (document.hidden) ptrsReset() });
cv.addEventListener('wheel', e => { e.preventDefault(); const r = cv.getBoundingClientRect(); const q = R.wheel, f = -e.deltaY * 0.0016 + (q ? q.f : 0); R.wheel = { f: Math.max(-1.6, Math.min(1.6, f)), x: e.clientX - r.left, y: e.clientY - r.top } }, { passive: false });
function pick(sx, sy) {
  { const bv = bubbleAt(sx, sy); if (bv) { selected = bv; showTab('village'); updateUI(); return } }
  pickAt(screenToWorld(sx, sy));
}
/* what is at this place on the map; id3: the 3D view has already looked for people and names the building it hit (or 0) */
function pickAt(p, id3) {
  const T = CFG.T, rad = Math.max(11, 16 / R.cam.z), in3 = id3 !== undefined; let best = null, bd = in3 ? -1 : rad;
  for (const v of world.vills) { const d = Math.hypot(v.x * T - p.x, v.y * T - 6 - p.y); if (d < bd) { bd = d; best = v } }
  for (const a of world.animals) if (a.alive) { const d = Math.hypot(a.x * T - p.x, a.y * T - 5 - p.y); if (d < bd) { bd = d; best = a } }
  if (!best && !in3) for (const bt of world.boats) { if (bt._hid || typeof bt.x !== 'number' || typeof bt.y !== 'number') continue; const d = Math.hypot(bt.x * T - p.x, bt.y * T - 4 - p.y); if (d < Math.max(14, 22 / R.cam.z)) { best = bt; break } }       // v0.39.3 (#170): boats, ships and what visits
  if (!best && !viewCol) best = graveAt(world, p.x / T, p.y / T, in3 ? .4 : Math.max(.45, .6 / R.cam.z));       // v0.60 (#431)
  if (!best && in3 && id3) best = world.buildings.get(id3) || null;
  if (!best && !in3) best = visitorAt(world, p);
  /* v0.53 (#335): a building under the pointer always wins over the settlement round it; the settlement is picked by empty ground inside it or by its name */
  const bHit = (() => { const tx = Math.floor(p.x / T), ty = Math.floor(p.y / T); if (tx < 0 || ty < 0 || tx >= CFG.W || ty >= CFG.H) return null; const id = world.bmap[ty * CFG.W + tx]; if (id) return world.buildings.get(id) || null; const t2 = Math.floor((p.y + 14) / T), id2 = t2 < CFG.H ? world.bmap[t2 * CFG.W + tx] : 0; return id2 ? world.buildings.get(id2) || null : null })();
  if (!best && !bHit && world.out) for (const o of world.out.list) if (o.state === 'active') { const d = Math.hypot(o.x * T + 8 - p.x, o.y * T + 4 - p.y); if (d < Math.max(34, 30 / R.cam.z)) { best = o; break } }
  if (!best && !bHit && world.neigh) for (const n of world.neigh) if (n.found) { const d = Math.hypot(n.x * T + 8 - p.x, n.y * T + 8 - p.y); if (d < Math.max(5 * T, 30 / R.cam.z)) { best = n; break } }
  if (!best && world.disc) for (const st of world.disc.sites) if (st.known && !st.done) { const d = Math.hypot(st.x * T + T / 2 - p.x, st.y * T + T / 2 - 4 - p.y); if (d < Math.max(13, 20 / R.cam.z)) { best = st; break } }       // v0.47 (#238): the yellow-flag places can be selected
  if (!best && R.distShow) { const dd = districtAt(world, Math.floor(p.x / T), Math.floor(p.y / T)); if (dd) { R.distSel = dd.key; showTab('world'); renderCity(); return } }
  if (!best) { const tx = Math.floor(p.x / T), ty = Math.floor(p.y / T); if (tx >= 0 && ty >= 0 && tx < CFG.W && ty < CFG.H) { const id = world.bmap[ty * CFG.W + tx], b = id ? world.buildings.get(id) : null; if (b) best = b; else if (!in3) { const t2 = Math.floor((p.y + 14) / T), id2 = world.bmap[t2 * CFG.W + tx]; if (id2) best = world.buildings.get(id2) } } }
  if (!best && !(typeof puOn === 'function' && puOn())) { const tx = Math.floor(p.x / T), ty = Math.floor(p.y / T); if (tx >= 0 && ty >= 0 && tx < CFG.W && ty < CFG.H) { const i = ty * CFG.W + tx; best = { tile: true, x: tx, y: ty } } }       // v0.42 (#194): any tile can be read: a tree, rock, bush or building site, and bare ground, rock face and water too
  pickDone(best);
}
function pickDone(best) { if (best !== selected) voiceUnpin(); selected = best; if (!best) { follow = false } else showTab('village'); updateUI() }
const mini = $('mini');
function miniGo(e) { const r = mini.getBoundingClientRect(); R.cam.x = (e.clientX - r.left) / r.width * (viewCol ? COL.W : CFG.W) * CFG.T; R.cam.y = (e.clientY - r.top) / r.height * (viewCol ? COL.H : CFG.H) * CFG.T; follow = false; clampCam() }
mini.addEventListener('pointerdown', e => { mini.setPointerCapture(e.pointerId); miniGo(e); mini._d = true }); mini.addEventListener('pointermove', e => { if (mini._d) miniGo(e) }); mini.addEventListener('pointerup', () => mini._d = false);

/* ---------- v0.50 (#222): the second world ---------- */
let viewCol = false, colUnseen = false, colCount = -1, colSigSeen = '', colTab = 'people', colHtml = '';
/* v0.50: keep notices clear of the control bar when it wraps (phones): --ctlb is the bar's bottom edge, measured in the map area */
function ctlBottom() { const c = $('ctl'), t = $('toasts'), host = t && t.offsetParent; if (!c || !host) return; const top = host.getBoundingClientRect().top, v = Math.round(c.getBoundingClientRect().bottom - top + 6); host.style.setProperty('--ctlb', v + 'px'); host.style.setProperty('--topb', (document.body.classList.contains('hudlow') ? Math.round($('hud').getBoundingClientRect().bottom - top + 6) : v) + 'px') }
/* v0.60: the bar always keeps its place in the top corner. The date sits beside it when both fit, and below it when they do not */
function ctlFit() { const c = $('ctl'), h = $('hud'), B = document.body.classList; if (!c || !h) return; B.remove('hudlow'); const W = $('stage').clientWidth, off = getComputedStyle(h).display === 'none'; if (!off && h.offsetWidth + c.offsetWidth + (W <= 560 ? 20 : 34) > W) B.add('hudlow'); ctlBottom() }
$('hud').addEventListener('click', () => { if (!world) return; const w = world; const wn = $('hudWarn'); puNote(i18n(SEASONS[w.season]) + ' ' + w.seasonDay + ', ' + i18n('Y{n}', { n: w.year }) + ' · ' + $('hud').title + (wn.textContent && wn.style.display !== 'none' ? ' · ' + wn.textContent : '')) });
{ const e = document.documentElement; if ($('mn_fs') && !e.requestFullscreen && !e.webkitRequestFullscreen) $('mn_fs').style.display = 'none' }        // an iPhone has no full screen for a page
$('sideFold').onclick = () => { const on = document.body.classList.toggle('sidefold'); $('sideFold').textContent = on ? '‹' : '›'; try { resizeRender() } catch (e) { } };
try { if ($('ctl') && typeof ResizeObserver === 'function') { const o = new ResizeObserver(() => requestAnimationFrame(ctlFit)); o.observe($('ctl')); o.observe($('stage')); o.observe($('hud')) } addEventListener('resize', ctlFit) } catch (e) { }
/* v0.50 (#287): a small toast for each new achievement; it fades by itself, never pauses or steals focus, and can be turned off in Settings. Nothing shows for what a loaded game already had. */
let achShown = -1, achWorld = null;
function achUpdate() {
  const w = world; if (!w || !w.stats || typeof achGot !== 'function') return; const got = achGot(w);
  if (achWorld !== w) { achWorld = w; achShown = got.length; return }
  if (got.length <= achShown) { achShown = got.length; return }
  const fresh = got.slice(achShown); achShown = got.length; if (typeof alertPrefs !== 'undefined' && alertPrefs.ach === false) return;
  for (const g of fresh.slice(-2)) achToast(ACH_BY[g.id]);
}
function achToast(a) {
  if (!a || !$('toasts')) return; const el = document.createElement('div'); el.className = 'toast ach'; el.innerHTML = `<b>★ ${escapeHtml(i18n(a.name))}</b><span>${escapeHtml(i18n(a.text))}</span>`;       /* clicks pass through to the map: it only informs, and fades */
  while ($('toasts').querySelectorAll('.toast.ach').length >= 2) $('toasts').querySelector('.toast.ach').remove(); $('toasts').appendChild(el); setTimeout(() => el.remove(), 7000);
}
const colSig = c => c ? c.state + ':' + (c.disc || []).length + ':' + Math.round(c.lost || 0) + ':' + (world.space && world.space.rival ? 1 : 0) : '';
/* v0.56 (#375): every colony can be opened; colSel is the chosen one (0: the newest living one) */
let colSel = 0;
function newestColony() { const S = world && world.space; if (!S || !S.colonies || !S.colonies.length) return null; const al = S.colonies.filter(c => c.state !== 'lost'); return al.length ? al[al.length - 1] : S.colonies[S.colonies.length - 1] }
function shownColony() { const S = world && world.space; return (colSel && S && S.colonies.find(c => c.id === colSel)) || newestColony() }
function openColony(cid) {
  const c = world && world.space && world.space.colonies.find(q => q.id === cid); if (!c) return;
  if (viewCol && shownColony() === c) return; if (viewCol) showWorld(false);
  colSel = cid; R.camCol = null; R.colKey = ''; R.colMiniKey = ''; showWorld(true);
}
/* one bar for a colony: getting on its own feet first, then its independence. The line under it says which way it is going and why. */
const colCovered = c => c.sys ? COLSYS.reduce((n, k) => n + colStandCover(c, k), 0) / COLSYS.length : c.suff || 0;
function colGoal(c) {
  if (c.ind === undefined) { const k = c.sys ? colWorst(c) : null; return { label: i18n('Standing on its own'), v: colCovered(c) * 0.99, col: '#6fb7e0', line: k ? i18n(c.sys[k].brk ? '{s} is down' : '{s} is short', { s: i18n(COLSYS_NAME[k]) }) : i18n('Almost there'), falling: false } }
  if (c.ind >= 1) return { label: i18n('Independence'), v: 1, col: '#f2cf6b', line: i18n('Independent'), falling: false };
  const why = colLack(c), falling = !!why, line = why ? i18n('Falling') + ' · ' + (why === 'store' ? i18n('food is short') : i18n(c.sys[why].brk ? '{s} is down' : '{s} is short', { s: i18n(COLSYS_NAME[why]) })) : c.state === 'self-sufficient' ? i18n('Rising') + ' · ' + i18n('about {n} years left', { n: colYearsLeft(c) }) : i18n('Holding');
  return { label: i18n('Independence'), v: c.ind, col: falling ? '#e0a458' : '#f2cf6b', line, falling };
}
const colProgressHtml = c => { const p = colGoal(c), pct = Math.floor(p.v * 100); return `<div class="colprog"><div><span>${p.label}</span><b>${pct}%</b></div><div class="tprog"><i style="width:${pct}%;background:${p.col}"></i></div><div class="hint">${escapeHtml(p.line)}</div></div>` };
function showWorld(toCol) {
  if (!world) return; const c = shownColony(); toCol = !!toCol && !!c; if (toCol === viewCol) return;
  if (toCol) { R.camHome = R.cam; if (!R.camCol) { const M = colonyMap(world, c); R.camCol = { x: (M.spot.x + 0.5) * CFG.T, y: (M.spot.y + 0.5) * CFG.T, z: Math.max(1.2, Math.min(2.4, R.vw / 560)) } } R.cam = R.camCol; R.col = c }
  else { cv.title = ''; R.camCol = R.cam; R.cam = R.camHome || R.cam; R.col = null; R.terrKey = ''; R.colKey = ''; R.colMiniKey = '' }
  viewCol = toCol; world.awayView = toCol; selected = null; follow = false; document.body.classList.toggle('col', toCol); $('worldChip').classList.remove('pulse'); dzSync();
  if (toCol) { colUnseen = false; colSigSeen = colSig(c); colHtml = '' } clampCam(); updateUI();
}
/* v0.50 (#304): the names of finds and the rival's base show on hover (the little icons are always there once found) */
function colHoverTip(e) { const c = shownColony(); if (!c) return; const r = cv.getBoundingClientRect(), p = screenToWorld(e.clientX - r.left, e.clientY - r.top), t = colonyHit(world, c, p.x, p.y); if (cv.title !== t) cv.title = t }
const colGoHome = () => { if (viewCol) showWorld(false); colSel = 0; R.camCol = null; colCount = -1; colUnseen = false; colSigSeen = ''; $('worldChip').classList.remove('pulse') };
function colToast(title, text, cid) {
  if (typeof alertPrefs !== 'undefined' && alertPrefs.toasts === false) return; const el = document.createElement('div'); el.className = 'toast colony';
  el.innerHTML = `<button class="tx" title="Dismiss">✕</button><b>${escapeHtml(title)}</b><div>${escapeHtml(text)}</div><div class="hint">Click to go there</div>`;
  el.onclick = e => { if (e.target.closest('.tx')) { el.remove(); return } openColony(cid); $('worldChip').focus(); el.remove() };
  while ($('toasts').querySelectorAll('.toast.colony').length >= 2) $('toasts').querySelector('.toast.colony').remove(); $('toasts').appendChild(el); setTimeout(() => el.remove(), 20000);
}
/* the chip in the bar, the landing notice and the little dot when the colony has news */
function colUpdate() {
  const c = shownColony(), chip = $('worldChip'), home = escapeHtml(villageName(world)); if (!c) { if (viewCol) showWorld(false); chip.style.display = 'none'; colCount = 0; return }
  const n = world.space.colonies.length; if (colCount >= 0 && n > colCount && !viewCol) { const nc = newestColony(); colSel = 0; chip.classList.add('pulse'); colToast(`${nc.name} has landed`, `The first people are on ${colBodyLabel(nc)}.`, nc.id) } colCount = n;
  if (viewCol) { colSigSeen = colSig(c); R.col = c } else if (colSig(c) !== colSigSeen) { if (colSigSeen) colUnseen = true; colSigSeen = colSig(c) }
  chip.style.display = ''; const many = world.space.colonies.length > 1, label = many ? (viewCol ? colIcon(c) : '⌂') + '<span class="wide"> ' + (viewCol ? escapeHtml(c.name) : home) + '</span> ▾' : viewCol ? '⌂<span class="wide"> ' + home + '</span>' : '☄<span class="wide"> ' + escapeHtml(c.name) + '</span>'; const html = label + (colUnseen && !viewCol ? '<span class="dot"></span>' : '');
  if (chip._h !== html) { chip._h = html; chip.innerHTML = html } chip.title = i18n(many ? 'Choose where to look (C switches)' : viewCol ? 'Back to the village (C)' : 'Switch between the village and the colony (C)');
}
/* v0.56 (#375): with more than one colony the button opens a short list: the village and each colony */
const colIcon = c => ({ moon: '🌙', mars: '🔴', ice: '❄️' })[csBody(c.body || (world.space && world.space.body)).key] || '☄';
const worldMenuClose = () => { $('worldMenu').style.display = 'none' };
function worldMenuToggle() {
  const m = $('worldMenu'); if (m.style.display !== 'none') { worldMenuClose(); return }
  const cur = viewCol ? shownColony().id : 0, row = (id, icon, name) => `<button role="menuitem" data-go="${id}" class="${id === cur ? 'on' : ''}"><span>${icon}</span>${name}</button>`;
  m.innerHTML = row(0, '⌂', escapeHtml(villageName(world))) + world.space.colonies.map(q => row(q.id, colIcon(q), escapeHtml(q.name))).join('');
  m.style.display = 'flex'; const chip = $('worldChip'); m.style.left = Math.max(0, Math.min(chip.offsetLeft, chip.offsetParent.offsetWidth - m.offsetWidth)) + 'px';
}
$('worldMenu').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (!b) return; worldMenuClose(); if (+b.dataset.go) openColony(+b.dataset.go); else showWorld(false); colHtml = ''; updateUI() });
addEventListener('pointerdown', e => { if (!e.target.closest('#worldMenu, #worldChip')) worldMenuClose() }, true);
addEventListener('keydown', e => { if (e.key === 'Escape') worldMenuClose() });
const colBodyLabel = c => COL_LOOK[colBody(world, c)].label;
const colStateText = c => c.state === 'lost' ? 'Contact lost' : c.state === 'self-sufficient' ? 'Self-sufficient' : c.state === 'growing' ? 'Growing' : 'Founding';
function colConcerns(c) {
  const out = [], K = SPACE; if (c.state === 'lost') return [['Contact is lost', 'The colony has failed. Your village is not defeated: it can try again once it is rich enough.']];
  if (!c.sys) return out;
  for (const k of COLSYS) { const s = c.sys[k];
    if (s.brk === 1) out.push([`${COLSYS_NAME[k]} is broken`, c.parts >= K.repairParts ? 'The crew starts mending it today.' : `It waits for parts: ${K.repairParts} are needed and ${Math.floor(c.parts)} are in store. Supply ships bring them; a workshop makes them.`]);
    else if (s.brk === 2) out.push([`${COLSYS_NAME[k]} is being mended`, `${s.rep} more ${s.rep === 1 ? 'day' : 'days'} of work.`]);
  }
  const air = colCover(c, 'air'), wat = colCover(c, 'water'), pow = colCover(c, 'power');
  if (air < 1 || wat < 1) out.push([air < wat ? 'Air is short' : 'Water is short', 'The people are dying until it is mended or built up.']);
  else if (pow < 1) out.push(['Power is short', 'Some people are suffering in the cold and dark until it is mended or built up.']);
  if (c.fd <= 0 && colCover(c, 'food') < 1) out.push(['People are hungry', 'There is no food in store and the food system cannot feed everyone.']);
  if (c.sup <= 0 && c.state !== 'self-sufficient') out.push(['Supply ships are not coming', `The village cannot pay for them. Keep the treasury and the stone stocked: a ship goes every ${K.resupplyEvery} days.`]);
  if (c.parts < K.repairParts && !colCap(c, 'work') && c.state !== 'self-sufficient') out.push(['No parts', 'Nothing can be built or mended until parts arrive from home or a workshop is built.']);
  if (c.ssEver && c.state !== 'self-sufficient' && c.suff < 1) { const k = colWorst(c); out.push(['No longer standing on its own', k ? `${COLSYS_NAME[k]} falls short of what the people need.` : 'Some system falls short.']) }
  if (c.pop < 25) out.push(['Very few people', 'Another accident could end the colony. It needs time, supplies and a good find to recover.']);
  return out;
}
const colSysState = (c, k) => { const s = c.sys[k], b = c.bd.find(x => x.k === k); return s.brk === 1 ? 'broken, waiting for parts' : s.brk === 2 ? `being mended (${s.rep} d)` : s.lv === 0 ? (colLvCap(c, k) ? 'not built yet' : 'needs a technology') : b ? `running · level ${b.to} in ${b.left} d` : 'running' };
function colPanelRender() {
  const c = shownColony(); if (!c) return; const S = world.space, K = SPACE; let h = ''; const play = !!(world.play && world.play.on);
  document.querySelectorAll('#colTabs button').forEach(b => b.classList.toggle('on', b.dataset.ct === colTab));
  if (colTab === 'people') {       // v0.56 (#390): the same shape as the village card: name, people, then the five things that keep it going
    const L = Math.ceil(Math.max(c.pop, K.standPop) / K.cap), short = c.sys ? COLSYS.filter(k => c.sys[k].lv < L || c.sys[k].brk) : [];
    const rows = !c.sys ? '' : COLSYS.map(k => { const s = c.sys[k], word = s.brk ? 'broken' : s.lv ? 'running' : 'not built'; return `<div class="sysline${s.brk ? ' bad' : ''}" title="${escapeHtml(colSysState(c, k))}"><span>${COLSYS_NAME[k]}</span><div class="pips">${[1, 2, 3].map(n => `<i class="${n <= s.lv ? 'on' : ''}"></i>`).join('')}</div><em>${i18n(word)}</em></div>` }).join('');
    h = `<div class="card colcard"><div class="big">${escapeHtml(c.name)}</div><div class="cardtop">${popRow(c.pop, colTrend(c), `<span class="hint flow">${colStateText(c)}</span>`)}<div class="hint">On ${colBodyLabel(c)} · founded in year ${c.year}</div></div>${rows}</div>
      <div class="card"><h3>${c.ind === undefined ? 'The goal: stand on its own' : 'The goal: independence'}</h3>${c.ind === undefined ? `<div class="hint">All five systems running at level ${L} or more, for ${K.standDays} days.${short.length ? ' Still to do: ' + short.map(k => COLSYS_NAME[k].toLowerCase()).join(', ') + '.' : ''}</div>` : c.ind < 1 ? '<div class="hint">Keep all five systems running and food in store.</div>' : ''}${colProgressHtml(c)}</div>`;
  } else if (colTab === 'systems' && c.sys) {
    const rows = COLSYS.map(k => { const s = c.sys[k], cap = s.lv * K.cap, bad = s.brk ? ' bad' : ''; return `<div class="colsys${bad}"><div><b>${COLSYS_NAME[k]}</b> <span class="hint">level ${s.lv} of ${colLvCap(c, k)} allowed · carries ${cap}</span></div><div class="hint">${colSysState(c, k)}</div><div class="bar"><i style="background:${s.brk ? '#d0624f' : '#8fd18b'};width:${Math.round(colStandCover(c, k) * 100)}%"></i></div></div>` }).join('');
    const tn = c.tn ? `${COLTECH_BY[c.tn.id].name}: about ${Math.max(1, Math.round(c.tn.left))} days` : 'nothing at the moment', next = COLTECH.filter(t => !colKnown(c, t.id) && !(c.tn && c.tn.id === t.id));
    h = `<div class="card"><h3>Systems</h3>${rows}</div>
      <div class="card"><h3>Stores</h3><div class="kvl"><div>Parts<b>${Math.floor(c.parts)}</b></div><div>Food in store<b>${Math.floor(c.fd / Math.max(0.1, K.foodUse * c.pop))} days</b></div><div>From home<b>${Math.round(c.sentParts || 0)} parts, ${Math.round(c.sent || 0)} food</b></div><div>Last supply ship<b>${ydTag(c.lastSupply)}</b></div></div></div>
      <div class="card"><h3>Research</h3><div class="hint">Studying: ${escapeHtml(tn)}</div>${COLTECH.filter(t => colKnown(c, t.id)).length ? `<div class="hint" style="margin-top:4px">Learned: ${COLTECH.filter(t => colKnown(c, t.id)).map(t => escapeHtml(t.name.toLowerCase())).join(', ')}</div>` : ''}${next.length ? `<div class="hint" style="margin-top:6px">${play ? 'Choose what to study next (the council picks if you do not):' : 'The council picks what comes next:'}</div><div class="colpick">${next.map(t => `<button data-colpick="${t.id}" ${play ? '' : 'disabled'} class="${c.tp === t.id ? 'on' : ''}" title="${escapeHtml(Object.keys(t.up).map(k => COLSYS_NAME[k] + ' up to level ' + t.up[k]).join(', '))}">${escapeHtml(t.name)}</button>`).join('')}</div>` : ''}</div>`;
  } else if (colTab === 'stats') {
    const born = Math.max(0, Math.round(c.peak - K.crew));
    h = `<div class="card"><h3>People</h3><div class="kvl"><div>The founding crew<b>${K.crew}</b></div><div>Highest so far<b>${Math.round(c.peak)}</b></div><div>Lost to accidents and shortages<b>${Math.round(c.lost)}</b></div><div>Born or joined since<b>${born}</b></div></div></div>
      <div class="card"><h3>History</h3><canvas id="colSpark" class="colspark" width="300" height="70"></canvas><div class="leg"><span><i style="background:#8fd18b"></i>people</span><span><i style="background:#6fb7e0"></i>systems covering them</span></div></div>
      <div class="card"><div class="kvl"><div>Food sent from home<b>${Math.round(c.sent || 0)}</b></div><div>Last supply ship<b>${ydTag(c.lastSupply)}</b></div><div>Supplies<b>${c.state === 'self-sufficient' ? 'not needed' : c.sup > 0 ? 'arriving' : 'cannot be paid'}</b></div><div>Finds<b>${(c.disc || []).length} of 5</b></div></div></div>`;
  } else if (colTab === 'events') {
    const ev = [{ d: c.day, t: `${c.name} is founded by ${K.crew} people, on ${colBodyLabel(c)}.` }]; for (const d of (c.disc || [])) ev.push({ d: d.day, t: ((colBody(world, c) === 'ice' ? COL_SITE_NAMES_ICE : COL_SITE_NAMES)[d.k]) + ' found.' });
    for (const e of (c.log || [])) if (e && e.t) ev.push(e);
    ev.sort((a, b) => b.d - a.d); h = `<div class="card"><h3>What has happened</h3>${ev.slice(0, 60).map(e => `<div class="colfind"><span class="hint" style="flex:none;width:58px">${ydTag(e.d)}</span><span>${escapeHtml(e.t)}</span></div>`).join('')}</div>`;
    const known = (c.disc || []).length; h += `<div class="card"><div class="hint">${known ? `${known} of 5 finds made. The rest are still out there.` : 'Nothing found yet. Surveys go on in the background.'}</div></div>`;
  }
  h = colPickCard(world, c) + h;
  if (h !== colHtml) { colHtml = h; $('colBody').innerHTML = h; colPickPic(c) }
  if (colTab === 'stats') colSpark(c);
}
function colSpark(c) {
  const cv = $('colSpark'); if (!cv) return; const g = cv.getContext('2d'), W = cv.width, H = cv.height, hs = (c.hist || []).concat([{ d: world.day, p: Math.round(c.pop), s: Math.round(c.suff * 100) }]); g.clearRect(0, 0, W, H); if (hs.length < 2) return;
  const mx = Math.max(10, ...hs.map(x => x.p)), px = i => 4 + i / (hs.length - 1) * (W - 8); for (const [key, col, sc] of [['p', '#8fd18b', mx], ['s', '#6fb7e0', 100]]) { g.strokeStyle = col; g.lineWidth = 1.5; g.beginPath(); hs.forEach((x, i) => { const y = H - 4 - (x[key] / sc) * (H - 8); i ? g.lineTo(px(i), y) : g.moveTo(px(i), y) }); g.stroke() }
}
$('worldChip').onclick = () => { if (world && world.space && world.space.colonies.length > 1) worldMenuToggle(); else showWorld(!viewCol) };
{ const go = e => { const f = e.target.closest('[data-film]'); if (f && world) { const c = world.space.colonies.find(q => q.id === +f.dataset.film); if (c) csReplay(world, c); return true } const b = e.target.closest('.spc[data-cid]'); if (b && world) { openColony(+b.dataset.cid); return true } return false }; $('techCard').addEventListener('click', go); $('techCard').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && go(e)) { e.preventDefault(); e.stopPropagation() } }) }
$('colBody').addEventListener('click', e => { if (e.target.closest('[data-colx]')) { R.colPick = null; colHtml = ''; colPanelRender(); return } const b = e.target.closest('button[data-colpick]'); const c = shownColony(); if (!b || !c || !(world.play && world.play.on)) return; c.tp = c.tp === b.dataset.colpick ? null : b.dataset.colpick; colHtml = ''; colPanelRender() });
$('colTabs').addEventListener('click', e => { const b = e.target.closest('button[data-ct]'); if (!b) return; colTab = b.dataset.ct; colHtml = ''; colPanelRender() });
const SPEED_STEPS = [0.25, 0.5, 1, 3, 10, 30, 100, 999]; let lastSpeed = 10, pendingTicks = 0, runTarget = null;
const speedText = s => s <= 0 ? 'Paused' : s >= 999 ? 'Max' : s === 0.25 ? '¼×' : s === 0.5 ? '½×' : s + '×';
function setSpeed(s) {
  if (world) world.spd = s;
  DBG.speedSince = performance.now();
  speed = s; if (s > 0) lastSpeed = s;
  document.querySelectorAll('[data-sp]').forEach(b => b.classList.toggle('on', +b.dataset.sp === s));
  $('playBtn').innerHTML = `<svg class="ic" aria-hidden="true"><use href="#${s > 0 ? 'i-pause' : 'i-play'}"/></svg>`; $('playBtn').classList.toggle('paused', s === 0); $('spLabel').textContent = speedText(s);
}
const stepSpeed = dir => { const cur = speed > 0 ? speed : lastSpeed; let i = SPEED_STEPS.findIndex(x => x >= cur); if (i < 0) i = SPEED_STEPS.length - 1; if (dir > 0 && SPEED_STEPS[i] <= cur) i++; else if (dir < 0) i--; setSpeed(SPEED_STEPS[clamp(i, 0, SPEED_STEPS.length - 1)]) };
const advance = big => { if (tt) return; pendingTicks += CFG.TPD * (big ? CFG.DPS : 1); if (speed > 0) { lastSpeed = speed; setSpeed(0) } };
document.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => { setSpeed(+b.dataset.sp); spMenuClose() });
/* v0.50 (#298): the speed presets live in a small menu under the speed label, so the bar stays short; any outside click, Esc or a choice closes it */
const spMenuClose = () => $('spMenu').classList.remove('open');
$('spLabel').onclick = e => { e.stopPropagation(); const m = $('spMenu'); if (m.classList.contains('open')) spMenuClose(); else m.classList.add('open') };
document.addEventListener('pointerdown', e => { if (!e.target.closest || !e.target.closest('.stepper')) spMenuClose() });
$('playBtn').onclick = () => setSpeed(speed > 0 ? 0 : lastSpeed || 10); $('spDown').onclick = () => stepSpeed(-1); $('spUp').onclick = () => stepSpeed(1);
/* v0.43: "Run to…" runs at the current speed (at least 30x) until the target, then pauses and shows what happened; Pause or any speed key cancels it */
$('runTo').onchange = () => { const k = $('runTo').value; $('runTo').value = ''; if (!k || !world || tt) return; if (k === 'day') { advance(false); return } momentsUpdate(world); runTarget = runToMake(world, k); if (!(speed >= 30)) setSpeed(100) };
function runToCheck() { if (!runTarget || !world) return; if (speed === 0) { runTarget = null; return } if (runToHit(world, runTarget)) { const a = runTarget.from, b = world.day; runTarget = null; setSpeed(0); renderRunSummary(a, b) } }
$('zin').onclick = () => zoomAt(1.3, R.vw / 2, R.vh / 2); $('zout').onclick = () => zoomAt(1 / 1.3, R.vw / 2, R.vh / 2);
/* v0.50 (#298): Follow lives in the Inspector beside the villager it follows (F still toggles it) */
const toggleFollow = () => { follow = !follow && !!selected && (selected instanceof Villager); updateUI() };
$('sel').addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-follow]')) toggleFollow() });
/* v0.40: "?" shows a light key cheat sheet over the map (not a dialog); ? again, Esc or a click closes it */
const KEY_ROWS = [['Drag, W A S D, arrows', 'Pan the map'], ['Shift + W A S D', 'Pan the map faster'], ['Wheel, + / -', 'Zoom'], ['Click', 'Inspect'], ['/', 'Find a person, job or building and jump to it'], ['Space', 'Pause or resume'], ['1 to 6', 'Speed: 1×, 3×, 10×, 30×, 100×, Max (or click the speed in the bar)'], ['[ and ]', 'Slower, faster'], ['. and >', 'Advance one day, one year'], ['F', 'Follow the selected villager (also in the Inspector)'], ['N', 'Show or hide villager names'], ['V', 'Follow a vehicle on the road (again to stop)'], ['T', '3D view, beta (again to go back)'], ['Q / E, Shift + drag', 'Turn the 3D view'], ['P', 'Photo mode (hides the panels; Esc leaves)'], ['C', 'Switch between the village and the colony (once there is one)'], ['G', 'Settings'], ['L', 'Clean view on or off'], ['M', 'Sound on or off'], ['B R Z V', 'Play: build, road, zone, select'], ['Esc', 'Close, deselect'], ['?', 'This list']];
function keysToggle(force) {
  const el = $('keysOv'); if (!el) return; const on = force === undefined ? el.style.display === 'none' : force;
  if (on) { el.innerHTML = '<h4>Keys</h4><div class="kg">' + KEY_ROWS.map(([k, d]) => `<span>${k.split(', ').map(x => '<kbd>' + escapeHtml(x) + '</kbd>').join(' ')}</span><span>${escapeHtml(d)}</span>`).join('') + '</div><div class="kfoot">Press ? or Esc to close</div>' }
  el.style.display = on ? '' : 'none';
}
/* v0.43: Names (N) and photo mode (P): panels hidden, a caption, Esc or P leaves, and the S key (or the button) saves the picture */
try { R.names = localStorage.getItem('villagesim.names') === '1' } catch (e) { }
function namesToggle() { R.names = !R.names; try { localStorage.setItem('villagesim.names', R.names ? '1' : '0') } catch (e) { } }
function photoMode(on) {
  R.photo = on === undefined ? !R.photo : on; document.body.classList.toggle('photo', R.photo);
  let b = $('photoSave'); if (!b) { b = document.createElement('button'); b.id = 'photoSave'; b.textContent = '📷 Save picture'; b.onclick = photoSave; document.body.appendChild(b) } b.style.display = R.photo ? 'block' : 'none'; resizeRender();
}
function photoSave() { try { render(world, null, performance.now()); R.cv.toBlob(bl => { const a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = 'village-y' + world.year + '-d' + world.day + '.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) }) } catch (e) { dbgNote('photo', e) } }
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return; if (!viewCol && puKey(e)) return; keys[e.key.toLowerCase()] = true;
  if (!e.ctrlKey && !e.metaKey && !e.altKey) { const k = e.key.toLowerCase(); if (k === 'n') namesToggle(); if (k === 'v') { if (R.vehFollow != null) { R.vehFollow = null; R.vehPos = null } else if (R.vehSeenLast && R.vehSeenLast.length) { const m = R.vehSeenLast[0]; R.vehFollow = m.s; R.vehPos = { x: m.ax, y: m.ay, t: performance.now() }; follow = false } } if (k === 'p') photoMode(); if (k === 't' && !e.repeat) v3Toggle(); if (R.photo && k === 'escape') { photoMode(false); return } }
  if (e.code === 'Space') { e.preventDefault(); setSpeed(speed === 0 ? lastSpeed || 10 : 0) }
  if (e.key === '[') stepSpeed(-1); if (e.key === ']') stepSpeed(1); if (e.key === '.') advance(e.shiftKey); if (e.key === '>') advance(true);
  const m = { '1': 1, '2': 3, '3': 10, '4': 30, '5': 100, '6': 999 }[e.key]; if (m) setSpeed(m);       // 6 is Max: as fast as the machine can go
  if (e.key === '+' || e.key === '=') zoomAt(1.2, R.vw / 2, R.vh / 2); if (e.key === '-') zoomAt(1 / 1.2, R.vw / 2, R.vh / 2);
  if (e.key.toLowerCase() === 'c' && !e.ctrlKey && !e.metaKey && !e.altKey) showWorld(!viewCol); if (e.key.toLowerCase() === 'f') toggleFollow(); if (e.key.toLowerCase() === 'g') toggleDrawer(); if (e.key.toLowerCase() === 'l' && !e.ctrlKey && !e.metaKey && !e.altKey) cycleLayout(); if (e.key.toLowerCase() === 'x' && !e.ctrlKey && !e.metaKey) toggleFullscreen();
  if (e.key === 'Escape' && $('keysOv') && $('keysOv').style.display !== 'none') { keysToggle(false); return }
  if (e.key === 'Escape' && $('spMenu').classList.contains('open')) { spMenuClose(); return }
  if (e.key === 'Escape') { if ($('menu').style.display === 'block') { $('menu').style.display = 'none'; $('menuBtn').classList.remove('on') } else if ($('nw').style.display !== 'none') nwClose(); else if (drawerOpen()) toggleDrawer(false); else { selected = null; follow = false; updateUI() } }
});
$('keysOv').onclick = () => keysToggle(false);
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false });
addEventListener('resize', () => { resizeRender(); clampCam() });

/* ---------- diagnostics panel ---------- */
const AUTORESUME_KEY = 'villagesim.autoresume';
let diagTimer = 0, lastDiag = { frames: 0, t: performance.now(), tick: 0 };
/* v0.44: short numbers for crowded places (12.3k, 1.2M); the exact figure stays in a tooltip. Below 10,000 nothing changes. */
function short(n) { if (!Number.isFinite(n)) return '–'; const a = Math.abs(n); if (a < 10000) return String(Math.round(n)); const u = a >= 1e9 ? [1e9, 'B'] : a >= 1e6 ? [1e6, 'M'] : [1e3, 'k'], v = a / u[0]; return (n < 0 ? '-' : '') + (v >= 100 ? Math.round(v) : v >= 10 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100) + u[1] }
function fmt(x, d = 2) { return Number.isFinite(x) ? x.toFixed(d) : '–' }
function updateDiag() {
  if ($('setVer')) $('setVer').textContent = 'Village Sim v' + APP_VERSION;
  const w = world, d = w.dbg, secs = dbgSections(w), errs = dbgAllErrors(w), total = errs.reduce((s, r) => s + r.count, 0), want = CFG.TPS * speed, eff = DBG.tps / CFG.TPS;
  const limited = speed > 0 && speed < 100 && DBG.tps < want * 0.7 && want > 0;
  $('diagBadge').textContent = total ? total + ' error' + (total === 1 ? '' : 's') : limited ? 'slow' : 'ok'; $('diagBadge').classList.toggle('bad', total > 0);
  const hw = $('hudWarn'); if (total || limited) { hw.style.display = ''; hw.textContent = total ? '⚠ ' + total + ' error' + (total === 1 ? '' : 's') : '⏱ running at ' + fmt(eff, 1) + '× (CPU-limited)' } else hw.style.display = 'none';
  if (!drawerOpen()) return;
  const rows = secs.slice(0, 6).map(r => `<tr><td>${r.name}</td><td>${fmt(r.avgMs, 3)} ms avg · ${fmt(r.maxMs, 1)} max · ${Math.round(r.share * 100)}%</td></tr>`).join('');
  $('diagBody').innerHTML = `<table><tr><td>Speed</td><td>${fmt(eff, 1)}× actual of ${speed}× requested${limited ? ' · <span class="err">can\'t keep up</span>' : ''}</td></tr>
    <tr><td>Per tick</td><td>${d.ticks ? fmt(d.tickMs / d.ticks, 3) : '–'} ms avg · ${fmt(d.tickMax, 1)} ms worst</td></tr><tr><td>Frame</td><td>${fmt(DBG.fps, 0)} fps · draw ${fmt(DBG.renderMs, 1)} ms</td></tr>
    <tr><td>Villagers / animals</td><td>${w.vills.length} / ${w.animals.length}</td></tr><tr><td>Bonds tracked</td><td>${w.rel.size}</td></tr><tr><td>Freed from being stuck</td><td>${d.unstuck}</td></tr>
    <tr><td>Watchdog restarts</td><td>${DBG.restarts}</td></tr></table>
    <div class="hint">Where the time goes (last 10 s)</div><table>${rows || '<tr><td>No data yet</td></tr>'}</table>
    ${errs.length ? '<div class="hint">Errors this session</div>' + errs.slice(-5).map(r => `<div class="err">${escapeHtml(r.where)}: ${escapeHtml(r.msg)} ×${r.count}${r.ent ? ' (' + escapeHtml(r.ent) + ')' : ''}</div>`).join('') : '<div class="okk">No errors this session.</div>'}
    ${DBG.previous.length ? `<div class="hint" style="margin-top:4px">Previous session left ${DBG.previous.length} error record(s), latest: ${escapeHtml(DBG.previous[DBG.previous.length - 1].where)}: ${escapeHtml(DBG.previous[DBG.previous.length - 1].msg)}</div>` : ''}`;
}
async function reportAction(kind) {
  const text = JSON.stringify(dbgReport(world, speed), null, 2);
  if (kind === 'save') return saveTextFile(`village-diagnostics-y${world.year}-d${world.day}.json`, text, 'Saved report ');
  let ok = false; try { await navigator.clipboard.writeText(text); ok = true } catch (e) { }
  const ta = $('diagBox'); if (ok) { saveInfo('Report copied to the clipboard.'); ta.style.display = 'none' } else { ta.value = text; ta.style.display = ''; ta.focus(); ta.select(); saveInfo('The browser blocked copying. The report is in the box below: select all and copy it.') }
}
$('diagCopy').onclick = () => reportAction('copy'); $('diagSave').onclick = () => reportAction('save');
$('diagProf').onclick = () => { world.profReset(); world.dbg.errors.clear(); DBG.session.clear(); DBG.previous = []; try { localStorage.removeItem(ERR_KEY) } catch (e) { } updateDiag() };
$('diagCheck').onclick = () => { const before = world.dbg.total; world.sanity(); for (const v of world.vills) { try { v.abort(0) } catch (e) { } } saveInfo(world.dbg.total > before ? 'Self-check repaired corrupted values and reset every villager’s current job.' : 'Self-check found nothing to repair; every villager’s current job was reset.'); updateDiag() };
const drawer = $('drawer'), drawerOpen = () => drawer.classList.contains('open');
function toggleDrawer(open) { drawer.classList.toggle('open', open === undefined ? !drawerOpen() : open); $('gear').classList.toggle('on', drawerOpen()); if (drawerOpen()) { $('menu').style.display = 'none'; $('menuBtn').classList.remove('on') } if (drawerOpen()) updateDiag() }
setLayout(layout, true); $('set_layout').onchange = e => setLayout(e.target.value); $('layBack').onclick = () => setLayout('docked'); $('layBack').textContent = 'Leave Clean view (L)';
$('set_tips').onclick = () => { tipsReset(); if (typeof puNote === 'function') puNote('Tips are back on.') };
$('gear').onclick = () => toggleDrawer(); $('drawerClose').onclick = () => toggleDrawer(false);
$('hudWarn').onclick = () => { toggleDrawer(true); $('diagCard').open = true; $('diagCard').scrollIntoView({ block: 'center' }) };
$('autoresume').checked = (() => { try { return localStorage.getItem(AUTORESUME_KEY) !== '0' } catch (e) { return true } })();
$('autoresume').addEventListener('change', e => { try { localStorage.setItem(AUTORESUME_KEY, e.target.checked ? '1' : '0') } catch (_) { } });

/* ---------- main loop: nothing in here is allowed to stop it ---------- */
let last = performance.now(), acc = 0, uiAcc = 0, miniAcc = 0, lastFrameAt = performance.now(), frames = 0;
/* ---- time travel: run the simulation flat out for a chosen span, then report what changed ---- */
let tt = null;
let ttStarting = false;
async function startTimeTravel(days) {
  if (tt || ttStarting || !world) return; const w = world, prevSpeed = speed; ttStarting = true; setSpeed(0);       // paused first, so the point kept is exactly where the skip starts
  try { await rwKeep(w, 'skip', { speed: prevSpeed }) } catch (e) { ttStarting = false; setSpeed(prevSpeed); $('ttInfo').textContent = 'Could not keep a point to go back to, so nothing was skipped. Use Export file, then try again.'; return }
  ttStarting = false; if (world !== w || tt) return;
  tt = { target: w.tick + days * CFG.TPD, start: w.tick, days, prevSpeed, t0: performance.now(), day0: w.day, pop0: w.pop, deaths0: w.deaths, chron0: w.chron ? w.chron.events.length : 0, known0: new Set(Object.keys(w.tech.known)), done0: new Set(Object.keys(w.proj.done)), logMark: (w.chron && w.chron.events[0]) || null };
  setSpeed(0); $('ttGo').disabled = true; $('ttCancel').disabled = false; $('ttSel').disabled = true; $('ttResult').innerHTML = '';
}
function stepTimeTravel() {
  const w = world, T = tt, t0 = performance.now();
  try { while (w.tick < T.target && !T.cancel && performance.now() - t0 < 24) w.step() } catch (e) { dbgNote('timetravel', e); dbgPersist(w); T.cancel = true }
  const p = Math.min(1, (w.tick - T.start) / (T.target - T.start)), el = (performance.now() - T.t0) / 1000;
  $('ttBar').style.width = Math.round(p * 100) + '%'; $('ttInfo').textContent = `Y${w.year} D${((w.day - 1) % (CFG.DPS * 4)) + 1}: ${Math.round(p * 100)}% · ${Math.round(el)}s${p > 0.05 ? ' · about ' + Math.round(el / p * (1 - p)) + 's left' : ''}`;
  rwTick(); if (w.tick >= T.target || T.cancel) finishTimeTravel();
}
function finishTimeTravel() {
  const w = world, T = tt; tt = null; setSpeed(T.prevSpeed > 0 ? T.prevSpeed : 10);
  $('ttGo').disabled = false; $('ttCancel').disabled = true; $('ttSel').disabled = false; $('ttBar').style.width = '100%';
  const newTech = Object.keys(w.tech.known).filter(k => !T.known0.has(k)).map(k => TECHS[k].name), newProj = Object.keys(w.proj.done).filter(k => !T.done0.has(k)).map(k => PROJECTS[k].name);
  const evs = w.chron ? w.chron.events.slice(0, Math.max(0, w.chron.events.length - T.chron0)).filter(e => e.kind === 'event' || e.kind === 'faction' || e.kind === 'era' || e.kind === 'diplomacy' || e.kind === 'voyage' || e.kind === 'regime').slice(0, 5) : [];
  const spanDays = w.day - T.day0, esc = escapeHtml;
  $('ttInfo').textContent = T.cancel ? 'Stopped early.' : 'Done.';
  $('ttResult').innerHTML = `<b>${spanDays} days passed.</b> Population ${T.pop0} → ${w.pop}, ${w.deaths - T.deaths0} died.${newTech.length ? `<br>Discovered: ${esc(newTech.join(', '))}.` : ''}${newProj.length ? `<br>Built: ${esc(newProj.join(', '))}.` : ''}${w.gov.ruling ? `<br>${esc(w.gov.ruling.name)} leads the council.` : ''}${evs.length ? '<br>' + evs.map(e => '· ' + esc(e.text.length > 90 ? e.text.slice(0, 87) + '…' : e.text)).join('<br>') : ''}`;
  w.say(`Time travel: ${spanDays} days passed.`); rwRender(); try { renderRunSummary(Math.max(1, w.day - spanDays), w.day, true) } catch (e) { dbgNote('summary', e) }
}
/* ---- going back (v0.58, #250, #416): the yearly points of rewind.js, offered in the Time travel panel ---- */
const rwSeen = { w: null, year: 0, first: false };       // which world is being watched for the turn of a year
function rwStore() { const w = world; rwKeep(w, 'y', { speed: speed || 10 }).then(() => { if (w === world) rwRender() }).catch(e => dbgNote('rewind', e)) }
function rwTick() {
  const w = world; if (!w || w.over) return;
  if (rwSeen.w !== w) { rwSeen.w = w; rwSeen.year = w.year; rwSeen.first = w.day <= 8 }
  if (rwSeen.first && w.day >= 2) { rwSeen.first = false; if (w.day <= 8) rwStore() }       // a new village: its first days are a point too (day 2, so a world thrown away at once leaves none)
  if (w.year !== rwSeen.year) { rwSeen.year = w.year; rwStore() }
}
async function rwRender() {
  const el = $('rwList'); if (!el || $('ttPop').style.display === 'none') return; const w = world; let list = [];
  try { list = rwOffer(await rwList(w.uid), w.day) } catch (e) { dbgNote('rewind', e) }
  if (w !== world) return;
  el.innerHTML = list.length ? list.map(r => `<button data-rw="${escapeHtml(r.id)}">${escapeHtml(r.kind === 'y' ? i18n('Year {y} · {n} people', { y: r.meta.year, n: r.meta.pop }) : i18n(r.kind === 'launch' ? 'Before the disaster you started · year {y}' : r.kind === 'skip' ? 'Before your last skip · year {y}' : 'Where you were · year {y}', { y: r.meta.year }))}</button>`).join('')
    : `<div class="hint">${i18n('A point is kept at the start of each year, for the last 10.')}</div>`;
}
async function rwBack(id) {
  if (tt || ttStarting) return; const cur = world;
  try {
    const r = await savesGet(id); if (!r) { $('ttInfo').textContent = i18n('No earlier copy found.'); return }
    const w = deserializeWorld(JSON.parse(r.text));       // read first: if it cannot be read, nothing changes
    if (!cur.over) await rwKeep(cur, 'back', { speed: speed || 10 });
    overHide(); adoptWorld(w); rwSeen.w = w; rwSeen.year = w.year; rwSeen.first = false; setSpeed((r.meta && r.meta.speed) || 10);
    $('ttResult').textContent = ''; $('ttBar').style.width = '0'; $('ttInfo').textContent = i18n('Back in year {y}.', { y: w.year }); if (autosaveOn && $('autosave').checked) saveToStorage(false); rwRender();
  } catch (e) { dbgNote('rewind', e); $('ttInfo').textContent = i18n('Could not go back:') + ' ' + ((e && e.message) || e) }
}
$('rwList').addEventListener('click', e => { const b = e.target.closest('button[data-rw]'); if (!b) return; e.stopPropagation(); rwBack(b.dataset.rw) });       // the list is redrawn, so the click must not reach the close-on-outside check
$('over_back').onclick = e => { e.stopPropagation(); overHide(); if (world && world.over) world.over.ack = true; ttToggle(true) };
$('ttGo').onclick = () => startTimeTravel(+$('ttSel').value); $('ttCancel').onclick = () => { if (tt) tt.cancel = true };
/* v0.56 (#386): when a mission rocket lifts off and you are just watching (10x or slower, nothing selected, no input for a few seconds), the camera glides to it and back. Any touch of the controls ends it. */
const TOUR_IN = 900;
const tourIdle = () => !viewCol && !overUp && !tt && !follow && !selected && !(typeof CS !== 'undefined' && (CS.on || performance.now() - CS.lastInput < 4000)) && !R.photo && !(world.play && world.play.on) && !(typeof cnUI !== 'undefined' && cnUI.open) && $('worldMenu').style.display === 'none';
function camTour(now, dt) {
  const T = R.tour, run = R.lau && R.lau.run;
  if (!T) {
    if (!run || !(speed > 0 && speed <= 10)) return;
    const r = run.find(q => q.L.k !== 'colony' && !q.toured && now - q.t0 < 700); if (!r) return; r.toured = true; if (!tourIdle()) return;
    const c = R.cam; R.tour = { r, from: { x: c.x, y: c.y, z: c.z }, to: { x: r.L.x * CFG.T, y: r.L.y * CFG.T - 60, z: Math.max(c.z, 2) }, t0: now, back: 0 }; return;
  }
  if (viewCol || overUp || T.r.L === undefined) { R.tour = null; return }
  if (!T.back && (now - T.r.t0 > T.r.dur || !(speed > 0))) T.back = now;
  const u = Math.min(1, (now - (T.back || T.t0)) / TOUR_IN), k = u * u * (3 - 2 * u), a = T.back ? T.to : T.from, b = T.back ? T.from : T.to, c = R.cam;
  c.x = a.x + (b.x - a.x) * k; c.y = a.y + (b.y - a.y) * k; c.z = a.z + (b.z - a.z) * k; if (T.back && u >= 1) R.tour = null;
}
for (const ev of ['pointerdown', 'wheel', 'keydown', 'touchstart']) addEventListener(ev, () => { R.tour = null }, { capture: true, passive: true });
let lastDrawAt = 0, draws = 0;
let tickMax = 0;       // the recent worst tick, in ms (decays), used by the frame loop below
function frame(now) {
  const ts = performance.now(); lastFrameAt = ts; frames++; let worked = false;
  try {
    const dtRaw = now - last, dt = Math.min(250, dtRaw); last = now; DBG.dtMax = Math.max(DBG.dtMax || 0, dtRaw);
    if (tt) stepTimeTravel();
    if (pendingTicks > 0 && !tt) { const t0 = performance.now(); try { while (pendingTicks > 0 && performance.now() - t0 < 30) { world.step(); pendingTicks-- } } catch (e) { dbgNote('step', e); dbgPersist(world); pendingTicks = 0 } }
    if (runTarget) runToCheck();
    if (speed > 0) {
      acc += dt / 1000 * CFG.TPS * speed; let n = Math.floor(acc); acc -= n; const t0 = performance.now(); let ran = 0;
      const budget = speed >= 100 ? 28 : 14;      /* v0.40: at 100x the budget is 28 ms (was 45) and a frame also stops when a heavy tick (the recent worst) would no longer fit, so long frames stay near 30 ms */
       try { while (n-- > 0) { const a0 = performance.now(); world.step(); ran++; const a1 = performance.now(); tickMax = Math.max(tickMax * 0.97, a1 - a0); if (a1 - t0 + (speed >= 100 ? tickMax : 0) > budget) { acc = Math.min(acc + Math.max(0, n), 4); break } } } catch (e) { dbgNote('step', e); dbgPersist(world) }
      DBG.tpf = (DBG.tpf || 0) * 0.9 + ran * 0.1; if (ran > 0) { worked = true; rwTick() } if (ran > 0) DBG.stepMs = DBG.stepMs ? DBG.stepMs * 0.9 + (performance.now() - t0) * 0.1 : performance.now() - t0       // the time of the frames that ticked: empty frames at 1x no longer pull it to zero
    }
    if (R.vehFollow != null) { const vp = R.vehPos; if (!vp || now - vp.t > 2500) { R.vehFollow = null; R.vehPos = null } else { const cc = R.cam; cc.x += (vp.x - cc.x) * Math.min(1, dt / 220); cc.y += (vp.y - cc.y) * Math.min(1, dt / 220) } }
    camGlideStep(now, dt);
    const pan = 520 * (keys['shift'] ? 2.6 : 1) * dt / 1000 / R.cam.z, c = R.cam;       // v0.55 (#356): hold Shift to pan faster
    if (keys['w'] || keys['arrowup']) { c.y -= pan; follow = false } if (keys['s'] || keys['arrowdown']) { c.y += pan; follow = false } if (keys['a'] || keys['arrowleft']) { c.x -= pan; follow = false } if (keys['d'] || keys['arrowright']) { c.x += pan; follow = false }
    if (follow && selected && Number.isFinite(selected.x) && Number.isFinite(selected.y) && selected.alive !== false) { const tx = selected.type ? (selected.x + selected.w / 2) * CFG.T : selected.x * CFG.T, ty = selected.type ? (selected.y + selected.h / 2) * CFG.T : selected.y * CFG.T; c.x += (tx - c.x) * 0.12; c.y += (ty - c.y) * 0.12 }
    if (!Number.isFinite(c.x) || !Number.isFinite(c.y) || !Number.isFinite(c.z) || c.z <= 0) { c.x = (world.cx + 1) * CFG.T; c.y = (world.cy + 1) * CFG.T; c.z = Number.isFinite(c.z) && c.z > 0 ? c.z : 2; follow = false }       // a bad number in the camera would otherwise break every frame
    // Drawing is limited to what the village can afford (v0.39.2): some displays call this at 120-250 times a second and one draw of a big town takes 4-8 ms,
    // which left the simulation nothing but scraps. At most 60 draws a second, and no more than about a third of the time spent drawing.
    try { camTour(now, dt) } catch (e) { dbgNote('tour', e); R.tour = null }
    const gap = V3.shown ? (speed >= 30 ? 30 : 0) : Math.max(1000 / 60, Math.min(speed >= 30 ? 120 : 100, (DBG.renderMs || 0) * (speed >= 30 ? 4 : 3)));
    if (now - lastDrawAt >= gap - 1) { lastDrawAt = now; draws++; worked = true; const r0 = performance.now(); R.speed = speed; try { if (!v3Frame(world, selected, now, now - (V3.at || now))) clampCam(); V3.at = now; if (V3.shown) { /* drawn */ } else if (viewCol && shownColony()) colonyRender(world, shownColony(), now); else render(world, selected, now) } catch (e) { dbgNote('render', e); dbgPersist(world) } DBG.renderMs = DBG.renderMs * 0.9 + (performance.now() - r0) * 0.1 }
    try { csFrame(world, now) } catch (e) { dbgNote('cutscene', e); csAbort() }       // v0.55 (#290): the colony launch film (display only)
    uiAcc += dt; if (uiAcc > 300) { uiAcc = 0; try { updateUI() } catch (e) { dbgNote('ui', e); dbgPersist(world) } }
    miniAcc += dt; if (miniAcc > 120) { miniAcc = 0; try { if (viewCol && shownColony()) colonyDrawMini(world, shownColony()); else drawMinimap(world, selected) } catch (e) { dbgNote('minimap', e) } }
  } catch (e) { dbgNote('frame', e); dbgPersist(world) }
  finally { if (worked) DBG.frameMs = DBG.frameMs ? DBG.frameMs * 0.9 + (performance.now() - ts) * 0.1 : performance.now() - ts; requestAnimationFrame(frame) }       // v0.56 (#369): only frames that drew or ticked are averaged
}

/* once a second: live numbers, and the watchdog */
let wd = { tick: 0, changedAt: performance.now(), stage: 0 };
setInterval(() => {
  const nowT = performance.now(), dt = (nowT - lastDiag.t) / 1000; if (dt <= 0) return;
  DBG.rafFps = (frames - lastDiag.frames) / dt; DBG.fps = (draws - (lastDiag.draws || 0)) / dt; DBG.tps = (world.tick - lastDiag.tick) / dt; lastDiag = { frames, draws, t: nowT, tick: world.tick }; (DBG.hist = DBG.hist || []).push({ speed, tps: +DBG.tps.toFixed(1), calls: +DBG.rafFps.toFixed(0), drawn: +DBG.fps.toFixed(0), renderMs: +DBG.renderMs.toFixed(1), stepMs: +(DBG.stepMs || 0).toFixed(1) }); if (DBG.hist.length > 60) DBG.hist.shift(); if (typeof gmRecord === 'function') gmRecord(DBG.hist[DBG.hist.length - 1]); DBG.lastDtMax = DBG.dtMax || 0; DBG.dtMax = 0;
  if (++diagTimer % 10 === 0) { world.profReset(); renderWorldLine() } else renderDiagText()
  try { updateDiag() } catch (e) { }
  try { if (typeof tagSparks === 'function') tagSparks() } catch (e) { }
  const drawn = frames - (wd.fr || 0); wd.fr = frames;
  { const eff = DBG.tps / CFG.TPS; const dps = DBG.tps / CFG.TPD; $('rate').textContent = speed >= 100 ? (dps >= 10 ? Math.round(dps) : dps.toFixed(1)) + ' days a second' : speed > 0 && eff < speed * 0.8 ? 'running at ' + (eff < 1 ? eff.toFixed(1) : Math.round(eff)) + '×' : pendingTicks > 0 ? 'stepping…' : '' }
  if (speed === 0 && !pendingTicks) { wd.changedAt = nowT; wd.tick = world.tick; wd.stage = 0; wd.fr = frames; return }       // v0.60: a pause is not a freeze (pressing play after a long pause could raise a false alarm)
  if (document.hidden) { wd.changedAt = nowT; wd.tick = world.tick; lastFrameAt = nowT; return }      // browsers pause hidden pages; that is not a freeze
  if (drawn === 0) {                                                // no frame was drawn this second
    wd.changedAt = nowT; wd.tick = world.tick; wd.stage = 0;       // nothing can move without frames, so this is never counted as the village freezing (an unfocused or covered window is throttled by the system)
    if (nowT - lastFrameAt > 4000) { lastFrameAt = nowT; if (document.hasFocus()) { DBG.restarts++; DBG.watchdog.push({ at: new Date().toISOString(), reason: 'frame loop stalled' }) } requestAnimationFrame(frame) }
    return;
  }
  if (world.tick !== wd.tick) { wd.tick = world.tick; wd.changedAt = nowT; wd.stage = 0 }
  else if (speed > 0 && nowT - wd.changedAt > 8000) {               // frames are drawn but the village has not moved
    const reason = 'simulation made no progress for ' + Math.round((nowT - wd.changedAt) / 1000) + ' s (stage ' + (wd.stage + 1) + ')'; DBG.restarts++; DBG.watchdog.push({ at: new Date().toISOString(), reason }); dbgNote('watchdog', new Error(reason));
    try { if (wd.stage === 0) { world.sanity(); for (const v of world.vills) { try { v.abort(0) } catch (e) { } } }      // 1st: repair numbers and reset every job
      else if (wd.stage === 1) { saveToStorage(false).then(() => loadFromStorage()).then(ok => { if (ok) saveInfo('The village stopped responding, so it was reloaded from the last autosave.') }) }   // 2nd: reload the last autosave
    } catch (e) { dbgNote('recover', e) }
    wd.stage = Math.min(2, wd.stage + 1); wd.changedAt = nowT; dbgPersist(world);
  }
}, 1000);
addEventListener('error', e => {      // "Script error." with no file is a masked error from outside the game (a browser extension or the system); say so, and keep file and line when there are some
  const masked = !e.error && !e.filename && /^Script error/i.test(e.message || ''), where = e.filename ? ' at ' + String(e.filename).split('/').slice(-2).join('/') + ':' + e.lineno + ':' + e.colno : '';
  const err = e.error || new Error(masked ? 'Script error from outside the game (masked by the browser; usually an extension or the system, not Village Sim)' : (e.message || 'error') + where);
  if (masked) err.stack = ''; dbgNote(masked ? 'external' : 'window', err); if (world) dbgPersist(world)
});
addEventListener('unhandledrejection', e => { dbgNote('promise', e.reason); if (world) dbgPersist(world) });

window.__sim = { get world() { return world }, select(o) { selected = o; updateUI() }, newWorld, setSpeed, saveToStorage, loadFromStorage, run(n) { for (let i = 0; i < n; i++) world.step() }, R, MIND, DBG, dbgReport: () => dbgReport(world, speed) };
dbgLoadPrevious();
if (typeof sndInit === 'function') sndInit(); initStatsUI(); concernsInit(); voicesInit(); voicesAiInit(); newWorld((Math.random() * 1e9) | 0); mindInit(); requestAnimationFrame(frame);
(async () => {
  autosaveOn = false;     // never let a fresh world overwrite the save before the resume choice is made
  try { await savesMigrate([['auto', 'Autosave', SAVE_KEY, META_KEY], ['backup', 'Backup', BACKUP_KEY, BACKUP_META]]) } catch (e) { }
  const m = await readMeta();
  if (m) {
    let resumed = false;
    if ($('autoresume').checked) { autosaveOn = false; resumed = await loadFromStorage(); if (resumed) { autosaveOn = true; setSpeed(m.speed > 0 ? m.speed : 10); saveInfo('Resumed your saved village automatically: ' + metaText(m) + '.') } }
    if (!resumed) { autosaveOn = false; setSpeed(0); $('resumeInfo').textContent = metaText(m) + (m.savedAt ? ' · saved ' + new Date(m.savedAt).toLocaleString() : ''); $('resume').style.display = 'flex'; saveInfo('A saved village is waiting: ' + metaText(m) + '.') }
  } else { autosaveOn = true; if (!navigator.webdriver && !lsGet(WELCOME_KEY, '')) { setSpeed(0); welcomeOpen() } }
})();

$('diagTextCopy') && ($('diagTextCopy').onclick = async () => { let ok = false; try { await navigator.clipboard.writeText(diagCopyText()); ok = true } catch (e) { } const b = $('diagTextCopy'), old = b.textContent; b.textContent = ok ? 'Copied' : 'Select the text and copy it'; setTimeout(() => { b.textContent = old }, 1400) });

/* v0.39: Full screen from the menu or the X key. Desktop, Android and iPad allow it; iPhone Safari does not allow it for a page (then a short note says so). */
function toggleFullscreen() {
  const d = document, el = d.documentElement;
  try {
    if (d.fullscreenElement || d.webkitFullscreenElement) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return }
    const f = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!f) { if (typeof puNote === 'function') puNote('This browser does not allow full screen for a page.'); return }
    const r = f.call(el); if (r && r.catch) r.catch(() => { if (typeof puNote === 'function') puNote('Full screen was refused by the browser.') })
  } catch (e) { if (typeof puNote === 'function') puNote('Full screen is not available here.') }
}
document.addEventListener('fullscreenchange', () => { try { resizeRender(); clampCam() } catch (e) { } });
/* v0.58 (#265): the Claude desktop app on a Mac keeps a hidden window-drag bar over the top of the page in full screen, and the mouse never reaches what lies under it.
   Only there (the app names itself in the user agent) and only while the page fills the screen, the top controls move down (style.css, body.appbar). */
function appBarNeeded(ua, o) { return /\bClaude\/\d/.test(ua) && /Macintosh/.test(ua) && !o.touch && o.sh - o.ih <= 80 && o.sw - o.iw <= 40 && o.sy <= 40 }
function appBar() { document.body.classList.toggle('appbar', appBarNeeded(navigator.userAgent, { touch: navigator.maxTouchPoints > 0, sh: screen.height, ih: innerHeight, sw: screen.width, iw: innerWidth, sy: window.screenY })) }
addEventListener('resize', appBar); appBar();

/* ---------- v0.39 language layer, browser side ----------
   The language is the saved choice, else the browser's language list (src/i18n.js langDetect). Text that appears on the page is looked up by its exact English line;
   lines without a Spanish entry stay English. A MutationObserver translates text the game writes later (only while a non-English language is on). */
const I18NDOM = { text: new WeakMap(), attr: new WeakMap(), obs: null };
const I18N_ATTRS = ['title', 'placeholder', 'aria-label', 'data-info'];
function i18nNode(n) {
  if (n.nodeType === 3) {
    const p = n.parentNode; if (!p || /^(SCRIPT|STYLE|TEXTAREA)$/.test(p.nodeName) || p.id === 'diagText' || (p.closest && p.closest('[data-i18n="off"]'))) return;
    const cur = n.nodeValue, o = I18NDOM.text.get(n);
    if (I18N.lang === 'en') { if (o && o.es === cur) { n.nodeValue = o.en } I18NDOM.text.delete(n); return }
    const en = o && o.es === cur ? o.en : cur, es = i18nText(en);
    if (es !== en) { I18NDOM.text.set(n, { en, es }); if (cur !== es) n.nodeValue = es } else I18NDOM.text.delete(n);
  } else if (n.nodeType === 1) {
    if (n.closest && n.closest('[data-i18n="off"]')) return;
    for (const a of I18N_ATTRS) if (n.hasAttribute(a)) i18nAttr(n, a);
    for (const c of n.childNodes) i18nNode(c);
  }
}
function i18nAttr(el, a) {
  let m = I18NDOM.attr.get(el); if (!m) I18NDOM.attr.set(el, m = {});
  const cur = el.getAttribute(a), o = m[a];
  if (I18N.lang === 'en') { if (o && o.es === cur) el.setAttribute(a, o.en); delete m[a]; return }
  const en = o && o.es === cur ? o.en : cur, es = i18nText(en);
  if (es !== en) { m[a] = { en, es }; if (cur !== es) el.setAttribute(a, es) } else delete m[a];
}
function langApply(l, save) {
  langSet(l); document.documentElement.lang = I18N.lang;
  if (save) { try { localStorage.setItem(I18N.key, I18N.lang) } catch (e) { } }
  i18nNode(document.body); const sel = $('set_lang'); if (sel) sel.value = I18N.lang;
  if (I18N.lang !== 'en' && !I18NDOM.obs && typeof MutationObserver !== 'undefined') {
    I18NDOM.obs = new MutationObserver(ms => {
      for (const m of ms) {
        if (m.type === 'childList') m.addedNodes.forEach(i18nNode);
        else if (m.type === 'characterData') i18nNode(m.target);
        else if (m.type === 'attributes') i18nAttr(m.target, m.attributeName);
      }
    });
    I18NDOM.obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: I18N_ATTRS });
  }
}
function langInit() {
  const sel = $('set_lang'); if (sel) { sel.innerHTML = Object.keys(I18N.langs).map(k => `<option value="${k}">${I18N.langs[k]}</option>`).join(''); sel.onchange = () => langApply(sel.value, true) }
  let saved = null; try { saved = localStorage.getItem(I18N.key) } catch (e) { }
  langApply(langDetect(saved, navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language]), false);
}
langInit();

/* v0.39: while the harder switches are on, a note says what to expect (the tags beside each switch say how much each one costs) */
function riskNoteUpdate() {
  const el = $('riskNote'); if (!el) return;
  const on = k => { const c = $('set_' + k); return !!(c && c.checked) };
  const hard = on('survival'), mid = on('disasters') + on('raids') + on('crime');
  const t = hard ? i18n('Survival mode is on: growth is much slower and a small village can die out. Keep food, homes and defence ahead of the seasons; the Concerns tab warns before it gets critical.')
    : mid >= 3 ? i18n('Several harder switches are on: expect slow early growth and setbacks.') : '';
  if (el.textContent !== t) el.textContent = t; el.style.display = t ? 'block' : 'none'; el.classList.toggle('mid', !hard);
}
setInterval(riskNoteUpdate, 1000); riskNoteUpdate();

/* ---------- v0.53 (#328, #332): two short-lived popups from the menu: Find (key /) and Time travel. Esc or a click outside closes them; Time travel stays while a skip is running. ---------- */
let findCyc = { t: null, i: 0 };
function popClose(id) { const el = $(id); if (el) el.style.display = 'none' }
function findList() {
  const m = new Map(); if (world) for (const b of world.buildings.values()) { if (b.type === 'road' || b.type === 'house' || b.type === 'field') continue; const a = m.get(b.type) || []; a.push(b); m.set(b.type, a) }
  const rows = [...m.entries()].map(([t, a]) => ({ t, n: a.length, name: BUILDING_NAMES[t] || (typeof SERVICES !== 'undefined' && SERVICES[t] ? SERVICES[t].name : t) })).sort((a, b) => a.name.localeCompare(b.name));
  const hn = world ? world.houses().length : 0; if (hn) rows.push({ t: 'house', n: hn, name: BUILDING_NAMES.house || 'House' });
  for (const k of ['ferry', 'rail']) { const n = world && world.links ? world.links.filter(l => l.kind === k && lkDone(world, l)).length : 0; if (n) rows.push({ t: 'link:' + k, n, name: k === 'ferry' ? 'Ferry piers' : 'Railway stations' }) }
  return rows;
}
function findTargets(t) {
  const T = CFG.T, cx = R.cam.x / T, cy = R.cam.y / T; let a;
  if (t.startsWith('link:')) { a = []; for (const L of world.links || []) if (L.kind === t.slice(5) && lkDone(world, L)) for (const e of (L.kind === 'rail' ? L.ends : [{ x: L.a % CFG.W, y: (L.a / CFG.W) | 0, w: 1, h: 1 }, { x: L.b % CFG.W, y: (L.b / CFG.W) | 0, w: 1, h: 1 }])) a.push({ x: e.x, y: e.y, w: e.w, h: e.h, link: L }) }
  else a = [...world.buildings.values()].filter(b => b.type === t);
  return a.sort((p, q) => Math.hypot(p.x - cx, p.y - cy) - Math.hypot(q.x - cx, q.y - cy) || p.x - q.x || p.y - q.y);
}
function findGo(t) {
  const a = findTargets(t); if (!a.length) return; findCyc = findCyc.t === t ? { t, i: (findCyc.i + 1) % a.length } : { t, i: 0 }; const b = a[findCyc.i], T = CFG.T;
  { const cg = { ...R.cam }; R.cam.x = (b.x + b.w / 2) * T; R.cam.y = (b.y + b.h / 2) * T; clampCam(); camFrom(cg) } follow = false; if (!b.link) { selected = b; showTab('village'); updateUI() }
  findCount(t, a.length);
}
const findCount = (t, n) => { const el = $('findList'); if (!el) return; for (const r of el.querySelectorAll('[data-ft] .fi, [data-fw] .fi')) r.textContent = ''; const x = el.querySelector(`[data-ft="${t}"] .fi, [data-fw="${t}"] .fi`); if (x) x.textContent = n > 1 ? i18n('{n} of {total}', { n: findCyc.i + 1, total: n }) : '' };
/* v0.57 (#404): one box for people, jobs, buildings and places. Before typing: the people worth knowing (everyone in a small village) and the kinds of building. While typing: up to three of each that match. */
let findQ = '', findOpen = new Set();
const findFold = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const findHit = (name, q) => { const n = findFold(name), i = n.indexOf(q); return i < 0 ? -1 : i === 0 || n[i - 1] === ' ' ? 0 : 1 };
const findJob = v => { const id = v.role || v.trade, j = id && jobNamed(world, id, v.id); return j ? j.name : '' };
const findPeople = list => list.map(([v, tag]) => `<div class="frow" role="button" tabindex="0" data-fv="${v.id}"><span>${escapeHtml(fullName(v))}</span><span class="hint">${escapeHtml(tag)}</span></div>`).join('');
function findNotable() {
  const w = world; if (w.vills.length <= 20) return w.vills.map(v => [v, i18n(findJob(v))]);
  const out = [], seen = new Set(), add = (v, tag) => { if (v && !seen.has(v.id)) { seen.add(v.id); out.push([v, tag]) } }, council = councilMembers(w);
  add((council.find(m => m.title === 'Chief') || {}).v, i18n('Chief'));
  add(w.vills.reduce((a, v) => !a || v.age > a.age ? v : a, null), i18n('Oldest'));
  for (const m of council) add(m.v, i18n(m.title));
  add(w.vills.filter(v => v.isAdult()).reduce((a, v) => !a || wealthOf(v) > wealthOf(a) ? v : a, null), i18n('Richest'));
  return out;
}
function findRender() {
  const el = $('findList'); if (!el || !world) return;
  const q = findFold(findQ.trim()), kinds = findList(), head = t => `<div class="fhead hint">${i18n(t)}</div>`, more = (k, n) => `<button class="fmore" data-fm="${k}">${i18n('{n} more', { n })}</button>`;
  const bRow = r => `<div class="frow" role="button" tabindex="0" data-ft="${r.t}"><span>${escapeHtml(i18n(r.name))}</span><span class="hint"><span class="fi"></span> ${r.n}</span></div>`;
  let h = '';
  if (!q) {
    const ppl = findNotable(); if (ppl.length) h += head(world.vills.length <= 20 ? 'People' : 'People worth knowing') + findPeople(ppl);
    if (kinds.length) { const byN = [...kinds].sort((a, b) => b.n - a.n), all = findOpen.has('b') || byN.length <= 8, list = all ? byN : byN.slice(0, 7);
      h += head('Buildings') + `<div class="fchips">${list.map(r => `<button class="fchip" data-ft="${r.t}">${escapeHtml(i18n(r.name))} <b>${r.n}</b> <span class="fi hint"></span></button>`).join('')}${all ? '' : more('b', byN.length - list.length)}</div>` }
  } else {
    const rank = (list, name) => list.map(x => [x, findHit(name(x), q)]).filter(x => x[1] >= 0).sort((a, b) => a[1] - b[1]).map(x => x[0]);
    const group = (k, title, list, row) => { if (!list.length) return ''; const all = findOpen.has(k), cut = all ? list.slice(0, 30) : list.slice(0, 3); return head(title) + cut.map(row).join('') + (!all && list.length > 3 ? more(k, list.length - 3) : '') };
    const jobs = new Map(); for (const v of world.vills) { const j = findJob(v); if (j) { const a = jobs.get(j) || []; a.push(v); jobs.set(j, a) } }
    h += group('p', 'People', rank(world.vills, fullName), v => findPeople([[v, i18n(findJob(v))]]));
    h += group('j', 'Jobs', rank([...jobs.keys()], j => i18n(j)), j => `<div class="frow" role="button" tabindex="0" data-fw="job:${escapeHtml(j)}"><span>${escapeHtml(i18n(j))}</span><span class="hint"><span class="fi"></span> ${jobs.get(j).length}</span></div>`);
    h += group('b', 'Buildings', rank(kinds, r => i18n(r.name)), bRow);
  }
  el.innerHTML = h || `<div class="hint">${i18n('Nothing by that name.')}</div>`;
}
function findPick(el) {
  const d = el.dataset;
  if (d.fm) { findOpen.add(d.fm); findRender() }
  else if (d.ft) findGo(d.ft);
  else if (d.fv) personGo(+d.fv || d.fv);
  else if (d.fw) { const a = world.vills.filter(v => findJob(v) === d.fw.slice(4)); if (!a.length) return; findCyc = findCyc.t === d.fw ? { t: d.fw, i: (findCyc.i + 1) % a.length } : { t: d.fw, i: 0 }; personGo(a[findCyc.i].id); findCount(d.fw, a.length) }
}
function findToggle(force) {
  let el = $('findPop'); if (!el) {
    el = document.createElement('div'); el.id = 'findPop'; el.className = 'card pop'; el.style.display = 'none'; $('menu').parentNode.appendChild(el);
    const pick = e => { const r = e.target.closest('[data-ft],[data-fv],[data-fw],[data-fm]'); if (r) findPick(r) };
    el.addEventListener('click', e => { e.stopPropagation(); if (e.target.id === 'findX') popClose('findPop'); else pick(e) });
    el.addEventListener('keydown', e => {
      if (e.key === 'Escape') { popClose('findPop'); e.stopPropagation() }
      else if (e.key === 'Enter' && e.target.id === 'findQ') { const r = el.querySelector('#findList [data-ft],#findList [data-fv],#findList [data-fw]'); if (r) findPick(r); e.preventDefault() }
      else if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('frow')) { findPick(e.target); e.preventDefault() }
    });
  }
  const on = force === undefined ? el.style.display === 'none' : force; if (!on) { el.style.display = 'none'; return }
  popClose('ttPop'); findCyc = { t: null, i: 0 }; findQ = ''; findOpen = new Set();
  el.innerHTML = `<div class="drawerhead"><h3>${i18n('Find')}</h3><button id="findX" title="Close (Esc)">✕</button></div><input id="findQ" type="search" autocomplete="off" placeholder="${escapeHtml(i18n('A person, job, building or place'))}" aria-label="${escapeHtml(i18n('A person, job, building or place'))}"><div id="findList"></div>`;
  $('findQ').oninput = e => { findQ = e.target.value; findOpen = new Set(); findRender() };
  el.style.display = 'block'; findRender();
  if (typeof matchMedia === 'function' && matchMedia('(any-hover:hover)').matches) setTimeout(() => $('findQ').focus(), 0);       // on a touch screen the keyboard waits for a tap
}
function ttToggle(force) {
  const el = $('ttPop'); if (!el) return; const on = force === undefined ? el.style.display === 'none' : force; if (!on) { if (!tt) el.style.display = 'none'; return }
  popClose('findPop'); el.style.display = 'block'; if ($('ttInfo') && !tt && /Ready/.test($('ttInfo').textContent)) $('ttInfo').textContent = ''; rwRender();
}
document.addEventListener('click', e => { if (!e.target.closest) return; const inMenu = e.target.closest('#menu') || e.target.closest('#menuBtn'); if (!e.target.closest('#findPop') && !inMenu) popClose('findPop'); if (!e.target.closest('#ttPop') && !inMenu && !tt) popClose('ttPop') });
addEventListener('keydown', e => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA')) return;
  if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); findToggle() }
  if (e.key === 'Escape') { if ($('findPop') && $('findPop').style.display !== 'none') popClose('findPop'); if ($('ttPop') && $('ttPop').style.display !== 'none' && !tt) popClose('ttPop') }
});
$('ttClose') && ($('ttClose').onclick = () => { if (!tt) popClose('ttPop') });
$('diagIcon') && ($('diagIcon').onclick = e => { e.preventDefault(); e.stopPropagation(); $('diagTextCopy').click() });       // v0.53 (#345): a small copy icon beside the summary heading
