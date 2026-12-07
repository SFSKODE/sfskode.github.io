// Shared vocabulary for the learning metadata on articles.
// The article schema (content.config.ts), the article page, the Learn page, search and
// scripts/check-content.mjs all read from here, so a label is only ever written once.

export const CONTENT_TYPES = [
  'concept',
  'tutorial',
  'decision',
  'troubleshooting',
  'reference',
  'release',
  'security',
  'course',
  'pattern',
] as const;
export type ContentType = (typeof CONTENT_TYPES)[number];

export const CONTENT_TYPE_INFO: Record<
  ContentType,
  { label: string; lead: string; what: string }
> = {
  concept: {
    label: 'Concept explainer',
    lead: 'You will understand',
    what: 'Builds a mental model before any setup. Read it to know how something works and why.',
  },
  tutorial: {
    label: 'Hands-on tutorial',
    lead: 'You will build',
    what: 'A build in small steps with code you can copy, expected results and tests.',
  },
  decision: {
    label: 'Decision guide',
    lead: 'You will decide',
    what: 'Helps you choose between options, with criteria, trade-offs and a sensible default.',
  },
  troubleshooting: {
    label: 'Troubleshooting guide',
    lead: 'You will diagnose',
    what: 'Starts from a symptom and walks to the cause, the fix and a test that keeps it fixed.',
  },
  reference: {
    label: 'Technical reference',
    lead: 'You will find',
    what: 'Facts, shapes, limits and examples to look things up in, more than to read once.',
  },
  release: {
    label: 'Release guide',
    lead: 'You will check',
    what: 'What changed in a Salesforce release, who is affected and how to check your own org.',
  },
  security: {
    label: 'Security guide',
    lead: 'You will secure',
    what: 'Access, identity and trust boundaries, with the abuse cases and tests that prove them.',
  },
  course: {
    label: 'Course',
    lead: 'You will finish with',
    what: 'A long, ordered series of units that grows one project. Best taken step by step.',
  },
  pattern: {
    label: 'Pattern guide',
    lead: 'You will apply',
    what: 'A reusable pattern: when it fits, how to build it, what it does not solve, how to test it.',
  },
};

// What was run over an article's code samples. These are honest labels: none of them means
// "compiled or deployed in a Salesforce org".
export const CODE_CHECKS = ['syntax', 'lwc-compiler', 'node-tests'] as const;
export type CodeCheck = (typeof CODE_CHECKS)[number];

export const CODE_CHECK_INFO: Record<CodeCheck, { label: string; what: string }> = {
  syntax: {
    label: 'Syntax checked',
    what: 'Every Apex, JavaScript, TypeScript, JSON, YAML, XML and shell sample was run through a real parser.',
  },
  'lwc-compiler': {
    label: 'LWC compiler checked',
    what: 'The Lightning web component JavaScript and templates compile with the LWC compiler.',
  },
  'node-tests': {
    label: 'Node tests pass',
    what: 'The runnable Node samples and their embedded tests were rebuilt from the article and run. They pass.',
  },
};

export const REVIEW_LEVELS = {
  verified: {
    label: 'Verified against official docs',
    short: 'Verified',
    what: 'The key claims and code were compared with the official Salesforce documentation on the review date.',
  },
  scanned: {
    label: 'Scanned for accuracy',
    short: 'Scanned',
    what: 'Checked for outdated versions, names and limits and its code was machine-checked, but not every sentence was re-read against the live docs.',
  },
} as const;
export type ReviewLevel = keyof typeof REVIEW_LEVELS;

/** One short label that says how the code was checked. Never claims an org compile. */
export function codeLabel(checks: readonly string[]): string {
  if (checks.includes('node-tests')) return 'Syntax checked · Node tests pass';
  if (checks.includes('lwc-compiler')) return 'Syntax checked · LWC compiler';
  if (checks.includes('syntax')) return 'Syntax checked';
  return 'Conceptual';
}
