---
"@codeatlasdev/ui": minor
---

`<Boundary query={result}>` draws the loading, empty, error and ready states of any query result (`data`, `error`, `isPending`, `refetch`), with `emptyWhen` and `errorTitle`, and `<QueryError error={result.error}>` says what happened by HTTP status, offline or network failure and offers retry only when it can help (#2489).
