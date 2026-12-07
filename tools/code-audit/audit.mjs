// Code audit for the articles. Usage (from this folder):
//   npm install
//   npm run audit               audit ../../src/data/articles
//   npm run audit -- <dir>      audit another folder of .md files
//   npm run selftest            plant known mistakes and confirm each one is caught
//
// What it checks, and what it does not:
//   apex        every block is parsed with the open-source Apex parser (syntax only, NOT an org compile)
//   modifiers   Apex modifier order: access first, then sharing/abstract/virtual, static, final, override
//   languages   JS/JSX/TS/TSX, JSON, YAML, XML, shell, HTML and SOQL are syntax-checked
//   lwc         LWC JavaScript and templates are compiled with @lwc/compiler (no org, no runtime)
//   node tests  the node:test suites embedded in articles are rebuilt in a temp folder and run
// Exit code 1 when anything fails.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const selftest = args.includes('--selftest');

function run(script, ...a) {
  const r = spawnSync('node', [path.join(here, script), ...a], { encoding: 'utf8', timeout: 900000 });
  if (r.status !== 0 && r.status !== 1) throw new Error(`${script} crashed:\n${r.stderr || r.stdout}`);
  return r;
}

function audit(dir, out) {
  fs.mkdirSync(out, { recursive: true });
  const blocks = path.join(out, 'blocks.json');
  run('extract.mjs', dir, blocks);
  const b = JSON.parse(fs.readFileSync(blocks, 'utf8'));
  const res = {};
  run('apexparse.mjs', blocks, path.join(out, 'apex.json'));
  res.apex = { blocks: b.filter((x) => x.lang === 'apex').length, failed: JSON.parse(fs.readFileSync(path.join(out, 'apex.json'), 'utf8')) };
  run('modlint.mjs', blocks, path.join(out, 'modifiers.json'));
  res.modifiers = JSON.parse(fs.readFileSync(path.join(out, 'modifiers.json'), 'utf8'));
  run('multilang.mjs', blocks, path.join(out, 'languages.json'));
  res.languages = JSON.parse(fs.readFileSync(path.join(out, 'languages.json'), 'utf8'));
  run('lwccheck.mjs', blocks, path.join(out, 'lwc.json'));
  res.lwc = JSON.parse(fs.readFileSync(path.join(out, 'lwc.json'), 'utf8'));
  run('runtests.mjs', dir, blocks, path.join(out, 'tests.json'));
  res.tests = JSON.parse(fs.readFileSync(path.join(out, 'tests.json'), 'utf8'));
  res.total = b.length;
  return res;
}

function report(res) {
  const t = Object.values(res.tests);
  const sum = (k) => t.reduce((a, x) => a + x[k], 0);
  const lang = Object.entries(res.languages.by).map(([k, v]) => `${k} ${v.ok}/${v.ok + v.fail}`).join(', ');
  const lines = [
    `Code blocks found:        ${res.total}`,
    `Apex parsed:              ${res.apex.blocks - res.apex.failed.length}/${res.apex.blocks}`,
    `Apex modifier order:      ${res.modifiers.length === 0 ? 'no problems' : res.modifiers.length + ' problem(s)'}`,
    `Other languages (syntax): ${lang}`,
    `LWC compiled:             ${res.lwc.ok}/${res.lwc.ok + res.lwc.failed.length} in ${Object.keys(res.lwc.slugs).length} articles`,
    `Embedded node tests:      ${sum('pass')}/${sum('tests')} passing in ${t.length} suites`,
  ];
  const problems = [
    ...res.apex.failed.map((f) => `apex: ${f.file}:${f.line} does not parse`),
    ...res.modifiers.map((m) => `modifiers: ${m.file}:${m.line} ${m.rule} :: ${m.text}`),
    ...res.languages.failed.map((f) => `${f.lang}: ${f.file}:${f.line} ${f.error}`),
    ...res.lwc.failed.map((f) => `lwc: ${f.file}:${f.line} ${f.error}`),
    ...Object.entries(res.tests).filter(([, x]) => x.status !== 'pass').map(([s, x]) => `tests: ${s} ${x.pass}/${x.tests} pass`),
  ];
  return { lines, problems };
}

if (selftest) {
  // Plant one mistake per check and confirm that the audit reports each of them.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'code-audit-selftest-'));
  const dir = path.join(tmp, 'articles'); fs.mkdirSync(dir);
  const md = [
    '---', 'title: x', '---', '',
    '```apex', 'global class A {', '  override global String name() { return \'a\'; }', '}', '```', '',
    '```apex', 'public class B { void m() { Integer x = ; } }', '```', '',
    '```json', '{ "a": 1, }', '```', '',
    '```soql', 'SELECT Id, FROM Account', '```', '',
    '```javascript', "import { LightningElement } from 'lwc';", 'export default class C extends LightningElement { @api = ; }', '```', '',
    '**t.test.mjs**', '', '```javascript', "import test from 'node:test';", "import assert from 'node:assert/strict';", "test('fails on purpose', () => assert.equal(1, 2));", '```', '',
  ].join('\n');
  fs.writeFileSync(path.join(dir, 'planted.md'), md);
  const { problems } = report(audit(dir, path.join(tmp, 'out')));
  const want = ['modifiers:', 'apex:', 'json:', 'soql:', 'javascript:', 'tests:'];
  const missing = want.filter((w) => !problems.some((p) => p.startsWith(w)));
  console.log(problems.map((p) => '  caught  ' + p).join('\n'));
  if (missing.length) { console.error('SELF-TEST FAILED, not caught:', missing.join(', ')); process.exit(1); }
  console.log(`Self-test passed: all ${want.length} planted mistakes were caught.`);
  process.exit(0);
}

const dir = path.resolve(args.find((a) => !a.startsWith('-')) ?? path.join(here, '../../src/data/articles'));
const out = path.join(here, '.out');
const { lines, problems } = report(audit(dir, out));
console.log(lines.join('\n'));
if (problems.length) { console.log(`\n${problems.length} problem(s):`); for (const p of problems) console.log('  ' + p); process.exit(1); }
console.log('\nAll code checks passed. This is syntax, compile-only and Node test checking, not a deployment to a Salesforce org.');
