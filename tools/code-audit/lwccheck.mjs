// Compile every LWC JavaScript and HTML template block with the real LWC compiler. Usage: node lwccheck.mjs blocks.json out.json
import fs from 'node:fs';
import { transformSync } from '@lwc/compiler';
const blocks = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const out = { ok: 0, failed: [], slugs: {} };
let n = 0;
for (const b of blocks) {
  const isJs = b.lang === 'javascript' && /from\s+['"]lwc['"]|from\s+['"]@salesforce\//.test(b.code) && /class\s+\w+\s+extends\s+LightningElement|extends\s+\w*Element/.test(b.code);
  const isHtml = b.lang === 'html' && /^\s*<template/.test(b.code);
  if (!isJs && !isHtml) continue;
  n++;
  const name = `c${n}`;
  try {
    transformSync(b.code, isJs ? `${name}.js` : `${name}.html`, { namespace: 'c', name, apiVersion: 65 });
    out.ok++; (out.slugs[b.slug] ||= { ok: 0, fail: 0 }).ok++;
  } catch (e) {
    out.failed.push({ file: b.file, line: b.startLine, kind: isJs ? 'js' : 'html', error: String(e.message || e).split('\n')[0].slice(0, 200) });
    (out.slugs[b.slug] ||= { ok: 0, fail: 0 }).fail++;
  }
}
fs.writeFileSync(process.argv[3], JSON.stringify(out, null, 1));
console.log(`LWC blocks compiled: ${out.ok}, failed: ${out.failed.length}`);
for (const f of out.failed) console.log(`${f.file}:${f.line} ${f.kind} ${f.error}`);
console.log('articles with LWC blocks:', Object.keys(out.slugs).length);
