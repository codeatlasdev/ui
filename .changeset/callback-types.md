---
"@codeatlasdev/ui": patch
---

`AlertDialog` takes an `onconfirm` that returns anything (`() => mutation.mutateAsync(id)`); only an exact `false` keeps it open (#2432). `createEventStream` takes any `fetch`-shaped function, with no cast under Bun's types (#2431).
