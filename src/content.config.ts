import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';
import { CATEGORIES } from './config/categories';

import { CONTENT_TYPES, CODE_CHECKS } from './config/learning';

const slugs = CATEGORIES.map((c) => c.slug) as [string, ...string[]];

const articles = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/data/articles' }),
  schema: z.object({
    title: z.string().max(110),
    description: z.string().min(50).max(170), // SEO meta description
    category: z.enum(slugs),
    tags: z.array(z.string()).default([]),
    publishedAt: z.coerce.date(),
    updatedAt: z.coerce.date().optional(),
    draft: z.boolean().default(false),
    featured: z.boolean().default(false),
    level: z.enum(['Beginner', 'Intermediate', 'Advanced']).optional(), // optional: otherwise derived from the tags
    apiVersion: z.string().optional(), // e.g. "v66.0", only set when verified
    cover: z.string().optional(), // e.g. /images/covers/my-article.jpg; the file itself lives in src/assets/covers/ (matched by file name)
    // ---- Learning metadata (see /editorial-standards/). All optional, so older files still validate;
    // `npm run check:content` requires them for published articles.
    contentType: z.enum(CONTENT_TYPES).optional(), // one primary type per article
    outcome: z.string().max(200).optional(), // finishes the sentence "You will build / decide / diagnose …"
    objectives: z.array(z.string().max(170)).max(5).default([]), // 3 is the target
    prerequisites: z
      .array(z.object({ text: z.string(), slug: z.string().optional() })) // slug links to another article
      .default([]),
    release: z.string().optional(), // release or API version the article is tied to, only when it really is
    reviewLevel: z.enum(['verified', 'scanned']).optional(), // see the editorial standards page
    reviewedOn: z.coerce.date().optional(),
    codeChecks: z.array(z.enum(CODE_CHECKS)).default([]), // what was run over the code samples
    changelog: z.array(z.object({ date: z.coerce.date(), note: z.string() })).default([]),
    // Every claim-bearing article should list the sources it used.
    sources: z
      .array(z.object({ title: z.string(), url: z.url() }))
      .default([]),
  }),
});

export const collections = { articles };
