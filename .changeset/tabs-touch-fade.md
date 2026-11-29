---
"@codeatlasdev/ui": major
---

`TabsList` fades the edge that still hides tabs by default (`fade={false}` turns it off; it shows only while tabs are hidden), and on a touch screen the triggers sit `--ca-space-1` apart with `--ca-space-4` of inline padding instead of reading as one block (#1292).

Migration: v5-tabs-fade-default
