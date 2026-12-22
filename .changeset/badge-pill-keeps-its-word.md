---
"@codeatlasdev/ui": patch
---

The inline `Badge` keeps its word on one line next to a long title: the title wraps instead (#2192). A pill longer than its row still wraps, and its background now grows with it; it kept the fixed height of the corner counter and the second line painted outside.
