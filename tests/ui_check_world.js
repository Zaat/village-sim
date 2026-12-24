// v0.40: "Check this world" must leave the village on screen alone (it used to change the map size for everyone)
const { chromium } = require('playwright'); const { OLD_PACE } = require('./lib');
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  const p = await b.newPage({ viewport: { width: 1400, height: 900 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///' + __dirname.replace(/\\/g, '/') + '/../index.html'); await p.evaluate(() => { localStorage.clear() }); await p.reload(); await p.waitForFunction(() => window.__sim);
  const run = async withCheck => p.evaluate(async withCheck => {
    newWorld(4242, { type: 'island', size: 'standard' }); __sim.setSpeed(0); const W0 = CFG.W, H0 = CFG.H;
    if (withCheck) { nwOpen(); nwType = 'continent'; nwSize = 'large'; nwRender(); $('nw_seed').value = '777'; $('nw_check').click(); await new Promise(r => setTimeout(r, 1500)); nwClose() }
    const same = CFG.W === W0 && CFG.H === H0; for (let i = 0; i < 1200 * 3; i++) world.step();
    const fp = world.vills.map(v => Math.round(v.x * 10) + ',' + Math.round(v.y * 10)).join(';') + '|' + Math.round(world.stock.food) + '|' + world.buildings.size + '|' + world.deaths;
    return { same, fp, dims: CFG.W + 'x' + CFG.H, traits: withCheck ? document.getElementById('nw_traits').textContent.slice(0, 40) : '', full: withCheck ? document.getElementById('nw_traits').textContent : '' };
  }, withCheck);
  await p.evaluate(o => { Object.assign(CFG, o) }, OLD_PACE);
  const a = await run(false), c = await run(true);
  ok(c.same, 'the map size is unchanged after Check this world: ' + c.dims);
  ok(/continent|Continent/.test(c.traits) || c.traits.length > 5, 'the check produced a result: ' + c.traits);
  { const m = /Neighbours:\s*(\d+) peoples?/.exec(c.full); ok(m && +m[1] > 0, 'the check lists neighbours even before they are found: ' + c.full.slice(0, 300)) }
  ok(a.fp === c.fp, 'the village on screen plays out the same with or without a check');
  /* #366: the check must describe the world Go makes (it used to leave out the fade, which changes an island's coast) */
  const same = await p.evaluate(async () => {
    const Real = World, made = []; World = class extends Real { constructor(...a) { super(...a); made.push(Array.from(this.terr).join('') + '|' + this.cx + ',' + this.cy) } };
    nwOpen(); nwType = 'island'; nwSize = 'standard'; nwRender(); $('nw_seed').value = '777'; $('nw_check').click(); await new Promise(r => setTimeout(r, 1500)); nwClose();
    newWorld(777, { type: 'island', size: 'standard' }); __sim.setSpeed(0); World = Real;
    return made.length === 2 && made[0] === made[1];
  });
  ok(same, 'Check this world builds the same land as a new world');
  /* v0.56 (#248): the Land row. New worlds get the new land, Classic gives the old one, a pasted line says which, and "Same world again" keeps it */
  const land = await p.evaluate(async () => {
    const out = {}, start = async () => { $('nw_go').click(); await new Promise(r => setTimeout(r, 100)); const y = document.querySelector('#modal_b [data-yes]'); if (y) y.click(); await new Promise(r => setTimeout(r, 1500)); __sim.setSpeed(0); return genVOf(world.settings) };
    nwOpen(); out.def = nwLand; document.querySelector('#nw_land [data-l="1"]').click(); $('nw_seed').value = '777'; out.classic = await start();
    nwOpen(); out.again = nwLand; const s = $('nw_seed'); s.value = 'v0.55 · seed 5 · island · standard · hardship normal · balanced · year 1 day 1 (tick 0)'; s.dispatchEvent(new Event('input')); out.oldLine = nwLand;
    s.value = 'v0.56 · seed 5 · island · standard · hardship normal · balanced · terrain 2 · year 1 day 1 (tick 0)'; s.dispatchEvent(new Event('input')); out.newLine = nwLand; nwClose();
    newWorld(5, { type: 'island', size: 'standard' }); __sim.setSpeed(0); out.fresh = genVOf(world.settings); out.line = /· terrain 2 ·/.test(worldLine(world));
    return out;
  });
  ok(land.def === 2 && land.fresh === 2 && land.again === 2 && land.line, 'new worlds use the new land, and Classic is not remembered: ' + JSON.stringify(land));
  ok(land.classic === 1 && land.oldLine === 1 && land.newLine === 2, 'Classic and pasted world lines choose the land: ' + JSON.stringify(land));
  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 2).join(' | '));
  await b.close(); console.log(fail ? 'FAILED ' + fail : 'ui_check_world passed'); process.exit(fail ? 1 : 0);
})();
