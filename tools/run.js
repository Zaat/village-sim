#!/usr/bin/env node
// tools/run.js - the test runner.
//   node tools/run.js              quick: only the suites the changed files can affect (vs the last full green run)
//   node tools/run.js full         every node suite, 2 at a time, writes the green stamp when all pass
//   node tools/run.js resume       only the node suites not yet green for exactly these sources and their own test file (tests/.passed.json); stamps green when all are
//   node tools/run.js pages        browser page tests (playwright), all of them, stamps pages green
//   node tools/run.js presume      only the page suites not yet green for exactly these sources and their own test file (tests/.ppassed.json); stamps pages green when all 32 are (so a run that was cut short can be finished)
//   node tools/run.js pquick       only the page suites whose own inputs changed since they last passed (suites.json pdeps: the source files a suite really depends on; no entry = all of them); never stamps
//   node tools/run.js a b c        just these suites
//   options: --bail (stop at the first failure), --jobs=N
// Prints each result as it finishes. Suite timings are kept in tests/timings.json and used to order the next run.
const fs = require('fs'), path = require('path'), cp = require('child_process'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..'), T = path.join(ROOT, 'tests'), STAMP = path.join(T, '.stamp.json'), TIMES = path.join(T, 'timings.json');
const cfg = JSON.parse(fs.readFileSync(path.join(T, 'suites.json'), 'utf8'));
const args = process.argv.slice(2), flags = args.filter(a => a.startsWith('--')), names = args.filter(a => !a.startsWith('--'));
const GLOBALS = (() => { try { return cp.execSync('npm root -g').toString().trim() } catch (e) { return '' } })();       // where the browser test library lives
const bail = flags.includes('--bail'), jobsFlag = flags.find(a => a.startsWith('--jobs=')), JOBS = jobsFlag ? +jobsFlag.slice(7) : 2; // v0.59 (#433): page tests too, all 66 green side by side; if one fails for lack of time, run it alone (--jobs=1)
const mode = ['full', 'resume', 'pages', 'presume', 'pquick', 'quick'].includes(names[0]) ? names.shift() : (names.length ? 'list' : 'quick');
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch (e) { return d } };
const fileHashes = () => { // every file that can change what the game or a test does
  const out = {}, add = f => { out[path.relative(ROOT, f)] = crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex') };
  for (const f of fs.readdirSync(path.join(ROOT, 'src'))) if (f.endsWith('.js')) add(path.join(ROOT, 'src', f));
  for (const f of ['index.html', 'style.css', 'tests/lib.js', 'tests/suites.json', 'tests/golden.json']) if (fs.existsSync(path.join(ROOT, f))) add(path.join(ROOT, f));
  for (const s of [...cfg.node, ...cfg.pages]) { const f = path.join(T, s + '.js'); if (fs.existsSync(f)) add(f) }
  return out;
};
const isUi = k => { const m = /^src\/(\w+)\.js$/.exec(k); return !!(m && cfg.ui_only.includes(m[1])) || k === 'style.css' || cfg.pages.some(n => k === 'tests/' + n + '.js') };
const total = h => crypto.createHash('sha1').update(Object.keys(h).filter(k => !isUi(k)).sort().map(k => k + h[k]).join('')).digest('hex').slice(0, 12); // node suites never load browser-only files
const uiTotal = h => crypto.createHash('sha1').update(Object.keys(h).sort().map(k => k + h[k]).join('')).digest('hex').slice(0, 12);
const simHash = h => uiTotal(Object.fromEntries(Object.entries(h).filter(([k]) => /^src\/|index\.html|style\.css|^tests\/(ui_|concerns_ui)/.test(k))));
const H = fileHashes(), stamp = read(STAMP, {}), times = read(TIMES, {});
if (names[0] === 'hash') { console.log(total(H)); process.exit(0); }
if (names[0] === 'simhash') { console.log(simHash(H)); process.exit(0); }

/* v0.57 (#410): a syntax slip fails in a second, before any test or browser starts */
{ const vm = require('vm'); let bad = 0; for (const d of ['src', 'tests', 'tools']) for (const f of fs.readdirSync(path.join(ROOT, d))) if (f.endsWith('.js')) try { new vm.Script(fs.readFileSync(path.join(ROOT, d, f), 'utf8').replace(/^#!.*/, ''), { filename: d + '/' + f }) } catch (e) { bad++; console.log('SYNTAX ' + String(e.stack).split('\n').slice(0, 4).join('\n')) } if (bad) { console.log(bad + ' file(s) do not parse: nothing was run'); process.exit(1) } if (names[0] === 'syntax') { console.log('syntax: every file parses'); process.exit(0) } }
// which suites can the changed files affect?
function affected() {
  const was = stamp.files || {}, ch = Object.keys(H).filter(k => H[k] !== was[k]);
  if (!stamp.files) return { list: cfg.node, why: 'no green run on record: everything' };
  const set = new Set(), why = [];
  for (const f of ch) {
    const m = /^src\/(\w+)\.js$/.exec(f), base = m && m[1];
    if (base && cfg.ui_only.includes(base)) { why.push(f + ' (browser only)'); continue }
    if (/^tests\/(\w+)\.js$/.test(f)) { const s = /^tests\/(\w+)\.js$/.exec(f)[1]; if (cfg.node.includes(s)) set.add(s); why.push(f); continue }
    if (f === 'index.html' || f === 'style.css') { why.push(f + ' (browser only)'); continue }
    if (f === 'tests/suites.json') { why.push(f + ' (the lists only)'); continue }       // v0.58.1: which test runs when; it cannot change the game
    why.push(f);
    for (const s of (cfg.touch[base] || cfg.node)) set.add(s);
  }
  return { list: cfg.node.filter(s => set.has(s)), why: why.length ? 'changed: ' + why.join(', ') : 'nothing changed since the last full green run' };
}
const PASSED = path.join(T, '.passed.json'), sha = x => crypto.createHash('sha1').update(x).digest('hex').slice(0, 12);
const simInputs = h => sha(Object.keys(h).filter(k => !isUi(k) && (!/^tests\//.test(k) || /^tests\/(lib\.js|golden\.json)$/.test(k))).sort().map(k => k + h[k]).join(''));
const PPASSED = path.join(T, '.ppassed.json'), webAll = h => sha(Object.keys(h).filter(k => /^src\/|^index\.html$|^style\.css$/.test(k)).sort().map(k => k + h[k]).join(''));
const pfull = (h, s) => webAll(h) + ':' + (h['tests/' + s + '.js'] || '') + ':' + (h['tests/lib.js'] || '');       // a page suite is green for every source file plus its own test file
const pdep = (h, s) => { const d = (cfg.pdeps || {})[s]; const keep = k => !d || (/^src\/(\w+)\.js$/.test(k) ? d.includes(/^src\/(\w+)\.js$/.exec(k)[1]) : d.includes(k)); return sha(Object.keys(h).filter(k => /^src\/|^index\.html$|^style\.css$/.test(k) && keep(k)).sort().map(k => k + h[k]).join('') + (h['tests/' + s + '.js'] || '') + (h['tests/lib.js'] || '')) };   // what a suite really depends on (suites.json pdeps), or everything
const keyOf = (h, s) => simInputs(h) + ':' + (h['tests/' + s + '.js'] || '');   // a suite is green for these sources plus its own test file
let list, kind = 'node';
if (mode === 'full') list = cfg.node;
else if (mode === 'resume') { const pm = read(PASSED, {}); list = cfg.node.filter(n => pm[n] !== keyOf(H, n)); console.log('resume: ' + (cfg.node.length - list.length) + ' suites already green for these sources, ' + list.length + ' to run' + (list.length ? ': ' + list.join(', ') : '')); if (!list.length) { fs.writeFileSync(STAMP, JSON.stringify({ ...stamp, files: H, hash: total(H), simHash: simHash(H), time: new Date().toISOString(), suites: cfg.node.length, resumed: true }, null, 1)); console.log(' green stamp written: ' + total(H)); process.exit(0) } }
else if (mode === 'pages') { list = cfg.pages; kind = 'pages' }
else if (mode === 'presume' || mode === 'pquick') {
  kind = 'pages'; const pp = read(PPASSED, {}), key = mode === 'presume' ? s => pp[s] && pp[s].full === pfull(H, s) : s => pp[s] && pp[s].dep === pdep(H, s);
  list = cfg.pages.filter(s => !key(s)); console.log(mode + ': ' + (cfg.pages.length - list.length) + ' page suites already green for ' + (mode === 'presume' ? 'these sources' : 'their own inputs') + ', ' + list.length + ' to run' + (list.length ? ': ' + list.join(', ') : ''));
  if (!list.length) { if (mode === 'presume') { fs.writeFileSync(STAMP, JSON.stringify({ ...stamp, pagesHash: simHash(H), pagesTime: new Date().toISOString(), pagesResumed: true }, null, 1)); console.log(' page tests stamped for source ' + simHash(H)) } process.exit(0) }
}
else if (mode === 'list') { list = names; if (names.every(n => cfg.pages.includes(n))) kind = 'pages' }       // a page suite run by name is logged and stamped like the others
else { const a = affected(); list = a.list; console.log(a.why + (list.length ? ' -> ' + list.length + ' suite(s)' : ' -> no node suites needed')) }
// order: quick/failure-prone first, then the slowest first so the two workers finish together
const first = kind === 'pages' ? (cfg.pfirst || []) : cfg.first, est = s => times[s] || cfg.est[s] || 30;
list = [...list.filter(s => first.includes(s)).sort((a, b) => first.indexOf(a) - first.indexOf(b)), ...list.filter(s => !first.includes(s)).sort((a, b) => est(b) - est(a))];
if (!list.length) process.exit(0);

const results = {}; let next = 0, running = 0, failed = 0; const T0 = Date.now(); const procs = new Set();
const fmt = n => { n = Math.round(n); return n >= 60 ? Math.floor(n / 60) + 'm' + String(n % 60).padStart(2, '0') + 's' : n + 's' };
function done() {
  const wall = (Date.now() - T0) / 1000, sum = Object.values(results).reduce((a, r) => a + r.sec, 0);
  console.log('\n suite                     time   result');
  for (const s of Object.keys(results).sort((a, b) => results[b].sec - results[a].sec)) console.log(' ' + s.padEnd(24) + fmt(results[s].sec).padStart(6) + '   ' + (results[s].ok ? results[s].line : 'FAILED'));
  console.log(`\n ${list.length} suites, ${failed} failed, ${fmt(wall)} wall (${fmt(sum)} of work on ${JOBS} workers)`);
  fs.writeFileSync(TIMES, JSON.stringify(times, null, 1));
  try { fs.appendFileSync(path.join(T, 'runlog.jsonl'), JSON.stringify({ t: new Date().toISOString(), mode, kind, n: list.length, failed, wall: Math.round(wall), work: Math.round(sum), jobs: JOBS, bad: Object.keys(results).filter(k => !results[k].ok) }) + '\n') } catch (e) { }       // every run leaves a line: tools/devstats.js reads them
  if (kind === 'node') { const pm = read(PASSED, {}); for (const n of Object.keys(results)) { if (results[n].ok) pm[n] = keyOf(H, n); else delete pm[n] } fs.writeFileSync(PASSED, JSON.stringify(pm, null, 1)) }
  if (kind === 'pages') { const pp = read(PPASSED, {}); for (const n of Object.keys(results)) { if (results[n].ok) pp[n] = { full: pfull(H, n), dep: pdep(H, n) }; else delete pp[n] } fs.writeFileSync(PPASSED, JSON.stringify(pp, null, 1)) }
  if (!failed && Object.keys(results).length === list.length) {
    if (mode === 'full' || (mode === 'quick' && list.length === cfg.node.length) || (mode === 'resume' && cfg.node.every(n => read(PASSED, {})[n] === keyOf(H, n)))) { fs.writeFileSync(STAMP, JSON.stringify({ ...stamp, files: H, hash: total(H), simHash: simHash(H), time: new Date().toISOString(), suites: list.length }, null, 1)); console.log(' green stamp written: ' + total(H)) }
    if (mode === 'pages' || (mode === 'presume' && cfg.pages.every(n => (read(PPASSED, {})[n] || {}).full === pfull(H, n)))) fs.writeFileSync(STAMP, JSON.stringify({ ...stamp, pagesHash: simHash(H), pagesTime: new Date().toISOString() }, null, 1)), console.log(' page tests stamped for source ' + simHash(H));
  }
  process.exit(failed ? 1 : 0);
}
function launch() {
  while (running < JOBS && next < list.length && !(bail && failed)) {
    const s = list[next++], f = path.join(T, s + '.js'), t0 = Date.now();
    if (!fs.existsSync(f)) { failed++; results[s] = { ok: false, sec: 0 }; console.log('MISSING tests/' + s + '.js'); continue }
    running++; const log = '/tmp/chk_' + s + '.log', out = fs.openSync(log, 'w');
    const p = cp.spawn('node', [f], { env: { ...process.env, NODE_PATH: process.env.NODE_PATH || GLOBALS }, cwd: ROOT, stdio: ['ignore', out, out] }); procs.add(p);
    p.on('exit', code => {
      procs.delete(p); running--; const sec = (Date.now() - t0) / 1000, txt = fs.readFileSync(log, 'utf8');
      const bad = /^\d+ passed, [1-9]\d* failed|, [1-9]\d* failed/m.test(txt) ;
      const ok = code === 0 && !/^DIFF/m.test(txt) && !bad;
      const line = (txt.split('\n').filter(l => /passed|no errors|errors 0|ms\/tick|golden/.test(l)).pop() || '').trim().slice(0, 70);
      results[s] = { ok, sec, line }; if (ok) times[s] = Math.round(sec * 10) / 10; else failed++;
      if (kind === 'pages') { const pp = read(PPASSED, {}); if (ok) pp[s] = { full: pfull(H, s), dep: pdep(H, s) }; else delete pp[s]; fs.writeFileSync(PPASSED, JSON.stringify(pp, null, 1)) }       // recorded as each suite finishes, so a run that is cut short still counts
      console.log((ok ? 'ok     ' : 'FAILED ') + s.padEnd(22) + fmt(sec).padStart(6) + '  ' + (ok ? line : ''));
      if (!ok) { console.log(txt.split('\n').filter(Boolean).slice(-12).map(l => '   | ' + l).join('\n')); if (bail) { for (const q of procs) q.kill(); return done() } }
      if (next >= list.length && !running) done(); else launch();
    });
  }
  if (!running && (next >= list.length || (bail && failed))) done();
}
launch();
