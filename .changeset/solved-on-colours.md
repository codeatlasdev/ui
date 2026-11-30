---
"@codeatlasdev/ui": major
---

Solved on-colours (#829, ADR 0003 accepted). The text on a generated brand fill holds WCAG AA and APCA |Lc| 60: white is preferred in light and ink in dark, and when neither reads on the colour the fill moves in lightness instead of the text. The dark scheme of amber, cyan, emerald, ocean and slate now has a light brand fill with ink text; `--ca-brand-main` keeps the seed for accents. The error fill's text is chosen the same way.

Migration: v5-solved-on-colours
