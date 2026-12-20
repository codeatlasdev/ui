---
"@codeatlasdev/ui": patch
---

Prose: short inline code no longer breaks mid-word in a table cell, a grid track or a flex item (#1791). `overflow-wrap: anywhere` let the layout squeeze a chip down to one character: `share_own_pack` beside other text in a flex row broke over four lines at 42 px. `break-word` still breaks a token wider than its column, inside its chip, but keeps a short token at its own width. Inline code is also never hyphenated, and a line that holds a chip is no taller than the others.
