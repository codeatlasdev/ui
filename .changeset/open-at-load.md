---
"@codeatlasdev/ui": patch
---

Less jumping at page load. An `AccordionItem` or `Collapsible` that is open from the start no longer animates open. `ResizablePanels` now renders the panel sizes on the server, and keeps the `sizes` you pass at the start instead of replacing them with the defaults.
