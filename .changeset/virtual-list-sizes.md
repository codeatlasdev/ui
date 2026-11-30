---
"@codeatlasdev/ui": minor
---

`VirtualList`: `estimateSize` takes a function per row, `initialSizes` and `onsizes` keep the measured heights across mounts, and rows of the overscan measured at mount now count at once instead of when they cross the viewport edge mid-gesture. With right estimates a 6000px scroll moves 6000px and the content height does not change (#1046).
