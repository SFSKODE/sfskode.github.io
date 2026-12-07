# Code audit

Checks the code samples embedded in the articles. It is the deeper companion to `npm run check:content`, which needs no packages and runs in the deploy workflow.

```
cd tools/code-audit
npm install
npm run audit        # audit src/data/articles
npm run selftest     # plant known mistakes and confirm each is caught
```

| Check | How | What it does not prove |
|---|---|---|
| Apex syntax | Open-source Apex parser | The code compiles in an org (no deploy, no metadata, no API-version rules) |
| Apex modifier order | Lint: access first, then sharing/abstract/virtual, static, final, override | Anything beyond order, such as missing access modifiers on API 65+ overrides, is flagged only for `override` and `abstract` methods |
| JS, JSX, TS, TSX, JSON, YAML, XML, shell, HTML, SOQL | Parsers, `bash -n`, SOQL wrapped in an Apex query | That the code does what the article says. The SOQL check catches gross errors only: the parser is lenient about some incomplete clauses |
| LWC | `@lwc/compiler` compiles JavaScript and templates | That a component works in an org or in Jest |
| Node tests | The `node:test` suites in articles are rebuilt in a temp folder and run (npm packages that the samples import are installed there) | That any of this matches live Salesforce behaviour |

Code-label rules for articles: `syntax`, `lwc-compiler` and `node-tests` in the `codeChecks` front matter must match what this tool can really do. Never claim an org compile.

Needs Node 22 or newer. Output goes to `.out/` (git-ignored).
