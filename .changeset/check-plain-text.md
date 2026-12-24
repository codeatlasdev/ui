---
"@codeatlasdev/ui": patch
---

`codeatlas-ui check` no longer reports literal text (`i18n-literal`) in an app with no translations. Add `"rules": { "i18n-literal": "on" }` to `ui-guard.config.json` to keep it on (#2797).
