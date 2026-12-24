---
"@codeatlasdev/ui": patch
---

Security: `Markdown` could keep a server busy for seconds on one crafted line of a few thousand characters (CWE-1333, versions 5.0.0 to 5.2.0). Reading a text now costs time in proportion to its length. Update if you render Markdown that people or a model wrote, above all on a server. There is nothing to change in your code, and ordinary documents render the same.

Two limits are new: quotes, lists and marks nest up to 32 levels and what lies deeper shows as it was written (thousands of levels used to throw a `RangeError`), and a table adds at most 10,000 empty cells to complete its short rows.

Reported by F1Security Team HLML (@HLMLSAMDO).
