---
"@codeatlasdev/ui": minor
---

`facts` from `@codeatlasdev/ui/static/sections` takes `tone: "brand"` (part of #1837): the values are painted in `--ca-brand-text`, which holds 4.5:1 on every surface and switches to the light brand tone inside an `inverse` section. The list carries `data-tone="brand"`; the default tone adds no attribute.
