---
"@codeatlasdev/ui": patch
---

`"rules"` in `ui-guard.config.json` also takes the id `codeatlas-ui check` prints for a lint rule (`"literal-color": "off"` turns off `hex`), so an app can turn off the rule it saw in the report (#2013). `check` reads the app's `--ca-*` declarations only when a file uses a name the library does not define, and once per run, so the per-edit hook no longer reads the whole project.
