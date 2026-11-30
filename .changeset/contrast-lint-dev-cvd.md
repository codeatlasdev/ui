---
"@codeatlasdev/ui": major
---

Contrast and comfort, the rest of ADR 0003 (#829). `codeatlas-ui lint` adds `mixed-pair`: text and background from two different contrast pairs. In development, `Badge`, `Chip`, `Alert` and `MessageBubble` warn once per pair whose text reads under 4.5:1 on what is painted behind it. `simulateCvd` (`@codeatlasdev/ui/testing`) simulates protanopia, deuteranopia and tritanopia (Machado 2009). In the dark scheme success and error move apart in lightness so a red-green deficiency still tells them apart.

Migration: v5-lint-mixed-pair
Migration: v5-dark-success-error
