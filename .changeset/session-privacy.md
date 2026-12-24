---
"@codeatlasdev/ui": patch
---

Security: data of one person no longer reaches the next one, or another site. No code change is needed, but check these:

- **Service worker.** `CLEAR_USER_CACHES` now keeps only the app shell (offline page, `shell`, `precache`): assets cached on use are deleted too. The assets cache never stores `private`, `no-store`, `Vary: Cookie | Authorization | *` or non-200 answers, so such files are no longer available offline. `createDataCache` still stores `private`/`no-store` answers and has no per-person key: **send `CLEAR_USER_CACHES` on sign-in as well as on sign-out**.
- **`createOutbox`.** New `scope` option and `clear()`. Nothing is sent after `destroy()`. Apps that call `startSession`/`endSession` are covered as they are; a queue left by 5.2.0 names nobody, so the first person who signs in after the update sends it. **An app that calls neither must `clear()` and `destroy()` the outbox at sign-out** (or pass `scope`).
- **`endSession()`** also removes chat drafts and step-form drafts. A composer or a form still on screen, in this tab or in another one, no longer writes the previous person's draft back, and an outbox left open in another tab neither sends nor erases for the next one.
- **`toast`, `hotkeys`, `colorScheme` setters and `perf.set`** do nothing during server rendering, where one store serves every visitor. A toast from a universal `load` no longer shows after hydration: call it on the client.
- **Feedback screenshots** also cover scrolled containers, open shadow roots, `contenteditable="plaintext-only"` and split card numbers; iframes are drawn empty. Card numbers split by spaces of any kind, tabs or dots count too. More text is masked and redacted (secrets by key name, query values, lower-case `bearer`, `%40` e-mails), so a label such as `Password: required` can be hidden too.
- **Analytics** also blocks events that carry a card number, a token or a password.
- **Links.** Push click URLs and `useUrlPanel().link()` can no longer point at another site through a `//` path; `FileUpload` links only safe `url`s.
