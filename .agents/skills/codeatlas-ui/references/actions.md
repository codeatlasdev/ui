# Actions (`@codeatlasdev/ui/actions`)

Import from the subpath, never copy the logic. Every export:

| export | use |
|---|---|
| `autofocus` | `use:autofocus` on the field of a view that just opened; touch-safe (see [mobile-theme-seo.md](./mobile-theme-seo.md)) |
| `primeKeyboard` | helper, not an action: call in the tap handler that opens a view with an autofocused field |
| `focusTextField` | `focusTextField(el, force?)`: the focus logic behind `autofocus`, for imperative focus |
| `keyboardAware` | `use:keyboardAware` on forms and composers: keeps the focused field above the on-screen keyboard |
| `focusTrap` | `use:focusTrap={open}` on custom overlays (Dialog and Sheet already trap focus) |
| `clickOutside` | `use:clickOutside={() => close()}` for custom popovers |
| `clipboard` | `use:clipboard={text}` copies on click and fires `copy` (prefer `CopyButton`) |
| `longpress` | `use:longpress={500}` fires `longpress` after the pointer is held for that many ms |
| `dropfiles` | `use:dropfiles={{ onfiles }}` takes files dropped on the element and pasted while focus is inside it (FileUpload uses it); text pastes are left alone |
| `swipeAction` | `use:swipeAction` fires `swipeaction` on a 96px left swipe (24px drift max); a `data-ca-swipe-fallback` button inside the row fires it too |
| `undoable` | `undoable("Archived", restore)` shows the 5 s Undo toast |
| `edgeSwipeBack` | `use:edgeSwipeBack` goes back on a left-edge drag, standalone apps only |
| `heartbeat` | `use:heartbeat={{ url, intervalMs: 30000 }}` POSTs a presence ping, nothing while the tab is hidden |
| `spatialNav` | `use:spatialNav={{ onback, autofocus }}` on a TV or kiosk screen: arrows move focus to the nearest item that side, Enter activates a focusable non-button, Escape or the TV Back key calls `onback`; pair with `data-ca-scale="tv"` (`styles/tv.css`) |
| `scannerInput` | `use:scannerInput={{ onScan }}` for a barcode reader in keyboard-wedge mode: a fast burst ended by Enter or Tab is one scan; slow typing and focused text fields never count |
| `pressable` | `use:pressable` on a tappable non-Button: shrinks while pressed on touch (`--ca-press-scale`, default 0.97), never with a mouse or reduced motion |
| `scrollFocusable` | `use:scrollFocusable` on a scroll container: tab stop only while it overflows |
| `createWarmOnIdle` | `createWarmOnIdle(preload)` builds `use:warmOnIdle` for any router (SvelteKit: import `warmOnIdle` from `/kit`): loads likely next routes when the browser is idle, never during a touch or with Save-Data |
