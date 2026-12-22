---
"@codeatlasdev/ui": minor
---

Words and numbers stay whole.

- `StatusChip`, `Badge`, `Chip` and `ChipGroup` are never narrower than their longest word: "Ativ / o" in a table cell is gone (#2241). A long label still wraps between its words.
- `Stat` and `KpiCard` never cut a number between its digits ("US$ 0,017 / 9" on a phone, #2246).
- `BottomNav` labels grow with the text size as far as a word of 11 letters fits its tab, and hyphenate past that: "Nego / ciaçõ / es" at 200% text is gone, and the bar keeps its height (#2245).
- New audit rule `mid-word-break` (`error`): a plain word or a number painted on two lines with no hyphen. Addresses, tokens and words past 24 letters are left alone. It is the first of the craft detectors, `detectCraft()` of `@codeatlasdev/ui/testing/detectors/craft`; the dev overlay, `codeatlas-ui audit` and the MCP `audit_screen` run them.
- `label-overflow` skips text only a screen reader gets: no more false errors on the collapsed `Palette` rail (#2215).
