---
"@codeatlasdev/ui": patch
---

One copy each of the clamp, the number writer, the byte formatter, the date-formatter cache and the file walker inside the package. The size of an attachment in the chat composer and in `FileUpload` now reads like `formatBytes` (`47.1 KB`, with the active locale's decimal separator) instead of `47 kB` or a rounded `KB`.
