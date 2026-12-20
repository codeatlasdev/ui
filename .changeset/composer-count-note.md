---
"@codeatlasdev/ui": minor
---

`MessageComposer`: the `maxLength` counter shows only near the limit (10% left, at least 10 characters) and is linked to the field only then; `showCount` (`'near'` by default, `true`, `false`) picks when it shows. `tone="note"` marks an internal note: the composer is tinted (`--ca-composer-note-bg`, `[data-tone="note"]`) and the send button is named "Save note"; `sendLabel` names the send button in any tone (#1832). `MessageComposer` and `FileUpload` share one helper for the object URLs of image previews (`FileUpload` now also revokes the URL of a file the app removes through `bind:files`).
