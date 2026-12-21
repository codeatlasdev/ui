---
"@codeatlasdev/ui": minor
---

`ui-guard.config.json` takes the app's own size scale (#1797): `"scale": { "font-size": [11, 12, 13], "border-width": [0.5] }` lists, per CSS property, the px values the app may write. `lint`, `check` and the MCP `check_svelte` then pass those values and report any other raw px, in either profile: the `native` profile keeps `literal-size` on when a scale is declared, instead of turning it off. A scale that is not numbers per property stops the run with the expected shape.
