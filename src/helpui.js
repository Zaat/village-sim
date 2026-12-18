/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* helpui.js — the game menu, the manual, the About card and the first-visit welcome (v0.35).
   The news list in ABOUT is rewritten at each release (tools/release.sh checks that its version matches APP_VERSION). */
const ABOUT = {
  home: 'https://github.com/Zaat/village-sim', issues: 'https://github.com/Zaat/village-sim/issues/new/choose', changelog: 'https://github.com/Zaat/village-sim/blob/main/CHANGELOG.md', license: 'https://github.com/Zaat/village-sim/blob/main/LICENSE',
  version: '0.54', name: 'The colony',
  news: ['A colony on another world is now a real place to build up. It has five systems to raise and keep running (air, water, food, power and a workshop), each level carrying 45 people; supply ships bring parts from home, systems break and are mended, and the colony learns six technologies. It wins its independence by standing on its own for 64 days with 120 people, and loses that standing if it slips. The base is redrawn as a tree of hubs with airlocks, a lander that comes down and lifts off, a rover, people carrying crates, and a night with lit windows; hover any module for its name and level. There is a Systems tab, an order Send a supply ship now, colony events in the Feed (tap the pin to go there), a plainer fuel warning on the village card, and Diagnostics now sits under Claude counsel with the version at the bottom of Settings.']

};
const HELP = `
<h4>The idea</h4><p>A small village on its own island or shore. Watch it grow from a handful of people into a town: farms, houses, trade, ideas, quarrels. Every world is made from a seed, so the same seed always starts the same land.</p>
<h4>Watch and Play</h4><p><b>Watch</b> leaves everything to the village. <b>Play</b> (the switch at the bottom of the map) lets you take the lead as much or as little as you like. You can switch back at any time; nothing is lost.</p>
<h4>Looking around</h4><table class="ht"><tr><td></td><td><b>Mouse</b></td><td><b>Touch</b></td></tr><tr><td>Move the map</td><td>drag, or WASD / arrows</td><td>drag</td></tr><tr><td>Zoom</td><td>wheel, + and −</td><td>the + and − buttons</td></tr><tr><td>Inspect</td><td>click a villager, animal, building or ground</td><td>tap</td></tr><tr><td>Pause or resume</td><td>Space, or the ⏸ ▶ button (it pulses gently while paused)</td><td>the ⏸ ▶ button</td></tr><tr><td>Speed</td><td>[ ] or 1 to 6, or click the speed to pick one</td><td>the ◂ ▸ arrows, or tap the speed to pick one</td></tr><tr><td>Follow a villager</td><td>F, or the Follow button in the Inspector</td><td>the Follow button in the Inspector</td></tr><tr><td>The colony</td><td>C, or the colony button in the bar (it appears once a colony has landed)</td><td>the colony button in the bar</td></tr><tr><td>Full screen</td><td>X, or Menu &gt; Full screen</td><td>Menu &gt; Full screen (not on iPhone)</td></tr></table>
<p>A plain click or tap <b>only selects and inspects</b>. It never gives an order by accident.</p>
<h4>Giving orders (Play)</h4><ul><li><b>Pick people</b>: click a villager, Shift-click to add more, or hold Shift and drag a box. On a phone, tap a villager.</li><li><b>Give an order</b>: right-click a tree, rock, berry bush, building site or damaged building to send them there. On a phone, tap the place, then press the order button in the inspector; or press and hold on the map for a menu.</li><li>The bar above the toolbar has the common jobs: wood, stone, berries, farm, hunt, fish, a fixed job, and <b>Free</b> to hand them back to the village.</li><li>Children cannot be ordered. Ordered villagers still eat, sleep and run from wolves.</li></ul>
<h4>Building (Play)</h4><ul><li><b>Build</b>: pick a building, move over open grass (the footprint shows green where it can go, red where it cannot, and says why), then click. On a phone, tap to put the footprint down, drag it to move it, then press ✓ (✕ drops it). An Undo shows for a few seconds after. Builders pick your sites first. Esc or right-click leaves the tool.</li><li><b>Road</b>: drag along the ground. Each tile costs a stone.</li><li><b>Zone</b>: paint homes, farms, work or civic areas. When the village places a building of that kind, it chooses ground inside the zone when there is room. The hand button (or holding Space) moves the map while a painting tool is active.</li><li>Click a site you placed, before work starts, to cancel it.</li></ul>
<h4>Rings and marks on the map</h4><ul><li><b>Expanding rings</b>: when something happens at a place, a short ring spreads from it. Blue-white is a small event, <b>yellow</b> a medium one (a birth, a wedding, a death, a new building, a council vote, a trade), and red a big one (a fire, flood or plague, a war, a new age, a great work). At fast speeds only the bigger events get a ring. The 📍 next to a line in the Events tab moves the view to the same place; 🏘️ marks events that touch the whole village.</li><li><b>⚑ Concerns flag</b>: sits above the zoom buttons while something worries the village. It turns red when it is serious; click it for the list and what can be done.</li><li><b>Minimap</b> (bottom right): click to jump there; red dots are wolves and bears.</li></ul><h4>Research and the village plans</h4><p><b>Research</b> lists what can be studied. The three <b>Village plans</b> switches say what the village still decides for itself: <i>Buildings</i> (new sites, roads, upgrades, bridges), <i>Research</i>, and <i>Jobs</i> (who does what). Amber means you are in charge of that part. Orders and sites you place always come first.</p>
<h4>Speed and sound</h4><p>Click the speed (10×) in the bar to pick 1× to 100×, or <b>Max</b>, which runs as fast as your machine can (it shows the days a second). The ◂ ▸ arrows step through the speeds, and the ⏸ button pauses; while the village is paused, the ▶ button pulses gently so you can see it waiting. The ♪ button (or the M key) turns on the music, which is made in your browser as you play. Skip it, or press Like or Dislike: a track is just a number, so the same number is always the same tune.</p><h4>Finding things, and time travel</h4><p>Menu, then <b>Find…</b> (or the <b>/</b> key) lists the kinds of building the town has, with a count. Click one to jump to the nearest; click again for the next. <b>Time travel…</b>, also in the menu, skips ahead a season to ten years; a copy is kept first so <b>Undo</b> brings the village back.</p><h4>Ferries, trains and the hills</h4><p>Once the town is large enough it may open a <b>ferry</b> across wide water and, later, a <b>railway</b> from the edge of town to a place worth reaching. They run on a fixed timetable and villagers really ride them. The cities of the later ages also dig quarries and reservoirs in the hills and put masts on the heights. All of it is built by the village; nothing needs doing.</p><h4>Scenarios</h4><p>Menu, then <b>Scenarios…</b> offers ready-made starts: a gentle island, a hard winter continent, river country, islands, the lake country and more.</p><h4>The crowd</h4><p>Once the town has more than 160 people, only some are followed one by one; the rest are the <b>crowd</b>. The Crowd panel sets how much of their effort goes to food, wood and stone.</p>
<h4>When it ends</h4><p>A village ends if everyone is gone, if fewer than five people remain for a whole month, or (with raids on) if a stronger people absorbs it after a countdown you can fight with tribute, an alliance or defence. The ending report says why it ended and what could have been done, with graphs; you can keep watching, start the same world again, or begin a new one. Menu > The ending report brings it back.</p><h4>Winning, and achievements</h4><p>The village wins when a colony on another world has 120 people and has stood on its own for 64 days: air, water, food, power and a workshop all running, with no help from home. A colony that slips (a breakdown, an accident, growing past its systems) loses that standing and the days start over. Rival peoples race you with colonies of their own: if one stands alone first, it is first to the stars and your colony can still win, second. Knowing every technology (All knowledge) and being first to the stars are lighter wins: a Moment and a line in the ending report, and play goes on. Achievements are listed in Stats, under Records; each new one shows a small notice, which you can turn off in Settings.</p>
<h4>Saving</h4><p>The game saves by itself and resumes where you left off. The menu holds Save now, Saves (up to ten named saves), and Export and Import for keeping a village as a file. Starting a new village asks first and keeps the old one as a Backup under Saves.</p>
<h4>Tips</h4><ul><li>Food first: a granary and a few farms before more houses.</li><li>Roads between homes, stores and fields make everyone faster.</li><li>Pausing is free. Plan while paused, then watch what happens.</li><li>If something looks wrong, About has a button that copies a report.</li></ul>`;
/* scenarios (v0.36): ready-made starts; each is just a seed, a map and the settings, so they need no files and stay true as the game grows */
const SCENARIOS = [
  { id: 'quiet', name: 'A quiet start', blurb: 'A small island, gentle seasons and room to learn the game.', seed: 12, type: 'island', size: 'standard', hardship: 0, phil: 'balanced' },
  { id: 'winters', name: 'The long winters', blurb: 'A cold continent and thin harvests. Hard, but a steady hand can keep everyone fed.', seed: 5, type: 'continent', size: 'standard', hardship: 2, phil: 'balanced' },
  { id: 'rivers', name: 'River country', blurb: 'Rivers, bridges and barges. Trade and good crossings matter.', seed: 21, type: 'river', size: 'standard', hardship: 1, phil: 'balanced' },
  { id: 'isles', name: 'Islands apart', blurb: 'A chain of islands. Boats, harbours and distant neighbours.', seed: 5, type: 'archipelago', size: 'large', hardship: 1, phil: 'balanced' },
  { id: 'lakes', name: 'The lake country', blurb: 'Water everywhere, so homes and farms must be placed with care.', seed: 351323045, type: 'lakeland', size: 'standard', hardship: 1, phil: 'balanced' },
  { id: 'open', name: 'Open minds', blurb: 'A peninsula where knowledge comes more easily. Watch how fast an age can turn.', seed: 3, type: 'peninsula', size: 'standard', hardship: 0, phil: 'balanced', open: 1 },
];
function scenariosOpen() {
  const hn = ['Gentle', 'Normal', 'Harsh'];
  modal('Scenarios', '<div class="hint" style="margin-bottom:8px">Ready-made starts. Each one is a world seed with its settings, so you can also play it from the New world dialog.</div>' + SCENARIOS.map(c => `<div class="scen"><div><b>${c.name}</b> <span class="hint">${MAP_TYPES[c.type].label} · ${hn[c.hardship]}${c.open ? ' · open knowledge' : ''}</span><div class="hint">${c.blurb}</div></div><button data-scen="${c.id}">Start</button></div>`).join(''));
  $('modal_b').querySelectorAll('[data-scen]').forEach(b => b.onclick = () => { const c = SCENARIOS.find(x => x.id === b.dataset.scen); modalClose(); replaceAsk(() => { newWorld(c.seed, { type: c.type, size: c.size, hardship: c.hardship, phil: c.phil, open: c.open || 0 }); setSpeed(10) }) });
}
/* v0.47 (#253): starting another village replaces this one. A village that has played is named first, and a backup copy is always kept (newWorld does that). An ended village needs no question. */
function replaceAsk(go) {
  const w = typeof world !== 'undefined' ? world : null; if (!w || w.day <= 8 || w.over) { go(); return }
  modal(i18n('Start a new village?'), `<p>${i18n('This replaces the village you are playing: year {y}, {p} people ({s}).', { y: w.year, p: w.pop, s: i18n('seed') + ' ' + w.seed })}</p><div class="hint">${i18n('Your current village is saved to Backup first (Saves…), replacing the older backup.')}</div><div class="btnrow" style="margin-top:12px"><button id="rep_go" class="on">${i18n('Start new village')}</button><button id="rep_no">${i18n('Cancel')}</button></div>`);
  $('rep_go').onclick = () => { modalClose(); go() }; $('rep_no').onclick = modalClose;
}
function modal(title, html, extra) { const m = $('modal'); $('modal_t').textContent = title; $('modal_b').innerHTML = html; m.style.display = 'flex'; m._extra = extra || null }
function modalClose() { const m = $('modal'), f = m._extra; m._extra = null; m.style.display = 'none'; if (f) f() }
/* v0.42 (#198): a legend. The colours come from the same tables the map uses (ROLE_COL, PROJECTS), so it cannot drift from the picture. */
function legendHtml() {
  const sw = (c, t) => `<span class="lgd"><i style="background:${c}"></i>${t}</span>`, hat = Object.entries(ROLE_COL).map(([r, c]) => sw(c, r)).join('');
  const proj = Object.values(PROJECTS).map(p => `<li><b>${escapeHtml(p.name)}</b> (${p.size[0]}×${p.size[1]}, needs ${p.minPop}+ people${p.tech ? ' and ' + escapeHtml((TECHS[p.tech] || { name: p.tech }).name) : ''}): ${escapeHtml(p.gives)}</li>`).join('');
  return `<h4>Legend</h4><div class="lg"><div class="hint">Hat colour is the villager’s job</div><div class="lgr">${hat}</div>
<div class="hint">Fields</div><div class="lgr">${sw('#6b4a2c', 'bare soil, waiting to be sown')}${sw('#6cc04a', 'crops growing (taller is nearer ripe)')}${sw('#e6c04a', 'ripe, ready to harvest')}</div>
<div class="hint">Minimap</div><div class="lgr">${sw('#ffe24a', 'villager')}${sw('#fff', 'selected villager, boat at sea, the view frame')}${sw('#ff3b3b', 'wolf or bear')}${sw('#ff8a5a', 'neighbour village')}${sw('#9be37a', 'outpost')}${sw('#d9b34a', 'farm')}${sw('#8fd0ff', 'dock')}${sw('#b99d6c', 'road')}</div>
<div class="hint">Event rings and the ⚑ flag</div><div class="lgr">${sw('#bedcff', 'small event')}${sw('#ffd66e', 'medium event')}${sw('#ff785a', 'big event')}${sw('#e07a5a', '⚑ red: a serious concern')}${sw('#8fd18b', '⚑ calm: concerns are being handled')}</div></div>
<h4>Specialty buildings</h4><p>The village raises these as great works when it can afford them; in Play you can commission them. Each has a large, lasting effect.</p><ul>${proj}</ul>`;
}
function helpOpen() { modal('How to play', HELP + legendHtml()) }
function aboutOpen() {
  const a = ABOUT, ver = typeof APP_VERSION !== 'undefined' ? APP_VERSION : a.version;
  modal('About Village Sim', `<p class="big">Village Sim <span class="hint">v${escapeHtml(ver)} “${escapeHtml(a.name)}”</span></p><p>A deterministic village simulation that runs in your browser. Free and open source (MIT).</p><p class="hint">© 2026 Zaat. Released under the MIT license. No third-party code, fonts, pictures or audio files: the art and the music are drawn and generated in code.</p><div class="hint">What is new</div><ul>${a.news.map(n => `<li>${escapeHtml(n)}</li>`).join('')}</ul>
    <div class="btnrow" style="flex-wrap:wrap"><a class="btn" href="${a.home}" target="_blank" rel="noopener">Homepage</a><a class="btn" href="${a.changelog}" target="_blank" rel="noopener">Changelog</a><button id="ab_help">Manual</button><a class="btn" href="${a.license}" target="_blank" rel="noopener">License</a></div>
    <div class="hint wline" id="ab_line" style="margin-top:10px">${world ? escapeHtml(worldLine(world)) : ''}</div><div class="hint" style="margin-top:10px">Something wrong? This copies a report (the world line and diagnostics, no personal details) and opens the issue page.</div><div class="btnrow"><button id="ab_report" class="on">Report a problem</button></div><div class="hint" id="ab_note"></div>`);
  $('ab_help').onclick = helpOpen;
  if (world && typeof wireLineCopy === 'function') { const l = worldLine(world); wireLineCopy($('ab_line'), l, l) }
  $('ab_report').onclick = async () => { let ok = false; try { await navigator.clipboard.writeText(JSON.stringify(dbgReport(world, speed), null, 2)); ok = true } catch (e) { } $('ab_note').textContent = ok ? 'Report copied. Paste it into the issue.' : 'Your browser blocked copying: use Settings, Diagnostics, Download report.'; window.open(a.issues, '_blank', 'noopener') };
}
/* tips: a small bar that never covers the play area for long. "Got it" closes it for now (it may come back), "Don't show again" silences that tip for good; Menu > Show tips again brings them all back. */
const TIPS_KEY = 'villagesim.tips';
const tipOff = () => { try { return JSON.parse(localStorage.getItem(TIPS_KEY) || '{}') } catch (e) { return {} } };
function tipShow(id, html, pause) {
  const off = tipOff(); if (off[id]) return; const el = $('tip'); if (!el) return;
  const was = speed, hold = pause && !off['seen:' + id] && !navigator.webdriver && speed > 0;          // the very first time, the village waits until you have read it
  if (hold) setSpeed(0);
  el.innerHTML = html + '<div class="tipbtns"><button class="on" data-tip="ok">Got it</button><button data-tip="never" title="This tip will not appear again (Menu > Show tips again)">Don\u2019t show again</button></div>'; el.style.display = 'block';
  const done = never => { el.style.display = 'none'; const o = tipOff(); o['seen:' + id] = 1; if (never) o[id] = 1; try { localStorage.setItem(TIPS_KEY, JSON.stringify(o)) } catch (e) { } if (hold && speed === 0) setSpeed(was || 10) };
  el.querySelector('[data-tip=ok]').onclick = () => done(false); el.querySelector('[data-tip=never]').onclick = () => done(true);
}
function tipHide() { const el = $('tip'); if (el) el.style.display = 'none' }
function tipsReset() { try { localStorage.removeItem(TIPS_KEY) } catch (e) { } }
const WELCOME_KEY = 'villagesim.welcomed';
function welcomeOpen() {
  modal('Welcome to Village Sim', `<p>A small village, a few hands, a lot of time. Watch it grow, or take the lead.</p><div class="btnrow" style="flex-wrap:wrap"><button id="wl_play" class="on">Start a village</button><button id="wl_help">How to play</button><button id="wl_about">About</button></div>`);
  $('wl_play').onclick = () => { modalClose(); setSpeed(10) }; $('wl_help').onclick = helpOpen; $('wl_about').onclick = aboutOpen;
  try { localStorage.setItem(WELCOME_KEY, '1') } catch (e) { }
}
/* v0.49 (#279): the info mark on a setting. A hover tip on desktop (CSS); on touch screens a tap opens a short bottom sheet. */
function infoInit() {
  const sheet = document.createElement('div'); sheet.id = 'infoSheet'; sheet.setAttribute('role', 'dialog'); sheet.innerHTML = '<div id="infoText"></div><button id="infoOk">OK</button>'; document.body.appendChild(sheet);
  const hide = () => { sheet.style.display = 'none' };
  $('infoOk').onclick = hide;
  document.addEventListener('click', e => {
    const i = e.target.closest && e.target.closest('i.info'); if (!i) { if (!e.target.closest('#infoSheet')) hide(); return }
    e.preventDefault(); e.stopPropagation();
    if (typeof matchMedia === 'function' && matchMedia('(hover:none)').matches) { $('infoText').textContent = i.getAttribute('data-info') || ''; sheet.style.display = 'block' }
  }, true);
  document.querySelectorAll('i.info').forEach(i => { i.tabIndex = 0; i.setAttribute('role', 'note') });
}
function menuInit() {
  infoInit();
  const mb = $('menuBtn'), menu = $('menu'), close = () => { menu.style.display = 'none'; mb.classList.remove('on') };
  mb.onclick = e => { e.stopPropagation(); const open = menu.style.display === 'block'; if (open) close(); else { if (drawerOpen()) toggleDrawer(false); menu.style.display = 'block'; mb.classList.add('on'); $('menuVer').textContent = 'Village Sim v' + APP_VERSION; $('mn_end').style.display = world && world.over ? '' : 'none';  } };
  document.addEventListener('click', e => { if (!e.target.closest('#menu') && e.target !== mb) close() });
  menu.onclick = e => { const b = e.target.closest('[data-mn]'); if (!b) return; close(); ({ new: () => nwOpen(), save: () => saveToStorage(true), load: () => $('loadSave').click(), export: () => $('exportBtn').click(), import: () => $('importBtn').click(), scen: scenariosOpen, ending: () => { if (world && world.over) { world.over.ack = false; overCheck() } }, settings: () => toggleDrawer(true), find: () => findToggle(true), tt: () => ttToggle(true), fullscreen: () => toggleFullscreen(), help: helpOpen, about: aboutOpen })[b.dataset.mn]() };
  $('modal_x').onclick = modalClose; $('modal').addEventListener('pointerdown', e => { if (e.target === $('modal')) modalClose() });
  addEventListener('keydown', e => { if (e.key === 'Escape' && $('modal').style.display !== 'none') { modalClose(); e.stopPropagation() } if (e.key === '?' && !(e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT'))) keysToggle() }, true);
}
