// Touch-map self-check: tests/suites.json maps "changed source file -> suites to run". Fails when the map has stale entries (a suite or source
// file that no longer exists, a suite in touch/first/pfirst that is not in node or pages) and lists the source files that fall back to "run everything".
// Usage: node tools/touchcheck.js [--quiet]      exit 1 on a stale entry
const fs = require('fs'), path = require('path'); const ROOT = path.resolve(__dirname, '..');
const cfg = JSON.parse(fs.readFileSync(ROOT + '/tests/suites.json', 'utf8'));
const src = fs.readdirSync(ROOT + '/src').filter(f => f.endsWith('.js')).map(f => f.slice(0, -3));
const tests = new Set(fs.readdirSync(ROOT + '/tests').filter(f => f.endsWith('.js')).map(f => f.slice(0, -3)));
const bad = [], all = new Set([...(cfg.node || []), ...(cfg.pages || [])]);
for (const s of all) if (!tests.has(s)) bad.push('suite listed but tests/' + s + '.js does not exist');
for (const [k, list] of Object.entries(cfg.touch || {})) {
  if (!src.includes(k)) bad.push('touch key "' + k + '" has no src/' + k + '.js');
  for (const s of list) if (!all.has(s)) bad.push('touch["' + k + '"] names "' + s + '", which is in neither node nor pages');
}
for (const s of cfg.first || []) if (!(cfg.node || []).includes(s)) bad.push('first names "' + s + '", not in node');
for (const s of cfg.pfirst || []) if (!(cfg.pages || []).includes(s)) bad.push('pfirst names "' + s + '", not in pages');
for (const k of cfg.ui_only || []) if (!src.includes(k)) bad.push('ui_only names "' + k + '" with no src file');
for (const t of tests) if (!all.has(t) && /_events$|_states$/.test(t)) bad.push('tests/' + t + '.js looks like a suite but is in neither node nor pages');
const fallback = src.filter(k => !(cfg.ui_only || []).includes(k) && !(k in (cfg.touch || {})));
bad.forEach(b => console.log('STALE', b));
if (!process.argv.includes('--quiet')) console.log('source files with no touch entry (a change there runs ALL ' + (cfg.node || []).length + ' node suites):', fallback.join(' '));
console.log(bad.length ? bad.length + ' stale entr' + (bad.length > 1 ? 'ies' : 'y') : 'touch map is consistent');
process.exit(bad.length ? 1 : 0);
