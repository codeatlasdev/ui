---
"@codeatlasdev/ui": patch
---

A part of the page that failed to hydrate is an error in the audit, not a warning (#2281): its markup is there and its controls do nothing. `ConversationItem` carries its whole name and preview as tooltips, so a cut line can be read and `text-zoom` passes it.
