---
"@codeatlasdev/ui": patch
---

`DocsHeader`: a section label never wraps. When the sections do not fit beside the brand and the search (long labels, another locale, a window between 1200 px and the width they need), the header moves them into its menu and sets `[data-compact]`; it brings them back once there is room.
