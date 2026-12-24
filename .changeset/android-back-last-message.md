---
"@codeatlasdev/ui": patch
---

Phones on Android:

- Back leaves a `MasterDetail` detail with `history={false}` (its selection is in the URL) by the app's own navigation, once. Any modal layer with `history={false}` works the same way.
- A `VirtualList` that rests on its last row stays there while the keyboard opens and closes.
- Under a `Sheet` or a `Dialog` the status bar is as dim as the page.
- A `Kanban` below the fold no longer scrolls the page to itself when it mounts.
- A fling of a long list no longer measures the page for each row that enters.
- In landscape with the keyboard open, the header of `AppShellLayout` and of `AgentChat` gives its room to the field and the messages.
- A field low in a `MobilePane` or a `MasterDetail` detail is shown whole.
