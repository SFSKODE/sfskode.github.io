// Content checks for every article. Run with:  npm run check:content
// Exits with an error when something would mislead a reader or break a link (missing metadata, bad
// internal links, unbalanced code fences, Apex modifiers in the wrong order, learning-path typos).
// Softer problems (stale review date, retired product names, missing covers) are printed as warnings.
// It needs no packages: only Node. The deeper code audit (real parsers, LWC compile, embedded tests)
// lives in tools/code-audit.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'src/data/articles');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const errors = [];
const warnings = [];
const err = (slug, msg) => errors.push(`${slug}: ${msg}`);
const warn = (slug, msg) => warnings.push(`${slug}: ${msg}`);

/* ---------- shared vocabulary, read from the same files the site uses ---------- */
const arrayIn = (src, name) => {
  const m = src.match(new RegExp(`${name}\\s*=\\s*\\[([\\s\\S]*?)\\]\\s*as const`));
  if (!m) throw new Error(`Could not read ${name}`);
  return [...m[1].matchAll(/'([a-z-]+)'/g)].map((x) => x[1]);
};
const learning = read('src/config/learning.ts');
const CONTENT_TYPES = arrayIn(learning, 'CONTENT_TYPES');
const CODE_CHECKS = arrayIn(learning, 'CODE_CHECKS');
const CATEGORY_SLUGS = [...read('src/config/categories.ts').matchAll(/slug:\s*'([a-z0-9-]+)'/g)].map((m) => m[1]);
const STATIC_ROUTES = new Set(['/', '/articles/', '/categories/', '/learn/', '/editorial-standards/', '/about/', '/contact/', '/privacy/', '/terms/', '/follow/', '/search/', '/playground/']);

/* ---------- a small reader for the front matter these files use ---------- */
function scalar(v) {
  v = v.trim();
  if (v.startsWith('"')) return JSON.parse(v);
  if (v.startsWith('[')) return v.slice(1, -1).split(',').map((x) => scalar(x)).filter((x) => x !== '');
  if (/^(true|false)$/.test(v)) return v === 'true';
  return v;
}
function parseFrontMatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return null;
  const data = {};
  let key = null;
  let item = null;
  for (const line of m[1].split('\n')) {
    let g;
    if ((g = line.match(/^([A-Za-z][A-Za-z0-9]*):\s*(.*)$/))) {
      key = g[1];
      item = null;
      data[key] = g[2] === '' ? [] : scalar(g[2]);
    } else if ((g = line.match(/^  - ([A-Za-z]+):\s*(.*)$/))) {
      item = { [g[1]]: scalar(g[2]) };
      data[key].push(item);
    } else if ((g = line.match(/^    ([A-Za-z]+):\s*(.*)$/)) && item) {
      item[g[1]] = scalar(g[2]);
    } else if ((g = line.match(/^  - (.*)$/))) {
      item = null;
      data[key].push(scalar(g[1]));
    }
  }
  return { data, body: m[2] };
}

