---
"@codeatlasdev/ui": minor
---

`.ca-hit` (in `global.css` and `core.css`) gives an app's own small link or button the library's invisible hit area: at least 24 by 24 px on a fine pointer and 44 by 44 px on a coarse one, without changing its box, so the `target-size` audit passes it (#1817). The new token `--ca-target-min` (24px) holds the fine-pointer floor. `Chip` uses the class, and the hit areas of `Chip` and `Breadcrumb` stay at 24px in `density: "compact"` (they followed the spacing scale and shrank to 18px).
