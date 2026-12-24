# Contributing to @codeatlasdev/ui

Thanks for taking the time to contribute. This is a Svelte 5 UI library. Every improvement is welcome: bug fixes, new components, docs, and ideas.

## Start here

Came from the banner on the Issues tab? Find what you want to do:

| You want to | Where |
|---|---|
| Report a bug | The [bug report form](https://github.com/codeatlasdev/ui/issues/new?template=bug_report.yml): your `@codeatlasdev/ui` version, browser or device, and the smallest snippet that reproduces it. |
| Report what your AI agent hit while building with the library | Let the agent file it with the `report_issue` tool of `ca-ui-mcp`; it drafts a sanitized report ([how it works](https://ui.codeatlas.com.br/docs/getting-started/reporting/)). |
| Propose a component or a change | The [feature request form](https://github.com/codeatlasdev/ui/issues/new?template=feature_request.yml). Describe the screen or use case first; we agree on the API before anyone writes code. |
| Ask a question | [Discussions](https://github.com/codeatlasdev/ui/discussions). |
| Report a vulnerability | Privately, as [SECURITY.md](./SECURITY.md) explains. Never in a public issue. |
| Make your first contribution | Pick a [good first issue](https://github.com/codeatlasdev/ui/contribute): small, scoped, and it says where to look and what done means. Then follow [Working on an issue](#working-on-an-issue). |

## Code of Conduct

By participating you agree to abide by our [Code of Conduct](./CODE_OF_CONDUCT.md). Please read it before contributing.

## Stack

| Tool | Role |
|---|---|
| [Bun](https://bun.sh) | Package manager + monorepo runner |
| [Svelte 5](https://svelte.dev) | Component authoring (runes mode only) |
| `src/lib/primitives` | Own headless layer (WAI-ARIA APG, native elements first); `@floating-ui/dom` and `@internationalized/date` are the only behavior deps |
| [oxlint](https://oxc.rs/docs/guide/usage/linter) + [oxfmt](https://oxc.rs/docs/guide/usage/formatter) | Linting + formatting |
| [Changesets](https://github.com/changesets/changesets) | Versioning + changelog |

## Setup

```bash
git clone https://github.com/codeatlasdev/ui.git
cd ui
bun install

# Install, build the package, then run the package watcher and the docs site at http://localhost:4321
bun dev
```

`bun dev` runs `bun install` and the package build first (both under a second when nothing changed), then `svelte-package --watch --preserve-output` and Astro. The site consumes `@codeatlasdev/ui` from `packages/ui/dist`, so library edits reach the running site. The site listens on 4321, plus the port offset Atlas gives a worktree (`ATLAS_PORT_OFFSET`).

### Dev environment with Atlas

[Atlas](https://atlas.codeatlas.com.br/) runs the same thing from `atlas.yaml`, adds health and memory watching, and gives agents the running project over MCP. Run `atlas dev` in a terminal (agents never start or stop it themselves):

| Key | Does |
|---|---|
| `w` | Opens the site in the browser. |
| `c` | `bun run check`: package build check, `bun --check`, `svelte-check`, `astro check`. |
| `u` | `bun run test`. |
| `a` | `bun run test:dom`: component tests on happy-dom (`*.dom.test.ts`). |
| `b` / `B` | Build the package / the site. |
| `l` | `bun run validate`: themes, token lint, oxlint + oxfmt, unit tests, types, build and size (part of the land gate). |
| `x` | `codeatlas-ui audit` on the running site: the library's own detectors at 320 to 1280 px, light and dark. |
| `d` | `codeatlas-ui doctor --agents`: which coding agents are wired, and what is stale. |

Every action that builds or tests goes through Atlas's machine-wide heavy queue, so two worktrees never run two suites at once. A worktree that Atlas creates installs and builds on its own (`worktree.setup`) and gets its own port (4421, 4521, ...): `scripts/workflow/dev.ts` adds `ATLAS_PORT_OFFSET` to 4321, the same port Atlas probes. The `atlas_affected` MCP tool answers "what does this change affect?" with `scripts/workflow/affected.ts`, so an agent runs those tests and routes instead of the whole suite. Changes to `atlas.yaml` need a restart of `atlas dev` (`q`, then `atlas dev`).

## Project structure

```
packages/ui/src/lib/
├── components/   # UI components (Button, Card, Dialog, …)
├── charts/       # ECharts wrappers (LineChart, BarChart, …)
├── stores/       # Shared reactive stores
├── tokens/       # Design token helpers
├── styles/       # Global CSS, token definitions, themes
├── utils/        # Pure utility functions
├── actions/      # Svelte actions
├── kit/          # SvelteKit helpers (theme handle, error handler, page title, breadcrumbs)
└── integrations/ # build-time code: vite.ts (@codeatlasdev/ui/vite), astro/ (@codeatlasdev/ui/astro), head/ (theme and first-paint <head> helpers), brand.ts, optional peers

site/             # Astro site: landing, docs (MDX + Svelte demo islands), templates
├── src/content/docs/<group>/<slug>.mdx   # one page per component or guide
├── src/demos/<group>/<slug>/*.svelte     # demo islands, shown with their source
└── src/templates/                        # full-app templates (/templates/)
```

## Working on an issue

One issue, one worktree, one branch, one draft PR. Claim the issue before you write code, so nobody duplicates it:

```bash
bun run issue:status        # open issues, who is on them, linked PRs
bun run issue:start 47      # claim #47 and set everything up
cd ../ui-worktrees/47-...   # work there; your main checkout stays untouched
```

`issue:start` creates the worktree in `../ui-worktrees/<n>-<slug>` on `fix/<n>-<slug>` (or `feat/` for enhancements) from `origin/main`, installs dependencies, opens a **draft PR** with `Closes #<n>`, labels the issue `in progress`, assigns you and comments the PR link on the issue. If someone else is assigned, or the issue already has an open PR, it stops and names it: talk on the issue or the PR first. No write access? See [From a fork](#from-a-fork).

Then, in the worktree (use paths inside it; your editor or agent must not edit the main checkout):

1. **Understand and reproduce.** Write the regression test first and run it: it must fail on the current code. Paste that output in the PR.
2. **Fix** the root cause until the test passes. No workarounds for a symptom. Run every test you added or changed.
3. **Before review:** `bun run test` (every unit, DOM and SSR test, ~6 s), a changeset if the package changes, docs if behavior changed. A component test (props, state, roles, names, keyboard handlers, axe) goes in `<Name>.dom.test.ts` and runs with `bun run test:dom` (~1 s). There are no browser tests in 5.x (#1769): a layout, overlay, pointer or visual change is checked by hand in a real browser on the running site, with a screenshot in the PR. You do not need to run `bun run validate` locally: CI checks the PR in at most 30 s, and the maintainer's land gate runs `validate` on the rebased tree. Never bypass the pre-push hook (`--no-verify`, `LEFTHOOK=0`): it takes under a second; a gate that fails only under load is a bug; open an issue for it.
4. **Landing (maintainers):** `bun run issue:land 47` waits until the machine is free (load under 3/4 of the cores, at most 15 minutes: timing tests fail under load), rebases on `main`, rebuilds generated files (lockfile, the skill's references, components.json), runs `bun run validate` (a failure ends with the command that reruns each failed step), pushes and squash-merges. GitHub closes the issue through `Closes #47`; the script then runs `issue:done` (worktree, branch and `in progress` label cleanup). Every workflow command runs on Bun: the same on Windows, macOS and Linux (the release smoke test alone runs under Node, as a consumer would).

### From a fork

You do not need write access. Fork once, then use the same commands:

```bash
gh repo clone codeatlasdev/ui && cd ui
gh repo fork --remote --remote-name fork
bun install
bun run issue:start 47 --dry-run   # shows where it will push; changes nothing
bun run issue:start 47
```

`issue:start` pushes your branch to the fork and opens the draft PR against `codeatlasdev/ui`. A clone of your fork (`origin` is the fork) works too. Labels and assignees need write access, so a maintainer sets them; your comment on the issue still says you are working on it. A maintainer lands the PR.

### Why the workflow is shaped this way

| Choice | Reason |
|---|---|
| Small PRs, one issue each, landed within hours | DORA finds working in small batches predicts delivery performance and amplifies the gains of AI-assisted coding, and calls large AI-generated changes hard to review and integrate ([DORA, small batches](https://dora.dev/capabilities/working-in-small-batches/)) |
| Checks ordered by feedback time: diff-only on push, a 30-second CI without a browser on the PR, `validate` at land, browser suites at release | the same source names fast feedback as the reason small batches work; a 10-minute local `validate` on every push (Windows with Defender, #1324) was paid again at land, and a land gate with every component test in Chromium took up to 4 minutes (#1354) |
| `AGENTS.md` starts with instructions and keeps contracts, not a tour | context files: instructions are followed, overviews raise cost by over 20% without raising success ([Gloaguen et al., 2026](https://arxiv.org/abs/2602.11988)); a context file was associated with 28.6% lower median agent runtime at comparable completion ([Lulla et al., 2026](https://arxiv.org/abs/2601.20404)) |
| Parallel work only on disjoint files | two PRs editing the same file conflict at rebase and re-run the gate; `issue:triage` links related issues so they go in one queue |
| No `sh` in the tooling | 12 issues titled "Windows" between 2026-10-14 and 2026-11-15, mostly tooling portability bugs (path separators, `PATH` joined with `:`, `sh`-only scripts, cold-start timeouts) |

Issues filed by an AI agent through the `report_issue` MCP tool use the **AI report** form (`ai-report` label) and are sanitized before posting (no project names, paths, URLs, env, secrets or data). Treat them like any bug report; when you close one, `bunx @codeatlasdev/ui workarounds` is how its reporter finds the workaround to remove. See [Reporting problems](https://ui.codeatlas.com.br/docs/getting-started/reporting/).

If you find the issue is already fixed or obsolete, prove it with a test that passes on `main`, comment that evidence on the issue and close it.

## Adding a component

1. Create `packages/ui/src/lib/components/<ComponentName>/<ComponentName>.svelte` using Svelte 5 runes mode.
2. Export it from `packages/ui/src/lib/index.ts`.
3. Add demos under `site/src/demos/<group>/<component-name>/` (one small Svelte file each) and a page `site/src/content/docs/<group>/<component-name>.mdx` with `title`, `description` and `group` frontmatter. Copy `site/src/content/docs/inputs/button.mdx`: `<Demo src={...?raw}>` shows each demo with its code, `<Props rows={...} />` documents the props. The sidebar, search, `llms.txt` and sitemap pick the page up automatically.
4. Interactive demos need `client:visible`; static ones render without JavaScript.
5. Run `bun dev` and check the page at desktop and phone widths.

## Code style

- **Formatter / linter:** oxfmt formats `*.{ts,js,json}` and oxlint lints `*.{ts,js}` plus the `<script>` of `.svelte` and `.astro` files (svelte-check owns templates). Run `bun run lint` to check and `bun run lint:fix` to auto-fix.
- **Svelte 5 runes only:** Use `$state`, `$derived`, `$effect`, `$props`. Do not use legacy `export let`, stores-as-props, or the Options API.
- **CSS custom properties:** All design values come from `--ca-*` tokens. Do not hardcode colors, radii, or spacing.
- **No Tailwind:** Utility classes are not used anywhere in this project.
- **Forward attributes:** a single-element root extends the element's attribute type, collects `...rest` and spreads it on the root before its own attributes (`<Badge data-testid="x">` must reach the DOM); `class` and `style` merge. No single root: list it with the reason in `NO_REST` of `components/RestContract.svelte.test.ts`.

## Before submitting a PR

**Test first.** A bug fix starts with a regression test that reproduces the problem: run it, watch it fail on the current code, then fix until it passes, and put that fail-before/pass-after evidence in the PR. Tests prove behavior; tests that only pad coverage (wiring, copies, mock echoes, incidental defaults) are rejected.

> **No browser tests in 5.x (#1354, #1769).** CI (`.github/workflows/ci.yml`) runs on every PR and every push to `main`: oxlint + oxfmt, token lint, themes, svelte-check, every unit test (6 shards), the DOM tests, gitleaks. Each job's work has a 30 s budget that fails the job when exceeded; no job starts a browser or builds the package. A PR is merged after `bun run validate` (build, size budget, `bun --check`, astro check, the unit tests that read `dist/`) passes on a tree rebased onto the latest `main` (`bun run issue:land`). A release runs `bun run test:full` (cold builds, unit, DOM, SSR and fixture tests). PR titles are checked (`pr-title.yml`).

While you work:

```bash
bun run test          # every unit, DOM and server-render test (~6 s)
bun run test Dialog   # only the tests whose path has "Dialog" (or a file, or a folder), each with the flags it needs
bun run test:dom      # component tests on happy-dom, no browser (`*.dom.test.ts`, ~1 s)
bun run test:full     # what a release runs: cold package and site builds, unit, DOM, SSR and fixture tests
bun run validate      # generated themes, bun --check + svelte-check + astro check, oxlint + oxfmt, unit tests, build, size budget
```

Unit tests run on `bun test` (`bunfig.toml` points it at `packages/ui/tests`); component tests run on happy-dom (`bun run test:dom`) and server-render tests on `bun test` with a server-side Svelte loader (`bun run test --layer=ssr`). Type checking is split by who understands the files: `bun --check` (the native checker, config in the root `tsconfig.json`) covers scripts and unit tests, `svelte-check` covers `packages/ui` and `astro check` covers `site`. Bun >= 1.5.0 and Node >= 22.17 are required.

`validate` and `test:full` run through `scripts/test/test-run.ts`, which enforces a time budget per command: `validate` 90 s, `test:full` 300 s. A run over budget fails and prints its 10 slowest test files (on an oversubscribed machine the verdict is advisory, see AGENTS.md).

Git hooks (lefthook, installed by `bun install`): pre-commit lints (oxlint) and formats (oxfmt) staged files, commit-msg checks the message, pre-push runs oxlint + oxfmt --check on the files changed since `origin/main` plus the unit tests they reach (under a second; `CA_PREPUSH=full git push` runs the full `validate`).

Fix any errors before opening a pull request. PRs with failing checks will not be merged.

## Dependencies

`bun run deps` lists every dependency that is behind npm `latest` and what stops it: `ready` (install it now), `aging` (younger than the 3 days of `minimumReleaseAge` in `bunfig.toml`, with the date it clears) or `held` (`scripts/deps/holds.ts` says why; `.github/dependabot.yml` ignores the same ones). `bun run deps --write` bumps the ready ones, `--json` prints every row. Do not trust `bun outdated` alone: it hides a version the age guard blocks. `bun run deps --write --no-wait` also takes the aging ones; skipping the wait is the owner's decision.

## Commit style

This project uses [Conventional Commits v1.0.0](https://www.conventionalcommits.org/en/v1.0.0/), checked by the commit-msg hook. Allowed types: `feat` `fix` `docs` `style` `refactor` `perf` `test` `build` `ci` `chore` `revert`, optional `(scope)`, `!` for breaking changes, a subject of at most 72 characters. PRs are squash-merged and the PR title becomes the commit on `main`, so CI checks PR titles with the same rules.

```
feat: add GlassChip component
fix: correct backdrop-filter on Safari 17
docs: update contributing guide
chore: bump @floating-ui/dom to 1.8.0
refactor: extract chart palette helpers
```

Use the imperative mood in the subject line. Keep it under 72 characters.

## Release flow

Publishing happens only in CI (`.github/workflows/release.yml`), triggered by a version tag. Nobody publishes from a laptop.

1. Every PR that changes the published package adds a changeset: `bun changeset`, pick the bump, write the user-facing note. A `major` changeset also adds the breaking change to `packages/ui/migrations/<major>.json` (before, after, why, `codemod: yes|partial|no`) and cites it with a `Migration: <id>` line; `bun run validate` fails without it. Regenerate `MIGRATION.md` with `bun run --cwd packages/ui manifest -- --skill`. A removal needs one release of a `devWarn` that names the migration id first.
2. When it's time to ship, a maintainer runs `bun run release` on an up-to-date, clean `main` (`--dry-run` first to see what goes out). It applies the pending changesets (version + CHANGELOG), commits `chore(release): @codeatlasdev/ui@X.Y.Z`, tags it, pushes `main` and the tag atomically and watches the run.
3. The tag starts the Release workflow: `scripts/release/release-meta.ts` checks the tag against the package version, `bun run validate` and the tarball smoke test run on the tagged commit (it does not depend on CI), then it publishes to npm with [provenance](https://docs.npmjs.com/generating-provenance-statements) through Trusted Publishing (OIDC, no npm token), creates the GitHub Release from the CHANGELOG and deploys the docs to ui.codeatlas.com.br.

The docs site shows releases without a redeploy: `/changelog/` is rendered at the edge by Cloudflare Pages Functions (`site/functions/`), which read the GitHub Releases of `codeatlasdev/ui` (cached about a minute, last good copy kept if GitHub is down). The page, `/changelog.json` and the Atom feed `/changelog/feed.xml` share that source. The build also renders `packages/ui/CHANGELOG.md` into the page as the fallback. Optional: set a `GITHUB_TOKEN` secret on the Pages project to lift the 60 requests/hour unauthenticated API limit; the cache keeps a single deployment far below it. Local check: `bun run build && cd site && bunx wrangler pages dev dist`.

**Release posts.** Each release can have a long-form post at `/changelog/<version>/`, written before the tag is cut. The post is `site/src/content/changelog/<version>.mdx` (the file name is the URL and never changes): frontmatter (`version`, `date`, `headline`, `lede`, `hero`, `highlights`, `headlineNumbers`, `behaviour`, `description`), then one `<Section id n title>` per highlight with its narrative, a `<Live>` island of the real component, a `<Compare>` where behaviour changed, the code to use it, a `<Fig id>` diagram from `site/src/components/changelog/scenes/` and a `<Bench>` for measured numbers. A number is published only with the conditions it was taken under (`<Bench conditions>` and `headlineNumbers[].note` are required and checked), and every claim comes from the record: the changesets, `git log`, the pull request that measured it. Live examples live in `site/src/demos-changelog/<version>/` and import only the public API. The full list of changes is generated, never typed: `bun site/scripts/changelog-data.ts <version>` writes `site/src/data/changelog/<version>.json` from the commits since the previous tag (kind, area, pull request, issue); a pull request filed under the wrong area gets a row in `AREA_OVERRIDES` (`site/src/lib/changelog/model.ts`). A version with no post still renders from that data and `packages/ui/CHANGELOG.md`. Agents get the same release as `/llms/changelog/<version>.txt` and the MCP tool `get_release`; `/changelog.json` and the feed carry the full post (`dist/changelog/posts.json`, written at build).

`bun run release --next` publishes `main` as `X.Y.Z-next.<time>` on the `next` dist-tag, so an app can take a merged fix before the release. It goes through the same Verify and npm steps of the Release workflow, and makes no commit, tag, GitHub Release or docs deploy.

Prereleases: `bunx changeset pre enter beta`, commit `.changeset/pre.json`, then `bun run release` → `X.Y.Z-beta.N` on the `beta` dist-tag (never `latest`), docs at beta.codeatlas-ui.pages.dev. `bunx changeset pre exit` before the next stable.

A failed or half-finished release is re-run for the same tag with `bun run release --publish @codeatlasdev/ui@X.Y.Z`; steps already done (npm version, GitHub Release) are skipped.

`bun run release:check` runs the local gate: lint, type check, build, tarball smoke test (packs the library into a fresh SvelteKit app and builds it) and `changeset status`.

**Audit the site before you publish it.** `bun run --cwd site build`, then `bun run audit:site`. It runs the library's own audit on the home page, every template and a few docs pages at 320, 390 and 1280 px, light and dark, and exits 1 on a page with an error. It opens a browser (the Chrome you have installed), so it is for your machine, not for CI or a gate.

## Thank you

Every contribution matters, whether it's a typo fix, a new component, or a performance improvement. We appreciate it.
