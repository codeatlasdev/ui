---
"@codeatlasdev/ui": minor
---

`MessageBubble` reads its width cap from `--ca-bubble-max` (default `min(78%, 36rem)`). A layout that wraps each bubble in a `fit-content` box sets a length on any ancestor, so a long message wraps at it and a short one stays a short bubble (#1834).
