---
"@codeatlasdev/ui": minor
---

`Badge` (pill), `StatusChip` and `Chip` take `skeleton`, like `Stat`, `Card` and `Table`: the loaded box, the content hidden, `aria-busy` (and `inert` on an interactive `Chip`), so a status row that fills in piece by piece no longer pushes the next line down (#1068).
