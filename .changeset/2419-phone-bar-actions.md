---
"@codeatlasdev/ui": minor
---

On a phone, a screen no longer spends a row on one button (#2419). Inside `AppShellLayout`, the `secondary` actions of a `Screen` go to the shell's bar, beside the title: one with an `icon` as an icon button, the others and the destructive ones in a More menu there. Cancel, Back and Decline (`form`, `wizard`, `focus`) stay beside the primary at the bottom. `ondecisions` reports the new placement `bar`. Give every secondary an `icon`; development warns when a phone hides one for the lack of it.

`PageShell` takes `barActions`: what its `actions` become on a phone. The button of an `asideStacked="sheet"` aside goes to the bar too.

`StickyActions` rests on the edge of its scroller, no longer above the page's bottom padding: the list does not show in a gap under it.
