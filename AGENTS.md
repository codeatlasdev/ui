# AGENTS.md: Guide for AI Agents

If you are building an app that uses `@codeatlasdev/ui` (not working on this repository), read "Critical rules" below and [docs/library-guide.md](docs/library-guide.md); "Issue workflow" and "Tests" are for contributors. Recipes: https://ui.codeatlas.com.br/docs/getting-started/recipes/ . Choosing between components: https://ui.codeatlas.com.br/docs/getting-started/choosing/ . Common workarounds: https://ui.codeatlas.com.br/docs/getting-started/workarounds/. Upgrading between majors: https://ui.codeatlas.com.br/docs/getting-started/upgrading/

This document covers everything an AI agent needs to know to work in this repository.

## Start here (contributors and agents)

Instructions, not an overview: an evaluation of context files found that agents follow their instructions while repository overviews add cost without raising task success ([Gloaguen et al., 2026](https://arxiv.org/abs/2602.11988)). Read the rest of this file only for the section your task touches.

1. `bun run issue:start <n>`, then work **only** under the absolute path it prints (a relative path edits `main`). Never `git stash`.
2. Failing test first, then the fix, then the passing run; paste both outputs in the PR.
3. While iterating run the narrowest check (table "Inner loop" below): `bun run test <file, folder or part of a path>` runs any test in its own layer. `bun run test` before pushing. Never `validate` per edit. No Playwright: 5.x runs no browser test (#1769).
4. Push; the hook takes under a second and CI (`ci.yml`, ≤ 30 s, no browser) runs on the PR. Keep the PR small (one issue, hours not days) and leave it as draft.
5. Pick the next issue at once: never wait on CI, and never take an issue that shares a file with one in progress (same file = same queue; `bun run issue:status`).

Dependencies stay at npm `latest`: `bun run deps` says which are behind and why (`ready`, `aging`, `held`), `bun run deps --write` bumps the ready ones. A new hold goes in `scripts/deps/holds.ts` with its reason and in `.github/dependabot.yml`.

Every command is TypeScript or JavaScript run by Bun, so it behaves the same on Windows, macOS and Linux; never add a `sh` script, a `:`-joined `PATH` (use `path.delimiter`), or a `/`-only path split to the tooling. The one exception is the release smoke test (`node scripts/release/smoke.js --smoke`): it installs the tarball with npm and builds it under Node, the way a consumer does.

---

## What this project is

`@codeatlasdev/ui` is CodeAtlas's UI package. It is a Svelte 5 library published publicly on npm. Every company frontend imports components, tokens and styles from here.

It is theme-driven: one `ThemeOptions` object (preset color, scheme, `defaultStyle`, radius, density, fonts, paper) decides how every component looks. `defaultStyle` is one knob of that object and defaults to `solid` (opaque paper, no blur); `flat`, `outlined`, `tonal`, `clay`, `neumorphic`, `frosted`, `glass` and `chrome` are the other options. Glass is opt-in, never the default and never the identity: write examples and screens for the default style, and read "Glass and frosted styles" below only when blur is in play.

---

## Monorepo structure

One folder per concern; read only the one your task touches.

```
packages/ui/                 publishable library (@codeatlasdev/ui)
  bin/                       shims: the CLI (codeatlas-ui) and the MCP server (ca-ui-mcp)
  src/cli/                   the CLIs: main/ (argv, HELP, one module per command group), mcp/ (server, tools), and each command's logic
  src/lib/                   the library: one folder per subpath export (canvas, charts, forms, map, seo, …)
    components/              Svelte 5 components (one folder each; *.dom.test.ts next to the component)
    primitives/ actions/     headless building blocks (layers, focus, dnd) and the behaviors `{@attach name(options)}` puts on an element (`attachable()`)
    styles/ tokens/ theme/   CSS layers and tokens, TypeScript tokens, the theme engine
    i18n/                    string catalog, one module per group
    testing/                 the audit engine apps run (`codeatlas-ui audit`, `@codeatlasdev/ui/testing`)
    integrations/            build-time code: vite.ts, astro/, head/ (theme script, first paint), brand.ts, optional peers
    stores/ state/           the library's own singletons (colorScheme, layers, toast) / app-state tools (`@codeatlasdev/ui/state`)
  scripts/                   package build: themes, manifest + skill references, size budget, token lint
  tests/                     unit tests (`bun run test`), one folder per domain: agents ai audit canvas cli content lib
                             mcp offline packaging seo site theme tooling (the repo scripts), _helpers, fixtures;
                             *.slow.ts run in validate only
site/                        Astro docs site (ui.codeatlas.com.br); site/functions: Cloudflare Pages Functions
scripts/                     repo tooling, one folder per concern:
  workflow/                  issue start/land/done, validate (the land gate), pre-push, commit-msg, dev, affected
  lint/                      the ratchet engine and its size/literal/dupe ratchets; ast-grep/ (`bun run lint:ast`)
  test/                      test-run (budgets), unit-tests (the one entry to `bun test`), test-full, lighthouse
  release/                   release, release-meta, smoke.js (the Node tarball smoke test), not-provided
  lib/                       shared: proc (run a command), caches (the store table), generated-paths, cpu-cap
tools/skill-eval/            the skill A/B harness (ADR 0004 §5); its tests are packages/ui/tests/tooling/skill-eval-*
docs/                        library-guide.md (the API for demos and pages), css-api.md (public ca-* classes), ADRs
.agents/skills/              the agent skills shipped with the package (the plugin copy is generated)
```

---

## Issue workflow (agents and humans)

- **Claim before coding:** `bun run issue:start <n>` creates `../ui-worktrees/<n>-<slug>` on `fix|feat/<n>-<slug>`, opens a draft PR (`Closes #<n>`), labels `in progress`, assigns and comments on the issue. Parallel agents each take their own issue and worktree; never share a checkout.
- **Stay in the worktree:** use absolute paths under `../ui-worktrees/<n>-<slug>/` for every read, edit and command (`cwd`). A relative path resolves against the main checkout and silently edits `main`. Never `git stash` (the stash is shared by all worktrees).
- **Contributor PRs come first:** if an issue already has an open PR (a fork included), `issue:start` refuses and names it. Review it, approve its CI run (first-time contributors need approval), suggest changes on the PR, and land theirs. Never open a competing PR, and never push to a contributor's branch without saying so on the PR.
- **Triage before a batch ("fix all issues"):** never start coding first. (1) `bun run issue:triage` creates the labels and writes every open issue with comments, linked PRs and the commits on `main` that close it (closing keyword or `(#issue) (#pr)` subject; a bare `(#n)` is a PR number) to `.cache/triage.md`. (2) Read all of them and check each against current `main` source (issues usually quote an older `dist/`). (3) Already fixed: prove it as in **Check first** (a passing test on `main`), comment the evidence and close (`gh issue close <n> --reason completed`); duplicate: close as `duplicate` pointing to the survivor; not planned: `not planned` with the reason. (4) Every remaining issue gets exactly one type (`bug` / `enhancement` / `documentation`) and one or more `area:*` labels. (5) Link related issues with a comment `Related: #a, #b (same file/root cause)` on each side; when one must land first, label `blocked` and comment `Blocked by #n`. (6) Order the work: blockers, then bugs, then enhancements and docs; fix issues sharing a file in the same worktree sequence, never in parallel worktrees. Tooling edits go through a worktree and PR too, never on the main checkout.
- **Check first:** `bun run issue:status`. Skip issues labeled `in progress` by someone else. Re-read the issue against current `main`: if it is already fixed, prove it with a passing test, comment the evidence and close it.
- **Test first** (critical rule 0): failing regression test, then the fix, then the passing run. Both outputs go in the PR body. A test you did not run proves nothing: run every test you add or change before pushing.
- **No browser, ever, in 5.x** (#1354, #1769): CI (`.github/workflows/ci.yml`) runs on every PR and every push to `main`, jobs in parallel, no browser and no package build: oxlint + oxfmt + token lint + themes + svelte-check (`--tsgo`); `bun test --parallel` in 6 shards; gitleaks. **Each job's work after checkout has a 30 s budget**, enforced by its last step (`.github/actions/budget`, fails the job over 30 s); a run measured 30 s of wall time, GitHub's queue and checkout included. `packages/ui/tests/tooling/ci-workflow.test.ts` fails a job that starts a browser, builds the package, runs `validate` or drops the budget step. What needs the built package (build, size budget, `bun --check`, astro check, the unit tests that read `dist/`) runs in `validate`. `bun run issue:land <n>` rebases onto the latest `main`, runs `validate`, pushes and squash-merges exactly the validated head (when `main` moves before the merge it rebases and validates again; a conflict in a hand-written file stops it, rebase aborted). A job over budget is a regression: make it faster (another shard, a cheaper check) or move the check to `validate`; never raise the limit.
- **Gates are real:** never push with `--no-verify` or `LEFTHOOK=0`. A gate that fails only under load is a bug to fix (#73 was exponential regex backtracking; #75, #76, #81 were real races), not to bypass. Open an issue for it.
- **Done:** `bun run test` green (every unit, DOM and SSR test, ~6 s), changeset when the package changes, docs when behavior changes; push and leave the PR as draft. A visual, layout, overlay or pointer change is also checked by hand in a real browser on the running site, with a screenshot in the PR. The pre-push hook only checks the diff (oxlint + oxfmt on changed files + `bun test --changed`, under a second; `CA_PREPUSH=full git push` runs the full validate). A maintainer lands it with `bun run issue:land <n>`: rebase on `main` (generated files are rebuilt, real conflicts stop it), `validate` (it marks the tree, so the pre-push hook skips it), push, squash-merge, `issue:done`. Land one PR at a time: each one is rebased onto the previous merge, and a second `issue:land` stops at once while one runs (lock in the git common dir).

### Inner loop: what to run, when (#1324)

Feedback time is the budget. Run the narrowest check that can fail for your change; never a wider one "to be safe".

|Moment|Run|Time|
|---|---|---|
|Editing a component|`bun run test <Name>` (its DOM and SSR tests; `test:dom` runs every `*.dom.test.ts`) and, for layout, overlay or pointer behavior, a look in a real browser on the running site|1.3 s|
|Editing a pure function, script or CLI|`bun run test <file>`|< 1 s|
|Before pushing|`bun run test` (unit, DOM and SSR, side by side)|~6 s|
|`git push`|pre-push hook: oxlint + oxfmt on the diff + affected unit tests|< 1 s|
|PR opened or updated|CI on GitHub (`ci.yml`, no browser)|≤ 30 s|
|Land (maintainer)|`bun run issue:land <n>`: validate on the rebased tree|~1 min|
|Release only|`test:full` (`bun run release` runs it)|never while iterating|
|Skill change (ADR 0004 §5), not a gate|`bun tools/skill-eval/cli.ts --label <name> --reps 5` (the same tasks with and without the skill, on 2 models, scored by `check` and `audit`; `--compare old.json new.json` is the verdict; see `docs/ax-eval/README.md`)|hours, tokens|

Never run `validate` after each edit, and never wait for post-merge CI before starting the next issue.

---

## Tests

> **Owner rule (#1769): no Playwright in 5.x.** No browser test runs in this repository: no Playwright, no Vitest browser mode, no screenshots. The old browser suites were deleted (#1906; they stay in git history). Never bring one back, never add one: `packages/ui/tests/tooling/unit-suite.test.ts` fails a `*.svelte.test.ts`, `*.vrt.test.ts`, `*.bench.test.ts`, a site `*.spec.ts` or a `playwright.config.ts`. A new test goes in the cheapest layer that can fail: `bun test` (unit) or `*.dom.test.ts` on happy-dom (`bun run test:dom`). What only a real browser shows (layout, measurement, the top layer, real focus, contrast, pixels) is checked by hand in a real browser on the running site (`atlas dev`, or the browser relay), with a screenshot. The product keeps its own Playwright features (`codeatlas-ui audit`, `audit_screen`, `defineAudit`), which run the app's Playwright, and the site build renders its social cards with Chromium.

| Command | What it runs | Budget | Measured |
|---|---|---|---|
| `bun run test` | every layer side by side: unit, site functions, DOM and SSR. With a file, a folder or part of a path it runs only the matching tests, each with the flags of its layer (`scripts/test/layers.ts`); a target that matches nothing fails (#2156). A layer that passed prints one line | | 5.8 s at load 12 |
| `bun run test --layer=unit` | `bun test` on `packages/ui/tests/**/*.test.ts` (fails any test without an `expect`). A file that builds the manifest (`buildManifest()`, 1.5 to 2.5 s a call), spawns the real CLI or the test runner, or otherwise takes seconds is a `*.slow.ts`, not a `*.test.ts`: `validate` runs every `*.slow.ts` as one step (`slow unit tests`), CI's six shards do not. CI balances its six shards by time with `.bun-test-timings.json` (refresh it with `bun test --parallel --timings=.bun-test-timings.json --update-timings`); `packages/ui/tests/tooling/unit-suite.test.ts` fails a `*.test.ts` that calls `buildManifest()`. Run one with `bun run test packages/ui/tests/<domain>/<name>.slow.ts` | | 0.6 to 1.4 s a shard of six; the slow files take 26 s beside it in `validate` |
| `bun run test:dom` | the DOM layer (#1354): `*.dom.test.ts` next to the component, on `bun test --conditions browser` with happy-dom and a Svelte loader (`packages/ui/tests/_helpers/dom-layer/preload.ts`; `render`, `click`, `press`, `fill`, `checkA11y` in `render.svelte.ts`). Props, state, roles and names, keyboard handlers, forms and axe (without `color-contrast`). A run of its own: the preload registers a global window. In `validate` and in CI | | 1.3 s |
| `bun run test --layer=ssr` | `*.ssr.test.ts`: components rendered through `svelte/server` on `bun test` (`packages/ui/tests/_helpers/ssr-layer/preload.ts`, no window): nothing leaks between requests. In `validate` and in CI | | |
| `bun run test:fixtures` | `packages/ui/tests/**/*.e2e.ts`: builds real fixture apps (Astro, Kit) and checks their output, no browser. Never name these `*.test.ts` | | 7 s |
| `bun run validate` | themes, token lint, oxlint + oxfmt, unit, DOM and slow tests, both type checks (svelte-check `--tsgo`), build, size; the land gate | 90 s | 32 s at load 5 |
| `bun run test:full` | `scripts/test/test-full.ts`: cold package build, then the site build beside the unit, DOM and SSR tests, then the fixtures. The build is part of the gate: a gate run on a `dist` older than `src` tested the previous release (#610). The release gate | 300 s | |
| `bun run lighthouse` | Lighthouse (SEO and accessibility must be 100, performance floor) plus the installability contract on the built site, offline, with chrome-launcher. Not a gate: its performance score moves with machine load. Run it when you touch SEO, the manifest, `<Seo>` or `init` output; `E2E_PREBUILT=1` skips the build | | |
| `bun run clean:caches` | the size of every store the tooling writes outside the source tree (`STORES` in `scripts/lib/caches.ts`) against its cap; `--clean` frees it | | |

"Measured" is wall time on the owner's M4 Pro (12 cores) with the load average noted. Budgets live in one table, `BUDGETS` in `scripts/test/test-run.ts`, and are raised only in their own commit with the measured reason.

**Budgets are enforced.** `scripts/test/test-run.ts --budget=<name>` times the command, **fails** a run over its budget and then prints its 10 slowest test files (recorded by `scripts/test/unit-tests.ts`, the one entry to `bun test`; `CA_TEST_SLOWEST=1` prints them on every run). On an oversubscribed machine (load average above the core count) the verdict is printed as `OVER BUDGET, NOT ENFORCED`; Windows has no load average, so there it is never enforced (#1243).

**The Release workflow's Verify is unbudgeted, on purpose (#643).** It runs `bun scripts/workflow/validate.ts` (every check, no wall time): the 4-core GitHub runner is slower than the owner's machine. The budgets stay enforced locally.

**The package build skips itself when nothing it reads changed.** `bun run build` in `packages/ui` is `packages/ui/scripts/build-package.ts`: it hashes every input (`INPUTS` in `packages/ui/scripts/build-inputs.ts`) and stops with `build: dist is current` when the hash is the one `dist/.ca-input-hash` holds. `packages/ui/tests/tooling/build-cache.slow.ts` fails when a file the build scripts import is not under an input. A release never builds from the skip: `test:full` sets `CA_BUILD_COLD=1`.

**Nothing the tooling writes grows without bound.** Every store has an age limit and a size cap in `STORES` (`scripts/lib/caches.ts`); `packages/ui/tests/tooling/caches.test.ts` asserts the footprint does not grow. A cache directory a script adds goes into `STORES` in the same commit.

Naming conventions:
- `*.test.ts` in `packages/ui/tests/<domain>/` (the folder of what it tests; a new domain gets its own folder, never the root): unit test on `bun:test` (`mock`/`spyOn`/`jest.useFakeTimers`; DOM only through happy-dom's `GlobalRegistrator` inside that file; fresh module via `import("…?fresh=n")`). Types checked by `bun --check`.
- `*.dom.test.ts`: component on happy-dom (`bun run test:dom`), next to the component. Props, state, roles, names, ARIA, handlers, forms, axe. `packages/ui/tests/tooling/unit-suite.test.ts` fails one that imports a browser runner.
- `*.ssr.test.ts`: server render, next to the component.
- `*.test.svelte`: harness for snippets/`bind:` (not shipped in `dist`).
- Keep test titles short: `describe` + `it` combined at most ~80 characters.

Rule: every new component needs a `*.dom.test.ts` with `expect(await checkA11y(container)).toHaveNoViolations()` in each state (open/closed). `a11y_*` warnings are errors: `bun run check` uses `--fail-on-warnings` and the site build fails via `onwarn` (`site/svelte.config.js`).

Accessibility rules (package and apps):
- A page has exactly one `<main>` and one `id="main"`. `DocsShell` and `AuthLayout` already provide them; `AppShellLayout` renders `<main id="main" tabindex="-1" class="ca-shell__content">` as the `SkipLink` target (pass `mainId={null}` if the page renders its own `<main id="main" tabindex="-1">`: the region becomes a plain `div`, and `skipLink={false}` when embedding the shell in a page that already has a skip link). `PageShell` never emits `<main>`.
- Screen reader announcements go through `announce(msg, politeness)` (one shared live region); do not create a new local `role="status"`. In SvelteKit, mount `RouteAnnouncer` (`@codeatlasdev/ui/kit`) once in the root layout.
- An `aria-label` on a button must contain the visible text (WCAG 2.5.3); compose with `aria-labelledby` as `Combobox` does with `ariaLabel`.
- New surface CSS that blurs, adds a shadow or sets `border: none` needs an entry in the `@media (forced-colors: active)` block of `materials.css` (`CanvasText` border). Contrast tokens (`prefers-contrast: more`) come from `themeCSS`/`presetCSS`; `packages/ui/tests/theme/contrast.test.ts` measures 7:1 for text and 3:1 for outlines in every preset.

---

## The gallery index (demo facets)

Every numbered demo (`site/src/demos/<group>/<page>/<Variant>.svelte`, id in `site/src/demos/catalog.ts`) has a `Variant.meta.json` sidecar, and the sidecar carries an `index` block: the facets the gallery filters and searches on. `bun run --cwd packages/ui manifest -- --check` (and every build) fails when the block is missing or wrong, so a new demo cannot ship without it.

- **Facets:** `kind` + `subtype`, `industry[]`, `style[]` (a `designStyle` id or one of the planned recipes), `motion` (`none` state-free, `subtle` state change, `expressive` entrance/scroll/loop, `immersive` physics/3D/shader/cursor-driven scene), `interaction[]`, `layout`, `colorMode`, `density`, `tech[]`, `cost`, `components[]`, `aliases[]` (lowercase search synonyms), `related[]` (catalog ids), `a11y { reducedMotion, keyboard }`, `added` (ISO date). The closed vocabularies live in `packages/ui/scripts/index-schema.ts`; an unknown value fails the check.
- **Inferred, never hand-typed:** `kind`, `subtype`, `components` (must equal the package imports of the demo), `tech`, `cost`, `added`. For a new demo run `bun packages/ui/scripts/index-backfill.ts` (it keeps every value already in a sidecar and fills these), then write `industry`, `style`, `motion`, `interaction`, `layout`, `colorMode`, `density`, `aliases`, `related` and `a11y.keyboard` by reading what the demo renders. Do not copy another demo's block.
- **Id ranges:** ids stay append-only; 3 digits to 999, 4 digits from 1000. `ID_RANGES` in `index-schema.ts` reserves a block per kind (components 001-299, 400-999 and 5000-5999, motion 300-399 by subtype, sections 1000-2999 in blocks of 100 per subtype, backgrounds 3000-3199, techniques 3200-3399, 3D 3400-3499, shaders 3500-3599, pages 4000-4499, templates 4500-4999). The check fails when an id sits outside the block of its `kind`/`subtype`. Four legacy ids (`256`, `387-389`) are exempt (`LEGACY_OUT_OF_RANGE`); a new id never is.
- **Publishing gate:** a hand-read facet reaches `index.json`, the markdown twins and every filter only when the one-sided 95% upper bound of its error rate on a seeded, folder-stratified audit is at most 5% (`AUDIT`, `errorUpperBound`, `MAX_ERROR_RATE` in `index-schema.ts`). 0 wrong of 73 reads is "at most ~4% wrong", never "0%". A field above the limit stays in the sidecar, marked `"review": { "<field>": "pending" }`, validated but hidden until it is corrected and re-audited with a new seed; flip it in `AUDIT` only with the new numbers. Only 203 of 385 entries were ever re-read; the other 182 hold the first pass's value as corrected by rules, and are unverified beyond them. Today `industry` is pending (5 wrong of 73, upper bound ~14%). Never fix a field by editing the sample you measured it on: re-audit on entries you have not read.
- **Output:** the manifest build writes `site/public/api/v1/index.json` (every entry with its facets and per-facet counts) and one markdown twin per id at `site/public/gallery/<id>.md`. Both are generated: never edit them; commit the regenerated files.
- **Originality:** write every title, summary, alias and prompt in our own words. Never name, link to or credit an external site or product in a demo, sidecar or generated file (`packages/ui/tests/site/demos-index.slow.ts` scans the sidecars).

---

## Critical rules

0. **Test first, always.** Every bug fix and issue starts with a regression test that reproduces the problem. Run it and confirm it fails on the current code, then fix, then confirm it passes. A PR reports that fail-before/pass-after evidence. Tests exist to prove a behavior or a fix, never to pad coverage: no tests of wiring, copies, mock echoes or incidental defaults. If a test cannot fail for a plausible bug, delete it.

1. **Required setup**: consumers import the CSS once (it already includes `materials.css`, themes and utilities), register both Vite plugins (`caThemePlugin`: anti-FOUC script + `ssr.noExternal` for TanStack Table and Shiki; `caErrorPlugin`: scaffolds `+error.svelte`/`error.html`) and export `handle` + `handleError` from the server hook. Plugin order in `plugins` does not matter (built with every order on Kit 3.0.1 / Vite 8.3); `init` writes them after `sveltekit()`:
   ```ts
   import "@codeatlasdev/ui/styles/global.css";
   ```
   ```ts
   // vite.config.ts
   import { caErrorPlugin, caThemePlugin } from "@codeatlasdev/ui/vite";
   import { theme } from "./src/lib/theme.ts";
   export default defineConfig({
     plugins: [sveltekit(), caThemePlugin(theme), caErrorPlugin({ scaffold: true, theme })],
   });
   ```
   ```ts
   // src/hooks.server.ts: injects the theme script into SSR/prerendered pages, sanitizes server errors
   import { sequence } from "@sveltejs/kit/hooks";
   import { caThemeHandle, createErrorHandler } from "@codeatlasdev/ui/kit";
   import { theme } from "$lib/theme"; // Kit 3: "#lib/theme.ts"
   export const handle = sequence(caThemeHandle(theme));
   export const handleError = createErrorHandler();
   ```
   SvelteKit 3 (`@sveltejs/kit ^3`): config goes into `sveltekit({ adapter, ... })` (no `svelte.config.js`, no `kit` namespace), `tsconfig.json` extends `$app/tsconfig`, `$lib` is removed in favor of `#lib/*` (with the `.ts` extension), and `vite.config.ts` imports the theme with its `.ts` extension. `bunx @codeatlasdev/ui init` detects the Kit version. Details: the SvelteKit 3 section of `.agents/skills/codeatlas-ui/SKILL.md`.

2. **Svelte 5 runes**: all code uses runes (`$state`, `$derived`, `$effect`, `$props`). Never use legacy `writable`/`readable`.

3. **`{@const}`**: valid only as an immediate child of `{#each}`, `{#if}`, `{#snippet}`, `{:else}`, or `Component`. Never inside `<div>` or another element. Svelte 5.62 deprecates it for `{const x = …}`, which needs 5.56: the package supports `^5.33`, so `{@const}` stays until 6.0 and that one warning is off here (`packages/ui/scripts/svelte-check.ts`, `site/svelte.config.js`). `class:` and our own `use:` are gone: write `class={[…]}` and `{@attach name(options)}`.

4. **`svelte:component`**: deprecated in runes mode. Use `{@const Icon = X}<Icon />` or `<X />` directly.

5. **Sub-components**: `DropdownMenuItem` etc. are separate `.svelte` files exported by name; there are no dotted namespaces.

6. **OKLCH**: the whole color palette uses OKLCH. MUI does not accept OKLCH directly; if you integrate with MUI, convert to hex.

7. **No inline CSS**: never `style="padding: 20px"` or `style="max-width: 480px"`. Use CSS classes with tokens (`var(--ca-space-5)`). The only exception is dynamic CSS custom properties: `style="--bar-w:{pct}%"`. Nor any other literal value (colour, size, radius, duration, z-index): each is a `--ca-*` token or a named component variable, listed in `.agents/skills/codeatlas-ui/references/tokens.md`.

8. **No `Stack`/`Flex` for field layout inside `FormSection`**: `FormSection` already has `layout="grid"` (default), `layout="list"` and `layout="stack"`. Do not wrap fields in `Stack gap="4"` as a layout workaround.

9. **`ca-*` classes are a public contract**: consuming apps use the BEM classes (`.ca-btn`, `.ca-dialog__body`, …) as CSS targets. Renaming or removing a `ca-*` class listed in [`docs/css-api.md`](docs/css-api.md) is a **breaking change**. When you create or rename a component, update that file. The stable parts, scoped variables and `data-*` hooks of every component are generated from its CSS into the skill's `references/components/<Name>.md`, `dist/parts.json` and the MCP `list_parts`; a class a component only uses internally is named `ca-x-*` (never a hook), and `@keyframes` names are internal. `codeatlas-ui workarounds --strict` fails when an app selector targets anything else.

10. **Mobile**: heights use `var(--ca-vh)` (never `100vh`/`100dvh`); `fixed` UI uses `var(--ca-safe-*)`; a form with a keyboard uses `{@attach keyboardAware()}` (`@codeatlasdev/ui/actions`); a full-screen mobile view is `MobilePane`, an action bar is `StickyActions`; the 44px touch target is global under `(pointer: coarse)`, so do not write an override in the app. App viewport: `width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content`.

10a. **Cursor**: never write `cursor: pointer` for a clickable element. The reset (`@layer ca.reset`) gives `pointer` to `button`, `a[href]`, `label[for]`, `summary`, `[role=button|tab|option|menuitem*]` and `not-allowed` to `:disabled` / `[aria-disabled=true]`; a custom clickable tile is `<button>` or carries a role from that list. Override it with an unlayered app rule.

10b. **Hover UI under a modal**: never open a hover- or edge-triggered panel while a modal is open. `Tooltip`, `HoverCard` and `NavigationMenu` already check the layer stack; for your own, gate on `layers.modalOpen` (or `layers.blocks(trigger)`, false for a trigger inside the topmost modal) from `@codeatlasdev/ui`. Never fight it with `z-index`: it has no effect in the top layer.

10b2. **Route transitions**: never give persistent chrome (top bar, rail, bottom navigation) a `view-transition-name`, and never start a route-level `document.startViewTransition` inside the app shell: the browser cross-fades two frozen images of each bar and they look recreated on every navigation (#1070). Transition only when the frame changes (another route group), as in `/docs/navigation/app-navigation/#view-transitions`.

10c. **Code surfaces** (an editor, a line highlight, a gutter, a custom `pre`): `line-height: var(--ca-code-line-height)` (an integer px; a fractional one makes a caret and an active-line highlight drift apart) and `font-family: var(--ca-font-mono)` on every layer, `code` included. `CodeSnippet`, `.ca-code` and `.ca-prose pre` already do.

11. **Theme**: a single `ThemeOptions` in `src/lib/theme.ts` (plain object, `import type` only: `vite.config`/`astro.config` load the file in Node, where the package root does not evaluate `.svelte`), passed to `caThemeHandle` + `caThemePlugin` (SvelteKit) or `caUI` (Astro). `defaultStyle` (the surface material, `solid` by default) is one field of it, not a separate setup. Override a token by declaring `--ca-*` on `:root` in the app, without `!important`. Local islands: `data-theme-scope="dark|light"`. Automatic setup: `bunx @codeatlasdev/ui init --write` (without `--write` it creates missing files and only prints the patches for existing ones).

12. **SEO**: a public page uses `<Seo>` from `@codeatlasdev/ui/seo` with a required `canonical`; a private page passes `noindex`. In an `.astro` page `<Seo>` renders nothing (`<svelte:head>` is dropped): inject `seoHead({ ...same props })` with `<Fragment set:html>` inside `<head>`; `caUI` warns (`[ca-ui] <Seo> "…" rendered in an Astro page`) when a `<Seo>` is rendered there anyway.

    **A11y tests**: test every state (open, error, empty, light, dark) with `await expectNoA11yViolations(container)` from `@codeatlasdev/ui/testing` (needs the optional peer `axe-core`). Inside this repo the DOM layer's `checkA11y` (`packages/ui/tests/_helpers/dom-layer/render.svelte.ts`) uses the same options; never fork them.

13. **Discovering the API**: never guess a prop. Use the `ca-ui-mcp` MCP server (start with `get_recipe` for a screen and `get_component` / `get_export` for an API; every tool is in the table of https://ui.codeatlas.com.br/docs/getting-started/ai-agents/, which `packages/ui/tests/mcp/mcp-tool-docs.test.ts` holds equal to the server) or the generated skill references (`.agents/skills/codeatlas-ui/references/components/<Name>.md` and `references/exports/*.md`); both cover components and every non-component export (stores, `kit`, `vite`, `astro`, `actions`, `seo`, `forms`, `tokens`: signature + summary) and are generated from the code by `packages/ui/scripts/build-manifest.ts` (runs on `build`). `[ca-ui]` dev warnings (via `devWarn`, `esm-env`) flag an `IconButton` without `aria-label` and a `Dialog` without `title`.

14. **Agent skills layout** (`npx skills add codeatlasdev/ui`): one folder per skill under `.agents/skills/`, named exactly like the `name:` in its `SKILL.md` (`codeatlas-ui`, `codeatlas-dx`, `codeatlas-writing`). Never put a `SKILL.md` directly in `.agents/skills/` (the CLI then treats the directory as a single skill and lists nothing else), and quote any `description:` that contains `: ` (an unquoted one is a YAML error and the CLI silently skips the skill). Inside `codeatlas-ui` the layout is one level deep: a router `SKILL.md` (250 lines at most, a `description` that starts with "Use when" and fits 220 characters, frontmatter with only `name` and `description`), `playbooks/*.md` and `references/*.md`; `references/components/`, `references/exports/`, `components.md`, `exports.md`, `incorrect-correct.md`, `tokens.md`, `rules.md` and `demos.md` are generated by `bun run --cwd packages/ui manifest -- --skill` (never edit them by hand), and so is the Need → Component block of `SKILL.md`. `packages/ui/tests/ai/skills.test.ts` enforces all of this, including that each generated file is up to date.

---

## Writing the Concepts and the atlas (evidence rules)

Concept pages (`site/src/content/docs/concepts/`) and the design atlas (`site/src/data/atlas/`) make claims about users. Full text: https://ui.codeatlas.com.br/docs/concepts/evidence/. Binding for every page, dataset entry and agent answer you write:

1. **Never brand as science.** The section is "Evidence", the atlas is a "design atlas". Never write "scientifically proven", "science says", "science-based", "studies show", "research proves" or "research says" (`BANNED_PHRASES` in `site/src/data/evidence/references.ts`; `packages/ui/tests/site/evidence-rules.test.ts` fails on them).
2. **Claim-level sourcing.** Every empirical claim about users is a `<Claim strength="established|supported|preliminary|practice|heuristic" refs="E01" scope="who, which task, which context">`. No verified source: `heuristic` (no `refs`) or cut it.
3. **Scope with every claim**: who was studied, the task, the context ("brief exposures in a lab; no preference for any style"). Never generalize beyond it.
4. **Standards are not evidence of preference.** WCAG, specs and platform guides are `practice`: what is required or recommended.
5. **No causal or demographic claims about taste.** An audience is a labelled hypothesis.
6. **Each concept page ends with `<Limits reviewed="YYYY-MM-DD">` and `<Refs ids="…">`**, in the template order: definition and vocabulary, evidence, contract, how the library implements it, anti-patterns, checklist, prompt for your AI, limits, references.
7. **Verify before publishing.** Open the DOI or URL, read the wording you rely on, and record `verified.date`, `verified.level` (`claim-read`, or `identity-only` when the text was not reachable: then no `<Claim>` may cite it) and the `excerpt` in `site/src/data/evidence/references.json`. Unverifiable sources are not added. A source's kind caps its strength (`checkReferences`): a standard or guideline is `practice`, a preprint or a vendor study is `preliminary`.
8. **No number you cannot trace.** A figure goes with its study and its conditions, or it does not go in.
9. Design inspiration sites are never named; science and standards are cited by name where they are primary sources.

## Glass and frosted styles

`glass`, `frosted` and the `liquid` recipe are opt-in surface styles (the package default is `solid`: opaque, no blur; a page with no `data-style` on `<html>` is `solid` too). The rules below apply only when blur is used: `html[data-style]` is `glass` or `frosted`, a component sets `data-ca-blur`, or a surface has `material="glass" | "frosted" | "liquid"`. An app on the default style never needs them, and a new example must not add `material="glass"` just to look finished.

- **`backdrop-filter` + `will-change: transform`**: never combine the two on the same element or an ancestor. It kills the glass blur. `backdrop-filter` is declared in `styles/surface.css` and `styles/materials.css` only: a component sets `data-ca-blur="<role>"` (roles: `ultra-thin`, `thin`, `regular`, `thick`, `chrome`, `mat-thin`, `mat-regular`, `overlay`, `chrome-layer`, `tooltip`, `sheet`; `FloatingLayer` takes it as `blur="overlay"|"tooltip"`), or is a `.ca-surface`, so `html[data-style]` drives every blur. The role rules write `-webkit-backdrop-filter` first. `data-ca-blur-wide-off` drops it from 900px up (an inline layout); `.ca-btn--glass` and `.ca-icon-btn--glass` are the `regular` role through their own class and lose it while disabled. The modal scrim is `dialog.ca-overlay::backdrop` in `surface.css`. New blurred element: add the attribute, never the property; `lint:tokens` rejects the property elsewhere.
- **Blur on an element that holds overlays**: a `backdrop-filter` (like `filter`, `transform`, `contain: paint`) makes its element the containing block of `position: fixed` descendants (#842), so a mobile menu panel inside a glass header collapses to the header box. Headers, top bars and navs that can contain such a panel (`SiteHeader`, `GlassAppBar`) set `data-ca-blur-layer="<role>"` (same roles, in `styles/surface.css`): the blur is a `::before` layer behind the content and the element keeps only its fill and shadow. Never `data-ca-blur`/`.ca-surface` on a header that can contain fixed overlays.
- **`isolation: isolate`**: `backdrop-filter` inside an `isolation: isolate` parent captures the isolated context, not the real backdrop.

---

## Library API (read before writing a component, a demo or a page)

The consumer-facing API (page layouts `AppList`/`AppForm`/`AppSettings`/`PageShell`, `FormSection`, the components by area, optional-peer subpaths, Brazilian form fields, tokens, themes, stores, i18n for apps, the AppShell pattern) is in [docs/library-guide.md](docs/library-guide.md). Read the section your change touches; props and signatures come from the generated skill references and the MCP server, never from memory.

## Editing components: CSS layers, presets, strings

Rules when editing components: (1) new component CSS goes inside `@layer ca.components { ... }` and the `<style>` starts with the full order statement (`@layer ca.reset, ..., ca.components;`), because the first mention of a layer name fixes its priority and a bundler can emit a component chunk before `core.css`; `packages/ui/tests/packaging/component-layer.test.ts` fails otherwise. (2) Inside the layer, `:global(...)` and scoped selectors both work (Svelte keeps the hash class; app rules still win by layer). (3) Avoid `!important` in component CSS: a layered `!important` beats unlayered app CSS (the reverse of normal declarations), so apps could not override it. Same-layer conflicts (error vs focus) are settled by selector order/specificity. Allowed only to beat an inline `style=` the component itself sets (Progress indeterminate width, `.ca-main` spring margin, Shiki inline background) and for `prefers-reduced-motion`; `base.css` focus rules use it on purpose. (4) Unlayered kit CSS is not allowed except `marks.css` and inline brand `<style id="ca-theme">`, which are intentionally app-level.

The built-in presets are generated: edit `packages/ui/src/lib/theme/builtins.ts` and run `bun run --cwd packages/ui themes` (`validate` fails if `styles/presets/*.css` is out of date).

Strings a component shows come from the i18n catalog:

- Catalog: one module per group in `packages/ui/src/lib/i18n/groups/<name>.ts` (e.g. `docs`, `dialog`), each a `defineGroup("docs", { en: {…}, "pt-BR": {…} })`. `en` is the source of truth; `pt-BR` is typed against it (a missing key is a type error). Strings with a value are functions: `notificationBell.label(unread)`. Groups are registered one line each in `groups/index.ts`, which `all.ts` reads (the `Messages` type, `getMessages`, public `useT()`; importing either inside the package fails `lint:ast`); the rune-free `catalog.ts` holds `defineGroup`, `getGroup(group, locale, override?)` and the `registerLocale` registry.
- **A component pays only for its own strings.** The built-in locales travel inside each group and a component imports only the groups it reads, so tree-shaking drops the rest. Never import `all.ts`, `getMessages` or the public `useT()` inside the package: they name every group and ship the whole catalog (`bun run --cwd packages/ui size` fails if Button's bundle contains another component's text).
- New text in a component: add the key to the group's `en` **and** `pt-BR` (new group: new file in `groups/` plus one line in `groups/index.ts`), then in `<script>` `import { group } from "../../i18n/groups/<name>.js"` and call `const t = useMessages(group);` at the top level (or in a `.svelte.ts` helper called at component init; `useMessages` reads Svelte context, so it cannot run in event handlers or module scope). Read `t().group.key` in markup/`$derived`, and use `label ?? t().group.key` when there is a prop. Several groups: `useMessages(a, b)`. Never import a global `t`.
- In DOM tests, call `setLocale("pt-BR")` where the test checks Portuguese text and `setLocale("en")` in `afterEach`; the default is English. SSR tests (`*.ssr.test.ts`) wrap the tree in `I18nProvider`.

---

## Code conventions

- Formatting and lint: oxfmt and oxlint (`bun run lint`, `bun run lint:fix`; configs `.oxfmtrc.json`, `.oxlintrc.json`). Suppress one finding with `// oxlint-disable-next-line <rule> -- reason`; skip formatting one statement with a bare `// oxfmt-ignore` line (a reason on the same line is not recognized: put it on the line above)
- A repo convention that a code pattern can show (no `svelte/store`, no full i18n catalog in the package, no real-timer sleep or browser in a test, temp dirs removed) is an ast-grep rule: one YAML in `scripts/lint/ast-grep/rules/` with a `note` naming the rule it enforces and a test in `scripts/lint/ast-grep/tests/` (`ast-grep new rule` scaffolds both; `bun run lint:ast` scans and runs the tests, `ast-grep test -U` writes snapshots). Silence one hit with `// ast-grep-ignore: <rule-id>` and a reason. oxlint owns generic code quality; never write the same rule in both
- A script a `package.json` exposes declares its arguments with `cli()` (`scripts/lib/cli.ts`) before anything with an effect: `--help` prints the usage and exits 0, an unknown option exits 2 (#2169; `packages/ui/tests/tooling/cli-contract.slow.ts` holds every one to it). The usage lives there, not in a header comment.
- Repo tooling (`scripts/`) starts a command through `scripts/lib/proc.ts` (`run`, `git`, `die`, `lines`): no shell, the same on every OS. Do not add another spawn wrapper to a script.
- Indentation: tabs
- Quotes: double
- Semicolons: always
- `lineWidth`: 100
- No Tailwind: styles via CSS vars and classes
- No MUI in this package: it is pure Svelte on its own primitives layer (`src/lib/primitives`)
- No inline CSS except dynamic CSS custom properties (`style="--bar-w:{pct}%"`)
- A component whose root is one element extends that element's attribute type in `Props`, takes `...rest` in `$props()` and spreads `{...rest}` on the root before its own attributes (#1066); `class` and `style` merge with the component's own, an `aria-describedby` it manages is merged with the caller's. A component without a single root (menu host, fragment, snippet-only) says why in its doc comment.

## Performance (package guards)

- `bun run --cwd packages/ui size` (part of `validate`, 2.4 s) bundles each entry of `packages/ui/scripts/size-entries.ts` with esbuild and compares its gzip size with `packages/ui/size-limit.json`. A limit counts our own code: the Svelte runtime is external everywhere but in `svelte runtime (Divider)`, so a Svelte bump moves that one limit (#2149). Over budget it prints the overshoot in bytes, the heaviest modules and the number a raise needs; `--json` gives the rows, `--total` what a consumer ships with the runtime. The limits only go down: `size:update` lowers them to the measured size plus 5% and records new entries; raising one is the owner's decision, in a commit of its own with the reason.
- `bun run --cwd packages/ui lint:tokens` (part of `validate`) rejects `will-change` in a file that declares `backdrop-filter`, uses `data-ca-blur` or `.ca-surface`; `font-size` < 16px in an input rule (iOS focus zoom); an off-scale width breakpoint. `bun run lint:ast` (ast-grep, in `bun run lint`) rejects `backdrop-filter` (either spelling) outside `styles/surface.css` and `styles/materials.css` (`css-backdrop-owner`), `backdrop-filter` declared before `-webkit-backdrop-filter` (`css-backdrop-order`: Lightning CSS drops the standard one), a literal `100vh|100dvh|100svh|100lvh` (`css-viewport-unit`: use `var(--ca-vh)`), an `all:` declaration in `src/lib` (`css-all-reset`: it erases the focus ring; use the class `ca-x-bare-button`) and a typed on-scale `matchMedia` width (`media-literal`; `bun run lint:ast:fix` rewrites it). It also holds the focus ratchet (#1229): a package rule that draws its own focus edge (`:focus*` with `outline`, `box-shadow` or `border-color`) or an `outline: none` is counted per file against `packages/ui/scripts/focus-ratchet.json`; a new one fails, and a removed one fails until `bun scripts/lint-tokens.ts --update-focus` lowers the ceiling (it never raises it). The ring belongs to `base.css`.
- Focus ratchet (#1464): a ring with a colour of its own is the one ring with a scoped `--ca-edge-focus` (`currentColor`), geometry is `--ca-focus-offset`, a radius or fill that changes on focus goes on the element at rest, and a field takes `data-ca-field-ring` (`components/field-ring.css`). A file that still needs its own focus rule or `outline: none` has an entry in `packages/ui/scripts/focus-ratchet.json` with a `why` (a missing `why` fails `lint:tokens`); `--update-focus` keeps it.
- Ratchets (#1690), one engine (`scripts/lint/ratchet.ts`), in `validate` and CI's lint job: a count per file that only goes down. `bun run lint:size` holds every new source file to the `codeatlas-dx` limits (component 200 lines, module 150, `*.svelte.ts` store 80; tests, harnesses and generated files are not counted). `bun run lint:literals` holds the library and the site to the rule they give apps: no written-out colour, raw px size or rem/em spacing (the `hex`, `px` and `layout-css` rules of `codeatlas-ui lint`); a geometry the token scale lacks is a named `--ca-<component>-<property>` declared once on the component root. A file already over has a ceiling in `scripts/lint/size-ratchet.json` / `scripts/lint/literal-ratchet.json`; a change that lowers a count runs `--update` in the same commit (it never raises one). `bun run lint:dupes` (`validate` only: jscpd takes ~23 s) counts blocks of 9+ lines copied between files or within one (`@jscpd/core`); the docs demos are self-contained copies by design and are not counted. Never raise a ceiling to fit a change: split the file, name the value, or move the copy to one module.
- Content images: `Image` (requires `width`/`height`; `alt=""` requires `decorative`; `priority` only on the LCP image).
- Fonts: `defineTheme({ fonts: { body: { family, src, weight, preload, fallback, fallbackMetrics } } })` generates `@font-face`, the fallback with `size-adjust` and the `<link rel="preload">`. A plain string still works.
