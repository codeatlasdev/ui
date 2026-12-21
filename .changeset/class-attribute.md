---
"@codeatlasdev/ui": patch
---

The components use the `class` attribute with an object or array instead of `class:` directives, which Svelte 5.62 deprecates (#1914). The rendered classes are the same; only their order inside the attribute can differ.
