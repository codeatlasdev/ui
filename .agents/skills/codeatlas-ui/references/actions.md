# Actions (`@codeatlasdev/ui/actions`)

Import from the subpath, never copy the logic. Each one is a function you call inside `{@attach …}`, on an element or on a component of this package that spreads its attributes: `<Button {@attach longpress({ onlongpress: open })}>`. Always call it, also without options: `{@attach scrollFocusable()}`. When state its options read changes, it is detached and attached again; an event handler is an option, not an attribute. The older `use:name={options}` still works on elements, and Svelte 5.62 warns about it.

Every export:

| export | use |
|---|---|
| `autofocus` | `{@attach autofocus()}` on the field of a view that just opened; touch-safe (see [mobile-theme-seo.md](./mobile-theme-seo.md)) |
| `primeKeyboard` | helper, not an attachment: call in the tap handler that opens a view with an autofocused field |
| `focusTextField` | `focusTextField(el, force?)`: the focus logic behind `autofocus`, for imperative focus |
| `keyboardAware` | `{@attach keyboardAware()}` on forms and composers: keeps the focused field above the on-screen keyboard |
| `focusTrap` | `{@attach focusTrap(open)}` on custom overlays (Dialog and Sheet already trap focus) |
| `clickOutside` | `{@attach clickOutside(() => close())}` for custom popovers |
| `clipboard` | `{@attach clipboard(text)}` copies on click and fires `copy`; `clipboard({ text, oncopy })` tells you it worked (prefer `CopyButton`) |
| `longpress` | `{@attach longpress({ onlongpress })}` calls it after a touch or pen is held for `duration` ms (500) |
| `dropfiles` | `{@attach dropfiles({ onfiles })}` takes files dropped on the element and pasted while focus is inside it (FileUpload uses it); text pastes are left alone |
| `swipeAction` | `{@attach swipeAction({ onswipeaction })}` calls it on a 96px left swipe (24px drift max); a `data-ca-swipe-fallback` button inside the row fires it too |
| `undoable` | `undoable("Archived", restore)` shows the 5 s Undo toast |
| `edgeSwipeBack` | `{@attach edgeSwipeBack()}` goes back on a left-edge drag, standalone apps only |
| `heartbeat` | `{@attach heartbeat({ url, intervalMs: 30000 })}` POSTs a presence ping, nothing while the tab is hidden |
| `spatialNav` | `{@attach spatialNav({ onback, autofocus })}` on a TV or kiosk screen: arrows move focus to the nearest item that side, Enter activates a focusable non-button, Escape or the TV Back key calls `onback`; pair with `data-ca-scale="tv"` (`styles/tv.css`) |
| `scannerInput` | `{@attach scannerInput({ onScan })}` for a barcode reader in keyboard-wedge mode: a fast burst ended by Enter or Tab is one scan; slow typing and focused text fields never count |
| `pressable` | `{@attach pressable()}` on a tappable non-Button: shrinks while pressed on touch (`--ca-press-scale`, default 0.97), never with a mouse or reduced motion |
| `overModal` | `{@attach overModal}` on a notice host of your own (the element drawing `toast.items`): while a kit modal is open it sits above it and stays pressable; the host positions itself and undoes the `[popover]` box |
| `scrollFocusable` | `{@attach scrollFocusable()}` on a scroll container: tab stop only while it overflows |
| `attachable` | `attachable((node, options) => ({ destroy }))` gives an action of your own both spellings |
| `createWarmOnIdle` | `createWarmOnIdle(preload)` builds `{@attach warmOnIdle()}` for any router (SvelteKit: import `warmOnIdle` from `/kit`): loads likely next routes when the browser is idle, never during a touch or with Save-Data |
