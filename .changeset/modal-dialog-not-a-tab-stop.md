---
"@codeatlasdev/ui": patch
---

A modal `<dialog>` is no longer a Tab stop of its own in WebKit (#1869). With focus on the page, Safari stopped on the dialog itself, with no focus ring, before its first control. Every modal layer (`MasterDetail`, `MobilePane`, `Lightbox`, `StoryViewer`, `DocsSearch`, and any `openLayer({ kind: "modal" })`) now sets `tabindex="-1"` while it is open and removes it on close, unless you set a `tabindex`; the "More" dialog of `BottomNav` has it in its markup.
