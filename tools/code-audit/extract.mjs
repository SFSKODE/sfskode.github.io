// Extract every fenced code block from every article with file, line, lang, info string
import fs from 'node:fs';
import path from 'node:path';
const dir = process.argv[2];
const out = [];
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.md')).sort()) {
  const text = fs.readFileSync(path.join(dir, f), 'utf8');
  const lines = text.split('\n');
  let fm = 0; // front matter end
  if (lines[0].trim() === '---') { for (let i = 1; i < lines.length; i++) { if (lines[i].trim() === '---') { fm = i + 1; break; } } }
  let inside = false, fence = '', info = '', start = 0, buf = [];
  for (let i = fm; i < lines.length; i++) {
    const m = lines[i].match(/^(\s*)(`{3,}|~{3,})(.*)$/);
    if (!inside) {
      if (m) { inside = true; fence = m[2]; info = m[3].trim(); start = i + 1; buf = []; }
    } else {
      if (m && m[2][0] === fence[0] && m[2].length >= fence.length && m[3].trim() === '') {
        out.push({ file: f, slug: f.replace(/\.md$/, ''), startLine: start + 1, lang: (info.split(/\s+/)[0] || '').toLowerCase(), info, code: buf.join('\n') });
        inside = false;
      } else buf.push(lines[i]);
    }
  }
  if (inside) out.push({ file: f, slug: f.replace(/\.md$/, ''), startLine: start + 1, lang: '(UNCLOSED)', info, code: buf.join('\n') });
}
fs.writeFileSync(process.argv[3], JSON.stringify(out, null, 1));
