---
"@codeatlasdev/ui": minor
---

`codeatlas-ui audit` and `audit_screen` now report what broke at runtime (#1851). A page whose component threw while it hydrated used to pass when it still rendered. Every visit now listens from before the load and reports two rules. `runtime-error` covers an uncaught exception (an error, with its message and first stack frame) and a `console.error` or `console.warn`. `failed-request` covers a request to the app's own origin that answers 500 or more (an error), or 400 or more or fails on the network (a warning). Allow an expected message with `--runtime-allow <text>` (repeatable) or `runtimeAllow` in `audit_screen`. In `defineAudit`, pass `runtime: runtime({ allow })` from the new `@codeatlasdev/ui/testing/audit/runtime`, which also exports `observeRuntime` for a harness of your own.
