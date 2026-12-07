// Learn page: shows this browser's progress on top of the static learning paths.
// Everything is read from localStorage (scripts/progress.ts). Nothing is sent anywhere.
import { announce } from './util';
import * as store from './progress';

const $ = <T extends HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);
const $$ = <T extends HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll<T>(sel)];

let titles: Record<string, string> = {};
try { titles = JSON.parse(document.getElementById('lesson-titles')?.textContent ?? '{}'); } catch { /* no titles: saved list shows slugs */ }

$$('[data-js-only]').forEach((e) => { e.hidden = false; });

function paint() {
  const p = store.load();
  let doneTotal = 0;
  let started = 0;
  let bestPath: { done: number; slug: string; path: string } | null = null;

  for (const sec of $$('[data-path]')) {
    const lessons = (sec.dataset.lessons ?? '').split(',').filter(Boolean);
    const done = lessons.filter((s) => s in p.done);
    doneTotal += done.length;
    if (done.length) started++;
    const pct = lessons.length ? Math.round((done.length / lessons.length) * 100) : 0;
    $<HTMLElement>('[data-path-meter]', sec)?.style.setProperty('--p', `${pct}%`);
    const count = $<HTMLElement>('[data-path-count]', sec);
    if (count) count.textContent = done.length ? `${done.length} of ${lessons.length} complete` : `${lessons.length} lessons`;
    const next = lessons.find((s) => !(s in p.done));
    if (done.length && next && (!bestPath || done.length > bestPath.done)) bestPath = { done: done.length, slug: next, path: $('h2', sec)?.textContent ?? '' };
    for (const li of $$('[data-lesson]', sec)) {
      const id = li.dataset.lesson ?? '';
      li.toggleAttribute('data-done', id in p.done);
      const flag = $<HTMLElement>('[data-flag]', li);
      if (flag) flag.textContent = id in p.done ? 'Completed' : id in p.saved ? 'Saved' : id === next && done.length ? 'Up next' : '';
    }
  }

  const set = (k: string, v: number) => { const el = $(`[data-stat="${k}"]`); if (el) el.textContent = String(v); };
  set('done', doneTotal);
  set('paths', started);
  set('saved', Object.keys(p.saved).length);

  // "Continue": the half-read article if there is one, else the next lesson in the path you are furthest through.
  const box = $('[data-learn-next]');
  if (box) {
    let go: { slug: string; label: string; title: string } | null = null;
    try {
      const r = JSON.parse(localStorage.getItem('skode:resume') ?? 'null') as { slug?: string; title?: string; p?: number } | null;
      if (r?.slug && r.title && typeof r.p === 'number' && r.p > 0.03 && r.p < 0.97 && !(r.slug in p.done)) go = { slug: r.slug, label: 'Pick up where you left off', title: r.title };
    } catch { /* ignore */ }
    const b = bestPath as { slug: string; path: string } | null;
    if (!go && b) go = { slug: b.slug, label: `Next in ${b.path}`, title: titles[b.slug] ?? b.slug };
    if (go) {
      const k = $('[data-next-k]', box); if (k) k.textContent = go.label;
      const t = $('[data-next-t]', box); if (t) t.textContent = go.title;
      const a = $<HTMLAnchorElement>('[data-next-go]', box); if (a) a.href = `/articles/${encodeURIComponent(go.slug)}/`;
      box.setAttribute('data-on', '');
    } else box.removeAttribute('data-on');
  }

  // Saved lessons
  const list = $('[data-saved-list]');
  const savedBox = $('[data-saved-box]');
  const empty = $('[data-saved-empty]');
  const ids = Object.keys(p.saved).filter((s) => titles[s]);
  if (list && savedBox && empty) {
    list.replaceChildren(...ids.map((s) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = `/articles/${s}/`;
      a.textContent = titles[s];
      li.append(a);
      return li;
    }));
    savedBox.hidden = ids.length === 0;
    empty.hidden = ids.length > 0;
  }
}

$('[data-export]')?.addEventListener('click', () => {
  const box = $<HTMLTextAreaElement>('[data-export-box]');
  if (!box) return;
  box.value = store.exportText();
  box.hidden = false;
  box.focus();
  box.select();
  announce('Your progress is shown as text. Copy it to keep a copy.');
});

$('[data-reset]')?.addEventListener('click', () => {
  if (!window.confirm('Remove your progress, saved lessons and reading position from this browser? This cannot be undone.')) return;
  store.resetAll();
  paint();
  const note = $('[data-reset-note]');
  if (note) { note.hidden = false; note.textContent = 'Your progress was removed from this browser.'; }
  const box = $<HTMLTextAreaElement>('[data-export-box]');
  if (box) { box.hidden = true; box.value = ''; }
  announce('Progress removed from this browser.');
});

paint();
