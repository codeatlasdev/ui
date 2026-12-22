---
"@codeatlasdev/ui": patch
---

`SimpleTable responsive="cards"`: a cell that mixes text and inline elements ("Use `gap`, not `margin`.") is one flow under its caption on a phone. Each piece used to be a grid item of its own, so the text ran past the card and identifiers broke one letter per line (#2252). The table marks such a cell `data-cell="flow"` after hydration; write it yourself in a page with no JavaScript.
