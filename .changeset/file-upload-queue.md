---
"@codeatlasdev/ui": minor
---

`FileUpload` runs the upload: give it `upload(file, { onprogress, signal })` and bind `value`. Progress, retry, abort, three at a time, results in pick order, a large preview for a single image, `reorderable` and `cover` for a gallery. Also new: async `validate` per file, `capture` (phone camera), `paste` (page-wide), and `createUploadQueue` for composers.
