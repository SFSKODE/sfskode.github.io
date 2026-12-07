import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { ApexParserFactory, ApexErrorListener } from '@apexdevtools/apex-parser';

class L extends ApexErrorListener {
  constructor() { super(); this.errors = []; }
  apexSyntaxError(line, col, msg) { this.errors.push({ line, col, msg }); }
}
function attempt(src, rule) {
  const l = new L();
  try {
    const { parser } = ApexParserFactory.createLexerAndParser(src, l);
    parser[rule]();
  } catch (e) { l.errors.push({ line: 0, col: 0, msg: 'EXC ' + e.message }); }
  return l.errors;
}
const MODES = [
  ['compilationUnit', (c) => c, 0],
  ['trigger', (c) => c, 0, 'triggerUnit'],
  ['anonymous', (c) => c, 0, 'anonymousUnit'],
  ['members', (c) => 'public class W__ {\n' + c + '\n}', 1, 'compilationUnit'],
  ['statements', (c) => 'public class W__ { void m__() {\n' + c + '\n} }', 1, 'compilationUnit'],
  ['soql', (c) => c, 0, 'query'],
];
export function parseApex(code) {
  const tried = [];
  for (const [name, wrap, off, rule] of MODES) {
    const src = wrap(code);
    const errs = attempt(src, rule || name);
    if (errs.length === 0) return { ok: true, mode: name };
    tried.push({ mode: name, errs: errs.slice(0, 3).map(e => ({ ...e, line: e.line - off })) });
  }
  return { ok: false, tried };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const blocks = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const res = [];
  const modes = {};
  for (const b of blocks) {
    if (b.lang !== 'apex') continue;
    const r = parseApex(b.code);
    if (r.ok) { modes[r.mode] = (modes[r.mode] || 0) + 1; continue; }
    res.push({ file: b.file, line: b.startLine, first: b.code.split('\n')[0].slice(0, 100), tried: r.tried });
  }
  console.log('parsed OK by mode:', JSON.stringify(modes));
  console.log('FAILED:', res.length);
  fs.writeFileSync(process.argv[3], JSON.stringify(res, null, 1));
  for (const r of res) {
    const best = r.tried.slice().sort((a, b) => (a.errs[0]?.line ?? 999) - (b.errs[0]?.line ?? 999)).pop();
    // show the mode where the first error is latest (the closest fit)
    const closest = r.tried.reduce((m, t) => ((t.errs[0]?.line ?? 0) > (m.errs[0]?.line ?? 0) ? t : m), r.tried[0]);
    console.log(`${r.file}:${r.line}  [${closest.mode}] ${closest.errs[0]?.line}:${closest.errs[0]?.col} ${closest.errs[0]?.msg}`);
    console.log('    ', r.first);
  }
}
