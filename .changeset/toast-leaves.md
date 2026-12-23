---
"@codeatlasdev/ui": minor
---

A toast that goes fades out, and the ones around it glide to their new place (#2652). It vanished in one frame and the stack jumped by its height, whether it was closed, ran out or was pushed out by a newer one. The leaving toast takes no clicks; under reduced motion it only fades.
