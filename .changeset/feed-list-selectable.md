---
"@codeatlasdev/ui": minor
---

`FeedList selectable` turns the feed into a list to pick from, such as a conversation list (#1814). It is a `listbox` of `option`s: the arrows, Home, End and typeahead move the active row, and Enter or a click selects it (`bind:selected`, `onselect`). The active row stays on its item when arrivals are let in above it. The buffer, the new-items pill and `onloadmore` work as in a feed. `frame={false}` drops the list's own border for a list inside a framed pane.
