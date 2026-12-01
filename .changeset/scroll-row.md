---
"@codeatlasdev/ui": minor
---

New `ScrollRow`, `ScrollRowGroup` and `ScrollRowDivider`: a horizontal strip that scrolls on its own. Its track is `width: max-content` and nothing inside it shrinks, so items cannot overlap or leave their group; the edge fades only where more content is hidden; the item with `aria-pressed="true"` or `aria-current` (and a focused item) is scrolled into view without moving the page; and any interactive child keeps its whole 44px touch area and an unclipped focus ring.
