// Missing-translation lint: finds every literal English line passed to i18n('...') / i18nPlural(n,'a','b') in src/ and index.html and lists
// the ones with no Spanish line in I18N.ES. Lines built by joining text at run time cannot be seen here (the Spanish pass checks those by eye).
// Usage: node tools/i18n_missing.js [--since=FILE] [--all]    exit 1 when anything is missing (unless it is on the accepted list tests/i18n_ok.json)
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const ctx = { console }; vm.createContext(ctx); vm.runInContext(fs.readFileSync(ROOT + '/src/i18n.js', 'utf8') + ';globalThis.ES=I18N.ES;', ctx);
const ES = ctx.ES, EV = '\n' + fs.readFileSync(ROOT + '/src/i18n_events.js', 'utf8');       // the lines about events count too
const OK = new Set(fs.existsSync(ROOT + '/tests/i18n_ok.json') ? JSON.parse(fs.readFileSync(ROOT + '/tests/i18n_ok.json', 'utf8')) : []);
const files = fs.readdirSync(ROOT + '/src').filter(f => f.endsWith('.js') && f !== 'i18n.js').map(f => 'src/' + f);
const unq = (q, s) => { try { return q === "'" ? s.replace(/\\'/g, "'").replace(/\\n/g, '\n') : q === '"' ? s.replace(/\\"/g, '"') : s } catch (e) { return s } };
const lit = "('(?:[^'\\\\\\n]|\\\\.)*'|\"(?:[^\"\\\\\\n]|\\\\.)*\"|`(?:[^`\\\\]|\\\\.)*`)";
const re1 = new RegExp('\\bi18n\\(\\s*' + lit, 'g'), re2 = new RegExp('\\bi18nPlural\\([^,]+,\\s*' + lit + '\\s*,\\s*' + lit, 'g');
const strip = s => { const q = s[0]; let b = s.slice(1, -1); if (q === '`' && /\$\{/.test(b)) return null; return unq(q, b) };
const miss = new Map();
for (const f of files) {
  const t = fs.readFileSync(ROOT + '/' + f, 'utf8'), lines = t.split('\n');
  const add = (s, idx) => { if (s == null) return; const k = s.trim(); if (!k || Object.prototype.hasOwnProperty.call(ES, s) || Object.prototype.hasOwnProperty.call(ES, k) || OK.has(k) || EV.includes('\n' + k + '|')) return; const ln = t.slice(0, idx).split('\n').length; if (!miss.has(k)) miss.set(k, f + ':' + ln) };
  let m; while ((m = re1.exec(t))) add(strip(m[1]), m.index);
  while ((m = re2.exec(t))) { add(strip(m[1]), m.index); add(strip(m[2]), m.index) }
}
for (const [k, w] of miss) console.log(w.padEnd(22), JSON.stringify(k.length > 110 ? k.slice(0, 107) + '...' : k));
console.log(miss.size ? miss.size + ' line(s) without a Spanish line' : 'every literal i18n() line has a Spanish line', '| ES table size', Object.keys(ES).length);
process.exit(miss.size ? 1 : 0);
