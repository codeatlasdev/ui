---
"@codeatlasdev/ui": patch
---

WorkspaceFrame fixes.

- Escape in a text field or editable text of the frame no longer calls `onexit` (#1836). Pressing Escape to cancel an edit in the side panel used to leave the workspace. A checkbox or a button still leaves on Escape.
- The side panel in `push` mode is `--ca-wsf-side-w` wide again (#1836). It sat in an `auto` grid track, so its `max-inline-size: 45%` resolved against that track: a 352 px panel showed as 158 px beside a blank column. The track itself is now `min(--ca-wsf-side-w, 45%)` of the frame.
- The bar has 12 px of side padding, so the back button keeps the phone gutter from the screen edge (#1866). It was 8 px.

Hotkeys and `scannerInput` now share the same check for "the user is typing in a field" as WorkspaceFrame, with no change in behavior.
