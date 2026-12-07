// Learning paths: ordered lists of articles. An article may sit in more than one path, but the
// first path that lists it is the one the article page uses for "Next lesson".
// The slugs are checked by `npm run check:content`, so a typo fails the build instead of a link.

export interface Pathway {
  slug: string;
  title: string;
  summary: string;
  audience: string;
  lessons: string[]; // article slugs, in the order to read them
}

export const PATHWAYS: Pathway[] = [
  {
    slug: 'apex-foundations',
    title: 'Apex foundations',
    summary: 'From your first class to triggers, queries, tests and secure data access.',
    audience: 'Start here if you can read code but have not written Apex.',
    lessons: [
      'salesforce-developer-learning-roadmap',
      'salesforce-data-model-and-relationships',
      'apex-classes-zero-to-hero',
      'soql-relationships-and-aggregate-queries',
      'apex-triggers-from-scratch',
      'bulkify-apex-triggers',
      'apex-governor-limits-cheat-sheet',
      'apex-exception-handling-and-logging',
      'apex-test-classes-best-practices',
      'soql-best-practices',
      'dynamic-soql-sosl-and-schema-describe',
      'apex-security-and-user-mode',
      'trigger-handler-pattern',
      'apex-triggers-advanced',
      'apex-classes-advanced-patterns',
      'apex-record-locking-for-update-and-contention',
      'platform-cache-cache-aside-guide',
      'web-console-and-apex-debug-logs',
    ],
  },
  {
    slug: 'async-apex',
    title: 'Asynchronous Apex',
    summary: 'Future, Queueable, Batch, Schedulable and cursors, and how to choose between them.',
    audience: 'For developers who know Apex and need work to run in the background.',
    lessons: [
      'batch-vs-queueable-vs-future',
      'future-methods-complete-guide',
      'queueable-apex-complete-guide',
      'batch-apex-complete-guide',
      'schedulable-apex-complete-guide',
      'apex-cursors-large-result-processing',
      'apex-async-advanced-patterns',
      'batch-partial-failures-per-record-status-retry',
    ],
  },
  {
    slug: 'lightning-web-components',
    title: 'Lightning Web Components',
    summary: 'Lifecycle, data, forms, communication, testing, GraphQL and shared state.',
    audience: 'For developers who know HTML, CSS and modern JavaScript.',
    lessons: [
      'lwc-lifecycle-and-wire',
      'lwc-forms-and-ui-api',
      'lwc-communication-and-data-patterns',
      'lwc-jest-unit-testing',
      'lwc-graphql-wire-adapter-query-paginate-mutate',
      'lwc-state-managers-share-reactive-state',
      'lwc-complex-template-expressions-and-lwc-external',
    ],
  },
  {
    slug: 'admin-and-security',
    title: 'Admin and platform security',
    summary: 'Data model, access, validation, Flow, approvals, reports and clean data.',
    audience: 'For admins and for developers who want to understand the platform they build on.',
    lessons: [
      'salesforce-data-model-and-relationships',
      'permission-sets-vs-profiles',
      'sharing-model-explained',
      'validation-rule-patterns',
      'flow-vs-apex',
      'flow-types-screen-scheduled-autolaunched',
      'record-triggered-flow-best-practices',
      'approvals-and-flow-orchestrator',
      'custom-metadata-settings-and-labels',
      'data-import-export-and-duplicate-management',
      'reports-and-dashboards-guide',
    ],
  },
  {
    slug: 'integrations',
    title: 'Integrations and APIs',
    summary: 'Calling Salesforce, calling out of it, and keeping both safe when things fail.',
    audience: 'For developers connecting Salesforce to other systems.',
    lessons: [
      'salesforce-apis-map',
      'rest-api-first-calls',
      'oauth-flows-and-external-client-apps',
      'rest-callouts-named-credentials',
      'outbound-callouts-advanced',
      'apex-rest-services-inbound',
      'composite-api-guide',
      'composite-graph-advanced',
      'bulk-api-2-ingest-guide',
      'bulk-api-2-query-and-advanced',
      'platform-events-cdc-pubsub',
      'idempotent-retries-timeouts-and-external-ids',
      'integration-reliability-idempotency',
      'cross-system-integration-patterns',
      'middleware-integrations-guide',
      'external-services-and-salesforce-connect',
    ],
  },
  {
    slug: 'devops',
    title: 'DevOps and releases',
    summary: 'Git, scratch orgs, pipelines and the three yearly releases.',
    audience: 'For teams that want repeatable deployments.',
    lessons: [
      'git-workflow-salesforce-teams',
      'salesforce-dx-scratch-orgs-and-packages',
      'github-actions-salesforce-ci',
      'preparing-for-salesforce-releases',
      'winter-27-developer-upgrade-guide',
    ],
  },
  {
    slug: 'agentforce',
    title: 'Agentforce',
    summary: 'Build an agent, give it actions, then secure, test and deploy it.',
    audience: 'For developers and admins building their first agents.',
    lessons: [
      'agentforce-agent-actions-basics',
      'agentforce-zero-to-first-agent',
      'writing-agent-instructions',
      'agentforce-actions-apex-flow',
      'agentforce-actions-safe-retries-idempotency',
      'agentforce-guardrails-and-testing',
      'prompt-builder-templates-guide',
      'agent-script-complete-guide',
      'agent-api-custom-client',
      'agentforce-channels-overview',
      'agentforce-conversation-client-external-site',
      'agentforce-slack-custom-actions',
      'salesforce-hosted-mcp-servers',
      'data-cloud-fundamentals',
    ],
  },
  {
    slug: 'react-and-external-apps',
    title: 'React and external apps',
    summary: 'React from zero, then Multi-Framework apps and microfrontends on Salesforce.',
    audience: 'For front-end developers coming to Salesforce.',
    lessons: [
      'react-fundamentals-zero-to-hero',
      'react-hooks-in-depth',
      'react-state-and-reducers',
      'react-useeffect-data-fetching',
      'react-typescript-and-testing',
      'react-advanced-patterns-performance',
      'react-vs-lwc',
      'choosing-lwc-multiframework-microfrontends',
      'salesforce-multi-framework-getting-started',
      'multi-framework-data-sdk-and-deployment',
      'salesforce-microfrontends-ui-embedding',
    ],
  },
];

/** The first path that lists this article, with its position. */
export function pathFor(slug: string): { path: Pathway; index: number } | undefined {
  for (const path of PATHWAYS) {
    const index = path.lessons.indexOf(slug);
    if (index >= 0) return { path, index };
  }
  return undefined;
}
