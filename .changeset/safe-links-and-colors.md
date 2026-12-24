---
"@codeatlasdev/ui": patch
---

Security: values from data can no longer run script or break out of a style.

- A link, frame source or form action with `javascript:`, `vbscript:` or `data:text/html` (also disguised with tabs, newlines or control characters) is not written. Every other URL, custom app schemes included, is written as before.
- A colour with `;`, unbalanced brackets, comments, quotes or `url()` is dropped, with a development warning.
- Static blocks escape `formField` / `formCheckbox` names and class options.
- A malformed node in a shared or imported canvas is mended instead of throwing while painting: a size or place that is no number takes the default, a bad colour is dropped. Only a node without an id is left out.
- `RichTextEditor` removes styles from pasted content.
