---
"@codeatlasdev/ui": minor
---

`Timeline` takes a `detail` snippet (#1823). In a timeline built from data, like a run log of tool calls, every item now gets its detail from one snippet instead of one wrapper per item. The snippet receives the item, typed with the app's own fields since `items` is generic, and its index. It renders in the same disclosure as `children`, and an item's own `children` wins.
