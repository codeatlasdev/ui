---
"@codeatlasdev/ui": minor
---

`@codeatlasdev/ui/testing/audit/node` (Node only): `defineAudit` (generates the Playwright config, the spec per scene, shards by `AUDIT_SHARD`, `expected-scenes.json` and `report.{json,md}`; `AUDIT_PROJECTS`, `AUDIT_ONLY`, `AUDIT_SLOW_API`, explicit `BASE_URL`). `@codeatlasdev/ui/testing/audit` (no Node builtin, browser-safe): the verdict of a release audit (`auditVerdict`, `auditVisit`, `discover`, `formatReport`: fails on a missing visit, a detector that threw or a failed discovery; narrow exceptions with a ceiling, an issue and an expired report), the slow-API mode (`slowApi`, deterministic 300 to 1500 ms per URL), `requireBaseUrl` and `clientHeaders`, the calibrated detectors as pure functions (`themeFlashFindings` against the `html` background at first paint, `focusFindings` ignoring the parked skip link, `clsFindings`), and `reloadStability`: reload scrolled to N px, fail on layout shift or a frame that changes more than 0.5% of the pixels.
