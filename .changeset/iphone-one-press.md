---
"@codeatlasdev/ui": patch
---

On an iPhone:

- A press on the scrim with a `Select` open inside a `Sheet` closes the list only; the next one closes the `Sheet`. The same holds for any list or menu over a modal layer, on every system.
- In an installed app the header of `AgentChat` stays on screen when the keyboard opens.
- In landscape the composer of a two-column `MasterDetail` is brought up over the keyboard again.
- In `AppShellLayout scroll="document"` the last field of a page is shown over the keyboard, and the bottom bar is back as soon as no field has the focus.

`TextArea` with `minRows` and no `rows` opens at `minRows`.
