---
"@codeatlasdev/ui": patch
---

Promises the package started and left unhandled are now handled explicitly (#1916). In dev, the audit overlay's status line shows why a run failed instead of keeping the last sentence, and the `/__ca/audit` endpoint answers 500 on an error instead of leaving the request open. `copy`, `heartbeat`, `serveLayout` (canvas layout worker) and the event stream's retry no longer pass an async function where a plain callback is expected. Lint now runs oxlint's type-aware `no-floating-promises` and `no-misused-promises`, so a new one fails the build.
