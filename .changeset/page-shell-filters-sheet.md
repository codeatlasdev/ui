---
"@codeatlasdev/ui": minor
---

`PageShell` filters on phones (#1830): below 900px the `filters` panel opens as a bottom sheet instead of a popover anchored to the button, which covered the list. The panel now ends with a Done button. New `onclearfilters` adds a Clear filters button there while `activeFilters` has one.
