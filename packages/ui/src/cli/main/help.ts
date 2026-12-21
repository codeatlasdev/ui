// The help text `codeatlas-ui` prints for no command, --help or an unknown one. tests/docs-commands.test.ts reads the
// command list from it: a command the docs show must be listed here.
export const HELP = `codeatlas-ui <command>

  init     Wire @codeatlasdev/ui into a SvelteKit or Astro project (--agents: also the hooks, MCP server, skills and AGENTS.md block of your coding agents)
  migrate  Rewrite code for renamed APIs and report what is left, per major (--from 2 --to 4; see MIGRATION.md)
  compare  compare <urlA> <urlB>: diff boxes, computed styles and pixels of the same elements at 390 and 1280px, sorted by deviation
  migrate-react  List the shadcn/Radix/Base UI/MUI imports of a React app with their replacement; fix React props in ported .svelte files
  lint     UI guard for the app: no hex colors or raw px, no inline styles, no :global(.ca-*) outside ui-guard.config.json, no literal text in templates, no word from its forbiddenTerms in template text (whole word, any case), no hard navigation (location.href = "/x", also in .ts/.js) to a route outside its reloadRoutes, and the layout rules (off-scale spacing and breakpoints, magic vh offsets, rows that cannot shrink, nested surfaces) and the mobile ones (a height in 100vh instead of var(--ca-vh), a fixed box offset from the bottom by a literal length, a fixed bottom bar without var(--ca-safe-bottom)), and native-control (a raw <select> or <input type=time|date|number|range|checkbox|radio|color> where the kit has a component); --rules a,b picks, bare --rules lists
  check    Static check of .svelte files against the library, no browser: unknown components and props (with the nearest real name), deep imports, parts that are not stable, plus the lint rules (ids: codeatlas-ui lint --rules; turn one off for the app with "rules": { "<id>": "off" } in ui-guard.config.json); exit 0 clean, 2 findings, 1 could not check (--changed: files changed since HEAD; --emit <agent>: a hook envelope with only the findings new since --baseline)
  doctor   Check peers, theme wiring, viewport meta, root font size and markers; one-line fixes (--fix applies the safe ones); --agents: which coding agents are set up, at which version, and what is stale
  tokens   tokens import <css|json>: turn your design tokens into theme.ts, alpha flattened and every low-contrast pair listed; tokens export --format dart: the theme and the brand as Dart for Flutter (--check fails when the file is out of date)
  theme    theme check: the build's contrast check on src/lib/theme.ts (--theme <file>) or on runtime tokens (--tokens <json>), exit 1 on a pair under WCAG AA
  brand    Render the brand icons and src/generated/brand.ts without a Vite run (type-check jobs)
  workarounds  List the ca-ui-workaround(#n) markers in src and which issues are closed, and the pending ones (ca-ui-workaround(pending: reason), no issue yet); flag .ca-* selectors that target non-stable parts (read-only)
  routes   The routes of the app (pages, layouts, the pages a component reaches through imports); --changed: only those the changes since git HEAD touch, --json: { routes, notes }
  audit    audit [url] [routes...] (no url in an Atlas project: the dev server Atlas runs for the app): render each route at 320 (reflow), 360, 390, 768 and 1280 px in light and dark, scroll to the end, run every detector and print the findings with their rule's Check, Why and Fix (exit 0 clean, 2 findings, 1 a route did not render); needs playwright and a Chromium. audit compare <a> <b> [--json]: two runs' report.json per rule and per scene, the rules that fire more first (exit 2 when one does)
  pick     Open the gallery, pick numbered demos, print their ids (e.g. #012 #045) for your AI

Options:
  --write      create the missing files and apply the proposed changes (without it init only reports)
  --strict     migrate: exit 1 when a usage not acknowledged was left for you to finish; workarounds: exit 1 when a selector targets a non-stable part or a marker is pending
  --ack <ids>  migrate: entries you reviewed (v5-segmented-sizing-auto,…), recorded in .codeatlas/migrations-ack.json and left out of later runs
  --pending    workarounds: list only the pending markers (file:line and reason), offline
  --selector <l>  compare: CSS selectors, comma separated (default: every [data-testid])
  --viewport <l>  compare: widths, comma separated (default: 390,1280)
  --props <l>  compare: computed style properties, camelCase (default: weight, size, color, padding, margin, radius, gap)
  --tolerance <px>  compare: ignore box differences up to this many px (default: 0.5)
  --map <f>    tokens import: JSON of role -> token name (default: the shadcn names)
  --with <l>   init: also write lint, e2e and/or pwa (manifest, service worker, offline, robots, sitemap) (comma separated)
  --force      tokens import: overwrite --out
  --check      tokens export: write nothing, exit 1 when --out is missing or out of date
  --changed    check: the files changed against git HEAD plus the untracked ones
  --emit <a>   check: print the hook envelope of an agent (claude, codex, cursor, gemini, copilot, omp; add -stop for its before-it-stops hook, -start for its session-start hook) and exit 0
  --baseline   check: record the findings the project has now in .codeatlas/check-baseline.json; --emit then lists only new ones
  --agents [l] init: wire these coding agents (claude, codex, omp, cursor, gemini, copilot, opencode; auto or no list: the ones found); doctor: report them
  --format <f> check: text (default), json or agent; tokens export: dart (the only one)
  --fix        doctor: apply the safe fixes (TODO(lib#n) to ca-ui-workaround(#n))
  --dir <p>    project directory (init, brand, doctor; default: cwd)
  --profile <p>  lint, check, doctor: web (default) or native, a desktop or embedded window (Tauri, Electron): drops the phone-browser rules (raw px, 100vh, safe areas, viewport meta, root font size); wins over "profile" in ui-guard.config.json
  --url <u>    pick: gallery page to open (default: https://ui.codeatlas.com.br/gallery/)
  --timeout <s>  pick: give up after this many seconds (default: 600); audit: one page load (default: 30)
  --viewports <l>  audit: widths, comma separated (default: 360,390,768,1280; 320 always runs the reflow check)
  --schemes <l>  audit: light, dark or both (default: both)
  --format <f> audit: text (default), json or sarif (2.1.0); --json and --sarif are the short forms
  --baseline <f>  audit: write the findings to this file when it does not exist; later runs mark the findings it lacks NEW and exit 2 only for those
  --no-tap     audit: do not activate buttons to check that focus stays on them
  --storage-state <f>  audit: a Playwright storage state every page starts with (a signed-in session)
  --header <h>  audit: 'Name: value', an extra header on every request; repeat it for more
  --login <f>  audit: a module whose default export async (page, { url }) signs in once before the routes
  --detectors <l>  audit: the opt-in detectors to run as well (unreachable-content, painted-over, focus-return, scroll-jank)
  --runtime-allow <t>  audit: do not report a runtime error, console message or failed request whose message contains this text; repeat it for more
  --out <dir>  audit: screenshots (top and end of each route, width and scheme) and report.json (default: .cache/codeatlas-ui-audit)

tokens export options: --theme <file exporting theme> (default src/lib/theme.ts) --brand <file exporting brand, a defineBrand input> --out <file> (default lib/ca_theme.dart)

brand options (same as caBrandPlugin): --theme <file exporting theme> --mark <svg>
  --out <dir> --base <url> --manifest <file> --name <text> --short-name <text>
`;
