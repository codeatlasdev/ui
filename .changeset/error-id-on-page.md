---
"@codeatlasdev/ui": minor
---

The error page shows the id of a server error, small and selectable, so a person can send it to support. `ErrorPage` has a new `errorId` prop, `RouteError` shows `error.id`, and the `+error.svelte` written by `caErrorPlugin({ scaffold: true })` uses `RouteError`. An `+error.svelte` you already have is not changed.