/* ---------- heading slugs the way the site builds them (github-slugger) ---------- */
const plainHeading = (t) => t.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[`*]/g, '').trim();
const slugify = (t) => plainHeading(t).toLowerCase().replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, '').replace(/ /g, '-');
function headingIds(headings) {
  const seen = new Map();
  return headings.map((h) => {
    const base = slugify(h);
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    return n ? `${base}-${n}` : base;
  });
}

/* ---------- load ---------- */
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort();
const articles = new Map();
for (const f of files) {
  const slug = f.slice(0, -3);
  const parsed = parseFrontMatter(fs.readFileSync(path.join(dir, f), 'utf8'));
  if (!parsed) { err(slug, 'front matter is missing or not closed with ---'); continue; }
  articles.set(slug, parsed);
}

/* ---------- per-article checks ---------- */
const today = new Date();
const titles = new Map();
const idsOf = new Map(); // slug -> set of heading ids

for (const [slug, { data: d, body }] of articles) {
  const lines = body.split('\n');
  const headings = [];
  let fence = null;
  let h2Seen = false;
  let lastLevel = 1;
  const apexLines = [];

  lines.forEach((line, i) => {
    const f = line.match(/^(`{3,}|~{3,})\s*([^\s`]*)/);
    if (f) {
      if (!fence) {
        fence = { mark: f[1][0], len: f[1].length, lang: f[2], at: i + 1 };
        if (!f[2]) err(slug, `code fence on line ${i + 1} has no language (use text for plain output)`);
      } else if (f[1][0] === fence.mark && f[1].length >= fence.len && !f[2]) fence = null;
      return;
    }
    if (fence) { if (fence.lang === 'apex') apexLines.push([i + 1, line]); return; }
    const h = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (h) {
      const level = h[1].length;
      if (level === 1) err(slug, `line ${i + 1}: the article body must not contain an H1 (the title is the H1)`);
      if (level === 3 && !h2Seen) warn(slug, `line ${i + 1}: H3 before any H2`);
      if (level === 2) h2Seen = true;
      if (level > lastLevel + 1 && lastLevel >= 2) err(slug, `line ${i + 1}: heading jumps from H${lastLevel} to H${level}`);
      lastLevel = level;
      headings.push(h[2]);
    }
    for (const img of line.matchAll(/!\[([^\]]*)\]\(([^)]+)\)/g)) if (!img[1].trim()) err(slug, `line ${i + 1}: image without alt text`);
  });
  if (fence) err(slug, `code fence opened on line ${fence.at} is never closed`);
  idsOf.set(slug, new Set(headingIds(headings)));

  // Apex modifiers: access modifier first, then override / virtual / abstract / static / final.
  for (const [n, line] of apexLines) {
    if (/\b(override|virtual|abstract|static|final)\s+(global|public|protected|private)\b/.test(line)) {
      err(slug, `apex line ${n}: access modifier must come first (e.g. "global override", "public static"): ${line.trim().slice(0, 70)}`);
    }
  }

  /* metadata */
  for (const k of ['title', 'description', 'category', 'publishedAt']) if (!d[k]) err(slug, `missing front matter field "${k}"`);
  if (d.title) {
    if (d.title.length > 110) err(slug, `title is ${d.title.length} characters (max 110)`);
    const other = titles.get(d.title.toLowerCase());
    if (other) err(slug, `same title as ${other}`);
    titles.set(d.title.toLowerCase(), slug);
  }
  if (d.description && (d.description.length < 50 || d.description.length > 170)) err(slug, `description is ${d.description.length} characters (50 to 170)`);
  if (d.category && !CATEGORY_SLUGS.includes(d.category)) err(slug, `unknown category "${d.category}"`);
  if (!Array.isArray(d.sources) || d.sources.length === 0) err(slug, 'no sources listed');
  else for (const s of d.sources) if (!/^https:\/\//.test(s.url ?? '')) err(slug, `source link is not https: ${s.url}`);
  if (d.updatedAt && d.publishedAt && d.updatedAt < d.publishedAt) err(slug, 'updatedAt is earlier than publishedAt');
  if (d.cover) {
    const name = path.basename(d.cover);
    const found = [`public${d.cover}`, `src/assets/covers/${name}`, `src/assets/covers/${name.replace(/\.[a-z]+$/, '.webp')}`].some((p) => fs.existsSync(path.join(root, p)));
    if (!found) warn(slug, `cover ${d.cover} is not in this project`);
  }

  /* learning metadata */
  if (!CONTENT_TYPES.includes(d.contentType)) err(slug, `contentType must be one of ${CONTENT_TYPES.join(', ')}`);
  if (!d.outcome) err(slug, 'missing outcome');
  else if (d.outcome.length > 200) err(slug, 'outcome is longer than 200 characters');
  if (!Array.isArray(d.objectives) || d.objectives.length === 0) err(slug, 'no learning objectives');
  else if (d.objectives.length !== 3) warn(slug, `${d.objectives.length} objectives (3 is the target)`);
  if (d.reviewLevel !== 'verified' && d.reviewLevel !== 'scanned') err(slug, 'reviewLevel must be verified or scanned');
  if (!d.reviewedOn) err(slug, 'missing reviewedOn');
  else {
    if (d.publishedAt && d.reviewedOn < d.publishedAt) err(slug, 'reviewedOn is earlier than publishedAt');
    const age = (today - new Date(d.reviewedOn)) / 86400000;
    if (age > 180) warn(slug, `last reviewed ${Math.round(age)} days ago`);
  }
  if (d.reviewLevel === 'verified' && !(d.sources ?? []).some((s) => /(^|\.)salesforce\.com\//.test(String(s.url).replace(/^https:\/\//, '')))) {
    err(slug, 'reviewLevel is verified but no official salesforce.com source is listed');
  }
  for (const c of d.codeChecks ?? []) if (!CODE_CHECKS.includes(c)) err(slug, `unknown codeChecks value "${c}"`);
  const hasCode = /^```/m.test(body);
  if ((d.codeChecks ?? []).includes('syntax') && !hasCode) err(slug, 'codeChecks says syntax but the article has no code');
  if (hasCode && !(d.codeChecks ?? []).includes('syntax')) warn(slug, 'has code but codeChecks does not list syntax');
  if ((d.codeChecks ?? []).includes('node-tests') && !/node:test|node --test/.test(body)) err(slug, 'codeChecks says node-tests but no node:test code is in the article');
  for (const p of d.prerequisites ?? []) {
    if (!p.text) err(slug, 'a prerequisite has no text');
    if (p.slug && !files.includes(`${p.slug}.md`)) err(slug, `prerequisite slug "${p.slug}" does not exist`);
    if (p.slug === slug) err(slug, 'lists itself as a prerequisite');
  }
  if (d.release && d.release.length > 60) warn(slug, 'release label is long');

  /* terminology (warnings) */
  lines.forEach((line, i) => {
    if (/\bData Cloud\b/.test(line) && !/Data 360|formerly/i.test(line)) warn(slug, `line ${i + 1}: "Data Cloud" is now "Data 360"`);
    if (/\bNode(\.js)?\s+(18|20)\b/.test(line) && !/older|no longer|before|22|end of life/i.test(line)) warn(slug, `line ${i + 1}: current Salesforce CLI needs Node 22 or newer`);
  });
}

/* ---------- internal links (need every article's headings first) ---------- */
for (const [slug, { body }] of articles) {
  let fence = false;
  body.split('\n').forEach((line, i) => {
    if (/^(`{3,}|~{3,})/.test(line)) { fence = !fence; return; }
    if (fence) return;
    const bare = line.replace(/`[^`]*`/g, '');
    for (const m of bare.matchAll(/\]\((\/[^)\s]*|#[^)\s]*)\)/g)) {
      const href = m[1];
      const [p, hash] = href.split('#');
      const where = `line ${i + 1}: link ${href}`;
      if (href.startsWith('#')) { if (hash && !idsOf.get(slug).has(hash)) err(slug, `${where} points to a heading that is not in this article`); continue; }
      const a = p.match(/^\/articles\/([a-z0-9-]+)\/$/);
      if (a) {
        if (!articles.has(a[1])) err(slug, `${where} points to an article that does not exist`);
        else if (hash && !idsOf.get(a[1]).has(hash)) err(slug, `${where} points to a heading that does not exist in that article`);
        continue;
      }
      const c = p.match(/^\/category\/([a-z0-9-]+)\/$/);
      if (c) { if (!CATEGORY_SLUGS.includes(c[1])) err(slug, `${where} points to an unknown category`); continue; }
      if (!STATIC_ROUTES.has(p) && !/^\/(tag|images)\//.test(p)) err(slug, `${where} is not a page on this site`);
    }
    for (const m of bare.matchAll(/\]\((http:\/\/[^)\s]*)\)/g)) warn(slug, `line ${i + 1}: link is http, not https: ${m[1]}`);
  });
}

/* ---------- learning paths ---------- */
const pathSrc = read('src/config/pathways.ts');
const inPath = new Set();
for (const m of pathSrc.matchAll(/lessons:\s*\[([\s\S]*?)\]/g)) {
  const seen = new Set();
  for (const s of m[1].matchAll(/'([a-z0-9-]+)'/g)) {
    inPath.add(s[1]);
    if (!articles.has(s[1])) err('pathways.ts', `lesson "${s[1]}" is not an article`);
    if (seen.has(s[1])) err('pathways.ts', `lesson "${s[1]}" appears twice in one path`);
    seen.add(s[1]);
  }
}
for (const slug of articles.keys()) if (!inPath.has(slug)) err(slug, 'is not in any learning path (src/config/pathways.ts)');

/* ---------- report ---------- */
const byContent = {};
for (const { data: d } of articles.values()) byContent[d.reviewLevel] = (byContent[d.reviewLevel] ?? 0) + 1;
console.log(`Checked ${articles.size} articles (${Object.entries(byContent).map(([k, v]) => `${v} ${k}`).join(', ')}).`);
if (warnings.length) { console.log(`\n${warnings.length} warning(s):`); for (const w of warnings) console.log('  - ' + w); }
if (errors.length) {
  console.error(`\n${errors.length} error(s):`);
  for (const e of errors) console.error('  x ' + e);
  process.exit(1);
}
console.log('\nContent checks passed.');
