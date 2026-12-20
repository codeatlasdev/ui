---
"@codeatlasdev/ui": patch
---

The component reference (`components.json`, the skill's `references/components/*.md`, MCP `get_component`) documents a prop of a union-typed component from every shape that accepts it (#1892). `Button`'s `form` was listed as `never` and `type` as a "MIME type hint", both taken from the link shape. Now `form` is `string` with its note ("`id` of the `<form>` this button submits"), and `type` gives both meanings: with `href` a MIME hint, without it the button type (`'button' | 'submit' | 'reset'`).
