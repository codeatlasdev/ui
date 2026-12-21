---
"@codeatlasdev/ui": patch
---

The component references for agents (`get_component` in the MCP and the skill's `references/components/<Name>.md`) print the "Also accepts" line of a component on one line (#2102). Before, a base type the formatter wrapped (as in `Checkbox` and `Canvas`) came out over several lines, with a `|` at the start of each. A component whose `Props` is an alias of a shared interface (the `/kit` `NavigationProgress`) now lists that interface's props instead of only its name.
