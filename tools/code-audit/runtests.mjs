// Rebuild the runnable Node test suites that articles embed (bold file-path line + code block) and run `node --test`.
// Usage: node runtests.mjs <articlesDir> blocks.json testresults.json
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
const [dir, blocksFile, outFile] = process.argv.slice(2);
const blocks = JSON.parse(fs.readFileSync(blocksFile, 'utf8'));
const NAME = /\*\*([A-Za-z0-9_./@-]+\.(?:mjs|cjs|js|json|ts))\*\*[^*]*$/;
const bySlug = new Map();
for (const b of blocks) (bySlug.get(b.slug) ?? bySlug.set(b.slug, []).get(b.slug)).push(b);
const results = {};
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skode-tests-'));
for (const [slug, bs] of bySlug) {
  const lines = fs.readFileSync(path.join(dir, `${slug}.md`), 'utf8').split('\n');
  const files = new Map(); const dups = [];
  const unnamed = [];
  for (const b of bs) {
    if (!['javascript', 'js', 'mjs', 'json', 'typescript', 'ts'].includes(b.lang)) continue;
    const fence = b.startLine - 2; // 0-based index of the opening fence
    let name = null;
    for (let i = fence - 1, seen = 0; i >= 0 && seen < 4; i--) {
      if (!lines[i].trim()) continue;
      seen++;
      const m = lines[i].match(NAME);
      if (m) { name = m[1]; break; }
    }
    if (!name) { if (b.lang !== 'json') unnamed.push(b); continue; }
    if (files.has(name)) dups.push(name);
    files.set(name, b.code);
  }
  // Blocks without a bold file name: a test block is placed by its relative imports; a module block is named by
  // the import in a test block that asks for the identifiers it exports.
  const isTest = (c) => /node:test/.test(c);
  const imports = [];
  const scan = (code) => { for (const m of code.matchAll(/import\s+(?:\{([^}]*)\}|(\w+)|\*\s+as\s+(\w+))\s+from\s+['"](\.{1,2}\/[^'"]+)['"]/g)) imports.push({ ids: (m[1] || m[2] || m[3] || '').split(',').map((x) => x.trim().split(/\s+as\s+/)[0]).filter(Boolean), spec: m[4] }); };
  for (const c of files.values()) scan(c);
  for (const b of unnamed) if (isTest(b.code)) scan(b.code);
  for (const b of unnamed) {
    if (isTest(b.code)) continue;
    const exp = [...b.code.matchAll(/export\s+(?:async\s+)?(?:function\*?|class|const|let|var)\s+(\w+)/g)].map((m) => m[1]);
    if (!exp.length) continue;
    const hit = imports.find((im) => im.ids.some((id) => exp.includes(id)) && !files.has(path.posix.normalize(im.spec.startsWith('../') ? im.spec.slice(3) : im.spec)));
    if (hit) { const n = path.posix.normalize(hit.spec.startsWith('../') ? hit.spec.slice(3) : hit.spec); files.set(n, b.code); }
  }
  // A module whose first line is a comment naming the file, e.g. `// loanWorkbenchState.js: ...`.
  const specs = new Set();
  for (const c of [...files.values(), ...unnamed.map((u) => u.code)]) for (const m of c.matchAll(/(?:from\s+|import\s*\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g)) specs.add(m[1]);
  for (const b of unnamed) {
    if (isTest(b.code)) continue;
    const m = b.code.split('\n')[0].match(/^\/\/\s*([\w.-]+?)\.(?:m?js)\b/);
    if (!m) continue;
    const spec = [...specs].find((x) => path.posix.basename(x).replace(/\.(m?js)$/, '') === m[1]);
    if (spec) { const n = path.posix.normalize(spec.startsWith('../') ? spec.slice(3) : spec); if (!files.has(n)) files.set(n, b.code); }
  }
  for (const b of unnamed) { // side-effect-only modules, e.g. a DOM setup file imported as `import './setup-dom.mjs'`
    if (isTest(b.code) || /export\s/.test(b.code)) continue;
    for (const c of [...files.values(), ...unnamed.filter((u) => isTest(u.code)).map((u) => u.code)]) {
      const m = c.match(/import\s+['"]\.\/([^'"]+\.(?:mjs|js))['"]/);
      if (m && !files.has(m[1]) && ![...files.keys()].some((k) => k.endsWith('/' + m[1]))) { files.set(m[1], b.code); break; }
    }
  }
  for (const b of unnamed) {
    if (!isTest(b.code)) continue;
    const up = /from\s+['"]\.\.\//.test(b.code);
    let n = (up ? 'test/' : '') + `${slug}.test.mjs`; let k = 2;
    while (files.has(n)) n = (up ? 'test/' : '') + `${slug}-${k++}.test.mjs`;
    files.set(n, b.code);
  }
  const tests = [...files.entries()].filter(([n, c]) => /\.test\.(mjs|cjs|js)$/.test(n) && /node:test/.test(c)).map(([n]) => n);
  if (!tests.length) continue;
  const d = path.join(root, slug);
  for (const [n, code] of files) { const p = path.join(d, n); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, code + '\n'); }
  // Third-party packages the samples import (for example jsdom and @lwc/state) are installed next to the files.
  const pkgs = new Set();
  for (const c of files.values()) for (const m of c.matchAll(/(?:from|import)\s*\(?\s*['"]((?:@[\w.-]+\/)?[\w.-]+)(?:\/[^'"]*)?['"]/g)) if (!m[1].startsWith('node:') && !['fs', 'path', 'os', 'util', 'crypto', 'http', 'https', 'url', 'assert', 'events', 'stream', 'child_process', 'readline', 'zlib', 'buffer', 'timers'].includes(m[1]) && !/^\./.test(m[1])) pkgs.add(m[1]);
  let installNote = '';
  if (pkgs.size) {
    const extra = pkgs.has('@lwc/state') ? ['lwc'] : [];
    fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ name: slug, private: true, type: 'module' }));
    const i = spawnSync('npm', ['install', '--no-audit', '--no-fund', '--silent', ...pkgs, ...extra], { cwd: d, encoding: 'utf8', timeout: 240000 });
    installNote = i.status === 0 ? `installed ${[...pkgs, ...extra].join(', ')}` : `npm install failed: ${(i.stderr || '').slice(-200)}`;
  }
  const r = spawnSync('node', ['--test', ...tests], { cwd: d, encoding: 'utf8', timeout: 120000 });
  const out = (r.stdout || '') + (r.stderr || '');
  const num = (k) => Number((out.match(new RegExp(`^# ${k} (\\d+)`, 'm')) || [])[1] || 0);
  const t = num('tests'), pass = num('pass'), fail = num('fail');
  results[slug] = { status: r.status === 0 && fail === 0 && t > 0 ? 'pass' : 'fail', tests: t, pass, fail, dups: [...new Set(dups)], nfiles: files.size, deps: installNote, tail: r.status === 0 ? '' : out.slice(-600) };
}
fs.writeFileSync(outFile, JSON.stringify(results, null, 1));
const v = Object.values(results);
console.log(`suites ${v.length}  tests ${v.reduce((a, x) => a + x.tests, 0)}  pass ${v.reduce((a, x) => a + x.pass, 0)}  failing suites ${v.filter((x) => x.status !== 'pass').length}`);
for (const [s, x] of Object.entries(results)) if (x.status !== 'pass') console.log('FAIL', s, x.tests, x.pass, x.fail, x.tail.slice(-300).replace(/\n/g, ' | '));
