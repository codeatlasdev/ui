---
"@codeatlasdev/ui": major
---

Text of the display components is never cut by a larger text size or by the text spacing of WCAG 1.4.12 (#1657). The `KpiCard` is at least as wide as its number (an unbreakable word, #1157): in a narrow column the card (and the `KpiGrid` track) grows before it cuts digits. The `RankedBar` label, the `PropertyRow` term, the `PropertyList` title, the `Card` title and its header actions (the actions drop under the title when they do not fit one line) and the inline `Badge` pill no longer end with an ellipsis or a fixed height: the text wraps and the box grows (`min-height`). The cards of an `AppSettings` pane and of a `Drawer` body scroll with the pane instead of being squeezed below their content (a card clips its overflow, so as a flex item it shrank under a larger text size and cut its form). A text that fits looks the same. The `text-zoom` and `text-spacing` detectors report no `owner: library` finding on a page of these components with long pt-BR content at 360, 390 and 1280 px and in columns from 360 to 680 px.

Migration: v5-display-text-wraps-not-clipped
