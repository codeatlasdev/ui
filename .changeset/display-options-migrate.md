---
"@codeatlasdev/ui": minor
---

`useDisplayOptions` takes `migrate(stored, from)` (#1857). An entry from an older `version` used to be dropped, and so was a preference the app kept under the same key in its own format, so people lost their view after the app adopted the hook. `migrate` now receives that value, with `from` set to the stored version, or to 0 for the app's own JSON or plain text. Its result is checked like any stored value and written back once in the hook's format.
