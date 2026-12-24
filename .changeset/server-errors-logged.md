---
"@codeatlasdev/ui": minor
---

`createErrorHandler` logs every unexpected error with `console.error`: the `id` the user sees, the method and path, and the original error with its stack. Before, a failing `load` answered 500 and left no trace. `report` now receives the original error as a third argument, for your error tracker. The log happens with or without `report`, so remove a `console.error` of your own from `report` to avoid two lines. What the user receives is unchanged.
