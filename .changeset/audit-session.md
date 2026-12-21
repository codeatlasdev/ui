---
"@codeatlasdev/ui": minor
---

`codeatlas-ui audit` and the MCP `audit_screen` can audit routes behind a login (#1852): `--storage-state <file>` starts every page with a saved Playwright session, `--header 'Name: value'` (repeatable) adds a header to every request (a proxy's `X-Forwarded-For`), and `--login <script>` runs a module's default export `async (page, { url })` once, in a context of its own, and every page reuses the session it leaves. `audit_screen` takes the same as `storageState`, `headers` and `login`. A missing storage state file, a header without a colon or a login that throws stops the audit before any route, with the reason (exit 1).
