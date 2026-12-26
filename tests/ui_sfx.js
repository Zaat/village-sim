// v0.55 (#361): sound effects. Off by default and silent when the sound is off; a rocket launch makes its sounds only on screen and below 30x; a colony's launch is left to its film, whose touch-down has a sound; the new-age and disaster swells carry small accents. Nothing touches the world.
const { chromium } = require('playwright'); const zlib = require('zlib'), fs = require('fs'), path = require('path');
const json = zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'checkpoints', 'late_y105.json.gz'))).toString();
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  const p = await b.newPage({ viewport: { width: 1100, height: 760 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(700);
  await p.evaluate(j => { adoptWorld(deserializeWorld(JSON.parse(j))); setSpeed(0); window.__nz = 0; const o = window.sndNz; window.sndNz = function () { window.__nz++; return o.apply(this, arguments) } }, json); await p.waitForTimeout(400);
  const nz = () => p.evaluate(() => window.__nz);
  // (every mission has its own film now; this test is about the map's launch sounds, so the films are taken out)
  await p.evaluate(() => { for (const k of Object.keys(FILMS)) if (k !== 'colony') delete FILMS[k] });
  const launch = (kind, far) => p.evaluate(([k, far]) => { const w = world; w.tech.known.rocketry = 1; if (!w.space) w.space = { colonies: [], next: 1, rival: null, log: [], launched: 0, failed: 0, nextTry: 0, asked: 0 }; if (!w.space.m) { w.space.m = {}; w.space.l = []; w.space.body = null } w.space.m.probe = w.space.m.probe || { day: 1 }; w.space.body = w.space.body || 'Mars';
    const sp = launchSpot(w), T = CFG.T; R.cam.z = 2; R.cam.x = sp.x * T + (far ? 4000 : 0); R.cam.y = sp.y * T - 70; world.tick += 1; pushLaunch(w, k, sp) }, [kind, !!far]);
  // the sound is off: a launch on screen makes no sound and builds no audio
  ok(await p.evaluate(() => !SND.on && !SND.ctx), 'sound is off by default'); await launch('crew'); await p.waitForTimeout(600); ok((await nz()) === 0, 'sound off: a launch makes no sound'); ok(await p.evaluate(() => !SND.ctx), 'sound off: no audio graph is built');
  await p.waitForTimeout(10000);
  // sound on, speed 1: a launch on screen sounds (steam, rumble, roar, 16 crackles, whoosh)
  await p.evaluate(() => { sndSet(true) }); await p.waitForTimeout(500); ok(await p.evaluate(() => SND.on && !!SND.ctx && !!SND.noise), 'sound on builds the audio graph');
  await p.evaluate(() => { window.__nz = 0 }); await launch('crew'); await p.waitForTimeout(700); const a = await nz(); ok(a >= 19, 'a launch on screen makes its sounds: ' + a);
  await p.waitForTimeout(10000); await p.evaluate(() => { window.__nz = 0 });
  // off screen: nothing
  await launch('crew', true); await p.waitForTimeout(700); ok((await nz()) === 0, 'a launch far off screen is silent');
  await p.waitForTimeout(10000);
  // fast: silent at 30x
  await p.evaluate(() => { setSpeed(30); window.__nz = 0 }); await launch('crew'); await p.waitForTimeout(700); ok((await nz()) === 0, 'silent at 30x'); await p.evaluate(() => setSpeed(0)); await p.waitForTimeout(4000);
  // accents under the swells
  await p.evaluate(() => { window.__nz = 0; sndPlaySwell({ kind: 'disaster', at: 0 }) }); ok((await nz()) >= 1, 'a disaster swell has its low rumble'); await p.evaluate(() => { window.__nz = 0; sndPlaySwell({ kind: 'dawn', at: 0 }) }); ok((await nz()) === 0, 'the new-age swell adds bells, no noise');
  // (the space programme may have started a mission film of its own while the sim ran: end it first)
  await p.evaluate(() => csAbort()); await p.waitForTimeout(300);
  // a colony: its own launch is left to the film; the touch-down sounds at the arrival scene
  await p.evaluate(() => { window.__nz = 0; setSpeed(1); const sp = launchSpot(world); R.cam.x = sp.x * CFG.T; R.cam.y = sp.y * CFG.T - 70; world.space.colonies.push({ name: 'Test', body: 'Mars', id: 1 }); pushLaunch(world, 'colony', sp) }); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => CS.on), 'the colony film plays'); await p.evaluate(() => { window.__nz = 0 });
  await p.waitForTimeout(16000); ok((await nz()) >= 8, 'the film sounds its launch and touch-down: ' + (await nz()));
  await p.keyboard.press('Space'); await p.waitForTimeout(300); ok(await p.evaluate(() => !CS.on), 'Space skips the film');
  // v0.58 (#425): the colony song starts with the film and plays on after it; the skip button ends it, and with the sound off it never starts
  const sg = await p.evaluate(() => ({ on: SONG.on, k: SONG.k, n: SONG.ev && SONG.ev.length, name: document.querySelector('#sndName').textContent })); ok(sg.on && sg.k > 40 && sg.k < sg.n && sg.name === 'The colony song', 'the colony song plays on after the film: ' + JSON.stringify(sg));
  await p.waitForTimeout(1500); ok(await p.evaluate(k => SONG.k > k, sg.k), 'the song goes on'); await p.evaluate(() => document.getElementById('sndSkip').onclick()); await p.waitForTimeout(400); ok(await p.evaluate(() => !SONG.on && SND.nextT > 0), 'skip ends the song and the ordinary music returns');
  // switching sound off stops the effects again
  await p.evaluate(() => { sndSet(false); window.__nz = 0 }); await launch('crew'); await p.waitForTimeout(600); ok((await nz()) === 0, 'sound off again: silent'); await p.evaluate(() => songPlay(world)); ok(await p.evaluate(() => !SONG.on), 'sound off: no song');
  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 2).join(' | '));
  await b.close(); console.log(fail ? 'ui_sfx: ' + fail + ' failed' : 'ui_sfx: all passed'); process.exit(fail ? 1 : 0);
})();
