---
"@codeatlasdev/ui": minor
---

`FileUpload` `variant="trigger"` draws no drop zone and no label and ignores drops: your own button calls `open()` (a "Change photo" beside an avatar) with the same `accept`, `maxSize`, `limits`, `onreject` and refusal messages (#1890). Refused files outside the tray are now also announced to screen readers. `MessageComposer` takes and refuses attachments with the same rules as `FileUpload` (one implementation): its `FileRejection` gains the `limit` that was passed, and `maxSize={0}` means no size limit, as in `FileUpload`.
