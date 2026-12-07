// Lesson tools on an article page: "Complete guide" vs "Step by step" reading, completion and bookmark buttons.
// Without JavaScript none of this appears and the article is simply the full guide.
import { announce, clamp, reduced } from './util';
import * as store from './progress';

export interface Lesson {
  /** Current step in step-by-step mode, or null when reading the complete guide. */
  steps: () => { i: number; n: number } | null;
}

interface Step { title: string; els: HTMLElement[] }

const $$ = <T extends HTMLElement>(sel: string) => [...document.querySelectorAll<T>(sel)];

/** Heading text without the "#" link that article.ts appends. */
function headingText(h: HTMLElement): string {
  return [...h.childNodes]
    .filter((n) => !(n instanceof HTMLElement && n.classList.contains('anchor')))
    .map((n) => n.textContent ?? '')
    .join('')
    .trim();
}

const words = (el: HTMLElement) => (el.textContent ?? '').trim().split(/\s+/).filter(Boolean).length;

/**
 * Cut the article into steps: one per H2 section. A long section that has H3 headings is cut again at
 * those headings, so a single step stays a short read. Anything before the first H2 is step 1.
 */
function buildSteps(prose: HTMLElement): Step[] {
  const groups: Step[] = [];
  let cur: Step = { title: 'Overview', els: [] };
  for (const el of [...prose.children] as HTMLElement[]) {
    if (el.tagName === 'H2') {
      if (cur.els.length) groups.push(cur);
      cur = { title: headingText(el), els: [el] };
    } else cur.els.push(el);
  }
  if (cur.els.length) groups.push(cur);

  const LONG = 900; // words in a section before we look for H3 breaks
  const MIN = 250; // words a part needs before it may end at the next H3
  const steps: Step[] = [];
  for (const g of groups) {
    const total = g.els.reduce((n, e) => n + words(e), 0);
    if (total <= LONG || !g.els.some((e) => e.tagName === 'H3')) { steps.push(g); continue; }
    let part: Step = { title: g.title, els: [] };
    let partWords = 0;
    for (const el of g.els) {
      if (el.tagName === 'H3' && partWords >= MIN) {
        steps.push(part);
        part = { title: `${g.title}: ${headingText(el)}`, els: [] };
        partWords = 0;
      }
      part.els.push(el);
      partWords += words(el);
    }
    if (part.els.length) steps.push(part);
  }
  return steps;
}

