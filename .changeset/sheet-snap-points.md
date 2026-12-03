---
"@codeatlasdev/ui": minor
---

`Sheet` snap points: `snapPoints={[0.5, 1]}` rests the bottom sheet at half and at full of its max height, `bind:snap` is the current point. A drag settles on the nearest point, a flick moves one point in its direction, and a drag down from the lowest one dismisses; the footer stays on screen at every point. The scrim now fades with the panel while it is dragged down.
