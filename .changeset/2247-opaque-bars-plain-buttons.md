---
"@codeatlasdev/ui": minor
---

Bars that hide what scrolls under them, and no more gray buttons.

- A style with no blur (`solid`, `flat`, `outlined`, `neumorphic`, `clay`, `tonal`, or no `data-style`) always has opaque `--ca-glass-*` fills, whatever the preset. A preset from `createTheme` used to win and leave `TopNav`, `StickyActions` and the shell bars 72% to 85% opaque with no blur, so the page text showed through (#2247). `glass`, `frosted` and `chrome` are unchanged.
- A raw `<button>` (and `<input type="submit|button|reset">`) has no gray fill and no 2px bevel: the reset clears the paint and keeps the size, in the lowest layer, so any rule of yours wins. `Surface as="button"` drew that bevel too (#2240).
- New audit rule `see-through-bar` (`error`): a sticky or fixed box with text and a fill under 90%, with no blur, over content that scrolls.
- New audit rule `ua-appearance` (`error`): a control in the browser's own look.
- `codeatlas-ui check`, rule `native-control`: a `<button>` that nothing styles (no class, no `button` rule in the file) is reported, naming `Button`, `IconButton` and `CopyButton`. The offline page `init --with pwa` writes had one: it is now an `ErrorPage`, with your theme.
