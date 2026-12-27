---
"@codeatlasdev/ui": minor
---

`AppSettings` takes `scroll="page" | "self"`, so an embedded one inside a fixed-height column can scroll (#3079). The default does not change. Development builds warn when an embedded one is cut by its host.

Behaviour change: `codeatlas-ui audit` now runs `unreachable-content` on every page (it fails a run only with `--strict` or when named, until 6.0).

Migration: v5-appsettings-scroll
