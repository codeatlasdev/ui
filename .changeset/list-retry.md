---
"@codeatlasdev/ui": minor
---

`FeedList` and `VirtualList` no longer request a failed page in a loop: one call per page, a new `loadError` prop with Retry, and a rejected promise from `onloadmore` counts as an error. A call that brings no new rows waits for the reader or the button.
