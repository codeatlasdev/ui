---
"@codeatlasdev/ui": minor
---

The agent hooks now hold the second half of the definition of done, `audit_screen` (#1810). Before the agent stops, a tree the static check passes is audited in a browser: the routes the changes touch (at most 3) on the dev server Atlas runs for the app, at 390 and 1280 px in light. An error finding or a route that does not render sends the agent back within the same 3 rounds; with no dev server, no Playwright or a run over 40 s the hook only says why it skipped, and a set of changes that passed is not audited again. It is opt-in: it runs only with `"stopAudit": true` in `ui-guard.config.json`.

- `codeatlas-ui audit [url] [routes...]` and the MCP `audit_screen` take no URL in an Atlas project: the running service whose folder is the app's (`dir`, `cwd` or `cd <path> &&` in `atlas.yaml`), on its port, or a message that says what was tried and how to start it.
- `codeatlas-ui routes [--changed] [--json]` prints the routes of the app, or the ones the changes since git `HEAD` touch: SvelteKit pages and layouts, Astro pages, and the pages a component reaches through relative, `$lib/` and `#lib/` imports; a route with a parameter is left out with a note.
- The session-start message names the dev server, or says why there is none, and mentions the stop audit only when it is on.
