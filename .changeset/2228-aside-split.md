---
"@codeatlasdev/ui": minor
---

`AsideSplit`: the content and a sticky companion column for one region of a page (a tab, a step), owned by the component that draws it (#2228). It is the split `AppForm`, `AppSettings` and `PageFrame` use, with the same `asideKind`, `stickyOffset` and `contentReady`.

`AppSettings embedded` and `AppForm embedded` no longer scroll by themselves: the page does, so a sticky head inside (`EditableList scroll="page"`) or an aside sticks to the page (#2211). The settings nav stays in view, and an embedded form starts on the page's first row.

A card in an aside with `stickyOffset` keeps its height and the aside scrolls, instead of the card cutting its text (#2248). Where the window scrolls, a page's aside rests under the app's sticky header.
