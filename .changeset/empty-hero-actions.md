---
"@codeatlasdev/ui": patch
---

`EmptyState variant="hero"` keeps its actions at their own width in a page or card column; they stack full-width only in a phone-wide slot (content box under 400px, was 600px, which caught every column under ~648px and turned a one-word action into a 360px bar) (#1338).
