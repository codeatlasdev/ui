---
"@codeatlasdev/ui": patch
---

When `axe-core` is missing, `checkA11y` and `expectNoA11yViolations` now tell you to install 4.14.0 (#2125). axe-core 4.14.1 does not see an open modal dialog over a `position: fixed` body, which is how the library locks scroll on iOS, and reports `target-size` for the controls behind it.
