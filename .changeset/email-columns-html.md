---
"@codeatlasdev/ui": minor
---

`EmailBuilder` has `columns`, `container` and `html` blocks and a `variables` prop. Columns stack on a phone; html is rewritten from an allowlist. If your code lists `emailBlocks.types`, it now holds three more. The block list now loads just after the builder mounts (it is not in the server render); a test that reads it waits for it.
