// Apex modifier-order lint. The Apex parser accepts modifiers in any order, so this checks the
// order Salesforce documents and uses in its own samples: access first, then sharing/abstract/virtual,
// then static, final, override. Usage: node modlint.mjs blocks.json out.json
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
const ACCESS = new Set(['global', 'public', 'private', 'protected']);
const OTHER = new Set(['static', 'final', 'abstract', 'virtual', 'override', 'transient', 'testmethod']);
const SHARING = /^(with sharing|without sharing|inherited sharing)/i;
const DECL_AFTER = /^(class|interface|enum|void|[A-Za-z_][\w.<>,\[\] ]*\s+[A-Za-z_]\w*\s*(\(|=|;|\{))/;

export function lintLine(raw) {
  let s = raw.trim();
  if (!s || s.startsWith('//') || s.startsWith('*') || s.startsWith('/*')) return [];
  // strip leading annotations like @isTest, @AuraEnabled(cacheable=true), @TestVisible
  while (/^@\w+(\([^)]*\))?\s*/.test(s)) s = s.replace(/^@\w+(\([^)]*\))?\s*/, '');
  const kws = [];
  let rest = s;
  for (;;) {
    let m = rest.match(SHARING);
    if (m) { kws.push(m[1].toLowerCase()); rest = rest.slice(m[0].length).trimStart(); continue; }
    m = rest.match(/^([A-Za-z]+)\b\s*/);
    if (m && (ACCESS.has(m[1].toLowerCase()) || OTHER.has(m[1].toLowerCase()))) { kws.push(m[1].toLowerCase()); rest = rest.slice(m[0].length); continue; }
    break;
  }
  if (kws.length < 2) return [];
  if (!DECL_AFTER.test(rest)) return []; // not a declaration (e.g. prose or an expression)
  const f = [];
  const idx = (w) => kws.indexOf(w);
  const acc = kws.findIndex((k) => ACCESS.has(k));
  const sh = kws.findIndex((k) => /sharing$/.test(k));
  if (acc > 0) f.push(['ACCESS-NOT-FIRST', `${kws.slice(0, acc + 1).join(' ')}`]);
  if (sh >= 0 && acc > sh) f.push(['SHARING-BEFORE-ACCESS', kws.join(' ')]);
  if (idx('override') >= 0 && acc > idx('override')) f.push(['OVERRIDE-BEFORE-ACCESS', kws.join(' ')]);
  if (idx('final') >= 0 && idx('static') > idx('final')) f.push(['FINAL-BEFORE-STATIC', kws.join(' ')]);
  if (idx('override') >= 0 && idx('static') > idx('override')) f.push(['STATIC-AFTER-OVERRIDE', kws.join(' ')]);
  if (kws.filter((k) => ACCESS.has(k)).length > 1) f.push(['MULTIPLE-ACCESS', kws.join(' ')]);
  if ((idx('virtual') >= 0 || idx('abstract') >= 0) && idx('static') >= 0 && Math.min(...['virtual', 'abstract'].map(idx).filter((i) => i >= 0)) > idx('static')) f.push(['STATIC-BEFORE-VIRTUAL', kws.join(' ')]);
  // API 65+: abstract and override methods need an explicit access modifier
  if ((idx('override') >= 0 || idx('abstract') >= 0) && acc < 0 && /\(/.test(rest) && !/^(class|interface|enum)\b/.test(rest)) f.push(['NO-ACCESS-ON-OVERRIDE-OR-ABSTRACT-METHOD', kws.join(' ')]);
  return f;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const blocks = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const out = [];
  for (const b of blocks) {
    if (b.lang !== 'apex') continue;
    b.code.split('\n').forEach((line, i) => {
      for (const [rule, kws] of lintLine(line)) out.push({ file: b.file, line: b.startLine + i, rule, kws, text: line.trim().slice(0, 120) });
    });
  }
  // Also scan inline code and prose lines in the markdown for the same patterns.
  const by = {}; for (const o of out) by[o.rule] = (by[o.rule] || 0) + 1;
  console.log(JSON.stringify(by));
  for (const o of out) console.log(`${o.file}:${o.line} ${o.rule} :: ${o.text}`);
  if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify(out, null, 1));
}
