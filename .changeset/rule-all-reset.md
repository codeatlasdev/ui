---
"@codeatlasdev/ui": patch
---

The rules registry has a new rule, `all-reset` (#2134): `all: unset` on a control also erases the core focus ring, so reset only margin, padding, border and background. `getRule("all-reset")`, the MCP `get_rules` tool and the skill's `rules.md` list it. The package's own CSS is now held to it by a lint rule.
