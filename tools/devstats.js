#!/usr/bin/env node
/* Development statistics (v0.36). Every test run appends a line to tests/runlog.jsonl (tools/run.js).
     node tools/devstats.js start v0.36        start the release clock
     node tools/devstats.js idle 45 "waiting on Albert"   subtract minutes spent waiting (the clock is wall time)
     node tools/devstats.js mark "label"       note a phase (built, fixes, release...)
     node tools/devstats.js finish v0.36 [notes]   add the release row to docs/dev-stats.csv, then report
     node tools/devstats.js report             rebuild docs/dev-stats.md (table and charts) from the csv */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), T = path.join(ROOT, 'tests'), D = path.join(ROOT, 'docs');
const CLOCK = path.join(T, '.clock.json'), LOG = path.join(T, 'runlog.jsonl'), CSV = path.join(D, 'dev-stats.csv'), MD = path.join(D, 'dev-stats.md');
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch (e) { return d } };
const HEAD = 'version,date,elapsed_min,full_run_wall_min,suites,test_wall_min,full_runs,page_runs,failed_runs,src_lines,src_kb,notes';
const [, , cmd, a1, a2] = process.argv;
function loc() { let l = 0, b = 0; for (const f of fs.readdirSync(path.join(ROOT, 'src'))) if (f.endsWith('.js')) { const t = fs.readFileSync(path.join(ROOT, 'src', f), 'utf8'); l += t.split('\n').length; b += t.length } return [l, Math.round(b / 1024)] }
function rows() { try { return fs.readFileSync(CSV, 'utf8').trim().split('\n').slice(1).map(r => { const c = r.split(','); return { v: c[0], date: c[1], el: +c[2] || null, full: +c[3] || null, suites: +c[4] || null, tw: +c[5] || null, fr: +c[6] || null, pr: +c[7] || null, bad: +c[8] || null, lines: +c[9] || null, kb: +c[10] || null, notes: c.slice(11).join(',') } }) } catch (e) { return [] } }
if (cmd === 'start') { fs.writeFileSync(CLOCK, JSON.stringify({ v: a1, start: new Date().toISOString(), marks: [] }, null, 1)); console.log('clock started for ' + a1) }
else if (cmd === 'idle') { const c = read(CLOCK, null); if (!c) { console.log('no clock: run start first'); process.exit(1) } c.idle = (c.idle || 0) + (+a1 || 0); (c.marks = c.marks || []).push({ t: new Date().toISOString(), label: 'idle ' + a1 + ' min ' + (a2 || '') }); fs.writeFileSync(CLOCK, JSON.stringify(c, null, 1)); console.log('idle total ' + c.idle + ' min') }
else if (cmd === 'mark') { const c = read(CLOCK, null); if (!c) { console.log('no clock: run start first'); process.exit(1) } c.marks.push({ t: new Date().toISOString(), label: a1 || '' }); fs.writeFileSync(CLOCK, JSON.stringify(c, null, 1)); console.log('marked ' + a1) }
else if (cmd === 'finish') {
  const c = read(CLOCK, null); if (!c) { console.log('no clock: run start first'); process.exit(1) }
  const t0 = new Date(c.start), now = new Date(), runs = (fs.existsSync(LOG) ? fs.readFileSync(LOG, 'utf8').trim().split('\n').map(l => { try { return JSON.parse(l) } catch (e) { return null } }).filter(Boolean) : []).filter(r => new Date(r.t) >= t0);
  const nodeRuns = runs.filter(r => r.kind === 'node'), full = nodeRuns.filter(r => r.n >= 28 && !r.failed).slice(-1)[0], pages = runs.filter(r => r.kind !== 'node');
  const suites = (read(path.join(T, 'suites.json'), { node: [] }).node || []).length, [lines, kb] = loc();
  const row = [a1 || c.v, now.toISOString().slice(0, 10), Math.max(0, Math.round((now - t0) / 60000 - (c.idle || 0))), full ? (full.wall / 60).toFixed(1) : '', suites, (runs.reduce((s, r) => s + r.wall, 0) / 60).toFixed(1), nodeRuns.filter(r => r.n >= 28).length, pages.length, runs.filter(r => r.failed).length, lines, kb, (a2 || '').replace(/,/g, ';')].join(',');
  if (!fs.existsSync(CSV)) fs.writeFileSync(CSV, HEAD + '\n'); fs.appendFileSync(CSV, row + '\n'); console.log(HEAD + '\n' + row); fs.unlinkSync(CLOCK); require('child_process').spawnSync('node', [__filename, 'report'], { stdio: 'inherit' })
} else if (cmd === 'report') {
  const R = rows(); if (!R.length) { console.log('no rows'); process.exit(0) }
  const bar = (title, key, unit, color) => {
    const pts = R.filter(r => r[key] != null), max = Math.max(1, ...pts.map(r => r[key])), w = 640, h = 190, bw = Math.max(8, Math.floor((w - 60) / pts.length) - 6);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="sans-serif" font-size="11"><rect width="${w}" height="${h}" fill="#10151a"/><text x="10" y="16" fill="#e8d9a8">${title}</text>` +
      pts.map((r, i) => { const x = 40 + i * (bw + 6), bh = Math.round((h - 60) * r[key] / max); return `<rect x="${x}" y="${h - 30 - bh}" width="${bw}" height="${bh}" fill="${color}"/><text x="${x + bw / 2}" y="${h - 33 - bh}" fill="#ccd" text-anchor="middle" font-size="9">${r[key]}</text><text x="${x + bw / 2}" y="${h - 14}" fill="#99a" text-anchor="middle" font-size="9">${r.v.replace('v', '')}</text>` }).join('') + `<text x="${w - 8}" y="16" fill="#99a" text-anchor="end">${unit}</text></svg>`;
  };
  fs.mkdirSync(D, { recursive: true }); fs.writeFileSync(path.join(D, 'dev-full-run.svg'), bar('Full test run, wall time per release', 'full', 'minutes', '#6aa87a')); const el = R.filter(r => r.el); if (el.length) fs.writeFileSync(path.join(D, 'dev-elapsed.svg'), bar('Time from start to release', 'el', 'minutes', '#c9a05a'));
  const f = x => x == null ? '' : x;
  fs.writeFileSync(MD, `# Development statistics\n\nGenerated by \`tools/devstats.js\` from \`docs/dev-stats.csv\` (older rows were backfilled from the release notes; elapsed time is measured from v0.36 on). Every test run also adds a line to \`tests/runlog.jsonl\`.\n\n![Full run](dev-full-run.svg)\n${el.length ? '\n![Elapsed](dev-elapsed.svg)\n' : ''}\n| Release | Date | Elapsed (min) | Full run (min) | Suites | Test time (min) | Full runs | Page runs | Failed runs | Source lines | Source KB |\n|---|---|---|---|---|---|---|---|---|---|---|\n` + R.map(r => `| ${r.v} | ${r.date} | ${f(r.el)} | ${f(r.full)} | ${f(r.suites)} | ${f(r.tw)} | ${f(r.fr)} | ${f(r.pr)} | ${f(r.bad)} | ${f(r.lines)} | ${f(r.kb)} |`).join('\n') + '\n'); console.log('wrote docs/dev-stats.md and charts')
} else console.log('usage: node tools/devstats.js start|mark|finish|report')
