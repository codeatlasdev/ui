---
"@codeatlasdev/ui": patch
---

`createErrorHandler` no longer leaks internal error messages on SvelteKit 3 (#2133). SvelteKit 3 calls `handleError` with `{ kind, error, event }` and no `status` in production (in dev `status` is a getter that warns, so the bug did not show there), so an unexpected error was treated as a client error and its message (a database error text, say) reached the browser. The handler now reads `kind`: an `unknown` error gets the localized fallback, `INTERNAL_ERROR` and is reported once; an `app` error (`error(404, …)`) returns nothing, so its body is kept; `framework` and `validation` errors keep SvelteKit's safe message with `CLIENT_ERROR` and are not reported. The SvelteKit 2 path is unchanged. `createErrorHandler()` now also type-checks as a `HandleServerError` of either version: `ErrorEvent.locals` accepts the app's `App.Locals`.
