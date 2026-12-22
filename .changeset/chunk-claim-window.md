---
"@codeatlasdev/ui": minor
---

`releaseWatch` and `recoverFromChunkErrors` take `claimWindowMs`: a tab left open across two deploys reloads for a missing chunk both times, and a reload loop stays bounded (#2344).
