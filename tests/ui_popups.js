// v0.53 (#328, #332, #345, #325 part 1): Find and Time travel are menu popups; Diagnostics has Copy summary / Copy full report; the colony win screen lists the way here as rows
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
  const p = await b.newPage({ viewport: { width: 1400, height: 900 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///' + __dirname.replace(/\\/g, '/') + '/../index.html'); await p.evaluate(async () => { localStorage.clear(); await new Promise(r => { const q = indexedDB.deleteDatabase('villagesim'); q.onsuccess = q.onerror = q.onblocked = () => r() }) });
  await p.reload(); await p.waitForTimeout(600); try { await p.click('#welcome button', { timeout: 1500 }) } catch (e) { }
  await p.evaluate(() => { __sim.newWorld(777); __sim.setSpeed(0); __sim.run(600) }); await p.waitForTimeout(300);
  const vis = id => p.evaluate(id => { const e = document.getElementById(id); return !!e && e.style.display !== 'none' }, id);
  // Find: from the menu, rows with counts, a click selects the nearest and a second click goes to the next
  await p.click('#menuBtn'); await p.click('[data-mn=find]'); await p.waitForTimeout(200);
  const rows = await p.evaluate(() => [...document.querySelectorAll('#findList [data-ft]')].map(r => r.dataset.ft + ':' + r.textContent.replace(/\D/g, '')));
  ok(rows.length >= 2 && rows.every(r => !/^field:|^road:/.test(r)), 'Find lists kinds of building with counts and no fields or roads: ' + rows.join(' '));
  await p.click('#findList [data-ft]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !!selected && selected.type === document.querySelector('#findList [data-ft]').dataset.ft), 'clicking a row selects a building of that kind');
  // one box: typing a name finds the person, a job finds its people
  const who = await p.evaluate(() => fullName(world.vills[0]));
  await p.fill('#findQ', who); await p.waitForTimeout(100); await p.click('#findList [data-fv]'); await p.waitForTimeout(150);
  ok(await p.evaluate(n => !!selected && fullName(selected) === n, who), 'typing a name and picking it selects that person');
  ok(await vis('findPop'), 'Find stays open after picking');
  await p.fill('#findQ', 'zzzz'); ok(await p.evaluate(() => /Nothing by that name/.test(document.getElementById('findList').textContent)), 'no match says so');
  await p.fill('#findQ', 'ho'); ok(await p.evaluate(() => !!document.querySelector('#findList [data-ft=house]')), 'typing part of a building name finds it');
  await p.keyboard.press('Escape'); ok(!(await vis('findPop')), 'Esc closes Find');
  await p.waitForTimeout(150); await p.keyboard.press('/')   /* the hidden search box lets go of the keyboard on the next frame */; await p.waitForTimeout(150); ok(await vis('findPop'), 'the / key opens Find');
  await p.mouse.click(200, 500); await p.waitForTimeout(150); ok(!(await vis('findPop')), 'a click outside closes Find');
  // Time travel: a menu popup, gone from Settings; it stays while a skip runs, and "Ready." is not shown while idle
  await p.click('#menuBtn'); await p.click('[data-mn=tt]'); await p.waitForTimeout(200);
  ok(await vis('ttPop'), 'Time travel opens from the menu');
  ok(await p.evaluate(() => !document.querySelector('#drawer #ttGo') && ![...document.querySelectorAll('#drawer h3')].some(h => /Time travel/.test(h.textContent))), 'Settings no longer holds Time travel');
  ok(await p.evaluate(() => !/Ready/.test(document.getElementById('ttInfo').textContent)), 'no "Ready." while idle');
  await p.selectOption('#ttSel', '320'); await p.click('#ttGo'); await p.waitForFunction(() => !document.getElementById('ttCancel').disabled);       // ten years: still running whatever the machine's speed (#360)
  await p.keyboard.press('Escape'); ok(await vis('ttPop'), 'the popup stays open while a skip runs');
  await p.click('#ttCancel'); await p.waitForFunction(() => document.getElementById('ttCancel').disabled, null, { timeout: 120000 }); await p.keyboard.press('Escape'); ok(!(await vis('ttPop')), 'Esc closes it once the skip is done');
  // Settings: Diagnostics last, then the version text; the copy buttons
  await p.click('#menuBtn'); await p.click('[data-mn=settings]'); await p.evaluate(() => { document.getElementById('diagCard').open = true }); await p.waitForTimeout(300);
  const btns = await p.evaluate(() => [...document.querySelectorAll('#diagCard .btnrow button')].map(b => b.textContent));
  ok(btns[0] === 'Copy summary' && btns[1] === 'Copy full report' && btns[2] === 'Download report', 'Diagnostics buttons: ' + btns.join(' | '));
  ok(await p.evaluate(() => !!document.getElementById('diagIcon') && /^Village Sim v\d/.test(document.getElementById('setVer').textContent) && document.getElementById('diagCard').nextElementSibling === document.getElementById('setVer')), 'a copy icon by the summary, and the version text after Diagnostics');
  await p.keyboard.press('Escape');
  // the winning screen (v0.56): the result, that the game is won, and the way there in numbers, a chart and moments
  await p.evaluate(() => { const w = world; w.over = { kind: 'victory', colony: 'New Hope', cid: 1, pop: 134, founded: 20, year: 44, day: w.day, second: false, rival: 'Tern', ack: false }; w.space = w.space || { colonies: [], launched: 0, failed: 0 }; w.space.launched = 3; w.space.failed = 0; w.space.colonies = [{ id: 1, name: 'New Hope', state: 'ok', pop: 134, year: 20, sent: 40, lost: 2, disc: [], log: [], body: 'Mars' }]; overCheck() }); await p.waitForTimeout(500);
  const won = await p.evaluate(() => ({ text: document.getElementById('over_text').innerText, rib: (document.querySelector('#over_rib canvas') || { getAttribute: () => '' }).getAttribute('aria-label'), road: document.querySelectorAll('#over_road > div').length, next: document.getElementById('over_next').innerText, n: document.getElementById('over_facts').children.length }));
  ok(won.rib === 'You won' && /New Hope on Mars/.test(won.text), 'the screen says who won and that the game is won: ' + won.rib + ' | ' + won.text);
  ok(won.n === 4 && won.road >= 2 && /What is next/.test(won.next), 'four figures, the road so far and what is next: ' + won.n + ' | ' + won.road + ' | ' + won.next);
  // v0.53: the service vehicles' clock stops while the game is paused (a car used to drive about on a paused map)
  const ck = await p.evaluate(() => { CWK.t = 0; CWK.last = 0; const a = cwClock(1000, 1), b = cwClock(1100, 1), c = cwClock(1200, 0), d = cwClock(1300, 0), e = cwClock(1400, 1); return [a, b, c, d, e] });
  ok(ck[1] === 100 && ck[2] === 100 && ck[3] === 100 && ck[4] === 200, 'the vehicle clock runs, stops while paused and runs again: ' + ck.join(','));
  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fail ? 'FAILED ' + fail : 'ui_popups passed'); process.exit(fail ? 1 : 0);
})();
