---
"@codeatlasdev/ui": minor
---

New global token `--ca-ring-hairline`: a 0.5px ring in the default outline, as a `box-shadow` value. The quiet `Kanban` card reads it (`--ca-kanban-card-ring` still wins when set), so one `:root` override retunes every hairline-ringed surface. Forced colors turn the ring into a 1px `CanvasText` border; the quiet board's 1440px and 390px screenshots now render at exactly those widths.
