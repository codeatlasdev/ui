---
"@codeatlasdev/ui": patch
---

`line-length` no longer reads a card in a list as a narrow paragraph (#2289): text split over several boxes is not judged as too narrow. A real narrow paragraph and the 80-character maximum are reported as before.
