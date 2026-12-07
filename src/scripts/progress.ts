// Learning progress, kept only in this browser (localStorage key `skode:progress:v1`).
// Nothing here is sent to a server. If storage is blocked, the same object lives in memory
// for the page, so every button still works; it just is not remembered.

export const PROGRESS_KEY = 'skode:progress:v1';

export type ViewMode = 'all' | 'steps';

export interface Progress {
  v: 1;
  done: Record<string, string>; // article slug -> date completed (YYYY-MM-DD)
  saved: Record<string, string>; // article slug -> date bookmarked
  step: Record<string, number>; // article slug -> last step opened in step-by-step mode
  view: ViewMode; // preferred way to read
}

const blank = (): Progress => ({ v: 1, done: {}, saved: {}, step: {}, view: 'all' });
let memory: Progress | null = null;

const strMap = (o: unknown): Record<string, string> => {
  const out: Record<string, string> = {};
  if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (typeof v === 'string' && /^[a-z0-9-]+$/.test(k)) out[k] = v.slice(0, 10);
  return out;
};
const numMap = (o: unknown): Record<string, number> => {
  const out: Record<string, number> = {};
  if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 500 && /^[a-z0-9-]+$/.test(k)) out[k] = v;
  return out;
};

/** Read progress. Anything unexpected in storage is ignored instead of trusted. */
export function load(): Progress {
  if (memory) return memory;
  let p = blank();
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (raw) {
      const o = JSON.parse(raw);
      p = { v: 1, done: strMap(o?.done), saved: strMap(o?.saved), step: numMap(o?.step), view: o?.view === 'steps' ? 'steps' : 'all' };
    }
  } catch { /* storage blocked or corrupt: start empty */ }
  memory = p;
  return p;
}

/** Write progress. Returns false when the browser would not store it. */
export function save(p: Progress): boolean {
  memory = p;
  try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(p)); return true; } catch { return false; }
}

const today = () => new Date().toISOString().slice(0, 10);

export function toggle(kind: 'done' | 'saved', slug: string): boolean {
  const p = load();
  const on = !(slug in p[kind]);
  if (on) p[kind][slug] = today(); else delete p[kind][slug];
  save(p);
  return on;
}

export function setView(view: ViewMode) { const p = load(); p.view = view; save(p); }
export function setStep(slug: string, i: number) { const p = load(); p.step[slug] = i; save(p); }

/** Forget everything: progress, bookmarks, last steps, reading position. */
export function resetAll() {
  memory = blank();
  try {
    localStorage.removeItem(PROGRESS_KEY);
    localStorage.removeItem('skode:resume');
  } catch { /* nothing to clear */ }
}

/** A copy the learner can keep. */
export function exportText(): string {
  return JSON.stringify(load(), null, 2);
}
