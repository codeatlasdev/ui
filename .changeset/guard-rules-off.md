---
"@codeatlasdev/ui": minor
---

`ui-guard.config.json` takes `"rules": { "<rule>": "off" }` to turn a rule off for the whole app, in `codeatlas-ui lint`, `codeatlas-ui check` and the MCP `check_svelte` (#1888). The case it was written for is a single-language app with no message catalog, which writes `"rules": { "i18n-literal": "off" }` instead of listing the other 25 rules with `--rules` and silently missing every rule a later release adds. Both commands print `off: i18n-literal (rules in ui-guard.config.json)`. An unknown rule, or a value other than `"off"`, stops the run and names the key. `check --help` points to the rule ids.
