---
"@codeatlasdev/ui": patch
---

The list recipe (`AppList` + `SimpleTable responsive="cards"`) is clean on a phone (#1632). `SimpleTable` cards mode really hides the header row below 600 px (its rule sat in a lower layer than the sticky `thead` and lost, so the "hidden" header kept its height and its 700 px of width, which pushed the table past the right edge); a chips cell reserves its caption line before the caption arrives, so the cards below do not move after hydration; table cells use tabular digits. The `AppList` toolbar and `FilterGroup` wrap inside the gutter instead of scrolling a button past the edge.
