---
"@codeatlasdev/ui": patch
---

`codeatlas-ui check` reports a value a prop does not take, such as `<Button variant="primary">`, and an unknown attribute on components like `Grid` (#2797). A value finding reports and does not fail the run until 6.0 (`--strict` fails now).
