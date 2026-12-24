---
"@codeatlasdev/ui": minor
---

Phones, measured on an iPhone 17 (iOS 27) and an Android 15 simulator:

- **Keyboard.** A field low in a `Sheet`, `Dialog` or `Drawer` stays in view when the keyboard opens, and the title and the close button stay on screen. A `Combobox` or `Select` list takes the room the keyboard leaves, so its search field is never pushed off the top.
- **Android's Back** closes an open `Dialog`, `Sheet`, `Drawer`, menu, `Select` or `Combobox` on the first press (Chrome 126 and later). No setup.
- **`Drawer` follows the finger** to its own edge and closes, on the left, the right and the bottom. `swipeToDismiss={false}` turns it off; before, that prop only applied to `mobile="sheet"`.
- **The first tap after a `Sheet` is flicked away** is no longer lost on Android.
- **Scrolling a long list** no longer restyles the whole page for each row that enters.
- **Touch.** A tapped `Button` or `IconButton` does not stay in its hover look, and a long press on a button, a tab or a navigation link does not select its label.
- **The status bar** takes the colour of the bar or the page under it, never of a button that scrolls by or an open list.
- **`AgentChat`** clears the status bar when it fills the screen.
- **Installed on an iPhone**, the app reaches the bottom of the screen: `appleMeta` now writes `default` for `statusBarStyle`. With `black-translucent`, the old default, iOS left the height of the status bar empty at the bottom. Pass `statusBarStyle: "black-translucent"` to keep the page behind the bar.
