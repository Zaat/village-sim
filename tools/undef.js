#!/usr/bin/env node
// Lists names the game uses but nothing defines (e.g. a helper removed while another file still calls it). Takes a few seconds.
// Needs TypeScript (local or global). Without it this prints a warning and passes.
const path = require('path'), fs = require('fs'), cp = require('child_process');
let ts; try { ts = require('typescript') } catch (e) { try { ts = require(path.join(cp.execSync('npm root -g').toString().trim(), 'typescript')) } catch (e2) { console.log('undef: skipped, TypeScript is not installed (npm i -g typescript)'); process.exit(0) } }
/* claude: provided by the page host; hatchF: in a function that is replaced a few lines later, so never run (remove with that code) */
const ALLOW = /'(claude|hatchF)'/;
const root = path.join(__dirname, '..'), files = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/src="(src\/[^"]+\.js)"/g)].map(m => path.join(root, m[1]));
const prog = ts.createProgram(files, { allowJs: true, checkJs: true, noEmit: true, target: ts.ScriptTarget.ES2022, lib: ['lib.es2022.d.ts', 'lib.dom.d.ts'], types: [] });
const bad = ts.getPreEmitDiagnostics(prog).filter(d => d.file && files.includes(path.resolve(d.file.fileName)) && [2304, 2552, 2580, 2662, 2663].includes(d.code) && !ALLOW.test(ts.flattenDiagnosticMessageText(d.messageText, ' ')));
for (const d of bad) { const p = d.file.getLineAndCharacterOfPosition(d.start); console.log(`${path.relative(root, d.file.fileName)}:${p.line + 1}  ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`) }
console.log(bad.length ? `undef: ${bad.length} undefined name(s)` : `undef: ok (${files.length} files)`); process.exit(bad.length ? 1 : 0);
