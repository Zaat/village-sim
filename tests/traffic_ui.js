const { chromium } = require('playwright'); const zlib = require('zlib'), fs = require('fs'), path = require('path');
(async () => {
  const json = zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'checkpoints', 'late_y105.json.gz'))).toString();
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///' + __dirname.replace(/\\/g, '/') + '/../index.html'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800);
  await p.evaluate(j => { adoptWorld(deserializeWorld(JSON.parse(j))); setSpeed(0); let n = 0; while (!(world.tod > 0.07 && world.tod < 0.1) && n++ < 1300) world.step(); setSpeed(0.25); R.cam.z = 3; R.cam.x = (world.cx + 1) * CFG.T; R.cam.y = (world.cy + 1) * CFG.T }, json);
  await p.waitForTimeout(2500);
  ok(await p.evaluate(() => !!railRun(world) && railRun(world).n >= 7), 'a straight run of road is found for the train');
  ok(await p.evaluate(() => R.vehSeenLast && R.vehSeenLast.length > 0), 'vehicles are on the roads');
  await p.keyboard.press('v'); await p.waitForTimeout(600); ok(await p.evaluate(() => R.vehFollow != null), 'V follows a vehicle');
  await p.keyboard.press('v'); await p.waitForTimeout(300); ok(await p.evaluate(() => R.vehFollow == null), 'V again stops');
  await p.keyboard.press('p'); await p.waitForTimeout(400); ok(await p.evaluate(() => R.photo && getComputedStyle(document.getElementById('side')).display === 'none'), 'photo mode hides the panel');
  await p.keyboard.press('Escape'); ok(await p.evaluate(() => !R.photo), 'Escape leaves photo mode');
  await p.keyboard.press('n'); ok(await p.evaluate(() => R.names === true), 'N turns names on'); await p.keyboard.press('n');
  ok(!errs.length, 'no page errors: ' + errs.join('|'));
  console.log(fail ? fail + ' failed' : 'traffic_ui passed'); await b.close(); process.exit(fail ? 1 : 0);
})();
