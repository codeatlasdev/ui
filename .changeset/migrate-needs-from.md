---
"@codeatlasdev/ui": patch
---

`codeatlas-ui migrate` no longer runs without `--from`: bare, it rewrote a valid 5.x `gap={2}` to `gap="0.5"`. Pass the version your code was written for, such as `--from 4` (#2833).
