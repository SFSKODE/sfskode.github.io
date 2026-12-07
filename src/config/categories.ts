// Add, remove, rename or reorder categories here. Nothing else needs to change.
// Articles refer to a category by its `slug` in their frontmatter.
export interface Category {
  slug: string;
  name: string;
  short: string;
  description: string;
  accent: string; // CSS color used for glows and badges
  icon: string; // icon name from components/Icon.astro (code, spark, shield, layers, terminal)
  topics: string[];
}

export const CATEGORIES: Category[] = [
  {
    slug: 'salesforce-development',
    name: 'Salesforce Development',
    short: 'Development',
    description: 'Apex, triggers, async processing, SOQL, Lightning Web Components and application architecture.',
    accent: '#0176d3',
    icon: 'code',
    topics: ['Apex', 'Triggers', 'Batch Apex', 'Queueable', 'SOQL', 'LWC', 'Governor Limits', 'Testing'],
  },
  {
    slug: 'agentforce',
    name: 'Agentforce & AI',
    short: 'Agentforce',
    description: 'Agents, actions, guardrails, Prompt Builder, Data 360 and real-world AI on Salesforce.',
    accent: '#7b5cfa',
    icon: 'spark',
    topics: ['Agent Actions', 'Agent Script', 'Guardrails', 'Prompt Builder', 'Data 360', 'Use Cases'],
  },
  {
    slug: 'salesforce-administration',
    name: 'Salesforce Administration',
    short: 'Admin',
    description: 'Flows, security, permissions, sharing, configuration, reports and day-to-day administration.',
    accent: '#0e9f8e',
    icon: 'shield',
    topics: ['Flows', 'Validation Rules', 'Permission Sets', 'Sharing', 'Custom Metadata', 'Reports'],
  },
  {
    slug: 'react-and-salesforce',
    name: 'React & Salesforce',
    short: 'React',
    description: 'React fundamentals, hooks, Salesforce APIs and React vs LWC.',
    accent: '#0d9dda',
    icon: 'layers',
    topics: ['Hooks', 'Components', 'REST APIs', 'React vs LWC', 'Architecture'],
  },
  {
    slug: 'integrations-and-devops',
    name: 'Integrations & DevOps',
    short: 'Integrations',
    description: 'REST, Bulk and Composite APIs, OAuth, events, middleware, idempotent retries, plus Git, CI/CD and release management.',
    accent: '#e8890c',
    icon: 'terminal',
    topics: ['REST API', 'Bulk API', 'OAuth', 'Platform Events', 'Idempotency', 'Git', 'CI/CD', 'Releases'],
  },
];

export const getCategory = (slug: string) => CATEGORIES.find((c) => c.slug === slug);
