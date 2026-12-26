---
"@codeatlasdev/ui": minor
---

`codeatlas-ui audit` and `detectCraft` have a new rule, `button-fit`: on a phone, a button cut by the window edge, even when the page clips it and nothing scrolls, or a short label broken into two lines. It reports and does not fail a run until 6.0; `--strict` fails on it now. The landing page recipe says how to keep a call to action whole from 320px (#3056).
