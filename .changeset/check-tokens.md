---
"@codeatlasdev/ui": minor
---

A token set an app applies at runtime can be checked for contrast (#1799). `checkTokens(vars)` lays a `colorScheme.setTokens` map over the default preset in light and dark and reports the pairs under WCAG AA, as `presetContrastIssues` does for a theme. It judges the roles the map sets, and every role when the map sets a surface. `codeatlas-ui theme check --tokens <json>` runs it on a file. When the theme module cannot load outside a bundler (a rune or a `$lib` import), `theme check` now names the import that failed and points to `--tokens`.
