// Syntax-check the non-Apex code blocks: JS/JSX/TS/TSX (TypeScript parser), JSON, YAML, XML, shell (bash -n),
// HTML (balanced tags) and SOQL (wrapped in an Apex query and parsed). Usage: node multilang.mjs blocks.json out.json
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import ts from 'ts5';
import YAML from 'yaml';
import { XMLValidator } from 'fast-xml-parser';
import { parseApex } from './apexparse.mjs';

const blocks = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const kinds = { javascript: ts.ScriptKind.JS, js: ts.ScriptKind.JS, mjs: ts.ScriptKind.JS, jsx: ts.ScriptKind.JSX, typescript: ts.ScriptKind.TS, ts: ts.ScriptKind.TS, tsx: ts.ScriptKind.TSX };
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const failed = [], by = {};
const bump = (l, ok) => { by[l] ??= { ok: 0, fail: 0 }; by[l][ok ? 'ok' : 'fail']++; };
const fail = (b, msg) => { failed.push({ file: b.file, line: b.startLine, lang: b.lang, error: String(msg).split('\n')[0].slice(0, 200) }); bump(b.lang, false); };
for (const b of blocks) {
  const l = b.lang; let err = null;
  try {
    if (l in kinds) {
      const sf = ts.createSourceFile(`x.${l === 'javascript' || l === 'js' || l === 'mjs' ? 'js' : l}`, b.code, ts.ScriptTarget.Latest, true, kinds[l]);
      const d = sf.parseDiagnostics || [];
      if (d.length) err = ts.flattenDiagnosticMessageText(d[0].messageText, '\n') + ` (char ${d[0].start})`;
    } else if (l === 'json') JSON.parse(b.code);
    else if (l === 'yaml') { for (const doc of YAML.parseAllDocuments(b.code)) if (doc.errors.length) { err = doc.errors[0].message; break; } }
    else if (l === 'xml') { const v = XMLValidator.validate(b.code); if (v !== true) err = v.err.msg; }
    else if (l === 'bash') { const r = spawnSync('bash', ['-n'], { input: b.code, encoding: 'utf8' }); if (r.status !== 0) err = r.stderr.trim(); }
    else if (l === 'html') {
      const stack = [];
      for (const m of b.code.matchAll(/<\/?([a-zA-Z][\w:-]*)([^>]*?)(\/?)>/g)) {
        const tag = m[1].toLowerCase();
        if (m[0].startsWith('</')) { if (stack.pop() !== tag) { err = `unbalanced </${tag}>`; break; } }
        else if (!m[3] && !VOID.has(tag)) stack.push(tag);
      }
      if (!err && stack.length) err = `unclosed <${stack.pop()}>`;
    } else if (l === 'soql') {
      const q = b.code.trim().replace(/;$/, '');
      const r = parseApex(`public class W { void f() { List<SObject> r = [ ${q} ]; } }`);
      if (!r.ok) err = r.error || 'SOQL did not parse';
    } else continue;
  } catch (e) { err = e.message; }
  if (err) fail(b, err); else bump(l, true);
}
fs.writeFileSync(process.argv[3], JSON.stringify({ by, failed }, null, 1));
console.log('multilang:', JSON.stringify(by));
console.log('failed:', failed.length);
for (const f of failed) console.log(`${f.file}:${f.line} ${f.lang} ${f.error}`);
