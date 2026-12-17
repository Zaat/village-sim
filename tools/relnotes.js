#!/usr/bin/env node
/* tools/relnotes.js (v0.49, #285): ONE source for the release notes. Write docs/releases/vX.Y.md once (title line, a screenshot for x.y releases, one bullet per change:
   "- **Short name (#123)**: what changed"; an optional last section "## In short" has 3 to 4 plain one-line features for the README: say what the feature is and how it changes play, in general terms, not how it works) and this tool derives the rest from it, only where it is missing:
     CHANGELOG.md      a '### vX.Y — Name' entry with the paragraphs and an 'Issues:' line
     README.md         the 'What's new' entry (bullets) and the release-history row
     docs/FEATURES.md a '## Name (new in X.Y)' section with the same bullets
   Usage: node tools/relnotes.js vX.Y            show what would be added
          node tools/relnotes.js vX.Y --write    add it (never overwrites an entry that exists)
   tools/release.sh check still verifies all of them, so a hand-edited entry stays valid. */
const fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '..');
const V = process.argv[2], WRITE = process.argv.includes('--write'); if (!/^v\d+\.\d+(\.\d+)?$/.test(V || '')) { console.log('usage: node tools/relnotes.js vX.Y [--write]'); process.exit(1) }
const N = V.slice(1), rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8'), wr = (f, t) => fs.writeFileSync(path.join(ROOT, f), t);
const page = rd(`docs/releases/${V}.md`).split('\n'), head = page[0].match(/^# (v[\d.]+): (.+)$/); if (!head) { console.log('docs/releases/' + V + '.md must start with "# ' + V + ': Name"'); process.exit(1) }
const name = head[2], shot = (page.join('\n').match(/!\[([^\]]*)\]\((https:\/\/raw\.githubusercontent\.com\/Zaat\/village-sim\/main\/(docs\/screenshots\/[^)]+))\)/) || []);
const short = (() => { const i = page.findIndex(l => /^## In short/.test(l)); if (i < 0) return null; const r = []; for (let k = i + 1; k < page.length && !/^## /.test(page[k]); k++) if (/^- /.test(page[k])) r.push(page[k].slice(2)); return r.length ? r : null })();       // v0.52: the README shows these plain one-line features; the release page keeps every detail
const cut = page.findIndex(l => /^## In short/.test(l)), bullets = (cut < 0 ? page : page.slice(0, cut)).filter(l => /^- /.test(l)).map(l => l.slice(2)), issues = [...new Set((bullets.join('\n').match(/#\d+/g) || []))].sort((a, b) => +a.slice(1) - +b.slice(1));
const plain = t => t.replace(/\*\*/g, '');
const split = b => { const m = b.match(/^\*\*(.+?)\*\*:? ?(.*)$/); return m ? { t: m[1], d: m[2] } : { t: '', d: b } };
const out = [];
// CHANGELOG
let cl = rd('CHANGELOG.md');
if (!cl.includes(`### ${V} `)) {
  const paras = bullets.map(b => { const s = split(b); const t = s.t.replace(/\s*\((#\d+(?:, #\d+)*)\)/, ' ($1)'); return s.t ? `**${t.replace(/\.$/, '')}.** ${s.d.charAt(0).toUpperCase() + s.d.slice(1)}` : s.d });
  const entry = `### ${V} — ${name}\n${shot[1] ? `\n![${shot[1]}](${shot[3]})\n` : ''}\n${paras.join('\n\n')}\n\nIssues: ${issues.join(', ')}\n\n`;
  out.push(['CHANGELOG.md', entry]); if (WRITE) { const i = cl.indexOf('### v'); cl = cl.slice(0, i) + entry + cl.slice(i); wr('CHANGELOG.md', cl) }
}
// README
let rm = rd('README.md');
if (!rm.includes(`**[${V} `)) {
  const entry = `${shot[2] ? `<a href="docs/releases/${V}.md"><img src="${shot[3]}" width="560" alt="${plain(shot[1] || name)}"></a>\n\n` : ''}**[${V} ${name}](docs/releases/${V}.md)**\n\n${(short || bullets.slice(0, 4).map(b => b.replace(/(\*\*[^*]+\*\*)[^.]*?: ?([^.]*\.).*/, '$1: $2'))).map(b => '- ' + b.replace(/\s*\(#\d+(?:, #\d+)*\)/g, '')).join('\n')}\n\n`;       // the README keeps the first six; the release page has them all
  out.push(['README.md (What\'s new)', entry]); if (WRITE) { const i = rm.indexOf("## What's new\n") + "## What's new\n".length; rm = rm.slice(0, i) + entry + rm.slice(i) }
}
if (!rm.includes(`| [${V}](docs/releases/${V}.md) |`)) {
  const row = `| [${V}](docs/releases/${V}.md) | ${name} |\n`; out.push(['README.md (history row)', row]); if (WRITE) { const i = rm.indexOf('|---|---|\n') + '|---|---|\n'.length; rm = rm.slice(0, i) + row + rm.slice(i) }
}
if (WRITE) wr('README.md', rm);
// FEATURES
let ft = rd('docs/FEATURES.md');
if (!ft.includes(`(new in ${N})`)) {
  const sec = `## ${name} (new in ${N})\n\n${bullets.map(b => '- ' + plain(b).replace(/\s*\(#\d+(?:, #\d+)*\)/g, '')).join('\n')}\n\n`;
  out.push(['docs/FEATURES.md', sec]); if (WRITE) { const m = ft.match(/^## .*\(new in [\d.]+\)/m); const i = m ? ft.indexOf(m[0]) : ft.length; ft = ft.slice(0, i) + sec + ft.slice(i); wr('docs/FEATURES.md', ft) }
}
for (const [f, t] of out) console.log(`--- ${WRITE ? 'added to' : 'would add to'} ${f}\n${t}`);
if (!out.length) console.log('nothing to add: every entry for ' + V + ' already exists');
