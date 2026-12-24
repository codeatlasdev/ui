---
"@codeatlasdev/ui": patch
---

Security: `Markdown` could keep a server busy for seconds on one crafted line of a few thousand characters (CWE-1333, versions 5.0.0 to 5.2.0). Reading a text now costs time in proportion to its length. Update if you render Markdown that people or a model wrote, above all on a server. There is nothing to change in your code, and ordinary documents render the same.

Three limits are new. Quotes, lists and marks nest up to 32 levels, and what lies deeper shows as it was written (thousands of levels used to throw a `RangeError`). A table fills its short rows with at most as many empty cells as it has characters. In a text with more than 500 code blocks they show without colours and copy button.

Reported by F1Security Team HLML (@HLMLSAMDO).
