---
"@codeatlasdev/ui": minor
---

Touch gestures. `PullToRefresh` (#1106): a scrolling list that refreshes on an 80px finger pull at the top, holds its indicator until the `onrefresh` promise settles, ignores the pull while scrolled or with the keyboard open, and shows a Refresh button for a fine pointer (reachable by keyboard on a touch screen). `swipeAction` and `undoable` in `@codeatlasdev/ui/actions` (#1132): a left swipe of 96px with at most 24px of drift fires `swipeaction`, the button marked `data-ca-swipe-fallback` fires the same event, and the Undo toast lasts 5 s. `edgeSwipeBack` (#1105): in a standalone app a drag from the left edge across a third of the width goes back. `Sheet` now reads its release speed and threshold from the shared gesture helper; its behaviour is unchanged.