export function initLesson(prose: HTMLElement, slug: string, onChange: () => void): Lesson {
  const bar = document.querySelector<HTMLElement>('[data-lesson-bar]');
  const stepsUi = $$('[data-steps-ui]');
  const stepsFoot = document.querySelector<HTMLElement>('[data-steps-foot]');
  const select = document.querySelector<HTMLSelectElement>('[data-step-select]');
  const labels = $$('[data-step-label]');
  const steps = buildSteps(prose);
  let mode: store.ViewMode = 'all';
  let cur = 0;

  steps.forEach((s, i) => s.els.forEach((el) => { el.dataset.step = String(i); }));
  if (select) {
    select.replaceChildren(...steps.map((s, i) => {
      const o = document.createElement('option');
      o.value = String(i);
      o.textContent = `${i + 1}. ${s.title}`;
      return o;
    }));
  }

  /* ---------- Completion and bookmark ---------- */
  const paint = () => {
    const p = store.load();
    const done = slug in p.done;
    const saved = slug in p.saved;
    $$('[data-done-btn]').forEach((b) => {
      b.setAttribute('aria-pressed', String(done));
      const t = b.querySelector('span');
      if (t) t.textContent = done ? 'Completed' : 'Mark as complete';
    });
    $$('[data-save-btn]').forEach((b) => {
      b.setAttribute('aria-pressed', String(saved));
      const t = b.querySelector('span');
      if (t) t.textContent = saved ? 'Saved' : 'Save for later';
    });
    $$('[data-done-badge]').forEach((b) => { b.hidden = !done; });
    $$('[data-path-progress]').forEach((el) => {
      const list = (el.dataset.lessons ?? '').split(',').filter(Boolean);
      const n = list.filter((s) => s in p.done).length;
      el.textContent = n ? ` You have completed ${n} of ${list.length} in this path.` : '';
    });
  };
  $$('[data-done-btn]').forEach((b) => b.addEventListener('click', () => {
    const on = store.toggle('done', slug);
    paint();
    announce(on ? 'Marked as complete. This is saved in this browser only.' : 'Marked as not complete.');
  }));
  $$('[data-save-btn]').forEach((b) => b.addEventListener('click', () => {
    const on = store.toggle('saved', slug);
    paint();
    announce(on ? 'Saved for later in this browser.' : 'Removed from saved.');
  }));

  /* ---------- Steps ---------- */
  const headerH = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 84;
  const scrollToTop = () => {
    const anchor = bar ?? prose;
    const y = anchor.getBoundingClientRect().top + window.scrollY - headerH() - 12;
    window.scrollTo({ top: Math.max(0, y), behavior: reduced() ? 'auto' : 'smooth' });
  };

  function showStep(i: number, opts: { scroll?: boolean; focus?: boolean; announceIt?: boolean } = {}) {
    cur = clamp(i, 0, steps.length - 1);
    for (const el of [...prose.children] as HTMLElement[]) el.classList.toggle('is-off', Number(el.dataset.step) !== cur);
    const text = `Step ${cur + 1} of ${steps.length}`;
    labels.forEach((l) => { l.textContent = text; });
    if (select) select.value = String(cur);
    $$('[data-step-prev]').forEach((b) => { (b as HTMLButtonElement).disabled = cur === 0; });
    $$('[data-step-next]').forEach((b) => { (b as HTMLButtonElement).disabled = cur === steps.length - 1; });
    store.setStep(slug, cur);
    if (opts.scroll) scrollToTop();
    if (opts.focus) {
      const h = steps[cur].els.find((e) => /^H[23]$/.test(e.tagName)) ?? steps[cur].els[0];
      if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
    }
    if (opts.announceIt) announce(`${text}: ${steps[cur].title}`);
    onChange();
  }

  function setMode(next: store.ViewMode, userAction = false) {
    mode = next;
    prose.dataset.mode = mode;
    $$('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === mode)));
    stepsUi.forEach((u) => { u.hidden = mode !== 'steps'; });
    if (stepsFoot) stepsFoot.hidden = mode !== 'steps';
    if (mode === 'steps') showStep(cur, { scroll: userAction, announceIt: userAction });
    else {
      for (const el of [...prose.children] as HTMLElement[]) el.classList.remove('is-off');
      onChange();
      if (userAction) announce('Showing the complete guide.');
    }
    if (userAction) store.setView(mode);
  }

  $$('[data-view]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.view === 'steps' ? 'steps' : 'all', true)));
  $$('[data-step-prev]').forEach((b) => b.addEventListener('click', () => showStep(cur - 1, { scroll: true, focus: true, announceIt: true })));
  $$('[data-step-next]').forEach((b) => b.addEventListener('click', () => showStep(cur + 1, { scroll: true, focus: true, announceIt: true })));
  select?.addEventListener('change', () => showStep(Number(select.value), { scroll: true, focus: true, announceIt: true }));

  /** Open the step that holds `id`, then bring it into view. Used by the table of contents and #links. */
  function goToId(id: string): boolean {
    const target = document.getElementById(id);
    if (!target || !prose.contains(target)) return false;
    let el: HTMLElement | null = target;
    while (el && el.parentElement !== prose) el = el.parentElement;
    const i = el ? Number(el.dataset.step) : NaN;
    if (Number.isNaN(i)) return false;
    if (i !== cur) showStep(i);
    target.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
    return true;
  }
  document.addEventListener('click', (e) => {
    if (mode !== 'steps') return;
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
    if (!a || a.hash.length < 2) return;
    const id = decodeURIComponent(a.hash.slice(1));
    if (goToId(id)) { e.preventDefault(); history.pushState(null, '', a.hash); }
  });
  window.addEventListener('hashchange', () => {
    if (mode === 'steps' && location.hash.length > 1) goToId(decodeURIComponent(location.hash.slice(1)));
  });

  /* ---------- Start ---------- */
  if (bar) bar.hidden = false;
  $$('[data-js-only]').forEach((e) => { e.hidden = false; });
  const p = store.load();
  cur = clamp(p.step[slug] ?? 0, 0, steps.length - 1);
  setMode(p.view);
  if (location.hash.length > 1 && p.view === 'steps') goToId(decodeURIComponent(location.hash.slice(1)));
  paint();

  return { steps: () => (mode === 'steps' ? { i: cur, n: steps.length } : null) };
}
